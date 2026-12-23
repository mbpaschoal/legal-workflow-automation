import { OcrWarnings } from "./OcrWarnings"
import { Introduction, type IntroProps, type Sample } from "./Introduction"
import { useEffect, useLayoutEffect, useId, useRef, useState, type PointerEvent } from "react"
import { FileUp, FileSearch } from "lucide-react"
import type { Reading } from "./ocr"
import type { readPdf } from "./pdf"
import { inspectCode, codeCandidate, codeConflict, cropBox, dateConflict, widen, type Region } from "./region"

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
  const retryTarget = useRef<HTMLButtonElement | null>(null)
  useLayoutEffect(() => {
    if (busy) return
    const button = retryTarget.current
    retryTarget.current = null
    if (button?.isConnected && document.activeElement===document.body) button.focus()
  }, [busy, message])
  useEffect(() => {
    if (!message) return
    const timer = setTimeout(() => notify(""), 8000)
    return () => clearTimeout(timer)
  }, [message])
  async function load(file?: File, sample: Sample = "peticao-demo.pdf") {
    if (pending.current) return
    const controller = new AbortController()
    const trigger = document.activeElement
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
      // Native disabled buttons can lose keyboard focus during a failed read.
      if (trigger instanceof HTMLButtonElement) retryTarget.current = trigger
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

const regionFields = ["x", "y", "width", "height"] as const
type RegionField = typeof regionFields[number]
type RegionInputs = Partial<Record<RegionField, string>>

function regionFromInputs(values:RegionInputs) {
  if (regionFields.some(field => !values[field])) return
  const region = {
    x:Number(values.x), y:Number(values.y),
    width:Number(values.width), height:Number(values.height),
  }
  if (regionFields.every(field => Number.isFinite(region[field]) && region[field]>=0) &&
      region.width>0 && region.height>0 && region.x+region.width<=100 && region.y+region.height<=100)
    return region
}

function canReadRegion(region:Region|undefined, size:Pick<Region,"width"|"height">|undefined) {
  if (!region || !size) return false
  try {
    cropBox(size.width,size.height,region)
    return true
  } catch {
    return false
  }
}

function widenedRegion(region:Region, size:Pick<Region,"width"|"height">) {
  try {
    const expanded = widen(region)
    const before = cropBox(size.width,size.height,region)
    const after = cropBox(size.width,size.height,expanded)
    if (after.x!==before.x || after.width!==before.width) return expanded
  } catch {
    // A wider crop can exceed the supported pixel limit.
  }
}

function comparableText(text:string) {
  return text.normalize("NFC").trim().replace(/\s+/gu," ")
}

function pointOnPage(event:PointerEvent<HTMLDivElement>) {
  const bounds = event.currentTarget.getBoundingClientRect()
  return {
    x:Math.round(Math.min(100,Math.max(0,(event.clientX-bounds.left)/bounds.width*100))*10)/10,
    y:Math.round(Math.min(100,Math.max(0,(event.clientY-bounds.top)/bounds.height*100))*10)/10,
  }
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
  const [size, setSize] = useState<Pick<Region,"width"|"height">>()
  const ready = !!size
  const [error, fail] = useState(false)
  const [state, setState] = useState<"idle"|"reading"|"failed"|"empty"|"done">("idle")
  const [extra,setExtra]=useState<string>()
  const [smoothing,setSmoothing]=useState(false)
  const [reading, setReading] = useState<Reading>()
  const [mixedMode,setMixedMode] = useState(false)
  const [regionMode, setRegionMode] = useState(false)
  const [regionInputs, setRegionInputs] = useState<RegionInputs>({})
  const [regionState, setRegionState] = useState<"idle"|"reading"|"canceled"|"failed"|"timeout"|"empty"|"done"|"widened">("idle")
  const [regionReading, setRegionReading] = useState<Reading>()
  const regionToggle = useRef<HTMLButtonElement>(null)
  const regionReadButton = useRef<HTMLButtonElement>(null)
  const regionControls = useId()
  const drag = useRef<{id:number; origin:ReturnType<typeof pointOnPage>} | null>(null)
  const region = regionFromInputs(regionInputs)
  const regionReadable = canReadRegion(region,size)
  const expandedRegion = region && size && regionState==="done"
    ? widenedRegion(region,size) : undefined
  const regionText = regionReading?.text ?? ""
  const contrast = regionReading?.second ?? ""
  const scale = regionReading?.extra ?? ""
  const native = regionReading?.native ?? ""
  const scaleKey = comparableText(scale)
  const showScale = !!scaleKey && ![regionText,contrast].some(text=>comparableText(text)===scaleKey)
  const nativeKey = comparableText(native)
  const showNative = !!nativeKey && ![regionText,contrast,scale].some(text=>comparableText(text)===nativeKey)
  const regionTexts = [regionText,contrast,scale,native].filter(text=>text.trim())
  const inspection = inspectCode(regionTexts)
  const reviewDate = regionState==="done" && dateConflict(regionTexts)
  const reviewCode = regionState==="done" && !reviewDate && codeConflict(regionTexts)
  const pageReading = state==="reading" || smoothing
  const comparison = !reading || reading.second===null ? "unavailable" :
    reading.text.normalize("NFC")===reading.second.normalize("NFC") ? "same" : "different"
  useEffect(() => {
    const controller = new AbortController()
    const target = canvas.current!
    let mounted = true
    const timer = setTimeout(()=>controller.abort(),30_000)
    import("./pdf").then(pdf => pdf.showPage(file,page,target,scan,controller.signal))
      .then(()=>{ controller.signal.throwIfAborted(); setSize({width:target.width,height:target.height}) })
      .catch(()=>{ if (mounted) fail(true) }).finally(()=>clearTimeout(timer))
    return () => {
      mounted = false
      clearTimeout(timer)
      controller.abort()
      pending.current?.abort()
      pending.current = null
      target.width = target.height = 0
    }
  }, [file,page,scan])

  async function read() {
    if (!ready || !scan || pending.current || drag.current) return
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
    if(!ready || state!=="done" || pending.current || drag.current) return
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

  function clearRegionResult() {
    if (regionState==="reading") {
      pending.current?.abort()
      pending.current = null
    }
    setRegionState("idle")
    setRegionReading(undefined)
  }

  function closeRegion() {
    clearRegionResult()
    drag.current = null
    setRegionInputs({})
    setMixedMode(false)
    setRegionMode(false)
    regionToggle.current?.focus()
  }

  function changeRegionField(field:RegionField, value:string) {
    clearRegionResult()
    drag.current = null
    setRegionInputs(values=>({...values,[field]:value}))
  }

  function widenSelection() {
    if (!expandedRegion || pending.current || drag.current) return
    clearRegionResult()
    setRegionInputs(values=>({...values,x:String(expandedRegion.x),width:String(expandedRegion.width)}))
    setRegionState("widened")
    regionReadButton.current?.focus()
  }

  function startRegionDrag(event:PointerEvent<HTMLDivElement>) {
    if (!regionMode || pageReading || !event.isPrimary || event.button!==0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    const origin = pointOnPage(event)
    drag.current = {id:event.pointerId,origin}
    clearRegionResult()
    setRegionInputs({x:String(origin.x),y:String(origin.y),width:"0",height:"0"})
  }

  function moveRegionDrag(event:PointerEvent<HTMLDivElement>) {
    if (drag.current?.id!==event.pointerId) return
    const {origin} = drag.current
    const point = pointOnPage(event)
    setRegionInputs({
      x:String(Math.min(origin.x,point.x)), y:String(Math.min(origin.y,point.y)),
      width:Math.abs(origin.x-point.x).toFixed(1), height:Math.abs(origin.y-point.y).toFixed(1),
    })
  }

  function endRegionDrag(event:PointerEvent<HTMLDivElement>) {
    if (drag.current?.id!==event.pointerId) return
    moveRegionDrag(event)
    drag.current = null
  }

  function cancelRegionDrag(event:PointerEvent<HTMLDivElement>) {
    if (drag.current?.id!==event.pointerId) return
    drag.current = null
    setRegionInputs({})
  }

  async function readRegion() {
    if (!regionMode || !region || !regionReadable || pending.current || drag.current) return
    const controller = new AbortController()
    const {signal} = controller
    pending.current = controller
    setRegionReading(undefined)
    setRegionState("reading")
    const timer = setTimeout(()=>{
      if (pending.current!==controller) return
      controller.abort(new DOMException("OCR","TimeoutError"))
      pending.current = null
      setRegionState("timeout")
    },30_000)
    try {
      const {recognize} = await import("./ocr")
      signal.throwIfAborted()
      const result = await recognize(canvas.current!,signal,false,region)
      signal.throwIfAborted()
      if (pending.current!==controller) return
      setRegionReading(result)
      setRegionState([result.text,result.second,result.extra,result.native].some(text=>text?.trim()) ? "done" : "empty")
    } catch {
      controller.abort()
      if (pending.current===controller) setRegionState("failed")
    } finally {
      clearTimeout(timer)
      if (pending.current===controller) pending.current = null
    }
  }

  const regionLabels = {
    x:t("Esquerda (X, %)","Left (X, %)"), y:t("Topo (Y, %)","Top (Y, %)"),
    width:t("Largura (%)","Width (%)"), height:t("Altura (%)","Height (%)"),
  }
  return <dialog aria-label={t("Página original", "Original page")} className={scan?"preview scan":"preview"}
    ref={el => { if (el && !el.open) el.showModal() }} onClose={close} onCancel={event=>{
      event.preventDefault()
      if (!regionMode) return close()
      closeRegion()
    }}>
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
            {state==="empty" && t("Nenhum texto reconhecido. Confira a imagem manualmente. Solicite cópia legível se necessário.","No text recognized. Check the image manually. Request a legible copy if needed.")}
            {state==="done" && reading && <div data-comparison={comparison} data-angle={reading.angle}>
              {![reading.text,reading.second].some(value=>value && /[\p{L}\d]{5}/u.test(value) && value.trim().length>=24) &&
                <p data-sparse role="alert">{t("Leitura inconclusiva. Solicite uma cópia legível antes de usar qualquer dado.",
                  "Inconclusive reading. Obtain a legible copy before using any data.")}</p>}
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
            {extra===undefined && !smoothing && <button className="outline" data-ocr-smooth disabled={regionState==="reading"} onClick={smooth}>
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
           state!=="done" && <button className="outline" data-ocr-run disabled={!ready || regionState==="reading"} onClick={read}>
             {t("Ler imagem com OCR","Read image with OCR")}
           </button>}
        </section>}
        {scan && state==="done" && <button ref={textJump} className="outline scan-jump" data-to-text
          onClick={()=>jump(sourceJump.current)}>{t("Voltar à leitura","Back to transcript")}</button>}
        <div className={scan?"scan-source":undefined} data-region-mode={regionMode || undefined}>
          {scan && ready && <button ref={regionToggle} className="outline" data-region-toggle
            aria-expanded={regionMode} aria-controls={regionMode ? regionControls : undefined}
            disabled={pageReading && !regionMode} onClick={regionMode ? closeRegion : ()=>setRegionMode(true)}>
            {regionMode ? t("Fechar recorte","Close crop") : t("Selecionar recorte para OCR","Select area for OCR")}
          </button>}
          {regionMode && <p className="region-help" id={regionControls+"-help"}>
            {t("Arraste sobre a imagem ou informe as medidas abaixo em porcentagem a partir do canto superior esquerdo. Deixe margem em torno das letras.",
              "Drag over the image or enter percentages below, measured from the top left corner. Leave some space around the letters.")}
          </p>}
          <div className="pdf-image" data-region-selectable={regionMode && !pageReading || undefined}
            onPointerDown={startRegionDrag} onPointerMove={moveRegionDrag} onPointerUp={endRegionDrag}
            onPointerCancel={cancelRegionDrag} onLostPointerCapture={cancelRegionDrag}>
            <canvas ref={canvas} aria-label={t("Imagem da página","Page image")}/>
            {regionMode && region && <div aria-hidden="true" data-region-selection
              style={{left:region.x+"%",top:region.y+"%",width:region.width+"%",height:region.height+"%"}}/>}
          </div>
          {regionMode && <div className="region-tools" id={regionControls}>
            <fieldset disabled={pageReading}>
              <legend>{t("Área do recorte","Crop area")}</legend>
              <div className="region-fields">
                {regionFields.map(field=><label key={field}>{regionLabels[field]}
                  <input type="number" inputMode="decimal" min={field==="width" || field==="height" ? "0.2" : "0"} max="100" step="0.1"
                    aria-describedby={regionControls+"-help"} data-region-field={field} value={regionInputs[field] ?? ""}
                    onChange={event=>changeRegionField(field,event.target.value)}/>
                </label>)}
              </div>
            </fieldset>
            <label className="mixed-field">
              <input type="checkbox" data-mixed-mode checked={mixedMode} disabled={regionState==="reading"}
                onChange={e=>setMixedMode(e.target.checked)}/>
              {t("Conferir código com letras e números", "Check a code with letters and numbers")}
            </label>
            <div className="region-actions">
              <button ref={regionReadButton} className="primary" data-region-read disabled={!regionReadable || pageReading || regionState==="reading"}
                onClick={readRegion}>{t("Ler recorte","Read crop")}</button>
              {expandedRegion && <button className="outline" data-region-widen disabled={pageReading} onClick={widenSelection}>
                {t("Ampliar laterais","Widen crop")}
              </button>}
              {regionState==="reading" && <button className="outline" onClick={()=>{
                clearRegionResult()
                setRegionState("canceled")
              }}>
                {t("Cancelar leitura do recorte","Cancel crop reading")}
              </button>}
            </div>
            <div role="status">
              {!regionReadable && (Object.keys(regionInputs).length
                ? t("Use uma área dentro da página, com pelo menos 0,2% e 3 pixels em cada eixo, e até 1 milhão de pixels.",
                  "Keep the crop within the page, with at least 0.2% and 3 pixels along each axis, and at most one million pixels in total.")
                : t("Nenhuma área selecionada.","No area selected."))}
              {regionState==="reading" && t("Lendo recorte…","Reading cropped area…")}
              {regionState==="widened" && t("Recorte ampliado. Selecione Ler recorte para fazer uma nova leitura.",
                "Crop widened. Select Read crop for a new reading.")}
              {regionState==="canceled" && t("Leitura do recorte cancelada.","Crop reading canceled.")}
              {regionState==="failed" && t("Falha ao ler o recorte. Confira a imagem ou tente novamente.",
                "Could not read the cropped area. Check the image or try again.")}
              {regionState==="timeout" && t("Tempo de leitura do recorte esgotado. Tente uma área menor.",
                "Crop reading timed out. Try a smaller area.")}
              {regionState==="empty" && t("Nenhum texto reconhecido no recorte. Confira a imagem.",
                "No text recognized in the cropped area. Check the image.")}
              {mixedMode && (regionState==="done" || regionState==="empty") &&
                <div className="warning" data-code-review={inspection.reason}>
                  <strong>{t("Nenhum código selecionado.", "No code selected.")}</strong>{" "}
                  {inspection.reason==="conflict" ? t("As leituras divergem.", "Readings disagree.") :
                    inspection.reason==="empty" ? t("Recorte o campo novamente.", "Crop the field again.") :
                    inspection.reason==="format" ? t("Confira se o recorte contém o código inteiro e apenas ele.", "Check that the crop contains the entire code and nothing else.") :
                    t("Mesmo leituras iguais podem estar erradas.", "Matching readings may still be wrong.")}
                  {inspection.positions.length>0 && <p>{t("Confira na imagem as posições contadas da esquerda", "Check these positions from the left in the image")} · {inspection.positions.join(", ")}.</p>}
                  <p>{t("Compare O e 0, I e 1, S e 5, B e 8. Se houver dúvida, solicite uma cópia mais nítida.",
                    "Compare O and 0, I and 1, S and 5, B and 8. If unsure, request a clearer copy.")}</p>
                </div>}
              {region && regionState==="done" && <>
                <h3>{t("Leitura do recorte · Página","Crop reading · Page")} {page}</h3>
                <p>{t("Esquerda","Left")} {region.x}% · {t("Topo","Top")} {region.y}% · {t("Largura","Width")} {region.width}% · {t("Altura","Height")} {region.height}%</p>
                <p>{t("Confira a grafia e a pontuação na imagem. Mesmo quando coincidem, as leituras podem conter erros. Elas são descartadas ao fechar ou alterar o recorte.",
                  "Check spelling and punctuation against the image. Even matching readings can contain errors. They are discarded when you close or change the crop.")}</p>
                {reviewDate && <p className="warning" data-region-date><strong>{t(
                  "Confira a data na imagem. As leituras divergem ou uma delas não mostra a data.",
                  "Check the date against the image. The readings disagree or one omits the date.")}</strong></p>}
                {reviewCode && <p className="warning" data-region-code><strong>{t(
                  "As leituras do código divergem. Confira os zeros na imagem.",
                  "The code readings differ. Check the zeros against the image.")}</strong></p>}
                {!reviewDate && regionTexts.some(codeCandidate) && <p data-region-check>{t(
                  "Compare 0 e O, 1 e I, 7 e / com a imagem, mesmo quando as leituras coincidem.",
                  "Compare 0 and O, 1 and I, 7 and / with the image even when readings agree.")}</p>}
                {regionText.trim() && <p data-region-result role="region" tabIndex={0} lang="pt-BR"
                  aria-label={t("Texto reconhecido no recorte","Recognized text in the crop")}>{regionText}</p>}
                {contrast.trim() && <>
                  <strong>{t("Com contraste adicional","With extra contrast")}</strong>
                  <p data-region-contrast role="region" tabIndex={0} lang="pt-BR"
                    aria-label={t("Recorte com contraste","High-contrast crop")}>{contrast}</p>
                </>}
                {showScale && <>
                  <strong>{t("Outra escala","Another scale")}</strong>
                  <p data-region-extra role="region" tabIndex={0} lang="pt-BR"
                    aria-label={t("Recorte em outra escala","Crop at another scale")}>{scale}</p>
                </>}
                {showNative && <>
                  <strong>{t("Sem ampliação","Without upscaling")}</strong>
                  <p data-region-native role="region" tabIndex={0} lang="pt-BR"
                    aria-label={t("Recorte sem ampliação","Crop without upscaling")}>{native}</p>
                </>}
              </>}
            </div>
          </div>}
        </div>
      </div>}
  </dialog>
}
