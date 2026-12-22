import assert from "node:assert/strict"
import test from "node:test"
import { extract } from "../../ui/evidence.ts"
import { readBlocks } from "../../ui/pageText.ts"

const urgent = "Requer a concessão de tutela de urgência para suspender os descontos."
const intro = "AO JUÍZO CÍVEL\nA parte autora contesta lançamentos do Banco Exemplo."
const ending = "Requer a citação da instituição financeira e a procedência da ação."
const original = "Dá-se à causa o valor de R$ 8.000,00."
const revised = "Retificação: onde consta R$ 8.000,00, o valor correto\nda causa é R$ 18.000,00."

function petition(text) {
  return `PETIÇÃO INICIAL\n${urgent}\n${text}`
}

function assertResult(result, cents) {
  assert.deepEqual(
    { cents: result.cents, priority: result.priority, needsReview: result.needsReview },
    { cents, priority: 1, needsReview: true },
  )
}

function amountEvidence(result) {
  return result.evidence.filter(fact => fact.kind === "amount" || fact.kind === "superseded")
}

function assertCorrection(result, before, after, oldCents, newCents, firstPage, secondPage) {
  assertResult(result, newCents)
  assert.equal(result.conflict, false)
  assert.deepEqual(amountEvidence(result), [
    { page: firstPage, quote: before, kind: "superseded", cents: oldCents },
    { page: secondPage, quote: after, kind: "amount", cents: newCents, check: "correction" },
  ])
}

function assertAbstention(result) {
  assertResult(result, null)
  assert.ok(result.evidence.every(fact =>
    fact.kind !== "superseded" && fact.check !== "correction" && fact.check !== "written"))
}

// Regressão do estresse conhecido. As transcrições vêm do gerador sintético, com gabarito literal.
test("regressão ST-27: valor exclusivamente por extenso, com origem e revisão", () => {
  const quote = "Atribui à causa oito mil reais."
  const result = extract([`${intro}\n${urgent}\n${quote}\n${ending}`])

  assertResult(result, 800_000)
  assert.deepEqual(amountEvidence(result), [
    { page: 1, quote, kind: "amount", cents: 800_000, check: "written" },
  ])
})

test("regressão ST-33: retificação em outra página preserva ambas as fontes", () => {
  const result = extract([`${intro}\n${urgent}\n${original}`, `${revised}\n${ending}`])

  assertCorrection(result, original, revised, 800_000, 1_800_000, 1, 2)
})

// Amostra nova. Valores de referência calculados antes de rodar o leitor.
for (const [words, cents] of [
  ["um real", 100],
  ["mil e um reais e um centavo", 100_101],
  ["duzentos e cinquenta e três reais e vinte e seis centavos", 25_326],
  ["novecentos e noventa e nove mil novecentos e noventa e nove reais e noventa e nove centavos", 99_999_999],
]) {
  test(`extenso novo: ${words}`, () => {
    const quote = `Valor da causa: ${words}.`
    const result = extract([petition(quote)])

    assertResult(result, cents)
    assert.deepEqual(amountEvidence(result), [
      { page: 1, quote, kind: "amount", cents, check: "written" },
    ])
  })
}

for (const [label, words] of [
  ["alternativas", "oitocentos ou novecentos reais"],
  ["negativa", "não é de oitocentos reais"],
  ["escopo interrogativo", "oitocentos reais?"],
  ["unidade trocada", "oitocentos dólares"],
  ["ordinal", "oitavo real"],
  ["milhar repetido", "oito mil mil reais"],
  ["valor fora da faixa", "um milhão de reais"],
  ["centavos fora da faixa", "um real e cem centavos"],
  ["OCR corrompido", "0ito mil reais"],
]) {
  test(`abstenção no extenso novo: ${label}`, () => {
    const quote = `Valor da causa: ${words}${words.endsWith("?") ? "" : "."}`
    const result = extract([petition(quote)])

    assertAbstention(result)
    assert.deepEqual(amountEvidence(result), [])
  })
}

test("a descrição por terceiro não declara o valor da causa", () => {
  const result = extract([petition("Segundo a ré, o valor da causa é de oitocentos reais.")])

  assertAbstention(result)
  assert.deepEqual(amountEvidence(result), [])
})

test("a descrição por terceiro após dois pontos na linha anterior não declara valor", () => {
  const result = extract([petition("A parte ré declarou:\nValor da causa: oitocentos reais.")])

  assertAbstention(result)
  assert.deepEqual(amountEvidence(result), [])
})

test("o título atribui à ré o valor por extenso na linha seguinte", () => {
  const result = extract([petition("DECLARAÇÃO DA PARTE RÉ\nValor da causa: oitocentos reais.")])

  assertAbstention(result)
  assert.deepEqual(amountEvidence(result), [])
})

test("a atribuição do extenso atravessa o cabeçalho da página seguinte", () => {
  const result = extract([petition("A parte ré declarou:"), "SEÇÃO - ANEXO\nValor da causa: oitocentos reais."])

  assertAbstention(result)
  assert.deepEqual(amountEvidence(result), [])
})

const caseAmount = "Valor da causa: R$ 1.234,56."
const rectification = "Retificação: onde consta R$ 1.234,56, o valor correto da causa é R$ 2.345,67."

test("retificação nova: mesma página e valores com parcelas centesimais", () => {
  const result = extract([petition(`${caseAmount}\n${rectification}`)])

  assertCorrection(result, caseAmount, rectification, 123_456, 234_567, 1, 1)
})

for (const [label, clause] of [
  ["ambiguidades", "Retificação: onde consta R$ 1.234,56, o valor correto da causa é R$ 2.345,67 ou R$ 3.456,78."],
  ["negativa", "Não se acolhe a retificação: onde consta R$ 1.234,56, o valor correto da causa é R$ 2.345,67."],
  ["declaração de terceiro", "A ré afirmou: Retificação: onde consta R$ 1.234,56, o valor correto da causa é R$ 2.345,67."],
  ["valor original incompatível", "Retificação: onde consta R$ 1.234,55, o valor correto da causa é R$ 2.345,67."],
  ["valor novo com OCR corrompido", "Retificação: onde consta R$ 1.234,56, o valor correto da causa é R$ 2.345,6O."],
  ["valor anterior com OCR corrompido", "Retificação: onde consta R$ 1.234,5O, o valor correto da causa é R$ 2.345,67."],
]) {
  test(`abstenção na retificação nova: ${label}`, () => {
    const result = extract([petition(caseAmount), clause])

    assertAbstention(result)
    assert.ok(result.evidence.some(fact => fact.page === 2 && fact.quote === clause))
  })
}

test("abstenção na retificação nova: página com a retificação antes da declaração", () => {
  const result = extract([petition(rectification), caseAmount])

  assertAbstention(result)
  assert.ok(result.evidence.some(fact => fact.page === 1 && fact.quote === rectification))
})

test("abstenção na retificação nova: fala de terceiro introduzida na linha anterior", () => {
  const result = extract([petition(caseAmount), `A parte ré declarou:\n${rectification}`])

  assertAbstention(result)
  assert.ok(result.evidence.some(fact =>
    fact.page === 2 && fact.quote.includes(rectification)))
})

for (const [label, heading] of [
  ["o título atribui a retificação à ré", "DECLARAÇÃO DA PARTE RÉ"],
  ["o título informa que a retificação foi rejeitada", "RETIFICAÇÃO NÃO ACOLHIDA"],
]) {
  test(`abstenção na retificação nova: ${label}`, () => {
    const result = extract([petition(caseAmount), `${heading}\n${rectification}`])

    assertAbstention(result)
    assert.ok(result.evidence.some(fact =>
      fact.page === 2 && fact.quote.includes(rectification)))
  })
}

test("abstenção na retificação nova: atribuição atravessa o cabeçalho da página seguinte", () => {
  const result = extract([petition(`${caseAmount}\nA parte ré declarou:`), `SEÇÃO - ANEXO\n${rectification}`])

  assertAbstention(result)
  assert.ok(result.evidence.some(fact =>
    fact.page === 2 && fact.quote.includes(rectification)))
})

test("abstenção na retificação nova: título de indeferimento antes da fórmula", () => {
  const result = extract([petition(caseAmount), `INDEFERIDA A RETIFICAÇÃO\n${rectification}`])

  assertAbstention(result)
  assert.ok(result.evidence.some(fact =>
    fact.page === 2 && fact.quote.includes(rectification)))
})

test("abstenção na retificação nova: rejeição declarada depois da fórmula", () => {
  const result = extract([petition(caseAmount), `${rectification}\nRetificação rejeitada.`])

  assertAbstention(result)
  assert.ok(result.evidence.some(fact =>
    fact.page === 2 && fact.quote.includes(rectification)))
})

test("abstenção na retificação nova: duas declarações incompatíveis preexistentes", () => {
  const result = extract([petition(caseAmount), "Valor da causa: R$ 4.321,00.", rectification])

  assertAbstention(result)
  assert.equal(result.conflict, true)
})

async function readSyntheticPages(pages, progress) {
  return readBlocks({
    numPages: pages.length,
    async getPage(page) {
      return {
        async getTextContent() {
          const lines = pages[page - 1].split("\n")
          return { items: lines.map((str, index) => ({ str, hasEOL: index < lines.length - 1 })) }
        },
        cleanup() {},
      }
    },
  }, progress)
}

test("retificação nova: mesma evidência em lote e na leitura em blocos, páginas 25 e 26", async () => {
  const pages = [
    petition("Peça sintética para conferência."),
    ...Array.from({ length: 23 }, () => "Anexo sem declaração de quantia."),
    caseAmount,
    rectification,
  ]
  const updates = []
  const result = await readSyntheticPages(pages, (read, total) => updates.push([read, total]))

  assert.deepEqual(updates, [[25, 26], [26, 26]])
  assert.deepEqual(result, extract(pages))
  assertCorrection(result, caseAmount, rectification, 123_456, 234_567, 25, 26)
})

test("extenso novo: leitura após transição de bloco mantém a página física", async () => {
  const quote = "Valor da causa: mil e um reais e um centavo."
  const pages = [
    petition("Peça sintética para conferência."),
    ...Array.from({ length: 24 }, () => "Anexo sem declaração de quantia."),
    quote,
  ]
  const result = await readSyntheticPages(pages)

  assert.deepEqual(result, extract(pages))
  assertResult(result, 100_101)
  assert.deepEqual(amountEvidence(result), [
    { page: 26, quote, kind: "amount", cents: 100_101, check: "written" },
  ])
})
