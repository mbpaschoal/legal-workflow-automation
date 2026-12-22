import test from "node:test"
import assert from "node:assert/strict"
import { extract } from "./evidence.ts"

test("a cited request, negation and judicial ruling are not a current request", () => {
  for (const line of ["Precedente: requer a tutela.", "Não requer tutela.", "Defiro a tutela."]) {
    assert.equal(extract([line]).priority, 2)
  }
})

test("retain page numbers, quotes and urgent status despite amount conflict", () => {
  const pages = ["Valor da causa: R$ 8.000,00.", "Requer a concessão de\ntutela de urgência.", "Dá-se à causa o valor de R$ 9.000,00."]
  const result = extract(pages)
  assert.equal(result.priority, 1)
  assert.equal(result.conflict, true)
  assert.equal(result.cents, null)
  assert.deepEqual(result.evidence.map(f => f.page), [1,2,3])
  assert.deepEqual(result.evidence.map(f => f.quote), pages)
})

test("repeated values agree and zero is not missing", () => {
  assert.equal(extract(["Valor da causa R$ 0,00"]).cents, 0)
  const amount = "Valor da causa:\nR$ 1.234,56."
  assert.equal(extract([amount, amount]).cents, 123456)
})

test("blank pages and empty text require review", () => {
  assert.deepEqual(extract([" "]).unreadable, [1])
  const result = extract(["Valor da causa R$ 100.", ""])
  assert.deepEqual(result.unreadable, [2])
  assert.equal(result.cents, null)
})

test("do not guess which amount belongs to the claim", () => {
  assert.equal(extract(["Valor da causa R$ 10 e danos R$ 20."]).cents, null)
  assert.equal(extract(["Danos morais de R$ 10."]).cents, null)
})

test("a supporting citation is distinct from a quoted request", () => {
  assert.equal(extract(["Com fundamento na jurisprudência dominante, pede tutela."]).priority, 1)
  assert.equal(extract(["Jurisprudência citada: postula tutela."]).priority, 2)
  assert.equal(extract(["Em outro processo, requer, de imediato, tutela."]).priority, 2)
})

test("interpolated phrases and additional request verbs can span lines", () => {
  for (const text of ["Requer, em caráter provisório, a tutela.", "Postula a concessão de\ntutela."]) {
    assert.equal(extract([text]).priority, 1)
  }
  assert.equal(extract(["Não postula tutela."]).priority, 2)
})

test("opposing relief differs from seeking relief to remove a restriction", () => {
  for (const text of ["Pede a revogação da tutela.", "Requer que se afaste a tutela anterior."]) {
    assert.equal(extract([text]).priority, 2)
  }
  assert.equal(extract(["Requer tutela para que se afaste o bloqueio."]).priority, 1)
})

test("plural requests and urgent injunctions retain their actual page", () => {
  const result = extract(["Promotoria de Justiça de Tutela Coletiva", "Requerem os autores:\na concessão de tutela provisória."])
  assert.deepEqual(result.evidence.map(e=>[e.page,e.kind]),[[2,"request"]])
  assert.equal(extract(["Requerem, liminarmente e sem ouvir o réu, o bloqueio."]).priority,1)
  assert.equal(extract(["Ação coletiva com pedido de medida liminar."]).priority,1)
  assert.equal(extract(["A lei permite medida liminar."]).priority,2)
  assert.equal(extract(["Não requerem tutela."]).priority,2)
})

test("amount spans legal references and line breaks within a page only", () => {
  const line = "Dá-se a esta causa, nos termos do art. 291,\no valor de R$ 1.987,32."
  assert.equal(extract([line]).cents,198732)
  assert.equal(extract(["Dá-se à causa, nos termos do art. 291,", "R$ 920,00"]).cents,null)
  assert.equal(extract(["Valor da causa a apurar. Multa de R$ 200."]).cents,null)
  assert.equal(extract(["Valor da causa: multa de R$ 200."]).cents,null)
})

test("limited evidence or conflict requires a manual check", () => {
  assert.equal(extract(["Valor da causa: R$ 1."]).needsReview,true)
  assert.equal(extract(["Requer tutela.", "Valor da causa: R$ 1."]).needsReview,false)
  assert.equal(extract(["Requer tutela.", "Valor da causa: R$ 1.","Valor da causa: R$ 2."]).needsReview,true)
})

test("a fee basis does not override the claim on another page", () => {
  for (const fee of ["Honorários de 15% sobre o valor da causa.", "Sobre o valor da causa, devidos ao fundo.",
    "Honorários de 20% (vinte porcento) do valor da causa, estes a serem recolhidos ao fundo.",
    "Multa de R$ 250,00 calculada sobre o valor da causa."]) {
    const result = extract([fee, "Dá-se à causa o valor de R$ 8.220,14."])
    assert.equal(result.cents,822014)
    assert.deepEqual(result.evidence.map(e => e.page),[2])
    assert.equal(extract([fee]).cents,null)
  }
})

test("reversed attribution and shortened formulas survive wrapping", () => {
  for (const declaration of ["À causa se atribui o valor de", "Dá-se à presente", "Atribui-se à presente ação",
    "À presente causa atribui-se", "Dá-se à presente o valor de"]) {
    const result = extract(["VALOR DA CAUSA.\n"+declaration+(declaration.endsWith("presente") ? "\no valor de " : "\n")+"R$ 920,12."])
    assert.equal(result.cents,92012)
  }
})

test("ignore explicit ancillary sums but abstain on competition or incomplete amounts", () => {
  for(const label of ["multa diária","honorários","indenização","danos materiais"]) {
    assert.equal(extract(["Valor da causa: R$ 120,00, mais "+label+" de R$ 50,00."]).cents,12000)
    assert.equal(extract(["Valor da causa a apurar, "+label+" de R$ 50,00."]).cents,null)
  }
  assert.equal(extract(["Valor da causa: R$ 5,00 ou R$ 6,00."]).cents,null)
  assert.equal(extract(["Dá-se à presente o valor de R$ 700.","À causa se atribui R$ 900."]).conflict,true)
  assert.equal(extract(["Valor da causa a apurar.","Valor da causa: R$ 700."]).cents,null)
})

test("unresolved or malformed claim text never inherits a different amount", () => {
  for (const line of ["Valor da causa: R$ 1,2 e multa de R$ 200.",
    "Valor da causa superior a R$ 300.", "Valor da causa: R$ 50,00 ou indenização de R$ 600."]) {
    assert.equal(extract([line]).cents,null)
  }
})

test("written amounts validate the digits without guessing between them", () => {
  for (const amount of ["R$ 50.000,00 (cinqüenta mil reais)", "R$ 80.000,00 (oitenta mil reais)", "R$ 1.000.000,00 (hum milhão de reais)",
      "R$ 214,51 (duzentos e catorze reais e cinquenta e um centavos)"]) {
    assert.notEqual(extract(["Valor da causa: "+amount]).cents,null)
  }
  for (const amount of ["R$ 8.000,00 (oitenta mil reais)", "R$ 12.000,00\n(vinte mil reais)",
      "R$ 14.000,00 (quarenta\nmil reais)", "R$ 15,50 (quinze reais e cinco centavos)"]) {
    const result = extract(["Requer tutela.", "Valor da causa: "+amount])
    assert.equal(result.cents,null)
    assert.equal(result.needsReview,true)
    assert.equal(result.evidence.at(-1).check,"wording")
  }
})

test("recognize injunctions in compound headings and numbered requests", () => {
  assert.equal(extract(["Ação de obrigação de fazer c/c pedido de tutela provisória."]).priority,1)
  assert.equal(extract(["3 – A determinação liminar para que se cumpra o contrato."]).priority,1)
  assert.equal(extract(["A ementa citada menciona a determinação liminar."]).priority,2)
})

test("do not accept a valid prefix of a corrupted amount", () => {
  for (const value of ["4.O50,00","12.0X0,00","700,5O","3 200,00","4. 300,00","4?000,00","90O","30 mil","25 .000,00"]) {
    const result = extract(["Pede tutela. Valor da causa R$ "+value])
    assert.equal(result.cents,null,value)
    assert.equal(result.needsReview,true)
  }
})

test("a revision retains the earlier evidence but blocks automatic acceptance", () => {
  const first = "Valor da causa R$ 300,00."
  const result = extract([first,"Retificação: valor correto da causa R$ 900,00."])
  assert.equal(result.cents,null)
  assert.equal(result.evidence[0].quote,first)
  assert.equal(result.evidence[1].kind,"uncertain")
})

test("cross-page checks preserve independent references", () => {
  const pages=["Valor da causa R$ 3.500,00","(trinta e cinco mil reais)."]
  const result=extract(pages)
  assert.equal(result.cents,null)
  assert.deepEqual(result.evidence.map(f=>f.quote),pages)
  assert.equal(result.evidence[1].check,"wording")
  assert.equal(extract([pages[0],"(três mil e quinhentos reais)."]).cents,350000)
  assert.equal(extract(["Valor da causa:","R$ 125,10"]).cents,12510)
  assert.equal(extract(["Valor da causa a apurar.", "R$ 10,00"]).cents,null)
})

test("request fragments stay on their own pages and respect negation", () => {
  const pages = ["Solicita a concessão de","tutela antecipada."]
  const result=extract(pages)
  assert.equal(result.priority,1)
  assert.deepEqual(result.evidence.map(f=>f.quote),pages)
  assert.equal(extract(["Não requer a concessão de",pages[1]]).priority,2)
  assert.equal(extract(["Nao requer a concessão de",pages[1]]).priority,2)
  assert.equal(extract(["Nao requer liminar."]).priority,2)
  assert.equal(extract(["Pede liminar? Não."]).priority,2)
  assert.equal(extract(["Não pede multa, mas requer liminar."]).priority,1)
})

test("distinguish an operative request from reported and withdrawn requests", () => {
  assert.equal(extract(["2) Deferimento, desde logo, de antecipação\ndos efeitos da tutela jurisdicional."]).priority,1)
  assert.equal(extract(["A parte informou que o autor requer liminar em outra ação."]).priority,2)
  assert.equal(extract(["Requer liminar. Retira-se o pedido anterior."]).priority,2)
  assert.equal(extract(["Requer liminar. Desiste da indenização."]).priority,1)
})

test("OCR repairs never replace the quotation", () => {
  for (const line of ["Requer a tute1a.","Pede limi-\nnar.","Solicita a l i m i n a r."]) {
    const result = extract([line])
    assert.equal(result.priority,1)
    assert.equal(result.evidence[0].quote,line)
  }
})

test("an anticipation caption is distinct from a past or opposed request", () => {
  for (const caption of ["(Com pedido de antecipação dos efeitos da tutela)", "IV - DO PEDIDO DE ANTECIPAÇÃO DA TUTELA"]) {
    assert.equal(extract([caption]).priority, 1)
    for (const prefix of ["Em outra ação: ", "Precedente: ", "Não concorda com ", "Relata ação anterior "]) {
      assert.equal(extract([prefix + caption]).priority, 2)
    }
  }
  assert.equal(extract(["(Com pedido de antecipação dos efeitos da tutela)\nRetira-se o pedido anterior."]).priority,2)
})

test("a section title or procedural explanation is not a second price", () => {
  const amount = "Dá à causa o valor R$ 75.000,00 (setenta e cinco mil reais)."
  assert.equal(extract(["IV-VALOR DA CAUSA:\n"+amount]).cents,7500000)
  assert.equal(extract(["Para identificação do valor da causa, trata-se de direitos de valor inestimável.\nPortanto, para\nfins fiscais, "+amount]).cents,7500000)
  assert.equal(extract([amount, "Valor da causa: R$ 100,00."]).cents,null)
  assert.equal(extract([amount, ""]).cents,null)
  assert.equal(extract(["Dá à causa o valor R$ 1.000,00 (dois mil reais)."]).cents,null)
})

test("a numeric cover field requires a matching currency declaration", () => {
  const cover = "Valor da Causa : 2.500,00\nParte fictícia, art. 1º"
  assert.equal(extract([cover]).cents,null)
  assert.equal(extract([cover,"Dá-se à causa o valor de R$ 2.500,00."]).cents,250000)
  assert.equal(extract([cover,"Dá-se à causa o valor de R$ 2.501,00."]).cents,null)
})

test("hyphenated declarations keep the line break in their evidence", () => {
  const text = "Para fins fiscais, dá-\nse à causa o valor de R$32.000,00."
  const r = extract([text])
  assert.equal(r.cents,3200000)
  assert.equal(r.evidence[0].quote,text)
  assert.equal(extract(["Dá-\nse à causa o valor R$32.000,00 (três mil reais)."]).cents,null)
  assert.equal(extract(["Dá-se à causa o valor fiscal de R$.2.000.000,00 (dois mil reais)."]).cents,null)
})

test("a judicial abbreviation preserves the full operative request on its page", () => {
  const request = "Requer que esse r. Juízo determine, em liminar, a entrega do equipamento."
  const result = extract(["A parte descreve a entrega do equipamento.", request])
  assert.equal(result.priority, 1)
  assert.deepEqual(result.evidence.filter(fact => fact.kind === "request"), [
    { page: 2, quote: request, kind: "request" }
  ])
})

test("a lettered request for anticipation is recognized after a long legal introduction", () => {
  const introduction = "Diante dos elementos apresentados, com fundamento nos arts. 294, 297 e 300, " +
    "e consideradas as circunstâncias descritas nas páginas anteriores, de acordo com a documentação " +
    "indicada na exposição dos fatos e as informações complementares apresentadas no início da petição, " +
    "requer-se respeitosamente a apreciação dos pedidos a seguir:"
  const request = "a) a concessão da antecipação da tutela para entrega do equipamento."
  const result = extract([introduction + "\n" + request])
  assert.equal(result.priority, 1)
  assert.ok(result.evidence.some(fact => fact.kind === "request" && fact.page === 1 && fact.quote.includes(request)))
})

test("quoted and negated judicial formulas do not create an urgent request", () => {
  for (const text of [
    "Precedente citado: Requer que esse r. Juízo determine, em liminar, a entrega do equipamento.",
    "Não requer que esse r. Juízo determine, em liminar, a entrega do equipamento.",
    "a) não requer a concessão da antecipação da tutela para entrega do equipamento."
  ]) {
    const result = extract([text])
    assert.equal(result.priority, 2, text)
    assert.equal(result.evidence.some(fact => fact.kind === "request"), false, text)
  }
})

test("currency punctuation recognizes the declared amount and preserves the quotation", () => {
  const amount = "Valor da causa: R$: 1.000,00 (um mil reais)."
  const result = extract(["Pede tutela.", amount])
  assert.equal(result.cents, 100000)
  assert.equal(result.needsReview, false)
  assert.deepEqual(result.evidence.filter(fact => fact.kind === "amount"), [
    { page: 2, quote: amount, kind: "amount", cents: 100000 }
  ])
})

test("currency punctuation cannot hide a conflict between two declarations", () => {
  const result = extract([
    "Pede tutela.",
    "Dá-se à causa o valor de R$ 2.000,00.",
    "Valor da causa: R$: 1.000,00 (um mil reais)."
  ])
  assert.equal(result.conflict, true)
  assert.equal(result.cents, null)
  assert.equal(result.needsReview, true)
})

test("currency punctuation still rejects corrupted digits and inconsistent wording", () => {
  const corrupt = extract(["Pede tutela.", "Valor da causa: R$: 1.0O0,00 (um mil reais)."])
  assert.equal(corrupt.cents, null)
  assert.equal(corrupt.needsReview, true)
  assert.equal(corrupt.evidence.at(-1).kind, "uncertain")

  const mismatch = extract(["Pede tutela.", "Valor da causa: R$: 1.000,00 (dois mil reais)."])
  assert.equal(mismatch.cents, null)
  assert.equal(mismatch.needsReview, true)
  assert.equal(mismatch.evidence.at(-1).check, "wording")
})

const anticipationList = "Requer-se a apreciação dos pedidos a seguir:\na) A concessão da antecipação da tutela."

test("a preceding sentence does not negate the separate operative request", () => {
  const result = extract(["Não há prova. " + anticipationList])
  assert.equal(result.priority, 1)
  assert.deepEqual(result.evidence, [{ page: 1, quote: anticipationList, kind: "request" }])
})

test("a request list preserves the individual evidence for competing declarations", () => {
  const first = "Valor da causa: R$ 100,00."
  const second = "Valor da causa: R$ 200,00."
  const result = extract([[first, second, anticipationList].join(" ")])
  assert.equal(result.priority, 1)
  assert.equal(result.conflict, true)
  assert.equal(result.cents, null)
  assert.equal(result.needsReview, true)
  assert.deepEqual(result.evidence, [
    { page: 1, quote: first, kind: "amount", cents: 10000 },
    { page: 1, quote: second, kind: "amount", cents: 20000 },
    { page: 1, quote: anticipationList, kind: "request" }
  ])
})

test("a request for service does not turn the defense's next sentence into urgent relief", () => {
  const defense = "A defesa contesta os seguintes pontos: a) a concessão da tutela."
  const result = extract(["Requer o MP, com fundamento na lei, a intimação. " + defense])
  assert.equal(result.priority, 2)
  assert.deepEqual(result.evidence, [{ page: 1, quote: defense, kind: "mention", speaker:"defense", stance:"opposition" }])
})

test("urgent anticipation can wrap across lines within the same page", () => {
  const request = "Requer a\nantecipação da tutela."
  const result = extract([request])
  assert.equal(result.priority, 1)
  assert.deepEqual(result.evidence, [{ page: 1, quote: request, kind: "request" }])
})

test("asking the court to reject an injunction does not seek urgent relief", () => {
  const opposition = "Requer que esse r. Juízo rejeite a liminar."
  const result = extract([opposition])
  assert.equal(result.priority, 2)
  assert.deepEqual(result.evidence, [{ page: 1, quote: opposition, kind: "mention" }])
})

for (const opposition of [
  "Requer que seja indeferida a tutela.",
  "Requer seja negada a liminar.",
  "Requer o não deferimento da liminar.",
  "A defesa se opõe ao pedido de tutela."
]) {
  test(`opposition is not a current request: ${opposition}`, () => {
    const result = extract([opposition])
    assert.equal(result.priority, 2)
    assert.deepEqual(result.evidence.filter(fact => fact.kind === "request"), [])
  })
}

test("a procedural history describes an earlier case without requesting relief", () => {
  const result = extract([
    "A parte descreve a tramitação do processo anterior.",
    "HISTÓRICO PROCESSUAL\nTrata-se de ação civil pública, com pedido de tutela de urgência."
  ])
  assert.equal(result.priority, 2)
  assert.deepEqual(result.evidence.filter(fact => fact.kind === "request"), [])
})

test("a wrapped cited syllabus does not become an operative request", () => {
  const citation = "Nesse sentido, a jurisprudência:\nAGRAVO DE INSTRUMENTO. AÇÃO CIVIL PÚBLICA COM PEDIDO DE\nLIMINAR."
  const result = extract(["A parte revisa o entendimento do tribunal.", citation])
  assert.equal(result.priority, 2)
  assert.deepEqual(result.evidence.filter(fact => fact.kind === "request"), [])
})

test("later negation and a new list item preserve affirmative requests on their pages", () => {
  const first = "a) Requer a concessão da tutela de urgência, sem ouvir a parte contrária."
  const next = "c) Requer liminar para preservar os documentos."
  const result = extract([
    first + "\nb) Não requer outra liminar.",
    next
  ])
  assert.equal(result.priority, 1)
  assert.deepEqual(result.evidence.filter(fact => fact.kind === "request"), [
    { page: 1, quote: first, kind: "request" },
    { page: 2, quote: next, kind: "request" }
  ])
})

test("an isolated opinion favoring temporary relief is not a party request", () => {
  const result = extract(["PARECER\nOpina pelo deferimento da medida cautelar."])
  assert.equal(result.priority, 2)
  assert.deepEqual(result.evidence.filter(fact => fact.kind === "request"), [])
})

test("a line break within the digits requires a manual amount check", () => {
  const result = extract(["Pede tutela. Valor da causa: R$: 1\n000,00 (mil reais)."])
  assert.equal(result.priority, 1)
  assert.equal(result.cents, null)
  assert.equal(result.needsReview, true)
})

test("a dash before divergent wording still requires a manual amount check", () => {
  const result = extract(["Pede tutela. Valor da causa: R$: 1.000,00 - (dois mil reais)"])
  assert.equal(result.priority, 1)
  assert.equal(result.cents, null)
  assert.equal(result.needsReview, true)
})

test("a list never consumes separate declarations or a completed request", () => {
  const first = "Valor da causa: R$ 100,00"
  const second = "Valor da causa: R$ 200,00"
  const result = extract([[first, second, anticipationList].join("\n")])
  assert.equal(result.conflict, true)
  assert.deepEqual(result.evidence.map(f=>f.quote),[first,second,anticipationList])
  assert.equal(extract(["Requer o MP, com fundamento na lei, a intimação; A defesa contesta os seguintes pontos: a) a concessão da tutela."]).priority,2)
  assert.equal(extract(["Requer a concessão\nda antecipação da tutela."]).priority,1)
})

test("a dash or decimal fragment after a line break cannot conceal uncertainty", () => {
  for (const tail of ["1.000,00\n- (dois mil reais).", "1.000\n,50 (mil reais e cinquenta centavos)"]) {
    const r=extract(["Pede tutela. Valor da causa: R$: "+tail])
    assert.equal(r.cents,null)
    assert.equal(r.needsReview,true)
  }
  assert.equal(extract(["Valor da causa: R$: 1.000,00", "– (dois mil reais)."]).cents,null)
  assert.equal(extract(["Valor da causa: R$: 1.000,00\n– (mil reais)."]).cents,100000)
})

test("a refusal after the remedy and a prior refusal before a new request differ", () => {
  assert.equal(extract(["Requer que a tutela seja indeferida."]).priority, 2)
  assert.equal(extract(["Indeferida a tutela antes, requer nova liminar."]).priority, 1)
  assert.equal(extract(["Requer que seja revogada a liminar."]).priority, 2)
  assert.equal(extract(["Requer liminar para que o banco não cobre a parcela."]).priority, 1)
})

test("a precautionary opinion is preserved for human review with its actual page", () => {
  for (const text of ["Opina pelo deferimento da medida cautelar.", "Pede o indeferimento do pedido cautelar."]) {
    const result = extract(["Relatório.",text])
    assert.equal(result.needsReview,true)
    assert.deepEqual(result.evidence,[{page:2,kind:"mention",quote:text,...(text.startsWith("Opina") ? {speaker:"opinion",stance:"reported"} : {})}])
  }
})

test("appellate relief needs an affirmative lead on its own page", () => {
  const item = "b) A concessão do efeito suspensivo ativo como tutela recursal."
  const lead = "A recorrente requer:\na) o conhecimento do recurso;"
  assert.equal(extract([lead+"\n"+item]).priority,1)
  assert.equal(extract([lead,item]).priority,2)
  assert.equal(extract(["A recorrente não requer:\na) o conhecimento do recurso;\n"+item]).priority,2)
})

test("refusal scope follows the object and stops before the next item", () => {
  assert.equal(extract(["Requer, em razão da cobertura negada, tutela de urgência."]).priority,1)
  assert.equal(extract(["Requer que a tutela provisória seja indeferida."]).priority,2)
  assert.equal(extract(["Requer que a tutela provisória de urgência seja negada."]).priority,2)
  const item = "b) A concessão do efeito suspensivo ativo como tutela recursal."
  assert.equal(extract(["A recorrente requer: a) a não aplicação da multa; "+item]).priority,1)
  assert.equal(extract(["A recorrente não requer: a) a aplicação da multa; "+item]).priority,2)
})

test("a change of speaker preserves both original clauses, including an indirect refusal", () => {
  const text = "O autor requer tutela, mas a ré pede sua revogação."
  const result = extract([text])
  assert.equal(result.priority,2)
  assert.deepEqual(result.evidence.map(f=>[f.speaker,f.stance,f.quote]),[
    ["author","reported","O autor requer tutela,"],["defense","opposition","mas a ré pede sua revogação."]
  ])
})

test("a counterclaim triggers a priority flag and mandatory review even with a valid amount", () => {
  const text = "A defesa relata que o autor pede liminar, mas a ré requer medida cautelar em nome próprio."
  const r = extract(["CONTESTAÇÃO\nValor da causa: R$ 500,00.",text])
  assert.deepEqual([r.priority,r.cents,r.needsReview,r.confidence],[1,50000,true,"limited"])
  assert.deepEqual(r.evidence.slice(1).map(f=>[f.page,f.speaker,f.stance]),[[2,"author","reported"],[2,"defense","own"]])
  for (const f of r.evidence.slice(1)) assert.ok(text.includes(f.quote))
})

test("the speaker can be cited by the other party in either direction", () => {
  for (const [quote,speaker] of [["O autor informa que a defesa pede liminar.","defense"],
    ["A defesa relata que o autor requer tutela.","author"]]) {
    assert.deepEqual(extract([quote]).evidence,[{page:1,quote,speaker,stance:"reported",kind:"mention"}])
  }
  assert.equal(extract(["A autora requer tutela."]).evidence[0].speaker,"author")
})

test("defenses keep uncertainty visible and separate advice from affirmative relief", () => {
  const r = extract(["CONTESTAÇÃO\nRequer tutela.\nOpina pelo deferimento da medida cautelar.",
    "Subsidiariamente, a reconvinte requer liminar para preservar os documentos."])
  assert.deepEqual(r.evidence.map(f=>[f.speaker,f.stance]),[
    ["unknown","unclear"],["opinion","reported"],["defense","own"]
  ])
  assert.equal(extract(["CONTESTAÇÃO\nA defesa requer a manutenção da decisão que indeferiu a tutela."]).priority,2)
})

test("a caption can wrap on the same page, but a generic reference is not urgent relief", () => {
  const caption = "Com pedido de tutela de urgência"
  const r = extract(["Contestação e reconvenção\n"+caption])
  assert.deepEqual(r.evidence,[{page:1,quote:caption,kind:"request",speaker:"defense",stance:"own"}])
  assert.equal(extract(["CONTESTAÇÃO\nAssociações postulam a tutela jurisdicional em nome próprio."]).priority,2)
  assert.equal(extract(["O deferimento da medida liminar em reconvenção."]).priority,1)
  assert.equal(extract(["Foi negado o deferimento da medida liminar em reconvenção."]).priority,2)
})

test("opposition applies to the remedy, not the contract or a later request", () => {
  const defense = text => extract(["CONTESTAÇÃO\n"+text])
  assert.equal(defense("A defesa requer liminar para impedir a revogação do contrato.").priority,1)
  const r = defense("A defesa requer o indeferimento da tutela e pede liminar própria.")
  assert.deepEqual(r.evidence.map(f=>[f.speaker,f.stance]),[["defense","opposition"],["defense","own"]])
  assert.equal(r.priority,1)
  assert.equal(defense("A ré requer a tutela de urgência pleiteada pelo autor seja indeferida.").priority,2)
})
