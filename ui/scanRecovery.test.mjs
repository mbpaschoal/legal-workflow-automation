import assert from "node:assert/strict"
import test from "node:test"
import { missingLawHeading, recoverLawHeading } from "./ocrChecks.ts"
import { onlyScannerMark } from "./scanPages.ts"

const heading = "LEI Nº 81/98"
const damagedHeading = "LEI Nº B1/98"
const clauses = [
  "Em 28/10/1998, abre-se crédito de R$ 51.480,00.",
  "A alíquota de 8% não será aplicada antes de 27 de outubro de 1998.",
  "O Executivo registra R$ 350,00 para serviços municipais.",
]
const first = [heading, ...clauses].join("\n")
const comparison = [damagedHeading, ...clauses].join("\n")

test("OCR fica disponível para a marca isolada do scanner", () => {
  for (const text of ["Scanned by CamScanner", " scanned  BY\nCamScanner \n", "\tScanned by\r\nCamScanner"]) {
    assert.equal(onlyScannerMark(text), true, JSON.stringify(text))
  }
})

test("texto nativo significativo não é tratado como marca isolada", () => {
  for (const text of ["", "CamScanner", "Scanned by CamScanner 2", "Scanned by CamScanner\nLEI Nº 81/98",
    "Vol. 2 — Scanned by CamScanner", "12345", " ".repeat(96) + "Scanned by CamScanner"]) {
    assert.equal(onlyScannerMark(text), false, JSON.stringify(text))
  }
})

test("cabeçalho único próximo do início aciona releitura quando o número se perde", () => {
  assert.equal(missingLawHeading(first, comparison), true)
  assert.equal(missingLawHeading("MUNICÍPIO FICTÍCIO\n\n" + first, comparison), true)
  assert.equal(missingLawHeading(first.replace("81/98", "81/1998"), comparison), true)
})

test("cabeçalho presente, citação em prosa, referências múltiplas e páginas longas dispensam releitura", () => {
  for (const [original, alternate] of [
    [first, first],
    [first, first.replace("81/98", "82/98")],
    [first, ""],
    [first + "x".repeat(3201), comparison],
    [first, comparison + "x".repeat(3201)],
    ["x".repeat(321) + "\n" + first, comparison],
    ["Conforme a " + first, comparison],
    ["Lei nº 81/98 autoriza crédito suplementar.\n" + clauses.join("\n"), comparison],
    [first + "\nLEI Nº 49/97", comparison],
    [first + "\nLEI Nº ilegível", comparison],
  ]) {
    assert.equal(missingLawHeading(original, alternate), false, JSON.stringify(original.slice(0, 60)))
    assert.equal(recoverLawHeading(original, alternate, () => assert.fail("releitura indevida")), alternate)
  }
})

test("confirma o cabeçalho com uma única releitura integral", () => {
  let calls = 0
  const candidate = first + "\nSegue o ato integral."
  const actual = recoverLawHeading(first, comparison, () => {
    calls++
    return candidate
  })
  assert.equal(calls, 1)
  assert.equal(actual, candidate)
})

test("releitura preserva o comparativo em falha, truncamento ou cabeçalho inconclusivo", () => {
  for (const candidate of ["", heading, first + "x".repeat(3201), comparison, first.replace("81/98", "82/98"),
    first + "\nLEI Nº 49/97"]) {
    let calls = 0
    const actual = recoverLawHeading(first, comparison, () => {
      calls++
      return candidate
    })
    assert.equal(calls, 1)
    assert.equal(actual, comparison, JSON.stringify(candidate.slice(0, 65)))
  }
  assert.equal(recoverLawHeading(first, comparison, () => { throw new Error("engine stopped") }), comparison)
})

test("releitura de cabeçalho não muda campos protegidos", async (suite) => {
  const alteredFields = [
    ["data numérica", "28/10/1998", "29/10/1998"],
    ["data duplicada", "28/10/1998", "28/10/1998 e 28/10/1998"],
    ["valor em reais", "R$ 51.480,00", "R$ 51.460,00"],
    ["valor duplicado", "R$ 51.480,00", "R$ 51.480,00 e R$ 51.480,00"],
    ["cifrão perdido", "R$ 350,00", "RS 350,00"],
    ["sinal externo Unicode", "R$ 350,00", "–R$ 350,00"],
    ["sinal separado por espaço inseparável", "R$ 350,00", "+\u00a0R$ 350,00"],
    ["menos antes do cifrão", "R$ 350,00", "-R$ 350,00"],
    ["menos depois do cifrão", "R$ 350,00", "R$ -350,00"],
    ["negação omitida", "não será aplicada", "será aplicada"],
    ["frase negativa alterada", "não será aplicada", "não será cobrada"],
    ["acentuação da negação alterada", "não será aplicada", "nao será aplicada"],
  ]
  for (const [field, original, replacement] of alteredFields) {
    await suite.test(field, () => {
      const candidate = first.replace(original, replacement)
      assert.equal(recoverLawHeading(first, comparison, () => candidate), comparison)
    })
  }
})

test("releitura de cabeçalho não muda datas por extenso", () => {
  const text = first + "\nPublicação em 26 de outubro de 1998."
  const alternate = text.replace(heading, damagedHeading)
  const candidate = text.replace("26 de outubro de 1998", "29 de outubro de 1998")
  assert.equal(recoverLawHeading(text, alternate, () => candidate), alternate)
})

test("releitura de cabeçalho não muda percentuais em frases afirmativas", () => {
  const text = first + "\nIncide alíquota de 7% sobre a base."
  const alternate = text.replace(heading, damagedHeading)
  const candidate = text.replace("alíquota de 7%", "alíquota de 9%")
  assert.equal(recoverLawHeading(text, alternate, () => candidate), alternate)
})

import { reviewWarnings } from "./ocrChecks.ts"

test("identical readings can still disagree with adjacent round wording",()=>{
  const raw="R$ 22.003,00 (vinte e dois\nmil reais)"
  const page="Exemplo\r\n"+raw
  assert.deepEqual(reviewWarnings(page,page),[{pass:1,line:2,kind:"amount",raw}])
  const hundreds="R$ 3.590,00 (três mil e quinhentos reais)"
  assert.equal(reviewWarnings(hundreds,null)[0].raw,hundreds)
})

test("round-ending cue stays within the adjacent pair",()=>{
  for(const raw of ["R$ 22.000,00 (vinte e dois mil reais)", "R$ 3.500,00 (três mil e quinhentos reais)",
    "R$ 12.001,00 (doze mil e um reais)", "R$ 12.001,00 (doze mil", "R$ 12.001,00\nTotal (mil reais)",
    "R$ 12.001,00 (20% de mil reais)", "R$ 2.000,00 (dois mil reais) e R$ 1.100,00 (mil e cem reais)"])
    assert.deepEqual(reviewWarnings(raw,raw),[])
})

test("unexpected cents next to round wording remain literal",()=>{
  const s="R$ 22.000,09 (vinte e dois mil reais)"
  assert.deepEqual(reviewWarnings(s,s),[{pass:1,line:1,kind:"amount",raw:s}])
  const full="R$ 22.000,09 (vinte e dois mil reais e nove centavos)"
  assert.deepEqual(reviewWarnings(full,full),[])
})

for(const [a,b] of [["28-10-1998","29-10-1998"],["28.10.1998","29.10.1998"],
  ["1998-10-28","1998-10-29"],["- 8%","+ 8%"],["sem efeito","com efeito"],["nenhuma ressalva","uma ressalva"]]){
  test("recusa alteração ao confirmar cabeçalho: "+a,()=>{
    const initial=heading+"\nVigência "+a, other=damagedHeading+"\nVigência "+a
    assert.equal(recoverLawHeading(initial,other,()=>heading+"\nVigência "+b),other)
  })
}
