import assert from "node:assert/strict"
import test from "node:test"
import { documentProfile } from "../../ui/documentProfile.ts"
import { workflow } from "../../ui/workflow.ts"

const filings = [
  {
    type: "initial",
    party: "A associação requerente",
    action: "ajuizar a presente ação civil pública",
    nextRole: "defendant",
    incompatibleRole: "plaintiff",
    nextTask: "answer",
  },
  {
    type: "defense",
    party: "A empresa requerida",
    action: "apresentar contestação",
    nextRole: "plaintiff",
    incompatibleRole: "defendant",
    nextTask: "reply",
  },
  {
    type: "appeal",
    party: "A parte recorrente",
    action: "interpor recurso de apelação",
    nextRole: "appellee",
    incompatibleRole: "appellant",
    nextTask: "response",
  },
]

const cover = [
  "Processo Judicial Eletrônico — PJe",
  "Número: 0000000-00.0000.0.00.0000",
  "Classe judicial: Ação Civil Pública",
  "Assunto: Encaminhamento de material sintético",
].join("\n")

for (const filing of filings) {
  const opening = `${filing.party}, já qualificada, vem, respeitosamente, perante este juízo, ${filing.action}, pelos fundamentos que seguem.`
  const wrapped = opening.replace("perante este juízo, ", "perante este juízo,\r\n")
    .replace(filing.action, filing.action.replace(" ", "\r\n"))

  for (const [label, firstPage, secondPage] of [
    ["texto corrido", opening, undefined],
    ["abertura com quebras", wrapped, undefined],
    ["capa PJe antes da abertura", cover, wrapped],
  ]) {
    test(`${filing.type} em ${label}`, () => {
      assert.equal(documentProfile(firstPage, [], secondPage).type, filing.type)
    })
  }

  test(`${filing.type} exige papel compatível para sugerir resposta`, () => {
    const { type } = documentProfile(cover, [], wrapped)
    assert.equal(workflow({ type, role: filing.incompatibleRole, origin: "other" }), "check")
    assert.equal(workflow({ type, role: filing.nextRole, origin: "other" }), filing.nextTask)
  })
}

for (const [label, firstPage, secondPage] of [
  ["classe processual sem petição", cover, "Movimentação: juntada de certidão."],
  ["classe em linha isolada na capa",
    "Processo Judicial Eletrônico — PJe\nClasse judicial:\nAPELAÇÃO",
    "Movimentação: juntada de certidão."],
  ["classe em linha isolada na capa seguida de contrarrazões",
    "Processo Judicial Eletrônico — PJe\nClasse judicial:\nAPELAÇÃO",
    "CONTRARRAZÕES À APELAÇÃO\nA recorrida impugna os fundamentos recursais."],
  ["contrarrazões que citam o ato da parte contrária",
    "CONTRARRAZÕES À APELAÇÃO\nA recorrida vem apresentar contrarrazões. A outra parte afirma interpor recurso de apelação.", undefined],
  ["citação sobre legitimidade para propor ação",
    "Em nota de orientação consta a seguinte passagem: “o autor poderá propor ação civil pública”.", undefined],
  ["certidão que relata contestação",
    "A certidão registra que a parte veio perante o juízo apresentar contestação no dia anterior.", undefined],
  ["decisão sem título que relata pedido de ajuizamento",
    "A decisão relata que a associação requereu, perante este juízo, ajuizar a presente ação civil pública.", undefined],
]) {
  test(`abstém-se em ${label}`, () => {
    const { type } = documentProfile(firstPage, [], secondPage)
    assert.equal(type, "unknown")
    for (const { nextRole } of filings) {
      assert.equal(workflow({ type, role: nextRole, origin: "other" }), "check")
    }
  })
}

test("preserva o perfil judicial quando a decisão relata pedidos das partes", () => {
  const firstPage = "DECISÃO\nA requerente informou que pretende ajuizar a presente ação civil pública. A ré disse que irá apresentar contestação. Indefiro a tutela."
  const { type } = documentProfile(firstPage, [])
  assert.equal(type, "decision")
  assert.equal(workflow({ type, role: "defendant", origin: "court" }), "ruling")
})

for (const text of [
  "A empresa vem informar que desistiu de interpor recurso de apelação.",
  "A parte vem requerer a intimação do réu para que possa apresentar contestação.",
  "O órgão vem anunciar que não pretende ajuizar a presente ação civil pública.",
  "O banco vem comunicar que deixou de interpor\nAPELAÇÃO",
  "A parte vem pedir prazo para apresentar\nCONTESTAÇÃO",
  "A autora vem solicitar a citação da parte contrária para, querendo, apresentar contestação.",
]) {
  test("não sugere fluxo para ato abandonado ou futuro · "+text,()=>{
    const {type}=documentProfile(text,[])
    assert.equal(type,"unknown")
    for(const {nextRole} of filings)assert.equal(workflow({type,role:nextRole,origin:"other"}),"check")
  })
}
