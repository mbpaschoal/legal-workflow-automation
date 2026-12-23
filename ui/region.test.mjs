import test from "node:test"
import assert from "node:assert/strict"
import { cropBox, enlarge, regionSize } from "./region.ts"

const valid={x:20,y:30,width:10,height:2}
test("crop coordinates use the visible orientation and round outwards",()=>{
  assert.deepEqual(cropBox(800,1200,valid),{x:160,y:360,width:80,height:24})
  assert.deepEqual(cropBox(1200,800,valid),{x:240,y:240,width:120,height:16})
  assert.deepEqual(cropBox(501,501,{x:99,y:99,width:1,height:1}),{x:495,y:495,width:6,height:6})
})
test("reject invalid areas and combined expansion including white border",()=>{
  for(const bad of [{x:-1},{y:101},{x:95},{width:0},{height:.1},{height:NaN},{width:Infinity}])
    assert.throws(()=>cropBox(800,1200,{...valid,...bad}))
  assert.throws(()=>cropBox(2500,2001,valid))
  assert.throws(()=>regionSize(977,977))
  assert.throws(()=>regionSize(2,30))
  assert.equal(regionSize(976,976).width,1000)
  assert.equal(regionSize(400,400).scale,2)
  assert.equal(regionSize(220,22).scale,3)
})
test("margin stays white, selected edge is retained, input unchanged",()=>{
  const ImageData=class {
    constructor(width,height){this.width=width;this.height=height;this.data=new Uint8ClampedArray(width*height*4)}
  }
  const original=globalThis.ImageData
  try {
    globalThis.ImageData=ImageData
    const input=new ImageData(4,4)
    input.data.fill(128)
    const result=enlarge(input)
    assert.equal(result.width,36)
    assert.equal(result.data[0],255)
    assert.equal(result.data[4*(12*36+11)],255)
    assert.equal(result.data[4*(12*36+12)],128)
    assert.equal(result.data.at(-1),255)
    assert.ok(input.data.every(v=>v===128))
    assert.throws(()=>enlarge({width:30,height:20,data:[]}))
  } finally {if(original) globalThis.ImageData=original; else delete globalThis.ImageData}
})

import { suppressRule } from "./region.ts"
test("preserve short stamps and a second line below a rule",()=>{
  function make(width, lower=false){
    const data=new Uint8ClampedArray(width*40*4).fill(255)
    for(const [y,n] of [[16,40],[32,width],[37,lower?50:0]])
      data.fill(0,y*width*4,(y*width+n)*4)
    return {width,height:40,data}
  }
  for(const img of [make(170),make(300,true)]){
    const copy=img.data.slice()
    assert.equal(suppressRule(img),false)
    assert.deepEqual(img.data,copy)
  }
  const line=make(300)
  assert.equal(suppressRule(line),true)
  assert.equal(line.data[32*300*4],255)
  assert.equal(line.data[16*300*4],0)
})
