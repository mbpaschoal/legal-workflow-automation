import test from "node:test"
import assert from "node:assert/strict"
import { alternate } from "./alternate.ts"

globalThis.ImageData = class {
  constructor(width,height) {
    this.width=width
    this.height=height
    this.data=new Uint8ClampedArray(width*height*4).fill(255)
  }
}

function page(degrees,w=720,h=460) {
  const image = new ImageData(w,h)
  for (let y=80; y<h-80; y+=42) for (let x=50; x<w-50; x++) {
    if (x%14<4) continue
    const row = y+Math.round((x-w/2)*Math.tan(degrees*Math.PI/180))
    for (let j=0; j<6; j++) image.data.fill(0,4*((row+j)*w+x),4*((row+j)*w+x)+3)
  }
  return image
}

for (const degrees of [0,-7,4,8]) test("inclination "+degrees, () => {
  const source=page(degrees)
  const before=source.data.slice()
  const result=alternate(source)
  assert.ok(Math.abs(result.angle-degrees)<.5,String(result.angle))
  assert.deepEqual(source.data,before)
})

test("budget and empty pages", () => {
  for (const [width,height] of [[0,4],[3401,5],[2500,2001]])
    assert.throws(()=>alternate({width,height}),/size/)
  assert.equal(alternate(new ImageData(33,48)).angle,0)
  const result=alternate(page(-4,2500,2000))
  assert.equal(result.image.data.length,20_000_000)
  assert.ok(Math.abs(result.angle+4)<.5)
})

test("color suppression affects the alternate copy only", () => {
  const input=new ImageData(120,100)
  for (let i=0;i<100;i++) input.data.set([160,30,30,255],4*i)
  const result=alternate(input)
  assert.equal(result.color,true)
  assert.equal(result.image.data[0],255)
  assert.equal(input.data[0],160)
})
