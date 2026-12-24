/// <reference types="vite/client" />
import { requests, reportedContext, type Finding } from "./requests"
import { addBriefPage, type BriefExcerpt } from "./brief"
import { documentProfile } from "./documentProfile"
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist"
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url"
import { onlyPagination, onlyScannerMark } from "./scanPages"
import { readBlocks } from "./pageText"

GlobalWorkerOptions.workerSrc = worker

function openDocument(data: ArrayBuffer) {
  return getDocument({ data, wasmUrl: new URL("./pdfjs/", window.location.href).href })
}

export async function readPdf(file: File, signal: AbortSignal, progress?: (done:number,total:number)=>void) {
  signal.throwIfAborted()
  if (!file.size || file.size > 10 * 1024 * 1024) throw Error("size")
  const bytes = await file.arrayBuffer()
  if (!new TextDecoder().decode(bytes.slice(0, 1024)).includes("%PDF-")) throw Error("format")
  const digest = await crypto.subtle.digest("SHA-256", bytes)
  const sha256 = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("")
  signal.throwIfAborted()
  const task = openDocument(bytes)
  let disposal: Promise<void> | undefined
  const dispose = () => disposal ??= task.destroy()
  const abort = () => { void dispose().catch(() => {}) }
  signal.addEventListener("abort", abort, { once:true })
  try {
    const pdf = await task.promise
    let firstPage="", secondPage=""
    const scanPages:number[]=[]
    let hasScannerMark=false
    const findings:Finding[]=[]
    const suggestions:Finding[]=[]
    let suggestionsLimited=false
    let partial=false
    const excerpts: BriefExcerpt[] = []
    let allowDirect=true
    const result = await readBlocks(pdf, progress, signal, text=>{ firstPage=text }, (text,page)=>{
      // Withhold the heading-free rule in judicial documents and quoted sections.
      if (reportedContext(text)) allowDirect=false
      const mark=onlyScannerMark(text)
      if(mark) hasScannerMark=true
      if (!text.trim() || onlyPagination(text) || mark) scanPages.push(page)
      if (page===2) secondPage=text
      addBriefPage(excerpts,text,page)
      if (scanPages.at(-1)!==page) {
        const items:Finding[]=[]
        for (const finding of requests(text,page,()=>{ partial=true },allowDirect)) {
          // Suggestions cannot displace a confirmed finding or change queue priority.
          if (!finding.needsContext) items.push(finding)
          else if (suggestions.length<80) suggestions.push(finding)
          else suggestionsLimited=true
        }
        const capacity=80-findings.length
        if (items.length>capacity) partial=true
        findings.push(...items.slice(0,capacity))
      }
    })
    const profile=documentProfile(firstPage,result.evidence,secondPage)
    const remaining=80-findings.length
    return { ...result, findings, suggestions:suggestions.slice(0,remaining),
      suggestionsLimited:suggestionsLimited || suggestions.length>remaining, partial, scanPages, hasScannerMark, profile, excerpts, source: { name: file.name, pages: pdf.numPages, sha256 } }
  } finally {
    signal.removeEventListener("abort", abort)
    await dispose()
  }
}

export async function showPage(file: File, number: number, canvas: HTMLCanvasElement, scan: boolean, signal:AbortSignal) {
  const data = await file.arrayBuffer()
  signal.throwIfAborted()
  const task = openDocument(data)
  let disposal: Promise<void> | undefined
  const dispose = () => disposal ??= task.destroy()
  const abort = () => { void dispose().catch(() => {}) }
  signal.addEventListener("abort",abort,{once:true})
  try {
    const page = await (await task.promise).getPage(number)
    const {width,height} = page.getViewport({ scale: 1 })
    if (!(width>0 && height>0 && Number.isFinite(width*height))) throw Error("dimensions")
    const scale = Math.min(scan ? 300/72 : 1800/height, (scan ? 3400 : 1100)/width,
      3400/height, Math.sqrt(5_000_000/(width*height)))
    const viewport = page.getViewport({ scale })
    canvas.width = Math.floor(viewport.width)
    canvas.height = Math.floor(viewport.height)
    if (!canvas.width || !canvas.height || canvas.width*canvas.height>5_000_000) throw Error("dimensions")
    signal.throwIfAborted()
    await page.render({ canvas, viewport }).promise
  } finally {
    signal.removeEventListener("abort",abort)
    await dispose()
  }
}
