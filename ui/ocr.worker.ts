import { codeCandidate, fitsNative, enlarge, paperThreshold, suppressRule } from "./region"
import { smoothCopy } from "./smooth"
import { missingLawHeading, recoverLawHeading, recoverReading, shadowConflict, preferShadow } from "./ocrChecks"
import { alternate } from "./alternate"
import { createOCREngine } from "./vendor/tesseract-wasm/lib.js"

// Normalize uneven lighting only for the OCR copy. Integral sums keep work linear.
function enhance({data,width,height}:ImageData, gain=5) {
  const stride = width+1
  const sums = new Uint32Array(stride*(height+1))
  for (let y=0; y<height; y++) {
    let row = 0
    for (let x=0; x<width; x++) {
      const i = 4*(y*width+x)
      row += data[i] = Math.round(.299*data[i]+.587*data[i+1]+.114*data[i+2])
      sums[(y+1)*stride+x+1] = row+sums[y*stride+x+1]
    }
  }
  const radius = Math.max(8,Math.round(width/70))
  for (let y=0; y<height; y++) {
    const top = Math.max(0,y-radius), bottom = Math.min(height,y+radius+1)
    for (let x=0; x<width; x++) {
      const left = Math.max(0,x-radius), right = Math.min(width,x+radius+1)
      const total = sums[bottom*stride+right]-sums[bottom*stride+left]
        -sums[top*stride+right]+sums[top*stride+left]
      const i = 4*(y*width+x)
      const mean = total/((bottom-top)*(right-left))
      data[i] = data[i+1] = data[i+2] = 255+gain*(data[i]-mean)
    }
  }
}

// Receive only the selected raster, never the PDF or a document URL.
self.onmessage = async ({data}) => {
  try {
    const engine = await createOCREngine({wasmBinary:data.wasm})
    try {
      engine.loadModel(data.model)
      if(data.region===true) {
        const rule=suppressRule(data.pixels)
        const image=enlarge(data.pixels)
        engine.loadImage(image)
        const text=engine.getText().trim()
        if(text.length>64_000) throw Error("size")
        let second:string|null=null
        // Use the same buffer and the same deadline. Preserve the first
        // result even if the contrast pass fails or erases a faint line.
        if(!rule) {
          const v=image.data
          for(let i=0;i<v.length;i+=4)
            v[i]=v[i+1]=v[i+2]=.299*v[i]+.587*v[i+1]+.114*v[i+2]<125 ? 0 : 255
          try {
            engine.loadImage(image)
            const filtered=engine.getText().trim()
            if(filtered && filtered!==text && filtered.length<=64_000) second=filtered
          } catch { /* The first crop is still available. */ }
        }
        // Optional lower magnification. Keep both previous readings even
        // when the combined pixel budget excludes this pass.
        let used=image.width*image.height
        let extra:string|null=null
        // Do not turn a blank/abstention into a standalone guess.
        if(text || second) try {
          // Where a numeric date is visible, avoid smoothing the same digit
          // again. Never rewrite the recognized characters.
          const hasDate=/\b\d{1,2}[./-]\d{1,2}[./-]\d{2,4}\b/.test(text+" "+(second??""))
          const smaller=enlarge(data.pixels,true,hasDate)
          used+=smaller.width*smaller.height
          // A stricter threshold separates dark strokes that can close a digit.
          const threshold=paperThreshold(data.pixels,hasDate)
          const pixels=smaller.data
          for(let i=0;i<pixels.length;i+=4)
            pixels[i]=pixels[i+1]=pixels[i+2]=.299*pixels[i]+.587*pixels[i+1]+.114*pixels[i+2]<threshold ? 0 : 255
          engine.loadImage(smaller)
          const other=engine.getText().trim()
          if(other && other!==text && other!==second && other.length<=64_000) extra=other
        } catch { /* A skipped or failed alternative supplies no evidence. */ }
        // Read at source resolution once. Interpolation can turn a 7 into
        // a slash. Preserve every previous reading and never guess a digit.
        let native:string|null=null
        const readings=[text, second??"", extra??""]
        const source=data.pixels
        if(!rule && fitsNative(source.width*source.height,used) && readings.some(codeCandidate)) {
          try {
            // An isolated edge slash may have lost a faint horizontal stroke.
            // Increase contrast in the worker's final copy only.
            if(readings.some(s=>codeCandidate(s) && (s.startsWith("/") || s.endsWith("/")))) {
              const v=source.data
              for(let i=0;i<v.length;i+=4)
                v[i]=v[i+1]=v[i+2]=.299*v[i]+.587*v[i+1]+.114*v[i+2]<172 ? 0 : 255
            }
            engine.loadImage(source)
            const original=engine.getText().trim()
            if(original && original.length<=64_000 && !readings.includes(original)) native=original
          } catch { /* An optional pass cannot invalidate earlier evidence. */ }
        }
        self.postMessage({text,second,extra,native,angle:0,color:false})
        return
      }
      if(data.smooth===true) {
        enhance(data.pixels)
        smoothCopy(data.pixels)
        engine.loadImage(data.pixels)
        const text=engine.getText().trim()
        if(text.length>64_000) throw Error("size")
        self.postMessage({text,second:null,angle:0,color:false})
        return
      }
      const original = new ImageData(data.pixels.data.slice(),data.pixels.width,data.pixels.height)
      enhance(data.pixels)
      engine.loadImage(data.pixels)
      const text = engine.getText().trim()
      if (text.length > 64_000) throw Error("size")
      self.postMessage({text,partial:true})
      let {image,angle,color,faded,finePrint}=alternate(original,text)
      engine.loadImage(image)
      let second=engine.getText().trim()
      if (second.length>64_000) throw Error("size")
      if(Math.min(original.width,original.height)>=1600) {
        let retryAngle=angle
        const read=(mode:"standard"|"shadow"|"clause"|"contrast"|"scale")=>{
          const retry=alternate(original,text,mode)
          retryAngle=retry.angle
          engine.loadImage(retry.image)
          return engine.getText().trim()
        }
        let selected=second
        if(missingLawHeading(text,second)) {
          selected=recoverLawHeading(text,second,()=>{
            // Reuse the original geometry. Deskew can fuse slashes in a heading.
            enhance(original,5.6)
            retryAngle=0
            engine.loadImage(original)
            return engine.getText().trim()
          })
        } else if(faded && shadowConflict(text,second)) {
          try { selected=preferShadow(text,second,read("shadow")) }
          catch { /* Keep both previous readings. */ }
        } else {
          // Keep the established recovery scale if a negation disappeared.
          const restoreScale=finePrint && /\bn[aã]o\b/iu.test(second)
          selected=recoverReading(text,second,(strong,clause)=>
            read(restoreScale ? "standard" : clause ? "clause" : strong ? "contrast" : "scale"))
        }
        if(selected!==second) angle=retryAngle
        second=selected
      }
      self.postMessage({text,second,angle,color})
    } finally {
      engine.destroy()
    }
  } catch {
    self.postMessage({failed:true})
  }
}
