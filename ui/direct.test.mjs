import test from 'node:test'
import assert from 'node:assert/strict'
import {requests} from './requests.ts'
const phrase = 'Requer a concessão de tutela de urgência.'
const expected = [{kind:'urgent',quote:phrase,page:7}]
test('paired literal request keeps page without heading',()=>{
 assert.deepEqual(requests('Dos pedidos\n'+phrase,7),expected)
 assert.deepEqual(requests(phrase,7),[{...expected[0],needsContext:true}])
 assert.deepEqual(requests(phrase,7,undefined,false),[])
})
for(const text of ['Não requer tutela de urgência.', 'Requer a revogação da liminar.',
 'Em outro processo, requer tutela de urgência.', 'Indefiro a liminar.',
 '“Requer tutela de urgência.”','Decisão\nRelatório.\n'+phrase,
 'Requer tutela de urgência caso haja cobrança.', 'Requer liminar subsidiariamente.',
 'A parte relata que a autora requer tutela de urgência.', 'Requer tutela de urgência já deferida.']){
 test(text,()=>assert.ok(!requests(text,4).some(x=>x.kind==='urgent')))
}

for(const lead of ['A seguir a reprodução literal.','O autor reproduz os termos da inicial anterior.',
  'Inteiro teor do acórdão','“Trecho do pedido original.']){
  test('retain context across line breaks: '+lead,()=>{
    assert.ok(!requests(lead+'\n'+phrase+'\n”',7).some(f=>f.kind==='urgent'))
    assert.ok(!requests(lead+'\n'+phrase,7).some(f=>f.kind==='urgent'))
  })
}
test('future condition is not an active request',()=>{
  assert.ok(!requests('Requer tutela de urgência, quando houver novo débito.',5).some(f=>f.kind==='urgent'))
})
test('a certificate and an illustration are not direct requests',()=>{
  for(const text of ['Certifico que a parte formulou o pedido abaixo.\n'+phrase,
    'Requer tutela de urgência hipotética para exemplificar a tese.']){
    assert.ok(!requests(text,7).some(f=>f.kind==='urgent'))
  }
})
test('denial of a contract differs from denial of relief',()=>{
  assert.ok(requests('Pede tutela de urgência para suspender a cobrança não contratada.',3).some(f=>f.kind==='urgent'))
  assert.ok(!requests('Pede tutela de urgência não concedida.',3).some(f=>f.kind==='urgent'))
})
test('third-party use of a card does not identify the speaker',()=>{
  assert.ok(requests('Requer tutela de urgência para bloquear cartão usado por terceiro.',3).some(f=>f.kind==='urgent'))
  assert.ok(!requests('Requer tutela de urgência conforme pedido de terceiro.',3).some(f=>f.kind==='urgent'))
})
test('future triggers and another speaker require abstention',()=>{
  for (const text of ['Requer tutela de urgência para suspender os descontos assim que houver nova cobrança.',
    'Em síntese, eis o que a parte sustentou.\n'+phrase,
    'Requer medida liminar conforme for determinado no futuro.']){
    assert.ok(!requests(text,4).some(f=>f.kind==='urgent'))
  }
})
test('suggestions cannot replace a numbered request, deadline or amount',()=>{
  for (const [text,kind] of [
    ['Tutela 1. Requer tutela de urgência até 9h de 03/02/2027.','urgent'],
    ['Liminar: Requer a concessão de tutela de urgência.','urgent'],
    ['Pedido 1. Requer tutela de urgência.','merit'],
    ['Requer tutela de urgência para pagamento de R$ 20,00.','other']]){
    const confirmed=requests(text,1).filter(f=>!f.needsContext)
    assert.equal(confirmed[0].kind,kind)
    assert.deepEqual(confirmed,requests(text,1,undefined,false))
    if (text.startsWith('Tutela')) assert.equal(confirmed[0].when,'2027-02-03T09:00')
    if (kind==='other') assert.equal(confirmed[0].cents,2000)
  }
})
