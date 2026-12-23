// Coordinates refer to the displayed page, including its rotation and margins.
export type Region = {x:number; y:number; width:number; height:number}

const limit=1_000_000
const margin=12

export function cropBox(w:number,h:number,region:Region) {
  const {x,y,width,height}=region
  if(!Number.isSafeInteger(w) || !Number.isSafeInteger(h) || w<1 || h<1 || w*h>5_000_000 ||
     ![x,y,width,height].every(Number.isFinite) || x<0 || y<0 || width<.2 || height<.2 ||
     x+width>100 || y+height>100) throw Error("region")
  const left=Math.floor(x*w/100), top=Math.floor(y*h/100)
  const right=Math.min(w,Math.ceil((x+width)*w/100))
  const bottom=Math.min(h,Math.ceil((y+height)*h/100))
  const box={x:left,y:top,width:right-left,height:bottom-top}
  regionSize(box.width,box.height)
  return box
}

export function regionSize(w:number,h:number) {
  if(!Number.isSafeInteger(w) || !Number.isSafeInteger(h) || w<3 || h<3 || w*h>limit)
    throw Error("region")
  for(let scale=3;scale>=1;scale--){
    const width=w*scale+2*margin, height=h*scale+2*margin
    if(width*height<=limit) return {width,height,scale}
  }
  throw Error("region")
}

// Interpolate within the selection only. No neighboring text or inferred digits.
export function enlarge(input:ImageData, alternate=false, native=false) {
  const {width:w,height:h,data}=input
  const base=regionSize(w,h)
  const scale=alternate ? (native && base.scale>1 ? 1 : base.scale-1) : base.scale
  const width=w*scale+2*margin, height=h*scale+2*margin
  if(alternate && (!scale || width*height+base.width*base.height>limit)) throw Error("region")
  if(data.length!==w*h*4) throw Error("region")
  const image=new ImageData(width,height)
  image.data.fill(255)
  for(let y=0;y<h*scale;y++) {
    const v=Math.max(0,Math.min(h-1,(y+.5)/scale-.5))
    const y0=Math.floor(v), y1=Math.min(y0+1,h-1), fy=v-y0
    for(let x=0;x<w*scale;x++) {
      const u=Math.max(0,Math.min(w-1,(x+.5)/scale-.5))
      const x0=Math.floor(u), x1=Math.min(x0+1,w-1), fx=u-x0
      const dest=4*((y+margin)*width+x+margin)
      for(let k=0;k<3;k++){
        const a=data[4*(y0*w+x0)+k]*(1-fx)+data[4*(y0*w+x1)+k]*fx
        const b=data[4*(y1*w+x0)+k]*(1-fx)+data[4*(y1*w+x1)+k]*fx
        image.data[dest+k]=a*(1-fy)+b*fy
      }
    }
  }
  return image
}

// Isolate only a thin rule below a single long line. A short stamp or a
// second line below the rule must not be treated as an underline.
export function suppressRule({width:w,height:h,data}:ImageData) {
  if(w<6*h || h<20 || h>110) return false
  const rows=new Uint32Array(h)
  for(let y=0;y<h;y++) for(let x=0;x<w;x++)
    if(data[4*(y*w+x)]<185) rows[y]++
  const peak=rows.findIndex((n,y)=>y>=h*.68 && n>w*.6)
  if(peak<0 || peak+2>=h) return false
  if(!rows.slice(0,peak-3).some(n=>n>w*.1)) return false
  if(rows.slice(peak+2).some(n=>n>w*.05)) return false
  if(rows[peak-2]>w*.45) return false
  data.fill(255,(peak-1)*w*4,(peak+2)*w*4)
  return true
}

// Compare ordered literal occurrences. Agreement is never proof of correctness.
export function dateConflict(texts:string[]) {
  const dates=texts.filter(t=>t.trim()).map(t=>{
    const tokens=t.normalize("NFC").toLowerCase().replace(/\s+/gu," ")
      .match(/(?<!\d)\d{1,2} *(?:[./-] *\d{1,2} *[./-] *\d{2,4}|(?:º *)?de (?:janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro) de \d{4})(?!\d)/gu)
    return (tokens ?? []).map(value=>value.replace(/ /g,"")).join("|")
  })
  return dates.some(d=>d!==dates[0])
}

// Add 1% of page width on each side only after an explicit request.
// Integer tenths keep the visible input and the sampled boundary aligned.
export function widen(region:Region):Region {
  const left=Math.max(0,Math.floor(region.x*10)-10)
  const right=Math.min(1000,Math.ceil(region.x*10+region.width*10)+10)
  return {...region,x:left/10,width:(right-left)/10}
}

// Estimate paper brightness from the source, excluding the added white margin.
// The ratio is an empirical setting for a review alternative, not a confidence.
export function paperThreshold({data,width,height}:ImageData, numericDate=false) {
  const bins=new Uint32Array(256)
  for(let i=0;i<data.length;i+=4)
    bins[Math.round(.299*data[i]+.587*data[i+1]+.114*data[i+2])]++
  let count=0
  for(let level=0;level<256;level++){
    count+=bins[level]
    if(count*2>=width*height) return numericDate ? Math.floor(level*.4) : Math.round(level*.85/5)*5
  }
  throw Error("region")
}

// Eligibility only. Never replace, pad, join or remove recognized characters.
export function codeCandidate(value:string) {
  const token=value.trim()
  return token.length>=4 && token.length<=32 &&
    /^[0-9OoIlSB| /]+$/.test(token) && token.split("/").length<=2 &&
    (token.match(/[0-9]/g)?.length ?? 0)>=3
}

export function codeConflict(texts:string[]) {
  const readings=texts.map(s=>s.trim()).filter(Boolean)
  return readings.some(codeCandidate) && new Set(readings).size>1
}

export function fitsNative(area:number, used:number) {
  return Number.isSafeInteger(area) && area>0 &&
    Number.isSafeInteger(used) && used>0 && area+used<=limit
}

// Positions refer to visible readings, never to a reconstructed identifier.
export function inspectCode(texts:string[]) {
  const unique = [...new Set(texts.map(s=>s.trim()).filter(Boolean))]
  if (!unique.length) return {reason:'empty', positions:[]}
  if (unique.some(s=>!/^[A-Za-z0-9]{4,32}$/.test(s))) return {reason:'format', positions:[]}
  const positions:number[]=[]
  for(let i=0;i<Math.max(...unique.map(s=>s.length));i++) {
    if(unique.some(s=>s[i]!==unique[0][i] || /[01IilLoO5sS8bB]/u.test(s[i] ?? ''))) positions.push(i+1)
  }
  const reason=unique.length>1?'conflict':positions.length?'ambiguous':'unverified'
  return {reason, positions}
}
