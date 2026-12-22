import type { PDFDocumentProxy } from "pdfjs-dist"

export async function pageText(pdf: PDFDocumentProxy) {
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
  return pages
}
