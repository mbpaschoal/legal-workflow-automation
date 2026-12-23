import { OcrWarnings } from "./OcrWarnings"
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
      t("Use apenas PDFs fictícios. Leitura no navegador.", "Use synthetic PDFs only. Processed in your browser.")}</span>
  </div>
}

type ViewerProps = {
  file: File; page: number; scan:boolean; close: () => void; t: Translate
}

export function PageViewer(props:ViewerProps) {
  const [manual,setManual]=useState(false)
  return <Preview key={manual?"manual":"original"} {...props} scan={props.scan || manual}
    enable={()=>setManual(true)}/>
}

function Preview({ file, page, scan, close, t, enable }: {
  enable:()=>void
  file: File; page: number; scan:boolean; close: () => void; t: Translate
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const sourceJump = useRef<HTMLButtonElement>(null)
  const textJump = useRef<HTMLButtonElement>(null)
  function jump(target:HTMLButtonElement|null) {
    target?.focus({preventScroll:true})
    target?.scrollIntoView({block:"start"})
  }
  const pending = useRef<AbortController | null>(null)
  const [ready, setReady] = useState(false)
  const [error, fail] = useState(false)
  const [state, setState] = useState<"idle"|"reading"|"failed"|"empty"|"done">("idle")
  const [extra,setExtra]=useState<string>()
  const [smoothing,setSmoothing]=useState(false)
  const [reading, setReading] = useState<import("./ocr").Reading>()
  const comparison = !reading || reading.second===null ? "unavailable" :
    reading.text.normalize("NFC")===reading.second.normalize("NFC") ? "same" : "different"
  useEffect(() => {
    const controller = new AbortController()
    const target = canvas.current!
    const timer = setTimeout(()=>controller.abort(),30_000)
    import("./pdf").then(pdf => pdf.showPage(file,page,target,scan,controller.signal))
      .then(()=>{ controller.signal.throwIfAborted(); setReady(true) })
      .catch(()=>fail(true)).finally(()=>clearTimeout(timer))
    return () => {
      clearTimeout(timer)
      controller.abort()
      pending.current?.abort()
      pending.current = null
      target.width = target.height = 0
    }
  }, [file,page,scan])

  async function read() {
    if (!ready || !scan || pending.current) return
    const controller = new AbortController()
    pending.current = controller
    setReading(undefined)
    setState("reading")
    const timer = setTimeout(()=>controller.abort(new DOMException("OCR","TimeoutError")),30_000)
    try {
      const {recognize} = await import("./ocr")
      controller.signal.throwIfAborted()
      const result = await recognize(canvas.current!,controller.signal)
      if (pending.current!==controller) return
      if (result.second!==null) controller.signal.throwIfAborted()
      setReading(result)
      setState(result.text || result.second || result.second===null ? "done":"empty")
    } catch {
      controller.abort()
      if (pending.current===controller) setState("failed")
    } finally {
      clearTimeout(timer)
      if (pending.current===controller) pending.current = null
    }
  }
  async function smooth() {
    if(!ready || state!=="done" || pending.current) return
    const controller=new AbortController()
    pending.current=controller
    setSmoothing(true)
    setExtra(undefined)
    const timer=setTimeout(()=>controller.abort(),30_000)
    try {
      const {recognize}=await import("./ocr")
      controller.signal.throwIfAborted()
      const result=await recognize(canvas.current!,controller.signal,true)
      if(pending.current===controller) setExtra(result.text)
    } catch {
      if(pending.current===controller) setExtra("")
    } finally {
      clearTimeout(timer)
      if(pending.current===controller) {
        pending.current=null
        setSmoothing(false)
      }
    }
  }
  function cancel() {
    pending.current?.abort()
    pending.current = null
    if(smoothing) setSmoothing(false)
    else setState("idle")
  }
  return <dialog aria-label={t("Página original", "Original page")} className={scan?"preview scan":"preview"}
    ref={el => { if (el && !el.open) el.showModal() }} onCancel={close}>
    <button className="outline close-preview" onClick={close}>{t("Fechar", "Close")} · {t("Página","Page")} {page}</button>
    {error ? <p role="alert">{t("Página indisponível","Page unavailable")}</p> :
      <div className={scan?"scan-layout":undefined}>
        {!scan && ready && <div>
          <button className="outline" data-ocr-manual onClick={enable}>
            {t("Conferir imagem com OCR","Check image with OCR")}
          </button>
          <p>{t("Use se o texto selecionável não corresponder à imagem. A análise original será mantida.",
            "Use if the selectable text differs from the image. The original analysis stays unchanged.")}</p>
        </div>}
        {scan && <section>
          <h2>{t("Leitura da imagem","Image text")}</h2>
          {state!=="done" && <><p>{t("O navegador compara duas leituras em português. A segunda ajusta o contraste e tenta corrigir inclinação e carimbos coloridos.",
            "Your browser compares two Portuguese readings. The second adjusts contrast and tries to correct skew and reduce colored stamps.")}</p>
          <p>{t("Confira a imagem. Ao fechar, as leituras são descartadas sem alterar a análise ou a fila.",
            "Check the image. Closing discards both readings without changing the analysis or queue.")}</p></>}
          {state==="done" && <button ref={sourceJump} className="outline scan-jump" data-to-source
            onClick={()=>jump(textJump.current)}>{t("Ver original","View original")} · {t("Página","Page")} {page}</button>}
          <div role="status">
            {!ready && t("Abrindo página…","Opening page…")}
            {state==="reading" && t("Comparando leituras…","Comparing readings…")}
            {state==="failed" && t("Falha ao ler a imagem. Verifique a conexão para carregar o leitor ou confira manualmente.",
              "Reading failed. Check your connection to load the reader or review manually.")}
            {state==="empty" && t("Nenhum texto reconhecido. Confira a imagem manualmente.","No text recognized. Check the image manually.")}
            {state==="done" && reading && <div data-comparison={comparison} data-angle={reading.angle}>
              <strong>{comparison==="different" ? t("As leituras divergem","The readings differ") :
                comparison==="same" ? t("As leituras coincidem, mas podem conter erros","Both readings match but may contain errors") :
                t("Segunda leitura indisponível","Second reading unavailable")}</strong>
              <p>{t("Confira negativas, datas e valores na imagem. O filtro pode apagar texto e as duas leituras podem errar o mesmo dígito. Ao fechar, as leituras são descartadas.",
                "Check negatives, dates and amounts against the image. Filtering can remove text. Both readings can misread the same digit. Closing discards the readings.")}</p>
              <OcrWarnings reading={reading} t={t}/>
              <h3>{t("Transcrição automática · Página","Automatic transcript · Page")} {page}</h3>
              {reading.text ? <p data-transcript tabIndex={0} role="region" aria-label={t("Primeira leitura","First reading")} lang="pt-BR">{reading.text}</p> : <p>{t("Sem texto reconhecido","No text recognized")}</p>}
              {comparison==="different" && <>
                <h3>{t("Segunda leitura","Second reading")}</h3>
                {reading.second ? <p data-second tabIndex={0} role="region" aria-label={t("Segunda leitura","Second reading")} lang="pt-BR">{reading.second}</p> : <p>{t("Sem texto reconhecido","No text recognized")}</p>}
              </>}
            </div>}
          </div>
          {state==="done" && <>
            {extra===undefined && !smoothing && <button className="outline" data-ocr-smooth onClick={smooth}>
              {t("Reler com suavização","Read with smoothing")}
            </button>}
            <div aria-live="polite">
              {smoothing && t("Relendo a imagem…","Reading the image again…")}
              {extra==="" && <p>{t("Sem leitura adicional. Confira o original.","No extra reading. Check the source.")}</p>}
              {extra && <>
                <h3>{t("Imagem suavizada","Smoothed image")} · {t("Página","Page")} {page}</h3>
                <p>{t("A suavização pode apagar sinais. Confira o original. Os avisos acima comparam apenas as duas primeiras leituras.",
                  "Smoothing can erase marks. Check the source. The warnings above cover only the first two readings.")}</p>
                <p data-smooth role="region" aria-label={t("Leitura suavizada","Smoothed reading")} tabIndex={0} lang="pt-BR">{extra}</p>
              </>}
            </div>
          </>}
          {state==="reading" || smoothing ? <button className="outline" onClick={cancel}>{t("Cancelar","Cancel")}</button> :
           state!=="done" && <button className="outline" data-ocr-run disabled={!ready} onClick={read}>
             {t("Ler imagem com OCR","Read image with OCR")}
           </button>}
        </section>}
        {scan && state==="done" && <button ref={textJump} className="outline scan-jump" data-to-text
          onClick={()=>jump(sourceJump.current)}>{t("Voltar à leitura","Back to transcript")}</button>}
        <canvas ref={canvas} aria-label={t("Imagem da página","Page image")}/>
      </div>}
  </dialog>
}
