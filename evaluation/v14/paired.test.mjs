import test from 'node:test'
import assert from 'node:assert/strict'
import {paired, summary} from './paired.mjs'
const cases=[{id:'A',text:'Tutela 1. Fornecer a ficha.',urgent:true,cents:null},
  {id:'B',text:'Pedidos de mérito\n1. Reembolsar R$ 3,21.',urgent:false,cents:321}]
test('counterbalanced, same fields, manual arm has no measured human time',()=>{
  const rows=paired(cases)
  assert.deepEqual(rows.map(r=>r.order[0]),['manual','assisted'])
  assert.equal(rows[1].manual.elapsedMs,null)
  assert.equal(summary(rows).decision,'HUMAN REVIEW')
})
test('a critical miss prevents a favorable decision despite time savings',()=>{
  const result=summary(paired(cases,text=>text.startsWith('Tutela')?[]:[{kind:'urgent'}]))
  assert.equal(result.decision,'HOLD')
  assert.deepEqual(result.assisted,{cases:2,missed:1,falseAlert:1,amountError:1,rework:2,analystMinutes:24,reviewMinutes:8})
})
test('reject missing, invalid and duplicated controls',()=>{
  for(const sample of [[],cases.slice(0,1),[cases[0],cases[0]],[cases[0],{...cases[1],cents:NaN}]])
    assert.throws(()=>paired(sample))
})
