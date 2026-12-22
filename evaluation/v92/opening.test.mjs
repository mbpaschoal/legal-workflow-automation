import assert from "node:assert/strict"
import test from "node:test"
import {documentProfile} from "../../ui/documentProfile.ts"

test("a heading without a verb needs an address and an opposing side",()=>{
  const start="A parte vem perante Vossa Excelência, por sua advogada,\n"
  const title="AÇÃO DECLARATÓRIA DE INEXISTÊNCIA DE DÉBITO"
  const end=" em face da financeira fictícia."
  assert.equal(documentProfile(start+title+end,[]).type,"initial")
  for(const text of [title+end,start+title,start+"relatar o processo,\n"+title+end,start+"não propor a presente\n"+title+end])
    assert.equal(documentProfile(text,[]).type,"unknown")
})

test("hypothetical, future, third-party and negated acts stay unclassified",()=>{
  for(const start of ["Se a cobrança persistir, a parte vem","A parte não vem","A parte vem manifestar a intenção de futuramente","Conforme a carta, outra pessoa vem"])
    assert.equal(documentProfile(start+" propor ação revisional.",[]).type,"unknown")
})

test("ambiguous suggestions stay out of the supplemental review",async()=>{
  const {briefPage,repeatedCurrency}=await import("../../ui/brief.ts")
  for(const tail of [" ou R$ 1.250,00."," (quinhentos reais).","9"])
    assert.equal(repeatedCurrency(briefPage("Valor da causa: R$ R$ 950,00"+tail,1)),null)
  for(const line of ["Não requer a concessão de liminar.","Indefiro o pedido de tutela antecipada.","O pedido de liminar anterior foi negado."])
    assert.ok(!briefPage(line,1).some(e=>e.kind==="reliefReview"))
})

test("a broken declaration retains the source and a separate candidate",async()=>{
  const {briefPage,amountForReview}=await import("../../ui/brief.ts")
  const source="Dá-se\nà causa o valor de R$ 720,80, para fins fiscais."
  const items=briefPage("DO VALOR DA CAUSA\nIV - "+source,3)
  assert.equal(amountForReview(items),72080)
  assert.ok(items.some(x=>x.quote===source && x.page===3))
  assert.equal(amountForReview(briefPage(source+"\nValor da causa R$ 20,00",1)),null)
  assert.equal(amountForReview(briefPage(source+" ou R$ 900,00",1)),null)
})

test("checks the closing remedy and amount written in full across a long filing",async()=>{
  const {addBriefPage,briefPage,amountForReview}=await import("../../ui/brief.ts")
  assert.equal(documentProfile("A parte vem propor a presente,\nAÇÃO REVISIONAL de contrato.",[]).type,"initial")
  const items=[]
  for(let i=1;i<=5;i++) addBriefPage(items,"Requer prova.",i)
  const label="Dá-se a causa o valor de R$ 2.105,20 (dois mil, cento e cinco reais e vinte centavos)."
  addBriefPage(items,"A condenação da ré no cumprimento da obrigação.\nRequer a oitiva.\nRequer justiça gratuita.\n"+label,6)
  assert.ok(items.some(e=>e.page===6 && e.quote.startsWith("A condenação")))
  assert.equal(amountForReview(items),210520)
  assert.equal(amountForReview(briefPage(label.replace("vinte","dez"),6)),null)
})

test("preserves the unit before thousands in a compound number",async()=>{
  const {briefPage,amountForReview}=await import("../../ui/brief.ts")
  const line="Dá-se à causa o valor de R$ 31.202,05 (trinta e um mil, duzentos e dois reais e cinco centavos)."
  assert.equal(amountForReview(briefPage(line,1)),3120205)
  assert.equal(amountForReview(briefPage(line.replace(" e um mil"," mil"),1)),null)
})

test("separates the filing act and the scope of negation",async()=>{
  const {briefPage}=await import("../../ui/brief.ts")
  assert.equal(documentProfile("A parte vem apresentar manifestação aos autos. Em data anterior, a vizinha resolveu propor ação revisional.",[]).type,"unknown")
  assert.equal(documentProfile("A autora vem à presença de Vossa Excelência para propor ação de indenização.",[]).type,"initial")
  assert.ok(briefPage("Como a parte ré não regularizou o cadastro, a parte autora requer tutela antecipatória.",1).some(x=>x.kind==="reliefReview"))
})

test("does not suggest money when the next line qualifies the amount, or relief after nunca",async()=>{
  const {briefPage,amountForReview}=await import("../../ui/brief.ts")
  for(const line of ["Dá-se\nà causa o valor de R$ 720,80\nou R$ 900,00.","Valor da causa: R$ R$ 950,00\n(quinhentos reais)."])
    assert.equal(amountForReview(briefPage(line,1)),null)
  assert.equal(amountForReview(briefPage("Valor da causa: R$ R$ 950,00\nPede deferimento.",1)),95000)
  assert.ok(!briefPage("A parte nunca requer a concessão de liminar.",1).some(e=>e.kind==="reliefReview"))
})
