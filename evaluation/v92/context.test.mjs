import assert from "node:assert/strict"
import test from "node:test"
import { briefPage } from "../../ui/brief.ts"
import { documentProfile } from "../../ui/documentProfile.ts"

const docketCover = [
  "Processo Judicial Eletrônico — PJe",
  "Classe judicial: Procedimento Comum Cível",
  "Assunto: Registro sintético de distribuição",
].join("\n")

for (const { family, pages, cuePage } of [
  {
    family: "indenização",
    pages: ["A autora vem, respeitosamente, propor ação de indenização pela avaria de uma peça de cerâmica encomendada para a feira."],
    cuePage: 1,
  },
  {
    family: "declaratória",
    pages: [docketCover, "O requerente, por sua procuradora, vem perante este juízo\r\npropor ação\r\ndeclaratória de inexistência de débito pela taxa de um curso cancelado."],
    cuePage: 2,
  },
  {
    family: "revisional",
    pages: ["A contratante vem propor a presente ação revisional do aluguel de um espaço para exposições, pelos fundamentos a seguir."],
    cuePage: 1,
  },
]) {
  test(`identifica o ato inicial de ${family} e sua página`, () => {
    const [first, second] = pages
    const profile = documentProfile(first, [], second)
    assert.equal(profile.type, "initial")
    assert.equal(profile.cuePage, cuePage)
  })
}

for (const [label, first, second] of [
  ["citação direta", "O relatório de treinamento inclui esta fala: “A participante vem propor ação revisional do aluguel”."],
  ["hipótese", "Se a taxa for mantida, a inscrita poderá propor ação declaratória de inexistência de débito."],
  ["ato de terceiro", "A parte vem esclarecer que um vizinho decidiu propor ação de indenização pela avaria da luminária."],
  ["ato negado", "A parte vem, nesta oportunidade, informar que não vai propor ação revisional do contrato de locação."],
  ["mera classe na capa PJe", "Processo Judicial Eletrônico — PJe\nClasse judicial:\nAÇÃO DECLARATÓRIA", "Juntada de recibo de protocolo."],
]) {
  test(`abstém-se em ${label}`, () => {
    assert.equal(documentProfile(first, [], second).type, "unknown")
  })
}

for (const [expected, first, second] of [
  ["judgment", "SENTENÇA\nA autora vem propor ação revisional da locação. Julgo improcedente o pedido."],
  ["decision", docketCover, "DECISÃO\nA autora vem propor ação de indenização pela perda da encomenda. Indefiro a liminar."],
]) {
  test(`preserva a classificação judicial ${expected} diante do relato de inicial`, () => {
    assert.equal(documentProfile(first, [], second).type, expected)
  })
}

const earlyRequests = [
  "A requerente pede a fixação de audiência para tentativa de conciliação.",
  "A requerente pede o recebimento dos documentos apresentados.",
  "A requerente pede a anotação da representação processual.",
]
const body = Array.from({ length: 160 }, (_, index) =>
  `Registro ${index + 1} da apuração. O caderno descreve as datas de recebimento das encomendas e as etapas de conferência dos volumes.`,
)
const formalClosure = "Nestes termos, pede deferimento."

test("preserva pedido conclusivo literal e página mesmo após saturar as primeiras ocorrências", () => {
  const closingRequest = "A requerente pede a restituição da quantia cobrada pela encomenda devolvida."
  const text = [...earlyRequests, ...body, "DOS PEDIDOS", closingRequest, formalClosure].join("\n")
  const requests = briefPage(text, 17).filter(item => item.kind === "request")

  assert.ok(requests.length <= 3)
  assert.ok(requests.every(({ quote, page }) => page === 17 && text.includes(quote)))
  assert.ok(requests.some(({ quote }) => quote === closingRequest))
  assert.ok(requests.every(({ quote }) => quote !== formalClosure))
})

test("mantém os pedidos anteriores quando o fecho da página longa contém apenas cortesia", () => {
  const text = [...earlyRequests, ...body, formalClosure].join("\n")
  const requests = briefPage(text, 17).filter(item => item.kind === "request")
  assert.deepEqual(requests, earlyRequests.map(quote => ({ kind: "request", quote, page: 17 })))
})
