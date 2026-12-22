import type { PDFDocumentProxy } from "pdfjs-dist"
import { documentReader } from "./evidence.ts"

const BLOCK = 25
const MAX_PAGES = 250
const MAX_PAGE_TEXT = 64_000
const MAX_TEXT = 4_000_000

// Count UTF-16 units, including inserted line breaks. Never return a truncated page.
export async function readBlocks(pdf: PDFDocumentProxy, progress?: (done:number,total:number)=>void, signal?: AbortSignal, onFirstPage?: (text:string)=>void, onPage?: (text:string,page:number)=>void) {
  const total = pdf.numPages
  if (!Number.isInteger(total) || total < 1 || total > MAX_PAGES) throw Error("pages")
  const reader = documentReader()
  let used = 0
  let block: string[] = []
  for (let n = 1; n <= total; n++) {
    signal?.throwIfAborted()
    const page = await pdf.getPage(n)
    let line = ""
    try {
      signal?.throwIfAborted()
      const text = await page.getTextContent()
      signal?.throwIfAborted()
      for (const item of text.items) {
        if (!("str" in item)) continue
        const size = item.str.length + Number(!!item.hasEOL)
        used += size
        if (line.length + size > MAX_PAGE_TEXT || used > MAX_TEXT) throw Error("text")
        line += item.str + (item.hasEOL ? "\n" : "")
      }
    } finally {
      page.cleanup()
    }
    onPage?.(line,n)
    if (n===1) onFirstPage?.(line)
    if (block.length === BLOCK) {
      reader.consume(block, line)
      progress?.(n-1,total)
      block = []
    }
    block.push(line)
  }
  signal?.throwIfAborted()
  reader.consume(block)
  const result = reader.finish()
  progress?.(total,total)
  signal?.throwIfAborted()
  return result
}
