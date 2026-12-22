import assert from "node:assert/strict"
import test from "node:test"
import { readBlocks } from "./pageText.ts"

function syntheticPdf(numPages, textByPage = {}, onText = () => {}) {
  const reads = []
  const cleaned = []
  const pdf = {
    numPages,
    async getPage(page) {
      assert.equal(reads.length, cleaned.length, "clean up each page before opening the next")
      reads.push(page)
      return {
        async getTextContent() {
          onText(page)
          const text = textByPage[page] ?? `Anexo de conferência ${page}.`
          const lines = text.split("\n")
          return { items: lines.map((str, index) => ({ str, hasEOL: index < lines.length - 1 })) }
        },
        cleanup() {
          cleaned.push(page)
        }
      }
    }
  }
  return { pdf, reads, cleaned }
}

function assertReadThrough({ reads, cleaned }, lastPage) {
  assert.deepEqual(reads, Array.from({ length: lastPage }, (_, index) => index + 1))
  assert.deepEqual(cleaned, reads)
}

test("244 pages preserve evidence on both sides of block boundaries and near the end", async () => {
  const pages = {
    25: "Solicita a concessão de",
    26: "tutela antecipada.",
    50: "Valor da causa:",
    51: "R$ 7.892,13.",
    244: "Requer a concessão de\ntutela de urgência."
  }
  const fixture = syntheticPdf(244, pages)
  const updates = []
  const result = await readBlocks(fixture.pdf, (done, total) => {
    assert.equal(total, 244)
    assert.ok(fixture.cleaned.length >= done, "progress cannot count unread pages")
    assert.ok(fixture.reads.length <= done + 1, "progress allows one page of lookahead")
    updates.push(done)
  })

  assertReadThrough(fixture, 244)
  assert.deepEqual(updates, [25, 50, 75, 100, 125, 150, 175, 200, 225, 244])
  assert.deepEqual(result.evidence, [
    { page: 25, quote: pages[25], kind: "mention" },
    { page: 26, quote: pages[26], kind: "request" },
    { page: 50, quote: pages[50], kind: "mention" },
    { page: 51, quote: pages[51], kind: "amount", cents: 789213 },
    { page: 244, quote: pages[244], kind: "request" }
  ])
  assert.equal(result.priority, 1)
  assert.equal(result.cents, 789213)
  assert.equal(result.needsReview, false)
})

test("negation and defense context survive block boundaries without inventing urgent relief", async () => {
  const pages = {
    1: "CONTESTAÇÃO",
    25: "Não requer a concessão de",
    26: "tutela antecipada.",
    50: "Requer liminar.",
    51: "A defesa requer o indeferimento da tutela de urgência."
  }
  const fixture = syntheticPdf(75, pages)
  const result = await readBlocks(fixture.pdf)

  assertReadThrough(fixture, 75)
  assert.equal(result.priority, 2)
  assert.equal(result.cents, null)
  assert.equal(result.needsReview, true)
  assert.deepEqual(result.evidence.filter(fact => fact.kind === "request"), [])
  assert.deepEqual(result.evidence.filter(fact => fact.page === 50 || fact.page === 51), [
    { page: 50, quote: pages[50], kind: "mention", speaker: "unknown", stance: "unclear" },
    { page: 51, quote: pages[51], kind: "mention", speaker: "defense", stance: "opposition" }
  ])
})

test("different amounts in nonadjacent blocks still require review", async () => {
  const first = "Valor da causa: R$ 87,60."
  const second = "Valor da causa: R$ 3.740,15."
  const fixture = syntheticPdf(76, { 2: first, 76: second })
  const result = await readBlocks(fixture.pdf)

  assertReadThrough(fixture, 76)
  assert.equal(result.conflict, true)
  assert.equal(result.cents, null)
  assert.equal(result.needsReview, true)
  assert.deepEqual(result.evidence, [
    { page: 2, quote: first, kind: "amount", cents: 8760 },
    { page: 76, quote: second, kind: "amount", cents: 374015 }
  ])
})

test("250 pages are accepted and 251 are rejected before opening a page", async () => {
  const request = "Requer tutela."
  const accepted = syntheticPdf(250, { 250: request })
  const rejected = syntheticPdf(251)

  const result = await readBlocks(accepted.pdf)
  assertReadThrough(accepted, 250)
  assert.deepEqual(result.evidence, [{ page: 250, kind: "request", quote: request }])

  await assert.rejects(readBlocks(rejected.pdf), { message: "pages" })
  assertReadThrough(rejected, 0)
})

const maxPage = "😀".repeat(32_000)

test("a page accepts 64000 UTF-16 units and rejects one more unit", async () => {
  const accepted = syntheticPdf(1, { 1: maxPage })
  const rejected = syntheticPdf(2, { 1: maxPage + "x" })

  const result = await readBlocks(accepted.pdf)
  assert.deepEqual(result.unreadable, [])
  assertReadThrough(accepted, 1)

  await assert.rejects(readBlocks(rejected.pdf), { message: "text" })
  assertReadThrough(rejected, 1)
})

test("the cumulative text limit is inclusive across all blocks", async () => {
  const pages = Object.fromEntries(Array.from({ length: 62 }, (_, index) => [index + 1, maxPage]))
  const finalPage = "😀".repeat(16_000)
  const accepted = syntheticPdf(63, { ...pages, 63: finalPage })
  const rejected = syntheticPdf(64, { ...pages, 63: finalPage + "x" })

  const result = await readBlocks(accepted.pdf)
  assert.deepEqual(result.unreadable, [])
  assertReadThrough(accepted, 63)

  await assert.rejects(readBlocks(rejected.pdf), { message: "text" })
  assertReadThrough(rejected, 63)
})

test("a failure in text extraction cleans up the page and stops further reads", async () => {
  const failure = new Error("synthetic text extraction failure")
  const fixture = syntheticPdf(60, {}, page => {
    if (page === 26) throw failure
  })

  await assert.rejects(readBlocks(fixture.pdf), error => error === failure)
  assertReadThrough(fixture, 26)
})

test("cancellation skips reading when already aborted and cleans up an in-flight page", async () => {
  const aborted = AbortSignal.abort()
  const untouched = syntheticPdf(60)
  await assert.rejects(readBlocks(untouched.pdf, undefined, aborted), { name: "AbortError" })
  assertReadThrough(untouched, 0)

  const active = new AbortController()
  const fixture = syntheticPdf(60, {}, page => {
    if (page === 26) active.abort()
  })
  await assert.rejects(readBlocks(fixture.pdf, undefined, active.signal), { name: "AbortError" })
  assertReadThrough(fixture, 26)
})

test("changing page numbers in running headers do not interrupt a request or amount", async () => {
  const lines = {1:"CONTESTAÇÃO",25:"A defesa requer a concessão de",26:"tutela de urgência.",
    50:"Valor da causa:",51:"R$ 7.892,13."}
  const pages = Object.fromEntries(Array.from({length:51},(_,i)=>[i+1,
    "Documento Página "+(i+1)+" de 51\nEXEMPLO\n"+(lines[i+1] ?? "Registro "+i)]))
  const r = await readBlocks(syntheticPdf(51,pages).pdf)
  assert.deepEqual(r.evidence.map(f=>[f.page,f.kind]),[[25,"mention"],[26,"request"],[50,"mention"],[51,"amount"]])
  assert.equal(r.evidence[1].speaker,"defense")
  assert.equal(r.cents,789213)
})

for (const boundary of [25, 50]) {
  test(`a running header cannot hide split amount digits at pages ${boundary}/${boundary + 1}`, async () => {
    const prefix = "Valor da causa: R$ 1"
    const pages = {
      1: "Requer tutela.",
      [boundary]: prefix,
      [boundary + 1]: "ANEXO\n.000,00",
      [boundary + 2]: "ANEXO\nFim."
    }
    const fixture = syntheticPdf(boundary + 2, pages)
    const result = await readBlocks(fixture.pdf)

    assertReadThrough(fixture, boundary + 2)
    assert.equal(result.priority, 1)
    assert.equal(result.cents, null)
    assert.equal(result.needsReview, true)
    assert.deepEqual(result.evidence.filter(fact => fact.page === boundary), [
      { page: boundary, kind: "uncertain", quote: prefix }
    ])

    const complete = syntheticPdf(boundary + 2, {
      ...pages,
      [boundary]: prefix + ".000,00.",
      [boundary + 1]: "ANEXO\nFim."
    })
    const accepted = await readBlocks(complete.pdf)
    assert.equal(accepted.cents, 100_000)
    assert.equal(accepted.needsReview, false)
  })
}
