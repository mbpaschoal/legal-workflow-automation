import assert from "node:assert/strict"
import test from "node:test"
import { documentProfile } from "./documentProfile.ts"
import { extract } from "./evidence.ts"

test("recognizes explicit opening titles and preserves the source line", () => {
  for (const [title, type] of [
    ["Petição   inicial", "initial"],
    ["CONTESTAÇÃO E RECONVENÇÃO", "defense"],
    ["Decisão interlocutória:", "decision"],
    ["SENTENÇA", "judgment"],
    ["ACÓRDÃO", "decision"],
    ["APELAÇÃO", "appeal"],
    ["Recurso de apelação cível:", "appeal"],
    ["Razões do recurso de apelação", "appeal"],
  ]) {
    const firstPage = `Documento sintético\r\n\r\n  ${title}  \r\n\r\nSíntese dos fatos`
    assert.deepEqual(documentProfile(firstPage, []), { type, title, groups: [] })
  }
})

test("abstains for missing, quoted, inline, late, and conflicting titles", () => {
  for (const firstPage of [
    "",
    "A parte informa que houve contestação no prazo.",
    "Arquivo: Petição inicial",
    "Precedente citado:\nACÓRDÃO\nA decisão foi publicada.",
    "Transcrição:\nRECURSO DE APELAÇÃO",
    "Trecho da sentença:\nSENTENÇA",
    "“\nSENTENÇA\n”",
    "CONTRARRAZÕES À\nAPELAÇÃO CÍVEL",
    "RAZÕES DE APELAÇÃO\nCONTRA-RAZÕES",
    "DOS FATOS\nSENTENÇA",
    "«CONTESTAÇÃO»",
    "PETIÇÃO INICIAL\nCONTESTAÇÃO",
    "APELAÇÃO\nSENTENÇA",
    "Linha introdutória\n".repeat(16) + "CONTESTAÇÃO",
    " ".repeat(15_992) + "APELAÇÃO E OUTRO RECURSO",
  ]) {
    assert.deepEqual(documentProfile(firstPage, []), { type: "unknown", title: "", groups: [] })
  }
  const { evidence } = extract(["", "CONTESTAÇÃO\nA defesa requer liminar em nome próprio."])
  assert.equal(documentProfile("", evidence).type, "unknown")
})

test("separates a reported request, opposition and an independent request in a defense", () => {
  const firstPage = "CONTESTAÇÃO\nO autor requer tutela de urgência, mas a ré pede sua revogação.\nValor da causa: R$ 2.000,00."
  const pages = [firstPage, "A defesa requer medida cautelar em nome próprio."]
  const { evidence } = extract(pages)
  const expected = [
    ["author", "reported", 1, "O autor requer tutela de urgência,"],
    ["defense", "opposition", 1, "mas a ré pede sua revogação."],
    ["defense", "own", 2, "A defesa requer medida cautelar em nome próprio."],
  ]
  const profile = documentProfile(firstPage, evidence)
  assert.deepEqual(profile.groups.flatMap(group => group.indexes.map(index => [
    group.speaker, group.stance, evidence[index].page, evidence[index].quote,
  ])), expected)
  assert.deepEqual(profile.groups.map(group => group.indexes), [[0], [1], [3]])
})

test("keeps uncertain speakers, opinions and judicial citations with their source indexes", () => {
  const firstPage = "CONTESTAÇÃO\nRequer tutela.\nOpina pelo deferimento da medida cautelar.\nPrecedente: requer a tutela."
  const { evidence, priority } = extract([firstPage, "Indefiro a tutela.\nValor da causa: R$ a apurar."])
  assert.equal(priority, 2)
  assert.deepEqual(documentProfile(firstPage, evidence).groups, [
    { speaker: "unknown", stance: "unclear", indexes: [0] },
    { speaker: "opinion", stance: "reported", indexes: [1] },
    { speaker: "court", stance: "reported", indexes: [2, 3] },
  ])
})

test("does not infer a speaker from a title or alter source facts", () => {
  const firstPage = "PETIÇÃO INICIAL\nRequer tutela."
  const pages = [firstPage, "Valor da causa: R$ 100,00."]
  const result = extract(pages)
  result.evidence.forEach(Object.freeze)
  Object.freeze(result.evidence)
  assert.deepEqual(documentProfile(firstPage, result.evidence).groups, [
    { speaker: "unknown", stance: "unclear", indexes: [0] },
  ])
  assert.deepEqual(result, extract(pages))
})

test("does not group legacy mentions that carry only a numeric field", () => {
  const facts = [
    { page: 1, quote: "R$ 120,00", kind: "mention" },
    { page: 2, quote: "O pedido de tutela é citado.", kind: "mention" },
    { page: 2, quote: "Valor da causa: R$ a apurar.", kind: "uncertain" },
  ]
  assert.deepEqual(documentProfile("", facts).groups, [
    { speaker: "unknown", stance: "unclear", indexes: [1] },
  ])
})
