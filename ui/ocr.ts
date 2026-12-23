import { cropBox, type Region } from "./region"
import OCRWorker from "./ocr.worker.ts?worker&inline"

// Cache only immutable program data in memory. Never cache a raster or transcript.
let resources: ArrayBuffer[] | undefined
async function resource(name:string, digest:string, signal:AbortSignal) {
  const response = await fetch("./ocr-v1/"+name, {signal,mode:"same-origin",redirect:"error"})
  if (!response.ok) throw Error("resource")
  const bytes = await response.arrayBuffer()
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256",bytes))
  if (Array.from(hash, b=>b.toString(16).padStart(2,"0")).join("") !== digest) throw Error("integrity")
  return bytes
}

export type Reading = {text:string; second:string|null; extra?:string|null; native?:string|null; angle:number; color:boolean}

export async function recognize(canvas:HTMLCanvasElement, signal:AbortSignal, smooth=false, region?:Region):Promise<Reading> {
  signal.throwIfAborted()
  if (!resources) resources = await Promise.all([
    resource("tesseract-core-fallback.wasm","94d9ce820d31a75814d0b4e5d099405b8738b11633bcef8c0d078a53b2b1ded2",signal),
    resource("por.traineddata","c4932b937207a9514b7514d518b931a99938c02a28a5a5a553f8599ed58b7deb",signal)
  ])
  signal.throwIfAborted()
  const [wasm,model] = resources
  if(!canvas.width || !canvas.height || canvas.width*canvas.height>5_000_000) throw Error("dimensions")
  const box=region ? cropBox(canvas.width,canvas.height,region) : {x:0,y:0,width:canvas.width,height:canvas.height}
  const pixels = canvas.getContext("2d")!.getImageData(box.x,box.y,box.width,box.height)
  signal.throwIfAborted()
  const worker = new OCRWorker()
  let first:string|undefined
  let abort:()=>void = () => {}
  try {
    return await new Promise<Reading>((resolve,reject)=>{
      abort = () => reject(signal.reason)
      signal.addEventListener("abort",abort,{once:true})
      worker.onmessage = ({data}) => {
        if (typeof data?.text!=="string") return reject(Error("recognition"))
        if (data.partial) first=data.text
        else resolve(data)
      }
      worker.onerror = worker.onmessageerror = () => reject(Error("worker"))
      worker.postMessage({pixels,wasm,model,smooth,region:!!region},[pixels.data.buffer])
    })
  } catch (error) {
    if (first!==undefined && (!signal.aborted || signal.reason?.name==="TimeoutError"))
      return {text:first,second:null,angle:0,color:false}
    throw error
  } finally {
    signal.removeEventListener("abort",abort)
    worker.terminate()
  }
}
