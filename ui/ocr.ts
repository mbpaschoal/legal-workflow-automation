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

export async function recognize(canvas:HTMLCanvasElement, signal:AbortSignal):Promise<string> {
  signal.throwIfAborted()
  if (!resources) resources = await Promise.all([
    resource("tesseract-core-fallback.wasm","94d9ce820d31a75814d0b4e5d099405b8738b11633bcef8c0d078a53b2b1ded2",signal),
    resource("por.traineddata","c4932b937207a9514b7514d518b931a99938c02a28a5a5a553f8599ed58b7deb",signal)
  ])
  signal.throwIfAborted()
  const [wasm,model] = resources
  const pixels = canvas.getContext("2d")!.getImageData(0,0,canvas.width,canvas.height)
  const worker = new OCRWorker()
  let abort:()=>void = () => {}
  try {
    return await new Promise<string>((resolve,reject)=>{
      abort = () => reject(signal.reason)
      signal.addEventListener("abort",abort,{once:true})
      worker.onmessage = ({data}) => typeof data?.text==="string" ? resolve(data.text) : reject(Error("recognition"))
      worker.onerror = worker.onmessageerror = () => reject(Error("worker"))
      worker.postMessage({pixels,wasm,model},[pixels.data.buffer])
    })
  } finally {
    signal.removeEventListener("abort",abort)
    worker.terminate()
  }
}
