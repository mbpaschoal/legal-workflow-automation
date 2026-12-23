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

test("interpolation keeps exact pixels, thin strokes and white margins", async()=>{
  const {sampleInk}=await import("./alternate.ts")
  const ink=new Uint8ClampedArray([0,100,200,240])
  assert.equal(sampleInk(ink,2,2,0,0),0)
  assert.equal(sampleInk(ink,2,2,1,1),240)
  assert.equal(sampleInk(ink,2,2,.5,.5),135)
  assert.equal(sampleInk(ink,2,2,.25,0),25)
  assert.equal(sampleInk(ink,2,2,-.5,0),127.5)
  assert.equal(sampleInk(ink,2,2,1.5,0),177.5)
  assert.equal(sampleInk(ink,2,2,0,1.5),227.5)
  assert.equal(sampleInk(ink,2,2,0,-1),255)
  assert.equal(sampleInk(ink,2,2,2,0),255)
})

test("only a malformed BRL group on a large raster changes the second scale",()=>{
  const source=new ImageData(1600,1640)
  const before=source.data.slice()
  for(const text of ["R$ 1.230,45","R$ 1230,45","1,230,45","R$ 1,230,456"]){
    assert.equal(alternate(source,text).image.width,1600)
  }
  const reduced=alternate(source,"R$ 1,230,45").image
  assert.deepEqual([reduced.width,reduced.height],[960,984])
  assert.deepEqual(source.data,before)
  assert.equal(alternate(new ImageData(200,300),"R$ 1,230,45").image.width,200)
})

test("shadow compensation requires both a dark region and a bright region",async()=>{
  const {unevenLight}=await import("./alternate.ts")
  for (const dark of [299,300,301]) for(const light of [49,50,51])
    assert.equal(unevenLight(dark,light,1000),dark===301 && light===51)
  assert.equal(unevenLight(1000,0,1000),false)
  assert.equal(unevenLight(0,1000,1000),false)
})

test("scale threshold applies per axis and rounds down on odd dimensions",()=>{
  for(const [w,h,x,y] of [[1599,1601,1599,1601],[1601,1599,1601,1599],[1601,1603,960,961]]){
    const result=alternate(new ImageData(w,h),"R$ 4,512,37")
    assert.deepEqual([result.image.width,result.image.height],[x,y])
  }
})

test("faint isolated trails are removed without thinning a tall glyph or a dark comma",async()=>{
  const {clearTrails}=await import("./alternate.ts")
  const w=80,h=50
  const gray=new Uint8ClampedArray(w*h).fill(255)
  for(const x of [12,36,60]) {
    gray.fill(45,20*w+x-2,20*w+x+3)
    gray[25*w+x]=x===60 ? 60 : 122
  }
  gray[12*w+36]=45
  const ink=gray.slice()
  clearTrails(ink,gray,w,h)
  assert.equal(ink[25*w+12],255)
  assert.equal(gray[25*w+12],122)
  assert.equal(ink[25*w+36],122)
  assert.equal(ink[25*w+60],60)
})

test("large shadows keep more detail for compact dates and prioritize ambiguous grouping",()=>{
  const page=new ImageData(1600,1600)
  page.data.fill(112,0,page.data.length/2)
  const original=page.data.slice()
  assert.equal(alternate(page,"R$ 4.002,00").image.width,1600)
  assert.equal(alternate(page,"Data 29/03/2024").image.width,1600)
  assert.equal(alternate(page,"29/03/2024 RS 4.002,00").image.width,768)
  assert.equal(alternate(page,"Data 29032024").image.width,1200)
  assert.equal(alternate(page,"Data 29032024 R$ 4,002,00").image.width,960)
  assert.deepEqual(page.data,original)
})

test("deep shadows need a numeric trace and an incomplete pair before boosting",()=>{
  const source=new ImageData(1600,1600)
  source.data.fill(68,0,source.data.length/2)
  const original=source.data.slice()
  assert.equal(alternate(source,"R$ 1.470,83").image.width,1120)
  assert.equal(alternate(source,"sem valor").image.width,1600)
  assert.equal(alternate(source,"10/05/2026").image.width,1600)
  assert.equal(alternate(source,"10/05/2026 R$ 1.470,83").image.width,1600)
  assert.equal(alternate(source,"R$ 1.470,83".padEnd(1601)).image.width,1600)
  assert.deepEqual(source.data,original)
})

test("the relaxed filter clears a blurred narrow trail",async()=>{
  const {clearTrails}=await import("./alternate.ts")
  const w=40,h=50
  const gray=new Uint8ClampedArray(w*h).fill(255)
  gray.fill(103,20*w+17,20*w+19)
  gray[25*w+18]=80
  const ink=gray.slice()
  clearTrails(ink,gray,w,h)
  assert.equal(ink[25*w+18],80)
  clearTrails(ink,gray,w,h,true)
  assert.equal(ink[25*w+18],255)
  assert.equal(gray[25*w+18],80)
})

test("a damaged monetary prefix with an intact date can use the smaller retry",()=>{
  const page=new ImageData(1600,1600)
  page.data.fill(70,0,page.data.length/2)
  assert.equal(alternate(page,"Data 10/11/2018 RS 1.234,56","scale").image.width,960)
  assert.equal(alternate(page,"Data 10/11/2018","scale").image.width,1120)
})

test("isolated grouped currency gets a smaller retry than an inline label",()=>{
  const page=new ImageData(1600,1600)
  page.data.fill(70,0,page.data.length/2)
  assert.equal(alternate(page,"Data 10/11/2018\nRS 1.234,56","scale").image.width,800)
  assert.equal(alternate(page,"Data 10/11/2018\nRS 234,56","scale").image.width,960)
})
