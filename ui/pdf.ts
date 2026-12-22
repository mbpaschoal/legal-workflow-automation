/// <reference types="vite/client" />
import { getDocument, GlobalWorkerOptions } from "pdfjs-dist"
import worker from "pdfjs-dist/build/pdf.worker.min.mjs?url"
import { extract } from "./evidence"

GlobalWorkerOptions.workerSrc = worker

export async function readPdf(file: File) {
  if (!file.size || file.size > 10 * 1024 * 1024) throw Error("size")
  const bytes = await file.arrayBuffer()
  if (!new TextDecoder().decode(bytes.slice(0, 1024)).includes("%PDF-")) throw Error("format")
  const digest = await crypto.subtle.digest("SHA-256", bytes)
  const sha256 = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("")
  const task = getDocument({ data: bytes })
  try {
    const pdf = await task.promise
    if (pdf.numPages > 50) throw Error("pages")
    const pages: string[] = []
    for (let n = 1; n <= pdf.numPages; n++) {
      const page = await pdf.getPage(n)
      const text = await page.getTextContent()
      let line = ""
      for (const item of text.items) {
        if ("str" in item) line += item.str + (item.hasEOL ? "\n" : "")
      }
      pages.push(line)
      page.cleanup()
    }
    return { ...extract(pages), source: { name: file.name, pages: pdf.numPages, sha256 } }
  } finally {
    await task.destroy()
  }
}

export async function showPage(file: File, number: number, canvas: HTMLCanvasElement) {
  const task = getDocument({ data: await file.arrayBuffer() })
  try {
    const page = await (await task.promise).getPage(number)
    const size = page.getViewport({ scale: 1 })
    const viewport = page.getViewport({ scale: Math.min(1100 / size.width, 1800 / size.height) })
    canvas.width = viewport.width
    canvas.height = viewport.height
    await page.render({ canvas, viewport }).promise
  } finally {
    await task.destroy()
  }
}
