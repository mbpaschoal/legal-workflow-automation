import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import test from "node:test"
import {checkReadings,recoverReading} from "./ocrChecks.ts"

test("calendário civil brasileiro com linhas físicas e anos bissextos", () => {
  const lines = ["1/2/2026", "29/02/2000", "31/02/2026", "29/02/1900", "00/01/2026", "02/13/2026", "01/01/0000", "O1/01/2026"]
  const text = lines.map(date => `Data de emissão (${date}).`).join("\r\n")
  assert.deepEqual(checkReadings(text, null), lines.slice(2).map((raw, index) => ({
    pass: 1, line: index + 3, kind: "date", raw
  })))
})

test("moeda preserva sinais e distingue centavos, agrupamento, OCR e pontuação", () => {
  const text = "(R$ 10,00), R$ 0,05. R$ -1.234.567,89; R$: +12,99; R$\u00a01.234,00!\n" +
    "R$ 12,0O; R$\u00a01,234.90; R$ 100.000; R$ 1.2,00; R$ 10,005.\n" +
    "Processo 0000001-23.2026.8.26.0100; código R$ 0000001-23.2026.8.26.0100.\n" +
    "R$ é a moeda. Competência 12/2026."
  assert.deepEqual(checkReadings(text, null), ["R$ 12,0O", "R$\u00a01,234.90", "R$ 100.000", "R$ 1.2,00", "R$ 10,005"].map(raw => ({
    pass: 1, line: 2, kind: "amount", raw
  })))
})

test("os três erros concordantes do OCR v6.7 continuam visíveis em ambas as leituras", () => {
  const fixtures = JSON.parse(readFileSync(new URL("../evaluation/ocr67/blind.json", import.meta.url), "utf8"))
  const examples = [["01-low.pdf", 7, "R$ 7,618,05"], ["07-low.pdf", 6, "R$ 710,328,61"], ["10-low.pdf", 7, "R$ 7,618,05"]]
  for (const [file, line, raw] of examples) {
    const {first, second} = fixtures.results[file]
    assert.deepEqual(checkReadings(first, second), [
      {pass: 1, line, kind: "amount", raw}, {pass: 2, line, kind: "amount", raw}
    ], file)
  }
})

test("compara valores válidos em linhas com contexto único, inclusive após mudança de ordem", () => {
  const first = "Data da Intimação: 29/02/2024\nValor da causa: R$ 2.400,00\nValor das custas: R$ 2.500,01"
  const second = "VALOR DAS CUSTAS: R$ 2500,01\n\nData da intimacao: 28/02/2024\nValor da causa: R$ 2400,01"
  assert.deepEqual(checkReadings(first, second), [
    {pass: 2, line: 3, kind: "dateMismatch", raw: "28/02/2024"},
    {pass: 2, line: 4, kind: "amountMismatch", raw: "R$ 2400,01"}
  ])
})

test("evita comparação com âncora duplicada, incerta, ausente ou sem conteúdo verbal", () => {
  const first = "Parcela R$ 10,00\nParcela R$ 20,00\nData do protocolo 1/2/2026\nR$ 900,00\nValor de honorários R$ 200,00"
  const second = "Parcela R$ 30,00\nData do protocolo 01/02/2026\nR$ 700,00\nValor da multa R$ 500,00\nAssinatura 23/12/2026"
  assert.deepEqual(checkReadings(first, second), [])
  assert.deepEqual(checkReadings("Data prevista 01/02/2026", "Data prevista 31/02/2026"), [
    {pass: 2, line: 1, kind: "date", raw: "31/02/2026"}
  ])
  assert.deepEqual(checkReadings("Valor \u0000\u0002 e custas R$ 1,00", "Valor R$ 2,00 e custas \u0000\u0002"), [])
})

test("sinaliza inserção e perda de não em contexto textual estável", () => {
  const first = "O juízo NÃO concedeu a tutela.\nA sentença autorizou a juntada."
  const second = "O juizo concedeu a tutela.\nA sentença nao autorizou a juntada."
  assert.deepEqual(checkReadings(first, second), [
    {pass: 2, line: 1, kind: "polarity", raw: "O juizo concedeu a tutela."},
    {pass: 2, line: 2, kind: "polarity", raw: "A sentença nao autorizou a juntada."}
  ])
  assert.deepEqual(checkReadings("O juízo deferiu o pedido.", "O juízo não recebeu o pedido."), [])
  assert.deepEqual(checkReadings("O juízo não só deferiu o pedido.", "O juízo só deferiu o pedido."), [])
})

test("respeita o orçamento de entrada, quantidade e tamanho de evidência", () => {
  const belowLimit = "📄".repeat(31_999) + "é"
  assert.equal(belowLimit.length, 63_999)
  assert.deepEqual(checkReadings(belowLimit, belowLimit + "\u00a0"), [])
  assert.throws(() => checkReadings(belowLimit + "📄", null), RangeError)
  assert.throws(() => checkReadings("Data 30/02/2026", belowLimit + "📄"), RangeError)

  const malformed = "R$ " + "0".repeat(63_995) + ",0"
  assert.equal(malformed.length, 64_000)
  assert.deepEqual(checkReadings(malformed, null), [
    {pass: 1, line: 1, kind: "amount", raw: malformed.slice(0, 96)}
  ])
  const warnings = checkReadings("Valor R$ 1,0O\n".repeat(900), null)
  assert.equal(warnings.length, 100)
  assert.equal(warnings.at(-1).line, 100)

  const start = "O juízo concedeu tutela ".padEnd(95, "x")
  assert.deepEqual(checkReadings(`Não ${start}📄`, `${start}📄`), [
    {pass: 2, line: 1, kind: "polarity", raw: start}
  ])
})

test("flags a monetary difference despite a damaged label, without guessing the amount",()=>{
  const first="Valor registrado: R$ 3.450,67"
  const second="Fator registrado: R$ 34580,67"
  assert.deepEqual(checkReadings(first,second),[
    {kind:"amountMismatch",pass:2,line:1,raw:"R$ 34580,67"}
  ])
  assert.deepEqual(checkReadings(first,"Fator registrado: R$ 3450,67"),[])
  assert.deepEqual(checkReadings(first,"Saldo transferido: R$ 34580,67"),[])
  assert.deepEqual(checkReadings(first+"\nOutras custas: R$ 99,00",second),[])
})


const dated="Data 28/02/2023"
const intact=dated+"\nR$ 3.071,00"
const malformed=dated+"\nR$ 3,071,00"

test("one complete retry, including a missing line and a compact date",()=>{
  for(const input of [dated,malformed,intact.replace("R$","RS"),intact.replaceAll("/",""),"R$ 3.071,00"]) {
    let calls=0
    const output=recoverReading(input,input,strong=>{
      calls++
      assert.equal(strong,input===dated)
      return intact
    })
    assert.equal(calls,1)
    assert.equal(output,intact)
  }
})

test("skip complete, unrelated, multi-field and long input",()=>{
  let calls=0
  for(const s of [intact,"sem campos",dated+"\n"+dated,dated.padEnd(1601),""]) {
    assert.equal(recoverReading(s,s,()=>{calls++;return intact}),s)
  }
  assert.equal(calls,0)
})

test("preserve comparison on conflict, duplicates, invalid dates, polarity or failure",()=>{
  for(const text of [intact.replace("071","072"),intact.replace("28","27"),intact.replace("28","31"),
    intact+"\nR$ 1,00",intact+"\na\na",intact+" não",intact.padEnd(64001),""]) {
    assert.equal(recoverReading(malformed,malformed,()=>text),malformed)
  }
  assert.equal(recoverReading(malformed,malformed,()=>{throw Error()}),malformed)
  assert.equal(recoverReading(dated,dated,()=>intact.replace("R$", "-R$")),dated)
  const compact="Data 27022023 R$ 3.071,00"
  assert.equal(recoverReading(compact,compact,()=>intact),compact)
  assert.equal(recoverReading(intact.replace("071","072"),dated,()=>intact),dated)
})

test("a missing negative requires corroboration of the complete original line",()=>{
  const line="A oficina não recebeu a peça."
  const a=malformed+"\n"+line
  const b=intact+"\nA oficina nãc recebeu a peça."
  const verified=intact+"\n"+line
  assert.equal(recoverReading(a,b,()=>verified),verified)
  for(const c of [verified.replace("peça","caixa"),verified.replace("071","072"),b,verified+"\nnão"])
    assert.equal(recoverReading(a,b,()=>c),b)
})

test("negation retry is single and rejects changes to other protected fields",()=>{
  const line="A loja não autorizou a entrega."
  const first=malformed+"\n"+line
  const second=intact+"\nA loja autorizou a entrega."
  const good=intact+"\n"+line
  for(const candidate of [good,good+"\n"+line,good+"\nOutra cláusula não aceita.",
    good+"\nR$ 0,01",good.replace("071","072"),good.replace("28/","27/"),
    good.replace("loja","parte"),good+"\n03/07/2025"]) {
    let calls=0
    const actual=recoverReading(first,second,()=>{calls++;return candidate})
    assert.equal(calls,1)
    assert.equal(actual,candidate===good?good:second)
  }
})
