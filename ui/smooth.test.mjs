import assert from "node:assert/strict"
import test from "node:test"
import { smoothCopy } from "./smooth.ts"

function raster(width,height,values) {
  return {width,height,data:new Uint8ClampedArray(values.flatMap(n=>[n,n,n,203]))}
}

test("smoothing uses the same source for adjacent pixels and preserves borders and alpha",()=>{
  const values=[0,0,0,0,0,255,0,0,0,0,0,0]
  const image=raster(4,3,values)
  smoothCopy(image)
  values[5]=values[6]=28
  assert.deepEqual(image,raster(4,3,values))
})
test("a uniform grayscale scan and a narrow row stay unchanged",()=>{
  for(const image of [raster(4,4,Array(16).fill(177)),raster(3,1,[0,17,255])]){
    const original=structuredClone(image)
    smoothCopy(image)
    assert.deepEqual(image,original)
  }
})
test("invalid buffers or oversized rasters are rejected before copying",()=>{
  assert.throws(()=>smoothCopy(raster(4,4,[0])),/dimensions/)
  assert.throws(()=>smoothCopy({width:2500,height:2001,data:{slice(){assert.fail()}}}),/dimensions/)
})
