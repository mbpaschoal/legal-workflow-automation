import test from "node:test"
import assert from "node:assert/strict"
import {workflow} from "./workflow.ts"
for(const [type,role,task] of [["initial","defendant","answer"],["defense","plaintiff","reply"],["appeal","appellee","response"]]){
  test(type+" requires the appropriate perspective",()=>{
    assert.equal(workflow({type,role,origin:"other"}),task)
    for(const origin of ["own","court","unknown"]) assert.equal(workflow({type,role,origin}),"check")
    for(const other of ["plaintiff","defendant","appellant","appellee","unknown"].filter(x=>x!==role))
      assert.equal(workflow({type,role:other,origin:"other"}),"check")
  })
}
test("rulings and missing documents do not initiate a response",()=>{
  for(const type of ["decision","judgment"]) assert.equal(workflow({type,origin:"court"}),"ruling")
  for(const type of ["unknown","notice"]) assert.equal(workflow({type,role:"defendant",origin:"other"}),"check")
})
