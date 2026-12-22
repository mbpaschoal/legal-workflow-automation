import test from "node:test"
import assert from "node:assert/strict"
import { reviewStats } from "./reviewStats.ts"
import { caseKey } from "./history.ts"

const a={id:1,priority:1}, b={id:2,priority:2}, out={id:3,priority:null}
const event=(item,action)=>({key:caseKey(item),action})
test("no eligible cases is not zero percent",()=>{
  assert.equal(reviewStats([out],[]).percent,null)
  assert.equal(reviewStats([a],[]).percent,0)
})
test("loaded queue excludes previous browser cases and counts unique keys",()=>{
  const events=[event(a,"approved"),event(b,"forwarded")]
  const stats=reviewStats([a,a,out],events)
  assert.deepEqual(stats,{total:1,reviewed:1,pending:0,approved:1,forwarded:0,percent:100,
    active:2,events:2,distinct:2,undone:0})
})
test("undo then refer reconciles against current state",()=>{
  const entries=[event(a,"approved"),event(a,"undone")]
  assert.equal(reviewStats([a,b],entries).pending,2)
  const stats=reviewStats([a,b],[...entries,event(a,"forwarded")])
  assert.equal(stats.percent,50)
  assert.equal(stats.undone,1)
  assert.equal(stats.approved,0)
  assert.equal(stats.forwarded,1)
  assert.equal(stats.active,1)
})
