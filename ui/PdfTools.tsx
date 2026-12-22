import { Introduction, type IntroProps, type Sample } from "./Introduction"
import { useEffect, useRef, useState } from "react"
import { FileUp, FileSearch } from "lucide-react"
import type { readPdf } from "./pdf"

export type Analysis = Awaited<ReturnType<typeof readPdf>>
type Translate = (pt: string, en: string) => string

export function PdfTools({ t, add, intro }: { intro?: IntroProps; t: Translate; add: (file: File, result: Analysis) => boolean }) {
  const active = useRef(true)
  const pending = useRef<AbortController | null>(null)
  const [progress, report] = useState("")
  useEffect(() => {
    active.current = true
    return () => { active.current = false; pending.current?.abort() }
  }, [])
  const starting = !!intro
  useEffect(() => () => pending.current?.abort(), [starting])
  const picker = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const [message, notify] = useState("")
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => notify(""), 8000)
    return () => clearTimeout(timer)
  }, [message])
  async function load(file?: File, sample: Sample = "peticao-demo.pdf") {
    if (pending.current) return
    const controller = new AbortController()
    pending.current = controller
    const { signal } = controller
    const timeout = setTimeout(() => controller.abort(new DOMException("Timeout", "TimeoutError")), 45_000)
    report("")
    setBusy(true)
    notify("")
    try {
      if (!file) {
        const response = await fetch("./"+sample, {signal, mode:"same-origin", redirect:"error"})
        if (!response.ok) throw Error()
        file = new File([await response.blob()], sample)
      }
      const { readPdf } = await import("./pdf")
      const result = await readPdf(file, signal, (n,total) => report(n+" / "+total))
      signal.throwIfAborted()
      if (active.current && !add(file, result)) notify(t("PDF já recebido. Caso reaberto.", "Existing PDF selected."))
    } catch (error) {
      if (!active.current) return
      if (signal.aborted) notify(signal.reason?.name === "TimeoutError"
        ? t("Tempo de leitura esgotado. Tente um arquivo menor.", "Reading timed out. Try a smaller file.")
        : t("Leitura cancelada.", "Reading canceled."))
      else if (!file) notify(t("Não foi possível carregar o exemplo. Tente novamente.", "Could not load the example. Please try again."))
      else if (error instanceof Error && error.message === "text")
        notify(t("O texto excede o limite de análise. Confira o original.", "Text exceeds the analysis limit. Check the original."))
      else notify(t("Use um PDF válido, sem senha, de até 10 MiB e 250 páginas.",
        "Use a valid unlocked PDF up to 10 MiB and 250 pages."))
    } finally {
      clearTimeout(timeout)
      pending.current = null
      if (active.current) setBusy(false)
    }
  }
  const input = <input hidden ref={picker} type="file" accept="application/pdf,.pdf" onChange={event => {
      const file = event.target.files?.[0]
      event.target.value = ""
      if (file) load(file)
    }}/>
  if (intro) return <>
    {input}
    <Introduction {...intro} t={t} busy={busy} message={message} progress={progress}
      cancel={() => pending.current?.abort()} open={() => picker.current?.click()}
      run={sample => load(undefined,sample)}/>
  </>
  return <div className="imports">
    <button className="primary" disabled={busy} onClick={() => load()}><FileSearch/>{t("Testar PDF de exemplo", "Try sample PDF")}</button>
    <button className="outline" disabled={busy} onClick={() => picker.current?.click()}><FileUp/>{t("Abrir PDF", "Open PDF")}</button>
    {busy && <button className="outline" onClick={() => pending.current?.abort()}>{t("Cancelar leitura","Cancel reading")}</button>}
    {input}
    <span className={busy || message ? "notice" : ""} role="status">{busy ? t("Lendo páginas… ","Reading pages… ")+progress : message ||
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
