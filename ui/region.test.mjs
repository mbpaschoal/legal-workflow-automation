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

import { dateConflict } from "./region.ts"
test("other scale remains inside the shared output budget",()=>{
  const original=globalThis.ImageData
  try {
    globalThis.ImageData=class {
      constructor(width,height){this.width=width;this.height=height;this.data=new Uint8ClampedArray(width*height*4)}
    }
    assert.equal(enlarge(new ImageData(10,20),true).width,44)
    assert.equal(enlarge(new ImageData(10,20),true,true).width,34)
    assert.throws(()=>enlarge(new ImageData(510,510),true,true))
    assert.throws(()=>enlarge(new ImageData(300,300),true))
    assert.throws(()=>enlarge(new ImageData(510,510),true))
  } finally {globalThis.ImageData=original}
})
test("review differing or missing dates without validating an agreed value",()=>{
  assert.ok(dateConflict(["01/04/24","01/08/24"]))
  assert.ok(dateConflict(["1º de março de 2024","1º de maio de 2024"]))
  assert.ok(dateConflict(["01.09.1920","sem data"]))
  assert.ok(dateConflict(["01-09-1920","01-09-1920","01-09-1920 01-09-1920"]))
  assert.equal(dateConflict(["01 / 09 / 1920","01/09/1920"]),false)
  assert.equal(dateConflict(["31/02/2025","31/02/2025"]),false)
  assert.equal(dateConflict(["R$ 1.500,00","R$ 1.500,90"]),false)
  assert.equal(dateConflict(["","03/09/2020"]),false)
})

import { widen } from "./region.ts"
test("widen only the horizontal interval and clamp to the visible page",()=>{
  assert.deepEqual(widen(valid),{...valid,x:19,width:12})
  assert.deepEqual(widen({...valid,x:0,width:100}),{...valid,x:0,width:100})
  assert.deepEqual(widen({...valid,x:89.9}),{...valid,x:88.9,width:11.1})
  assert.deepEqual(widen({...valid,x:0.2}),{...valid,x:0,width:11.2})
  assert.throws(()=>cropBox(2000,2000,widen({x:1,y:1,width:47,height:49})))
})

import { paperThreshold } from "./region.ts"
test("paper estimate resists isolated dark marks and uses no artificial border",()=>{
  function paper(value,numeric=false){
    const data=new Uint8ClampedArray(36).fill(value)
    data.fill(0,0,12)
    return paperThreshold({data,width:3,height:3},numeric)
  }
  assert.equal(paper(255),215)
  assert.equal(paper(255,true),102)
  assert.equal(paper(150),130)
  assert.equal(paper(0),0)
})

import { codeCandidate, codeConflict, fitsNative } from "./region.ts"
test("retry isolated codes without coercing slashes or confusing letters",()=>{
  for(const value of ["009/32","0097/32","000716","O0123","I01234","0123 456"])
    assert.ok(codeCandidate(value),value)
  for(const value of ["","   ","ABCD","R$ 1.200,00","02/03/2025","1.000","2020-01-01","123\n456","8".repeat(33)])
    assert.equal(codeCandidate(value),false,value)
  assert.equal(codeConflict(["009/32","009732"]),true)
  assert.equal(codeConflict(["O0123","00123"]),true)
  assert.equal(codeConflict(["0123","123"]),true)
  assert.equal(codeConflict(["00123","00123",""," "]),false)
  assert.equal(codeConflict(["05/12/2003","05/02/2003"]),false)
})
test("source pass counts against the existing raster budget",()=>{
  assert.ok(fitsNative(63837,621333+286740))
  assert.ok(fitsNative(1,999999))
  assert.equal(fitsNative(2,999999),false)
  for(const n of [-1,0,NaN,Infinity,1.5])assert.equal(fitsNative(n,1),false)
})

import {inspectCode} from './region.ts'
test('mixed fields abstain even on a shared substitution and never manufacture a value',()=>{
  assert.deepEqual(inspectCode(['0012','0012']),{reason:'ambiguous',positions:[1,2,3]})
  assert.deepEqual(inspectCode(['A2CD','A3CDX']),{reason:'conflict',positions:[2,5]})
  assert.equal(inspectCode(['A2CD','A2CD']).reason,'unverified')
  for(const bad of ['1','A'.repeat(33),'A001/28','09:30','O 23']) assert.equal(inspectCode([bad]).reason,'format')
  assert.equal(inspectCode([' ', '']).reason,'empty')
})

test('agreement outside the known pairs remains unverified',()=>{
  // The synthetic source is Z2CD. Both reads misrecognize Z as 2.
  assert.deepEqual(inspectCode(['22CD','22CD']),{reason:'unverified',positions:[]})
})
