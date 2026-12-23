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
export function enlarge(input:ImageData) {
  const {width:w,height:h,data}=input
  const {width,height,scale}=regionSize(w,h)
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
