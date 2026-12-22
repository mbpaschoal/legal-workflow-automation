import test from "node:test"
import assert from "node:assert/strict"
import { reconcile, latest, append, caseKey, parseLog, persist, storageKey } from "./history.ts"

const key = caseKey({id:3})
const event = {key, action:"approved", at:"2026-12-22T12:00:00.000Z", original:null, cents:900000}
const undo = {...event,action:"undone", cents:null}
test("correction, undo and referral preserve all prior evidence", () => {
  const before = Object.freeze([event])
  const reopened = append(before,undo)
  assert.equal(latest(reopened,key),null)
  const next = append(reopened,{...undo,action:"forwarded"})
  assert.equal(latest(next,key).action,"forwarded")
  assert.deepEqual(parseLog(JSON.stringify(next)),next)
  assert.equal(before.length,1)
  assert.equal(next[0].original,null)
  assert.equal(next[0].cents,900000)
})
test("PDF identity ignores session order and filename", () => {
  const pdf = {id:3, source:{sha256:"a".repeat(64),name:"a.pdf"}}
  assert.equal(caseKey(pdf),caseKey({id:7,source:{...pdf.source,name:"b.pdf"}}))
  assert.notEqual(caseKey(pdf),key)
  assert.notEqual(caseKey(pdf),caseKey({id:3,source:{sha256:"b".repeat(64)}}))
})
test("bad amounts, malformed history and impossible transitions are rejected", () => {
  for(const row of [undo,{...event,cents:-1},{...event,cents:null},{...event,at:"bad"},{...event,action:"unknown"}])
    assert.throws(()=>parseLog(JSON.stringify([row])))
  assert.throws(()=>parseLog("["))
  assert.throws(()=>parseLog(JSON.stringify([event,event])))
  assert.deepEqual(parseLog(null),[])
})
test("zero is a valid correction and unrelated reviews stay separate", () => {
  const rows = [event,{...event,key:caseKey({id:1}),cents:0}]
  assert.equal(latest(rows,key).cents,900000)
  assert.equal(latest(rows,caseKey({id:1})).cents,0)
})
test("a stale tab cannot restore records deleted elsewhere", () => {
  const raw = JSON.stringify([event])
  Object.defineProperty(globalThis,"localStorage",{configurable:true,value:{
    getItem(k){ assert.equal(k,storageKey); return null }
  }})
  try {
    assert.equal(persist({raw,entries:[event],error:""},[event,undo]).error,"conflict")
  } finally { delete globalThis.localStorage }
})

test("legacy PDF decisions remain readable but cannot approve a changed extraction", () => {
  const digest = "a".repeat(64)
  const legacy = {...event,key:"pdf:"+digest}
  const entries = parseLog(JSON.stringify([legacy]))
  assert.equal(latest(entries,legacy.key).cents,900000)
  assert.equal(latest(entries,caseKey({id:3,source:{sha256:digest}})),null)
})

test("v2 entries survive upgrades without carrying forward an amount", () => {
  const digest = "b".repeat(64)
  const key = "pdf:v2:"+digest
  const log = parseLog(JSON.stringify([{...event,key}]))
  assert.equal(latest(log,key).cents,900000)
  assert.equal(latest(log,caseKey({id:4,source:{sha256:digest}})),null)
})

test("restore saved decisions without dropping unsent edits or other cases", () => {
  const other = {...event,key:"sample:1:2"}
  assert.deepEqual(reconcile([other],key,[event]),[other,event])
  assert.deepEqual(reconcile([event,undo],key,[event]),[event,undo])
  assert.deepEqual(reconcile([event],key,[event,undo]),[event,undo])
  assert.throws(()=>reconcile([event],key,[{...event,cents:1}]))
  assert.throws(()=>reconcile([],key,[other]))
})

test("v8.2 keeps previous reader approvals separate for the same PDF", () => {
  const sha256 = "c".repeat(64)
  const legacy = [3, 4, 5, 6, 6.1, 6.2, 6.3, 8.1].map(version => ({...event, key:`pdf:v${version}:${sha256}`}))
  const entries = parseLog(JSON.stringify(legacy))
  for (const row of legacy) assert.equal(latest(entries,row.key).action,"approved")
  const current = caseKey({id:4,source:{sha256}})
  assert.equal(current,`pdf:v8.2:${sha256}`)
  assert.equal(latest(entries,current),null)
  assert.throws(()=>reconcile(entries,current,[legacy.at(-1)]))
  const updated = reconcile(entries,current,[{...event,key:current,cents:100}])
  assert.deepEqual(parseLog(JSON.stringify(updated)),updated)
  assert.equal(latest(updated,current).cents,100)
  assert.equal(latest(updated,legacy.at(-1).key).cents,900000)
  for (const version of ["v6x1", "v8x1", "v8x2", "v8.3"]) {
    assert.throws(()=>parseLog(JSON.stringify([{...event,key:`pdf:${version}:${sha256}`}])))
  }
})
