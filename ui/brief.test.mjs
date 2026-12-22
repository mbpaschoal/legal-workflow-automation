import assert from "node:assert/strict"
import test from "node:test"
import { briefPage } from "./brief.ts"

test("keeps original lines and page provenance for each topic", () => {
  const lines = [
    ["party", "Apelante: Cooperativa Fictícia"],
    ["party", "Ré: Associação Exemplo"],
    ["claim", "A parte autora alega   que houve uma cobrança indevida."],
    ["material", "Danos materiais: despesas de reparação."],
    ["moral", "Nega a ocorrência de dano moral."],
    ["proof", "O laudo pericial está no anexo."],
    ["argument", "Na preliminar, impugna a legitimidade."],
    ["request", "Pede a reforma da sentença."],
    ["ruling", "Julgo improcedente a ação."],
  ]
  const text = lines.map(([, quote]) => `   ${quote}  `).join("\r\n")
  assert.deepEqual(briefPage(text, 7), lines.map(([kind, quote]) => ({ kind, quote, page: 7 })))
})

test("overlapping topics keep the original qualifications and do not become rulings", () => {
  const quote = "Em caráter subsidiário, requer tutela de urgência e indenização por danos morais."
  assert.deepEqual(briefPage(`${quote}\n${quote}\nA sentença será examinada.`, 2), [
    { kind: "reliefReview", quote, page: 2 },
    { kind: "moral", quote, page: 2 },
    { kind: "request", quote, page: 2 },
  ])
})

test("ignores empty text, headings alone and invalid page numbers", () => {
  for (const text of ["", " \n \r\t", "SENTENÇA\nAPELAÇÃO\nAutor:  \nDos fatos\nDos pedidos:"]) {
    assert.deepEqual(briefPage(text, 1), [])
  }
  for (const page of [0, -1, NaN, Infinity, 1.5]) {
    assert.deepEqual(briefPage("A parte pede reforma.", page), [])
  }
})

test("finds the contested contract, referenced statement and bank appeal excerpts", () => {
  const claim = "A autora não reconhece a contratação do empréstimo consignado."
  const proof = "O extrato registra 17 descontos de R$ 500,00 no benefício."
  assert.deepEqual(briefPage(`Dos fatos\n${claim}\n${proof}`, 1), [
    { kind: "claim", quote: claim, page: 1 },
    { kind: "proof", quote: proof, page: 1 },
  ])

  const party = "Apelante: banco réu."
  assert.deepEqual(briefPage(`APELAÇÃO\nInterposição\n${party}`, 1), [
    { kind: "party", quote: party, page: 1 },
  ])

  const argument = "O apelante defende que a via eletrônica comprova a contratação."
  const material = "O apelante contesta a condenação material de R$ 8.500,00."
  const moral = "O apelante contesta a condenação moral de R$ 5.000,00."
  const request = "O apelante pede a reforma da sentença."
  assert.deepEqual(briefPage(`Razões e pedidos ao tribunal\n${argument}\n${material}\n${moral}\n${request}`, 2), [
    { kind: "argument", quote: argument, page: 2 },
    { kind: "material", quote: material, page: 2 },
    { kind: "argument", quote: material, page: 2 },
    { kind: "moral", quote: moral, page: 2 },
    { kind: "argument", quote: moral, page: 2 },
    { kind: "request", quote: request, page: 2 },
  ])
})

test("bounds repeated topics, large pages and literal snippets", () => {
  const repeated = Array.from({ length: 12 }, (_, i) => `Pede a reforma da sentença na seção ${i}.`).join("\n")
  assert.equal(briefPage(repeated, 1).length, 3)
  assert.deepEqual(briefPage("x".repeat(64_001), 1), [])
  const text = "🟦".repeat(7000) + " prova documental " + "🟦".repeat(7000)
  const [item] = briefPage(text, 1)
  assert.equal(item.kind, "proof")
  assert.ok(item.quote.length <= 220)
  assert.match(item.quote, /prova documental/)
  assert.ok(text.includes(item.quote))
  assert.doesNotMatch(item.quote, /[\uD800-\uDFFF]/u)
})

test("preserves two early and two closing request cues without a courtesy closing", async ()=>{
  const {addBriefPage}=await import("./brief.ts")
  const excerpts=[]
  for(let n=1;n<=50;n++) addBriefPage(excerpts,"A parte requer a medida "+n,n)
  addBriefPage(excerpts,"Pugna pela improcedência.\nPede deferimento.",51)
  addBriefPage(excerpts,"Requer o provimento do presente recurso.",52)
  assert.deepEqual(excerpts.map(x=>x.page),[1,2,51,52])
  assert.ok(excerpts.every(x=>x.kind==="request"))
})

test("repeated currency is a separate suggestion with the unmodified source", async ()=>{
  const {repeatedCurrency}=await import("./brief.ts")
  const line="Dá-se à causa, o valor na ordem de R$ R$ 8.205,42."
  const items=briefPage(line,4)
  assert.deepEqual(items,[{kind:"valueReview",quote:line,page:4}])
  assert.equal(repeatedCurrency(items),820542)
  for(const extra of ["Valor da causa R$ R$ 90,000","Valor da causa R$ R$ ****","Valor da causa R$ 50,00","Multa R$ R$ 50,00"])
    assert.equal(repeatedCurrency(briefPage(extra,4)),null)
  assert.equal(repeatedCurrency([...items,...items]),null)
})

test("review map keeps a wrapped amount and distinguishes relief from a historical reference",()=>{
  const wrapped="Dá-se a causa o\r\nvalor de R$ 4.000,00"
  assert.ok(briefPage(wrapped,2).some(x=>x.kind==="valueReview" && x.quote===wrapped))
  assert.ok(briefPage("O deferimento da medida (tutela antecipatória).",3).some(x=>x.kind==="reliefReview"))
  assert.ok(!briefPage("Mesmo depois da liminar anterior.",4).some(x=>x.kind==="reliefReview"))
})

test("checks punctuation, extra digits and conflicting labels before suggesting a value",async()=>{
  const {repeatedCurrency}=await import("./brief.ts")
  const prefix="Dá-se à causa o valor de R$ R$ 300,00"
  assert.equal(repeatedCurrency(briefPage(prefix+", para fins fiscais.",1)),30000)
  assert.equal(repeatedCurrency(briefPage(prefix+"9",1)),null)
})
