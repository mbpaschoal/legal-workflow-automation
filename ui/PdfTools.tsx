import { useEffect, useRef, useState } from "react"
import { FileUp, FileSearch } from "lucide-react"
import type { readPdf } from "./pdf"

export type Analysis = Awaited<ReturnType<typeof readPdf>>
type Translate = (pt: string, en: string) => string

export function PdfTools({ t, add }: { t: Translate; add: (file: File, result: Analysis) => boolean }) {
  const active = useRef(true)
  useEffect(() => () => { active.current = false }, [])
  const picker = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [message, notify] = useState("")
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => notify(""), 8000)
    return () => clearTimeout(timer)
  }, [message])
  async function load(file?: File) {
    setBusy(true)
    notify("")
    try {
      if (!file) {
        const response = await fetch("./peticao-demo.pdf")
        if (!response.ok) throw Error()
        file = new File([await response.blob()], "peticao-demo.pdf")
      }
      const { readPdf } = await import("./pdf")
      const result = await readPdf(file)
      if (active.current && !add(file, result)) notify(t("PDF já recebido. Caso reaberto.", "Existing PDF selected."))
    } catch {
      notify(t("Leitura falhou. Use um PDF válido, sem senha, de até 10 MB e 50 páginas.",
        "Read failed. Use a valid unlocked PDF up to 10 MB and 50 pages."))
    } finally {
      setBusy(false)
    }
  }
  return <div className="imports">
    <button className="primary" disabled={busy} onClick={() => load()}><FileSearch/>{t("Testar PDF de exemplo", "Try sample PDF")}</button>
    <button className="outline" disabled={busy} onClick={() => picker.current?.click()}><FileUp/>{t("Abrir PDF", "Open PDF")}</button>
    <input hidden ref={picker} type="file" accept="application/pdf,.pdf" onChange={event => {
      const file = event.target.files?.[0]
      event.target.value = ""
      if (file) load(file)
    }}/>
    <span className={busy || message ? "notice" : ""} role="status">{busy ? t("Lendo páginas…","Reading pages…") : message ||
      t("Use PDFs fictícios com texto. Leitura no navegador.", "Use synthetic text PDFs. Processed in your browser.")}</span>
  </div>
}

export function PageViewer({ file, page, close, t }: {
  file: File; page: number; close: () => void; t: Translate
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [error, fail] = useState(false)
  useEffect(() => {
    const target = canvas.current!
    import("./pdf").then(pdf => pdf.showPage(file, page, target)).catch(() => fail(true))
  }, [file, page])
  return <dialog aria-label={t("Página original", "Original page")} className="preview" ref={el => { if (el && !el.open) el.showModal() }} onCancel={close}>
    <button className="outline" onClick={close}>{t("Fechar", "Close")} · {t("Página","Page")} {page}</button>
    {error ? <p role="alert">{t("Página indisponível","Page unavailable")}</p> : <canvas ref={canvas}/>}
  </dialog>
}
