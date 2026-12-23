import test from 'node:test'
import assert from 'node:assert/strict'
import {setup,step,metrics,consistent,canDecide,record,calculate,defaults} from './pilot.ts'
for(const client of ['bank','firm'])for(const fault of ['before','after','none']){
 test(client+' '+fault+' never expands a silent or duplicated urgent case',()=>{
  const entry={...setup(client),fault}
  const started=step(entry,'start')
  assert.equal(metrics(started).records,fault==='before'?2:3)
  assert.equal(metrics(started).pending,fault==='none'?0:1)
  assert.equal(step(started,'correct'),started)
  const sent=step(started,'retry')
  const lawyer={...sent,role:'lawyer',reason:'source'}
  assert.equal(canDecide(lawyer,'expand'),false)
  assert.equal(step(lawyer,'retry'),lawyer)
  const checked=step(lawyer,'correct')
  assert.ok(consistent(checked))
  assert.equal(canDecide(checked,'expand'),true)
  for(const records of [checked.records.slice(1),[checked.records[0],...checked.records.slice(0,2)],
      checked.records.map(x=>({...x,page:9})),checked.records.map(x=>({...x,source:'?'}))])
    assert.equal(canDecide({...checked,records},'expand'),false)
  const accepted=step(checked,'expand')
  assert.equal(record(accepted).economics.net,client==='bank'?560:40)
  assert.equal(record({...accepted,role:'analyst'}),null)
  assert.equal(record({...accepted,inputs:{...entry.inputs,adoption:'0'}}),null)
  const replay=step({...accepted,role:'analyst'},'retry')
  assert.deepEqual(replay.records,accepted.records)
  assert.equal(replay.decision,null)
 })
}
test('limits, opportunity cost and zero denominators',()=>{
 const b=defaults('bank')
 for(const v of ['','-10','2.1','1e2','Infinity','10001'])
   assert.equal(calculate({...b,volume:v}).economics,undefined)
 assert.equal(calculate({...b,minutes:'16'}).economics.net,-10240)
 assert.equal(calculate({...b,initial:'0',monthly:'0'}).economics.roi,null)
 assert.equal(calculate({...b,adoption:'0'}).economics.breakEven,null)
})

test('a half-cent at break-even cannot unlock expansion',()=>{
 for(const [volume,initial] of [['801','4'],['401','2']]){
  const inputs={volume,adoption:'1',conversion:'5',minutes:'11',initial,monthly:'0'}
  const e=calculate(inputs).economics
  assert.deepEqual([e.benefit,e.net,e.roi],[+initial,0,0])
  const received=step({...setup(),fault:'none',inputs},'start')
  const reviewed=step({...received,role:'lawyer',reason:'source'},'correct')
  assert.equal(canDecide(reviewed,'expand'),false)
 }
})
