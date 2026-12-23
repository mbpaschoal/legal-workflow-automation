import test from 'node:test'
import assert from 'node:assert/strict'
import {requests} from './requests.ts'

test('preserva evidência literal e vincula o valor ao pedido numerado', () => {
  const text = [
    'PETIÇÃO INICIAL | 12/01/2027',
    'Pedidos de mérito',
    '1. Restabelecer o cadastro.',
    '2. Entregar a cópia da ficha',
    'de atendimento do mês.',
    '3. Reembolsar a taxa no valor de R$ 1.204,15.',
    'Página 1 de 8',
  ].join('\n')
  const result = requests(text, 1)
  assert.deepEqual(result.map(({kind, cents}) => [kind, cents]), [
    ['merit', undefined], ['merit', undefined], ['merit', 120415],
  ])
  assert.equal(result[1].quote, '2. Entregar a cópia da ficha\nde atendimento do mês.')
  assert.ok(result.every(({page, quote}) => page === 1 && text.includes(quote)))
})

test('ordena horários expressos e mantém alternativa fora da urgência ativa', () => {
  const text = [
    'Tutelas de urgência',
    'Tutela 1. Preservar os comprovantes até 02/03/2028 às 18h30.',
    'Tutela 2. Entregar uma cópia até às 08:20 do dia 01/03/2028.',
    'Tutela 3. Somente se o canal falhar, fornecer cópia em outro formato até 7h de 01/03/2028.',
    'Tutela 4. Suspender o descarte em até duas horas.',
    'Tutela 5. Preservar a mídia até 14h de 30/02/2028.',
    'Tutela 6. Preservar a fotografia de 01/03/2028 às 12h.',
    'Tutela 7. Copiar os registros antes da troca programada para as 7h de 01/03/2028.',
  ].join('\n')
  const matches = requests(text, 8)
  assert.deepEqual(matches.map(({kind, when}) => [kind, when]), [
    ['urgent', '2028-03-01T07:00'],
    ['urgent', '2028-03-01T08:20'],
    ['urgent', '2028-03-02T18:30'],
    ['urgent', undefined],
    ['urgent', undefined],
    ['urgent', undefined],
    ['conditional', undefined],
  ])
  assert.match(matches.at(-1).quote, /Somente se/u)
})

test('uma negativa expressa e uma citação histórica não ativam pedidos', () => {
  const text = [
    'Tutelas de urgência',
    'Tutela 1. Não se requer a entrega do objeto até 13h de 22/01/2027.',
    'Tutela 2. Foi indeferida em despacho anterior.',
    'Tutela 3. Conforme o precedente, foi entregue a mídia em duas horas.',
    'Tutela 4. A parte requereu a preservação em petição anterior.',
    'Tutela 5. Requer o indeferimento da tutela de exibição.',
    'Precedente fictício | REF-CONTROLE-SINTÉTICO',
    'Tutela 6. Preservar todas as fichas até 18h de 02/01/2027.',
    'A referência cita reembolso de R$ 6.200,17.',
  ].join('\n')
  const result = requests(text, 4)
  assert.deepEqual(result.map(({kind, when, cents}) => [kind, when, cents]), [
    ['precedent', undefined, undefined], ['precedent', undefined, undefined],
  ])
  assert.match(result[1].quote, /6\.200,17/u)
})

test('retificação registra o novo valor sem usar data de protocolo para ordenar', () => {
  const text = [
    'RETIFICAÇÃO | 20/02/2027, 11h15',
    'A autora retifica o valor do reembolso.',
    'Onde consta R$ 200,00, leia-se R$ 125,00.',
    'Permanecem os demais pedidos.',
  ].join('\n')
  assert.deepEqual(requests(text, 6), [{
    kind: 'correction', page: 6, quote: 'Onde consta R$ 200,00, leia-se R$ 125,00.', cents: 12500,
  }])
  const replacement = 'Retifico a restituição para R$ 310,31, em substituição a R$ 500,00.'
  assert.deepEqual(requests('Retificação da parte | 22/03/2027\n' + replacement, 7), [{
    kind: 'correction', page: 7, quote: replacement, cents: 31031,
  }])
})

test('negativa administrativa, orçamento e falta de comprovante conservam fontes distintas', () => {
  const text = [
    'RESPOSTA ADMINISTRATIVA DA RÉ | 19/01/2027',
    'Negamos a entrega do relatório.',
    'Orçamento registrado: R$ 1.100,00.',
    'O expediente não contém comprovante de desembolso.',
    'Não negamos o recebimento da solicitação.',
    'A entrada da parte não foi recusada.',
  ].join('\n')
  assert.deepEqual(requests(text, 4), [
    {kind: 'denial', page: 4, quote: 'Negamos a entrega do relatório.'},
    {kind: 'other', page: 4, quote: 'Orçamento registrado: R$ 1.100,00.', cents: 110000},
    {kind: 'other', page: 4, quote: 'O expediente não contém comprovante de desembolso.'},
  ])
  assert.deepEqual(requests('DECISÃO ANTERIOR | 19/01/2027\nJuízo fictício: indefiro a remoção anterior.', 4)
    .map(({kind}) => kind), ['denial'])
  assert.deepEqual(requests('RESPOSTA DE TERCEIRO | 19/01/2027\nNão autorizamos a retirada do equipamento.', 4)
    .map(({kind}) => kind), ['denial'])
})

test('limites rejeitam página inválida e entradas acima do orçamento de texto', () => {
  assert.deepEqual(requests('', 5), [])
  assert.deepEqual(requests('Tutela 1. Entregar o original.', 0), [])
  assert.deepEqual(requests('Tutela 1. Entregar o original.\n' + 'x'.repeat(64_000), 2), [])
  assert.deepEqual(requests('R$ 1.234,00 '.repeat(4_500), 2), [])
})

test('hora explícita antes da data e controles de origem', () => {
  for (const [phrase, expected] of [
    ['às 16:25 em 03/04/2027', '2027-04-03T16:25'],
    ['às 12:05 de 02/05/2027', '2027-05-02T12:05'],
    ['às 24:05 de 02/05/2027', undefined],
    ['às 12:05 de 31/04/2027', undefined],
    ['de 01/03/2027 às 12:05', undefined],
  ]) assert.equal(requests('Tutela 1. Preservar a peça ' + phrase + '.', 2)[0].when, expected)
})

test('distinguishes past orders and reported speech from renewed relief', () => {
  for (const quote of [
    'A tutela foi indeferida em decisão anterior.',
    'A autora desistiu da tutela anterior até 9h de 03/02/2027.',
    'A ré requereu a entrega até 9h de 03/02/2027.',
    'A liminar foi negada. Agora requer o indeferimento da tutela.',
  ]) assert.deepEqual(requests('Tutela 1. ' + quote, 3), [])
  const text = 'Tutela 1. A ré requereu a entrega até 9h de 03/02/2027. Agora requer a suspensão até 14h de 05/02/2027.'
  assert.deepEqual(requests(text, 3), [{quote:text, page:3, kind:'urgent', when:'2027-02-05T14:00'}])
  let partial = false
  assert.deepEqual(requests('Tutela 1. ' + 'x'.repeat(2001), 3, ()=>{ partial=true }), [])
  assert.equal(partial,true)
})

test('a line break cannot turn conditional relief into an immediate request', () => {
  for (const prefix of ['', 'Tutelas de urgência\n']) {
    for (const space of [' ', '\n']) {
      const text = prefix + 'Tutela 1. Entregar os dados até 9h de 03/02/2027,' + space + 'somente se o réu não pagar.\nTutela 2. Preservar a cópia.'
      assert.deepEqual(requests(text, 1).map(x=>[x.kind, x.when]), [['urgent',undefined],['conditional',undefined]])
    }
  }
})

test('source pages distinguish a request, a cited decision and an apparent grant',()=>{
  const pages=['Dos pedidos\nRequer o deferimento de liminar.',
    'Precedente citado\nDefiro o bloqueio.',
    'Tutela 1. O juiz deferiu o bloqueio.',
    'Tutela 1. Defiro o bloqueio.']
  const findings=pages.flatMap((text,i)=>requests(text,i+1))
  assert.deepEqual(findings.map(x=>[x.kind,x.page]),[['urgent',1],['precedent',2],['ruling',3],['ruling',4]])
  assert.ok(findings.every(x=>pages[x.page-1].includes(x.quote)))
})

test('numbered headings preserve both a reported grant and a renewed request',()=>{
  for(const statement of ['Na decisão anterior, o juízo deferiu a liminar.',
    'A tutela foi concedida em decisão anterior.', 'Por decisão de ontem, o juiz concedeu a tutela.']){
    assert.deepEqual(requests('Tutela 1. '+statement, 1).map(x=>x.kind), ['ruling'])
  }
  const text='Dos pedidos\n1. O juízo deferiu a tutela. Agora requer a concessão de nova liminar.'
  const items=requests(text, 1)
  assert.deepEqual(items.map(x=>x.kind),['urgent','ruling'])
  assert.ok(items.every(x=>text.includes(x.quote)))
})
