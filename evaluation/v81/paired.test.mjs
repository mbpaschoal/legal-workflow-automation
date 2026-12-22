import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import test from "node:test"
import { documentProfile } from "../../ui/documentProfile.ts"
import { documentReader, extract } from "../../ui/evidence.ts"
import { checkReadings } from "../../ui/ocrChecks.ts"

const gold = JSON.parse(readFileSync(new URL("../v8/gold.json", import.meta.url), "utf8"))

test("regressão v8: pedido da autora relatado em decisão não cria prioridade", () => {
  const { pages, urgent, cents } = gold.documents.find(entry => entry.id === "decision-present-tense-report")
  const result = extract(pages)
  assert.equal(result.priority === 1, urgent)
  assert.equal(result.cents, cents)
  assert.equal(result.needsReview, true)
  assert.deepEqual(result.evidence, [
    { page: 1, quote: "A parte autora requer a concessão de liminar para vistoria.", kind: "mention", speaker: "author", stance: "reported" },
    { page: 1, quote: "Indefiro a tutela por perda de objeto.", kind: "decision", speaker: "court", stance: "reported" },
  ])
})

test("regressão v8: perda de não em solicitação administrativa não gera polaridade jurídica", () => {
  const { first, second, expected } = gold.ocr.find(entry => entry.id === "polarity-unrelated")
  assert.deepEqual(checkReadings(first, second), expected)
})

// Pares sintéticos próprios. BookNLP e CPC art. 489 informam a distinção entre voz, relato e ato.
// negspaCy e ConText informam os casos de escopo, ambiguidade e alinhamento, sem incorporação.
const request = "A autora requer tutela de urgência para preservar a câmera."
const courtAct = "Defiro a tutela de urgência para preservar a câmera."
const amount = "Valor da causa: R$ 120,00."

test("par novo: a mesma frase de tutela mantém o pedido próprio em petição inicial", () => {
  const petition = extract([`PETIÇÃO INICIAL\n${request}\n${amount}`])
  const ruling = extract([`SENTENÇA\n${request}\n${courtAct}\n${amount}`])

  assert.deepEqual([petition.priority, petition.cents, petition.needsReview], [1, 12000, false])
  assert.deepEqual(petition.evidence[0], {
    page: 1, kind: "request", quote: request, speaker: "author", stance: "own",
  })
  assert.deepEqual([ruling.priority, ruling.cents, ruling.needsReview], [2, 12000, true])
  assert.deepEqual(ruling.evidence.slice(0, 2), [
    { page: 1, kind: "mention", quote: request, speaker: "author", stance: "reported" },
    { page: 1, kind: "decision", quote: courtAct, speaker: "court", stance: "reported" },
  ])
})

test("par novo: atribuição da primeira página e trechos continuam corretos entre blocos", () => {
  for (const [title, priority, kind, stance, needsReview] of [
    ["DECISÃO INTERLOCUTÓRIA", 2, "mention", "reported", true],
    ["PETIÇÃO INICIAL", 1, "request", "own", false],
  ]) {
    const firstBlock = [title, ...Array.from({ length: 24 }, (_, index) => `Anexo de controle ${index + 1}.`)]
    const secondBlock = [`${request}\n${amount}`]
    const reader = documentReader()
    reader.consume(firstBlock, secondBlock[0])
    reader.consume(secondBlock)
    const result = reader.finish()

    assert.deepEqual(result, extract([...firstBlock, ...secondBlock]))
    assert.deepEqual([result.priority, result.cents, result.needsReview], [priority, 12000, needsReview])
    assert.deepEqual(result.evidence[0], { page: 26, quote: request, kind, speaker: "author", stance })
    assert.deepEqual(documentProfile(title, result.evidence).groups, [
      { speaker: "author", stance, indexes: [0] },
    ])
  }
})

test("caso novo: títulos conflitantes mantêm perfil indeterminado, fonte e revisão", () => {
  const pages = ["PETIÇÃO INICIAL\nDECISÃO", request]
  const result = extract(pages)
  const profile = documentProfile(pages[0], result.evidence)
  assert.equal(profile.type, "unknown")
  assert.equal(profile.title, "")
  assert.equal(result.needsReview, true)
  assert.ok(profile.groups.some(group => group.indexes.some(index => {
    const fact = result.evidence[index]
    return fact.page === 2 && fact.quote === request
  })))
})

test("par novo: divergência de não no pedido de tutela mantém a evidência da segunda leitura", () => {
  const negative = "A autora não pede tutela de urgência para recolher a amostra."
  const positive = "A autora pede tutela de urgência para recolher a amostra."
  for (const [first, second] of [[negative, positive], [positive, negative]]) {
    assert.deepEqual(checkReadings(first, `Folha de leitura\r\n\r\n  ${second}`), [
      { pass: 2, line: 3, kind: "polarity", raw: second },
    ])
  }
})

test("pares novos: descarta falsa negação e alinhamento duplicado", () => {
  assert.deepEqual(checkReadings(
    "O juízo não apenas deferiu a tutela.",
    "O juízo apenas deferiu a tutela.",
  ), [])
  assert.deepEqual(checkReadings(
    `${request}\n${request}`,
    request.replace("requer", "não requer"),
  ), [])
})

test("par novo: expressão jurídica em outra oração da linha não licencia o alerta", () => {
  const first = "O juízo deferiu a tutela; o auditor não requer nova planilha."
  const second = "O juízo deferiu a tutela; o auditor requer nova planilha."
  assert.deepEqual(checkReadings(first, second), [])
  const legalChange = "O juízo não deferiu a tutela; o auditor requer nova planilha."
  assert.deepEqual(checkReadings(second, legalChange), [
    { pass: 2, line: 1, kind: "polarity", raw: legalChange },
  ])
})

test("pares novos: oração coordenada com novo sujeito difere da continuação do ato judicial", () => {
  assert.deepEqual(checkReadings(
    "O juízo deferiu a tutela e o auditor não requer nova planilha.",
    "O juízo deferiu a tutela e o auditor requer nova planilha.",
  ), [])
  const first = "O juízo analisou o caso e não deferiu a tutela."
  const second = "O juízo analisou o caso e deferiu a tutela."
  assert.deepEqual(checkReadings(first, second), [
    { pass: 2, line: 1, kind: "polarity", raw: second },
  ])
})

test("par novo: palavra autora em contexto editorial não indica polaridade jurídica", () => {
  assert.deepEqual(checkReadings(
    "A autora do manual não pretende alterar a diagramação.",
    "A autora do manual pretende alterar a diagramação.",
  ), [])
})

test("par novo: data e valor mantêm divergências mesmo com negação administrativa no mesmo lote", () => {
  const first = "O auditor não requer nova planilha.\nData do protocolo: 12/02/2026\nValor das custas: R$ 120,00"
  const second = "Valor das custas: R$ 125,00\nO auditor requer nova planilha.\nData do protocolo: 13/02/2026"
  assert.deepEqual(checkReadings(first, second), [
    { pass: 2, line: 1, kind: "amountMismatch", raw: "R$ 125,00" },
    { pass: 2, line: 3, kind: "dateMismatch", raw: "13/02/2026" },
  ])
})
