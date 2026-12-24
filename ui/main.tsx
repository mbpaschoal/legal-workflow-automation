import { PilotPanel } from "./PilotPanel"
import { Dossier } from "./DossierPanel"
import { RequestMap } from "./RequestMap"
import { Brief, type ReviewState } from "./BriefPanel"
import { reviewStats } from "./reviewStats"
import { ReviewGuide } from "./ReviewGuide"
import { attributionLabel } from "./attribution"
import React, { useEffect, useState } from "react"
import { createRoot } from "react-dom/client"
import { RotateCcw, Download, Check, ArrowUpRight, FileText, ChevronRight, CircleCheck, Languages, ArrowLeft } from "lucide-react"
import "@fontsource-variable/public-sans"
import "./style.css"

import { StoredQueue, type Saved } from "./StoredQueue"
import { Delivery } from "./Delivery"
import { PdfTools, PageViewer, type Analysis } from "./PdfTools"
import type { Fact } from "./evidence"
type Case = Partial<Analysis> & { firstRequest?:string; id: number; priority: number | null; cents: number | null; evidence: Fact[]; reason: string }
type Data = { automation?: boolean; n8n?: boolean; mode: "snapshot" | "api"; cases: Case[] }
import { readerVersion, reconcile, append, caseKey, latest, loadLog, persist, storageKey, type Entry, type Review } from "./history"

function App({ data }: { data: Data }) {
  const [english, setEnglish] = useState(false)
  const [selected, select] = useState(data.cases[0].id)
  const [log, setLog] = useState(loadLog)
  const [eraseKey, setEraseKey] = useState<string | null>(null)
  const blocked = log.error === "invalid" || log.error === "conflict"
  const [view, setView] = useState<"intro" | "home" | "queue" | "review" | "history" | "dossier">("intro")
  const enabled = data.mode === "api" && !!(data.automation ?? data.n8n)
  const [bank, setBank] = useState(enabled)
  const stored = view === "queue" && bank
  const [filter, setFilter] = useState(0)
  const [verified, verify] = useState(false)
  const [sheet, setSheet] = useState(0)
  const heading = React.useRef<HTMLHeadingElement>(null)
  const idLabel = (id: number) => "LF-" + String(id).padStart(3, "0")
  const [resetting, reset] = useState(false)
  const [amount, edit] = useState("")
  const t = (pt: string, en: string) => english ? en : pt
  const [contexts, updateContexts] = useState<Record<number,ReviewState>>({})
  const [imports, setImports] = useState<(Analysis & { id: number; file: File })[]>([])
  const [generation, restart] = useState(0)
  const [page, setPage] = useState<number | null>(null)
  const returnTo = React.useRef<HTMLElement | null>(null)
  function preview(next:number|null) {
    if(next!==null) {
      const target=document.activeElement
      returnTo.current=target instanceof HTMLElement && target!==document.body ? target : null
    }
    setPage(next)
  }
  React.useLayoutEffect(()=>{
    if(page===null && returnTo.current) {
      const target=returnTo.current
      returnTo.current=null
      if(target.isConnected) target.focus()
    }
  },[page])
  const cases: Case[] = [...data.cases, ...imports.map(({file, profile, excerpts, scanPages, hasScannerMark, suggestions, suggestionsLimited, ...item}) => {
    const urgent=item.findings.filter(f=>f.kind==="urgent")
    // Keep the legacy intake snapshot untouched. This is the browser review queue.
    return {...item,priority:urgent.length || item.partial ? 1 : item.priority,
      firstRequest:urgent.map(f=>f.when).filter((x):x is string=>!!x).sort()[0]}
  })]
  const byPriority=(a:Case,b:Case)=>(a.priority ?? 3)-(b.priority ?? 3)
    || Number(!a.firstRequest)-Number(!b.firstRequest) || (a.firstRequest??"").localeCompare(b.firstRequest??"") || a.id-b.id
  const pdf = imports.find(item => item.id === selected)
  const scanLabel = pdf?.hasScannerMark
    ? t("Páginas sem texto, só com numeração ou marca do scanner","Pages with no text, only numbering or a scanner watermark")
    : pdf && pdf.scanPages.length > pdf.unreadable.length
      ? t("Páginas sem texto ou só com numeração","Pages with no text or only numbering")
      : t("Páginas sem texto legível", "Pages without readable text")
  const current = cases.find(c => c.id === selected)!
  const reviews = Object.fromEntries(cases.map(c => [c.id, latest(log.entries, caseKey(c))]))
  const stats=reviewStats(cases,log.entries)
  const historyKeys = [...new Set(log.entries.map(e => e.key).reverse())]
  const done = reviews[selected]
  const pdfHistory = pdf ? log.entries.filter(e => e.key === caseKey(current)) : []
  const pending = cases.filter(c => c.priority && !reviews[c.id])
    .sort(byPriority)
  const money = (value: number) => new Intl.NumberFormat(english ? "en-US" : "pt-BR", {
    style: "currency", currency: "BRL"
  }).format(value / 100)
  const title = (c: Case) => c.source?.name || (c.priority === 1 ? t("Tutela de urgência","Urgent relief")
    : c.priority ? t("Valores divergentes","Conflicting amounts") : t("Citação de precedente","Cited precedent"))
  const status = (r: Review) => r.action === "approved" ? t("Aprovado","Approved") : t("Encaminhado","Referred")
  const corrected = pdf?.evidence.some(f => f.check === "correction")
  const hasRequest = pdf?.findings.some(f=>f.kind==="urgent") || current.evidence.some(f => f.kind === "request")
  const narrated = !!pdf && ["decision","judgment"].includes(pdf.profile.type) && (hasRequest ||
    current.evidence.some(f => f.kind === "mention" && f.speaker && f.speaker !== "court"))
  const kinds: Record<string, string> = {
    superseded: t("Valor anterior","Previous amount"),
    amount: t("Valor da causa","Claim amount"), request: t("Pedido","Request"),
    decision: t("Decisão","Ruling"), precedent: t("Precedente","Precedent"),
    uncertain: t("Valor a conferir","Check amount"), mention: t("Menção","Mention")
  }
  const cents = amount === "" ? current.cents : /^\d{1,10}([.,]\d{1,2})?$/.test(amount)
    ? Math.round(Number(amount.replace(",", ".")) * 100) : null

  useEffect(() => {
    document.documentElement.lang = english ? "en" : "pt-BR"
    document.title = "LegalFlow AI · " + (english ? "Review" : "Triagem")
  }, [english])

  useEffect(() => {
    function refresh(event: StorageEvent) {
      if (event.key !== storageKey && event.key !== null) return
      setLog(old => old.error === "write" ? {...old,error:"conflict"} : loadLog())
      edit("")
      verify(false)
      setEraseKey(null)
      reset(false)
    }
    window.addEventListener("storage", refresh)
    return () => window.removeEventListener("storage", refresh)
  }, [])

  const [navigation, moved] = useState(0)
  React.useLayoutEffect(() => {
    if (!navigation) return
    heading.current?.focus({preventScroll:true})
    window.scrollTo(0,0)
  }, [navigation])

  function navigate(next: typeof view) {
    verify(false)
    if (next === "home") setFilter(0)
    setView(next)
    moved(previous => previous+1)
  }

  function choose(id: number) {
    preview(null)
    select(id)
    edit("")
    setSheet(0)
    navigate("review")
  }

  function openPdf(file: File, result: Analysis) {
    const existing = imports.find(item => item.source.sha256 === result.source.sha256)
    const id = existing?.id ?? Math.max(...cases.map(c => c.id)) + 1
    if (!existing) setImports([...imports, { ...result, id, file }])
    setFilter(0)
    choose(id)
    return !existing
  }

  function resume(file: File, result: Analysis, saved: Saved) {
    if (log.error || result.source.sha256 !== saved.source.sha256) return false
    if (saved.reader !== readerVersion) {
      openPdf(file, result)
      return true
    }
    const factKey = (f: Fact) => [f.page, f.kind, f.quote, f.cents, f.check, f.speaker, f.stance]
    if (JSON.stringify(result.evidence.map(factKey)) !== JSON.stringify(saved.evidence.map(factKey)) ||
        result.source.pages !== saved.source.pages || result.cents !== saved.cents ||
        result.unreadable.join() !== saved.unreadable.join()) return false
    try {
      const entries = reconcile(log.entries, readerVersion + ":" + result.source.sha256, saved.history)
      const next = persist(log, entries)
      setLog(next)
      if (next.error) return false
    } catch { return false }
    openPdf(file, result)
    return true
  }

  function exportResults() {
    const rows = cases.map(c => ({ ...c, ...(c.source ? {reader:readerVersion} : {}), review: reviews[c.id] ?? null, history:log.entries.filter(e => e.key === caseKey(c)) }))
    const url = URL.createObjectURL(new Blob([JSON.stringify(rows, null, 2)], {type:"application/json"}))
    const link = document.createElement("a")
    link.href = url
    link.download = "legalflow.json"
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  const requiresCheck = !!pdf && (pdf.suggestions.length>0 || pdf.suggestionsLimited || pdf.needsReview || pdf.partial || pdf.findings.some(f=>f.kind==="urgent" || f.kind==="correction" || f.kind==="ruling") || narrated || amount !== "")
  function decide(action: Entry["action"]) {
    if (blocked || (action === "approved" && (pdf?.partial || pdf?.scanPages.length || (requiresCheck && !verified)))) return
    verify(false)
    const entry = {key:caseKey(current), at:new Date().toISOString(), action,
      original:current.cents, cents:action === "approved" ? cents : current.cents}
    setLog(persist(log, append(log.entries, entry)))
    edit("")
  }

  function erase() {
    const next = persist(log, eraseKey ? log.entries.filter(e => e.key !== eraseKey) : [])
    setLog(next)
    setEraseKey(null)
    edit("")
    if (resetting) {
      reset(false)
      if (next.error && next.error !== "unavailable") return
      restart(generation + 1)
      setImports([])
      updateContexts({})
      select(data.cases[0].id)
      setSheet(0)
      navigate("home")
    }
  }

  const groups = [
    { label: t("Recebidas","Received"), rows: cases },
    { label: t("Pendentes","Pending"), rows: pending },
    { label: t("Urgentes","Urgent"), rows: pending.filter(c => c.priority === 1) },
    { label: t("Revisadas","Reviewed"), rows: cases.filter(c => reviews[c.id]) }
  ]
  const pages = [...new Set(current.evidence.map(f => f.page))].sort((a,b) => a-b)
  const mode = data.mode === "api" ? "FastAPI" : t("Exemplos pré-processados","Precomputed examples")
  const tabs = { intro: t("Início","Home"), home: t("Visão geral","Overview"), queue: t("Fila","Queue"), review: t("Revisão","Review"), dossier:t("Dossiê","Case file"), history:t("Histórico","History") }

  return <>
    <header>
      <button className="brand" onClick={() => navigate("intro")}><img src="./mark.svg" alt=""/>LegalFlow AI</button>
      <nav aria-label={t("Navegação principal","Main navigation")}>
        {(Object.keys(tabs) as (keyof typeof tabs)[]).map(key =>
          <button key={key} aria-current={view === key ? "page" : undefined}
            data-tab={key} onClick={() => { if (key === "queue") { setFilter(0); setBank(enabled) } navigate(key) }}>{tabs[key]}</button>)}
      </nav>
      <button data-testid="lang" className="language" aria-label={english ? "PT" : "EN"} title={english ? "Português" : "English"} onClick={() => setEnglish(!english)}><Languages/>{english ? "PT" : "EN"}</button>
    </header>
    {log.error && <div className="warning" role="alert">
      {log.error === "invalid" ? t("Não foi possível ler o histórico salvo. Abra Histórico, selecione Reiniciar e confirme a exclusão para voltar a registrar decisões.","We couldn’t read the saved history. Open History, select Reset and confirm deletion to record decisions again.")
        : log.error === "conflict" ? t("Outra aba alterou o histórico. Recarregue esta página para usar a versão mais recente antes de registrar outra decisão.","Another tab changed the history. Reload this page to get the latest version before recording another decision.")
        : t("O navegador não confirmou a gravação ou a exclusão. Abra Histórico para exportar os casos abertos antes de fechar esta aba.","The browser couldn’t confirm that it saved or deleted the history. Open History to export the open cases before closing this tab.")}
      {log.error === "conflict" && <button onClick={() => location.reload()}>{t("Recarregar","Reload")}</button>}
    </div>}
    <main className={view}>
      {view === "intro" ? null : view === "home" ? <div className="hero">
        <div className="copy">
          <div className="kicker">{t("Contencioso cível","Civil litigation")}</div>
          <h1 ref={heading} tabIndex={-1}>{t("Leia os","Read the")}<br/>{t("sinais","signs")}<em>.</em></h1>
          <p>{t("Confira o pedido de tutela e compare os valores citados no documento.","Check the request for relief and compare the amounts in the document.")}</p>
          <button className="primary" onClick={() => choose(pending[0]?.id ?? selected)}>
            {t("Revisar documento","Review document")}<ArrowUpRight/></button>
        </div>
        <img className="art" src="./wave.svg" alt=""/>
      </div> : <div className="mast">
        <div>
          <div className="kicker">{view === "dossier" ? t("Processo fictício","Synthetic case") : view === "history" ? t("Neste navegador","This browser") : view === "queue" ? t("Contencioso cível","Civil litigation") :
            idLabel(selected) + " · " + (pdf ? t("PDF local","Local PDF") : mode)}</div>
          <h1 ref={heading} tabIndex={-1}>{view === "dossier" ? t("Dossiê","Case file") : view === "history" ? t("Histórico","History") : view === "queue" ? t("Fila de revisão","Review queue") : t("Revisão do documento","Document review")}<em>.</em></h1>
        </div>
        <img className="ribbon" src="./ribbon.svg" alt=""/>
      </div>}
      {view === "home" && <div className="metrics">
        {groups.map(({label,rows},i) => <button key={i} onClick={() => {setBank(false); setFilter(i); navigate("queue")}}>
          <span>{label}</span><strong>{rows.length}<ArrowUpRight/></strong>
        </button>)}
      </div>}
      {view==="home" && !blocked && <section className="coverage" data-coverage>
        <div>
          <h2>{t("Revisão nesta sessão","Session review")}</h2>
          <p>{t("Casos que exigem revisão, incluindo exemplos. A fila persistente fica separada.",
            "Cases requiring review, including examples. The stored queue is separate.")}</p>
        </div>
        <div>
          <strong>{stats.reviewed} / {stats.total} {t("revisados","reviewed")}{stats.percent!==null && " · "+stats.percent+"%"}</strong>
          {stats.total>0 && <progress aria-label={t("Cobertura da revisão","Review coverage")} value={stats.reviewed} max={stats.total}/>}
          <p>{stats.approved} {t("aprovados","approved")} · {stats.forwarded} {t("encaminhados","referred")} · {stats.pending} {t("pendentes","pending")}</p>
        </div>
      </section>}
      {view === "queue" && enabled && <div className="pager sources">
        <button aria-pressed={bank} onClick={() => setBank(true)}>{t("Banco local","Local database")}</button>
        <button aria-pressed={!bank} onClick={() => setBank(false)}>{t("Nesta sessão","This session")}</button>
      </div>}
      <div hidden={view!=="dossier"}><Dossier t={t}/></div>
      {view==="dossier" ? null : stored ? <StoredQueue t={t} money={money} kinds={kinds} resume={resume}/>
        : <PdfTools key={generation} t={t} add={openPdf} intro={view === "intro" ? {heading, enabled} : undefined}/>}
      {view === "history" && <section className="journal">
        <p>{t("Histórico de decisões e valores. Para rever as páginas, abra o mesmo PDF na fila. O histórico do navegador não guarda arquivos ou trechos.",
          "Decisions and amounts. Reopen the same PDF in Queue to view its pages. Browser history excludes files and excerpts.")}</p>
        {!blocked && <div className="audit-line" data-audit>
          <strong>{t("Histórico disponível neste navegador","Available history in this browser")}</strong>
          <p>{stats.events} {t("eventos","events")} · {stats.distinct} {t("casos","cases")} · {stats.active} {t("decisões em vigor","current decisions")} · {stats.undone} {t("desfazimentos","undos")}</p>
          <small>{t("Inclui casos fechados. A última ação de cada caso define a decisão atual.",
            "Includes closed cases. Each case’s last action determines its current decision.")}</small>
        </div>}
        {!historyKeys.length && !blocked && <div className="empty">
          <h2>{t("Nenhuma decisão ainda.","No decisions yet.")}</h2>
          <button className="primary" onClick={() => navigate("queue")}>{tabs.queue}<ChevronRight/></button>
        </div>}
        {historyKeys.map(key => {
          const item = cases.find(c => caseKey(c) === key)
          const events = log.entries.filter(e => e.key === key).reverse()
          const label = key.startsWith("pdf:") ? "PDF · " + key.split(":").at(-1)!.slice(0,12) + " · " + (key.split(":").length === 3 ? key.split(":")[1] : "v1") : idLabel(Number(key.split(":").at(-1)))
          return <section className="record" key={key}>
            <div>
              <h2>{label}</h2>
              {key.startsWith("pdf:") && !key.startsWith(readerVersion + ":") &&
                <small>{t("Leitor anterior · faça nova revisão ao reabrir.", "Previous reader · review again after reopening.")}</small>}
              <p>{item?.evidence.some(f => f.check === "correction")
                ? t("Valor retificado","Corrected amount") : t("Valor da análise","Analyzed amount")} · {events[0].original === null ? t("Indeterminado","Unconfirmed") : money(events[0].original)}</p>
              {item ? <button className="outline" onClick={() => choose(item.id)}>{t("Abrir caso","Open case")}<ArrowUpRight/></button>
                : <button className="outline" onClick={() => navigate("queue")}>{t("Ir à fila","Go to queue")}<ArrowUpRight/></button>}
              <button className="erase" onClick={() => setEraseKey(key)}>{t("Excluir histórico","Delete history")}</button>
            </div>
            <ol>{events.map((e,i) => <li key={events.length-i}>
              <b>{e.action === "undone" ? t("Decisão desfeita","Decision undone")
                : e.action === "forwarded" ? t("Encaminhado","Referred")
                : e.cents !== e.original ? t("Aprovado com correção","Approved with correction") : t("Aprovado","Approved")}</b>
              {e.action === "approved" && e.cents !== null && <strong>{money(e.cents)}</strong>}
              <time dateTime={e.at}>{new Date(e.at).toLocaleString(english ? "en-US" : "pt-BR")}</time>
            </li>)}</ol>
          </section>
        })}
        {!!historyKeys.length && <small>{t("O JSON inclui os exemplos e os PDFs abertos nesta sessão, com seus históricos.","JSON includes the examples and PDFs opened in this session, with their histories.")}</small>}
      </section>}
      {view === "queue" && !stored && <>
        <div className="pager">{groups.map(({label,rows},i) =>
          <button key={i} aria-pressed={filter === i} onClick={() => setFilter(i)}>{label} · {rows.length}</button>)}</div>
        <section className="list">
          {!groups[filter].rows.length && <p>{t("Nenhum documento neste filtro.","No documents match this filter.")}</p>}
          {[...groups[filter].rows].sort((a,b) => Number(!!reviews[a.id]) - Number(!!reviews[b.id]) || byPriority(a,b)).map(c =>
            <button key={c.id} className="row" data-first-request={c.firstRequest} aria-pressed={selected === c.id} onClick={() => choose(c.id)}>
              <span className="id">{idLabel(c.id)}</span>
              <b>{title(c)}{c.firstRequest && <small>{t("Horário citado","Quoted time")} · {c.firstRequest.replace("T"," ")}</small>}</b>
              <span className={"tag " + (reviews[c.id] ? "green" : c.priority === 1 ? "red" : c.priority ? "gold" : "")}>
                {reviews[c.id] ? status(reviews[c.id]!) : c.priority === 1 ? t("Prioritária","Priority") : c.source ? t("Revisar PDF","Review PDF") : c.priority ? t("Conferir valor","Check amount") : t("Fora da fila","No review needed")}
              </span>
              <ChevronRight/>
            </button>)}
        </section>
      </>}
      {view === "review" && <div className="workspace">
        <section className="file">
          <div className="controls">
            <h2>{t("Documento original","Original document")}</h2>
            {pages.length > 1 && <div className="pager">
              {pages.length > 4 ? <select aria-label={t("Evidências por página","Evidence by page")} value={sheet} onChange={e => setSheet(Number(e.target.value))}>
                <option value={0}>{t("Todas","All")}</option>
                {pages.map(n => <option key={n} value={n}>{t("Página","Page")} {n}</option>)}
              </select> : [0,...pages].map(n => <button key={n} aria-pressed={sheet === n} onClick={() => setSheet(n)}>
                {n ? t("Pág. ","Pg. ") + n : t("Todas","All")}</button>)}
            </div>}
          </div>
          <article key={selected}>
            {pdf && <p className="source">{pdf.source.name} · {pdf.source.pages} {pdf.source.pages === 1 ? t("página","page") : t("páginas","pages")}</p>}
            {pdf && pdf.scanPages.length > 0 && <div className="scan-entry">
              <h3>{pdf.hasScannerMark ? t("Conferir digitalizações com OCR","Check scans with OCR") :
                pdf.scanPages.length > pdf.unreadable.length ? t("Conferir páginas sem texto ou só com numeração","Check pages with no text or only numbering") : t("Conferir páginas sem texto","Check pages without text")}</h3>
              <p>{t("Compare a imagem com uma leitura automática em português. A revisão manual continua obrigatória.",
                "Compare the image with a Portuguese transcript. Manual review is still required.")}</p>
              <div className="pages">
                {pdf.scanPages.length > 5 ?
                  <select data-ocr-open aria-label={t("Página para OCR","Page for OCR")} value="" onChange={e=>preview(Number(e.target.value))}>
                    <option disabled value="">{t("Escolher página para OCR","Choose page for OCR")}</option>
                    {pdf.scanPages.map(n=><option key={n} value={n}>{t("Página","Page")} {n}</option>)}
                  </select> :
                  pdf.scanPages.map(n=><button key={n} data-ocr-open data-scan-page={n} className="outline" onClick={()=>preview(n)}>
                    {t("Conferir com OCR","Check with OCR")} · {t("Página","Page")} {n}
                  </button>)}
              </div>
            </div>}
            {pdf && (pdf.findings.length>0 || pdf.suggestions.length>0 || pdf.partial) && <RequestMap items={[...pdf.findings,...pdf.suggestions]} open={preview} money={money} t={t} limited={pdf.partial || pdf.suggestionsLimited}/>}
            {pdf && !pdf.scanPages.includes(1) && <ReviewGuide profile={pdf.profile} facts={pdf.evidence}
              t={t} open={()=>preview(pdf.profile.cuePage ?? 1)} jump={index=>{
                setSheet(pages.length>1 ? pdf.evidence[index].page : 0)
                requestAnimationFrame(()=>document.getElementById("fact-"+index)?.focus())
              }}/>}
            {pdf && <Brief pdf={pdf} docs={imports} states={contexts} t={t} open={preview} choose={choose}
              save={state=>updateContexts(prev=>({...prev,[selected]:state}))}/>}
            {pdf && <details><summary>{t("Abrir página original", "View original page")}</summary>
              {pdf.source.pages > 25 ? <div className="pager">
                <select aria-label={t("Abrir página por número","Open page by number")} value="" onChange={e => preview(Number(e.target.value))}>
                  <option disabled value="">{t("Escolher página","Choose page")}</option>
                  {Array.from({length:pdf.source.pages}, (_,i) => <option key={i} value={i+1}>{t("Página","Page")} {i+1}</option>)}
                </select>
              </div> : <div className="pages">{Array.from({length: pdf.source.pages}, (_, index) =>
                <button key={index} className="outline" onClick={() => preview(index + 1)}>{index + 1}</button>)}</div>}
            </details>}
            {!current.evidence.length && !hasRequest && <p>{t("Nenhum trecho de tutela ou valor da causa na triagem. Confira o original.", "No relief or claim amount excerpts in triage. Check the original.")}</p>}
            {current.evidence.filter(f => !sheet || sheet === f.page)
              .sort((a,b) => Number(["mention","precedent"].includes(a.kind)) - Number(["mention","precedent"].includes(b.kind))).map((fact,i) => <div className="excerpt" id={"fact-"+current.evidence.indexOf(fact)} tabIndex={-1} key={i}>
              {pdf ? <button className="outline" onClick={() => preview(fact.page)}>
                <FileText/>{t("Página","Page")} {fact.page} · {kinds[fact.kind]}{attributionLabel(fact,t)}
              </button> : <span>{t("Página","Page")} {fact.page}</span>}
              <p><mark lang="pt-BR">{fact.quote}</mark></p>
            </div>)}
          </article>
        </section>
        <section className="decision">
          <h2>{t("Análise do caso","Case analysis")}</h2>
          {pdf && <>
            <p className="certainty"><strong>{narrated || pdf.confidence === "limited"
              ? t("Confiança limitada", "Limited confidence")
              : t("Pedido e valor identificados", "Request and amount identified")}</strong></p>
            <p>{!hasRequest
              ? t("Não localizar um pedido não exclui urgência. Confira os pedidos no original.", "A missed request may still be urgent. Check the original document.")
              : t("Confira o pedido e o valor nas páginas originais.", "Check the request and amount on the source pages.")}</p>
            {pdf.evidence.some(f => f.check === "written") && <p role="alert">{t("Valor lido por extenso. Confira a conversão no original.", "Amount read from words. Verify the conversion against the original.")}</p>}
            {corrected && <p role="alert">{t("Valor retificado. Compare o trecho anterior com a retificação antes de aprovar.", "Corrected amount. Compare the original passage and the correction before approval.")}</p>}
            {pdf.evidence.some(f => f.check === "wording") && <p role="alert">{t("Não foi possível conciliar os algarismos com o valor por extenso. Confira ambos no original.", "Could not reconcile the digits with the written amount. Check both in the original.")}</p>}
            {pdf.evidence.some(f => f.kind === "uncertain" && !f.check) && <p role="alert">{t("Quantia ambígua. Confira o trecho.", "Ambiguous amount. Check the excerpt.")}</p>}
            {pdf.conflict && <p role="alert">{t("Valores divergentes. Confirme a quantia ou encaminhe.", "Conflicting amounts. Verify the amount or refer.")}</p>}
            {pdf.scanPages.length > 0 && <p role="alert">{scanLabel} · {pdf.scanPages.join(", ")}. {t("Encaminhe para revisão manual. Se ilegível, solicite uma cópia.", "Refer for manual review. If illegible, request a new copy.")}</p>}
          </>}
          {narrated && <p role="alert" data-decision-warning>{t("O título indica uma decisão. O pedido pode ser apenas um relato. Confira o que o juízo decidiu antes de tratar o caso como urgente.",
            "The heading suggests a ruling. The request may be reported speech. Check the court’s decision before treating this as urgent.")}</p>}
          {!narrated && (!pdf || hasRequest) && <p>{hasRequest ? t("O pedido expresso exige conferência prioritária.","The explicit request requires priority review.")
            : current.priority ? t("Os valores das páginas 1 e 2 divergem. Confira a fonte ou encaminhe o caso.","The amounts on pages 1 and 2 disagree. Verify the source or refer the case.")
            : t("A tutela aparece apenas em um precedente. A regra dispensa revisão.","Relief is mentioned only in a precedent. The rule skips review.")}</p>}
          <dl><dt>{t("Pedido de tutela","Relief requested")}</dt><dd>{narrated || (pdf?.suggestions.length && !hasRequest) ? t("Conferir contexto","Check context") : hasRequest ? t("Sim","Yes") : t("Não identificado","Not identified")}</dd>
          <dt>{corrected ? t("Valor retificado","Corrected amount") : t("Valor original","Original amount")}</dt><dd>{current.cents === null ? t("Indeterminado","Unconfirmed") : money(current.cents)}</dd></dl>
          {done ? <div role="status"><strong><CircleCheck/> {status(done)}</strong>
            {done.action === "approved" && done.cents !== null && <p>{money(done.cents)}</p>}
            {pending.length > 0 && <button className="primary" onClick={() => choose(pending[0].id)}>{t("Próximo caso","Next case")}<ChevronRight/></button>}
            <button disabled={blocked} onClick={() => decide("undone")}>{t("Desfazer decisão","Undo decision")}</button>
          </div> : current.priority && <>
            <label>{t("Corrigir valor (R$)","Correct amount (BRL)")}
              <input inputMode="decimal" placeholder={current.cents === null ? t("Informe o valor","Enter amount") : corrected ? t("Manter retificado","Keep corrected amount") : t("Manter original","Keep original")} value={amount} onChange={e => {edit(e.target.value); verify(false)}}/>
            </label>
            {amount && cents === null && <p role="alert">{t("Use até 10 dígitos e 2 casas decimais, sem milhar.","Use up to 10 digits and 2 decimals, without grouping.")}</p>}
            {requiresCheck && !pdf?.scanPages.length && !!current.evidence.length &&
              <label className="verification"><input type="checkbox" checked={verified} onChange={e => verify(e.target.checked)}/>
                {t("Conferi a urgência e o valor no original.", "I checked urgency and amount in the original.")}</label>}
            <button className="primary" disabled={blocked || !!pdf?.partial || (requiresCheck && !verified) || cents === null || !!pdf?.scanPages.length || !current.evidence.length} onClick={() => decide("approved")}><Check/>{t("Aprovar","Approve")}</button>
            <button className="outline" disabled={blocked} onClick={() => decide("forwarded")}><ArrowUpRight/>{t("Encaminhar para análise","Refer for review")}</button>
          </>}
          {pdf && enabled && !pdf.partial && <Delivery
            key={caseKey(current) + JSON.stringify(pdfHistory)}
            pdf={pdf} review={done} history={pdfHistory}
            disabled={!!amount || !!log.error} t={t}/>}
          {!log.error && <small>{t("Simulação por regras. Decisões e valores ficam no histórico deste navegador.","Rule-based simulation. Decisions and amounts are saved in this browser’s history.")}</small>}
        </section>
      </div>}
      {view !== "intro" && view !== "dossier" && !stored && <div className="actions">
        {view === "review" && <button onClick={() => navigate("queue")}><ArrowLeft/>{t("Voltar à fila","Back to queue")}</button>}
        <button onClick={exportResults}><Download/>{t("Exportar JSON","Export JSON")}</button>
        <button onClick={() => reset(true)}><RotateCcw/>{t("Reiniciar","Reset")}</button>
      </div>}
    </main>
    <footer><strong>Maria Beatriz Paschoal</strong><span>{stored ? t("Banco local · PDFs sintéticos","Local database · Synthetic PDFs") : imports.length ? t("PDFs locais · Arquivos temporários","Local PDFs · Temporary files") : mode + t(" · Dados sintéticos"," · Synthetic data")}</span></footer>
    {pdf && page && <PageViewer key={selected+"-"+page} scan={pdf.scanPages.includes(page)} file={pdf.file} page={page} t={t} close={() => preview(null)}/>}
    {(resetting || eraseKey) && <dialog aria-labelledby="confirm" ref={el => {if (el && !el.open) el.showModal()}} onCancel={() => {reset(false); setEraseKey(null)}}>
      <h2 id="confirm">{resetting ? t("Apagar todo o histórico e fechar os PDFs?","Delete all history and close PDFs?") :
        t("Excluir as decisões deste caso?","Delete this case’s decisions?")}</h2>
      <p>{t("A exclusão neste navegador não pode ser desfeita.","Deletion in this browser cannot be undone.")}</p>
      {enabled && <p>{t("Os registros enviados ao fluxo local permanecem no banco local.","Records sent through the local workflow remain in the local database.")}</p>}
      <button onClick={() => {reset(false); setEraseKey(null)}}>{t("Cancelar","Cancel")}</button>
      <button className="primary" onClick={erase}>{resetting ? t("Reiniciar","Reset") : t("Excluir","Delete")}</button>
    </dialog>}
  </>
}

const root = createRoot(document.getElementById("root")!)
function mount() {
if(location.hash==="#pilot" || location.hash==="#pilot-en"){
  root.render(<PilotPanel initialEnglish={location.hash==="#pilot-en"||document.documentElement.lang==="en"}/>)
  window.scrollTo(0,0)
  return
}
root.render(<main>Carregando…</main>)
fetch("./api/cases.json").then(response => {
  if (!response.ok) throw Error()
  return response.json()
}).then(data => {
  if (!data.cases?.length) throw Error()
  if(!["#pilot","#pilot-en"].includes(location.hash))root.render(<App data={data}/>)
}).catch(() => root.render(<main role="alert">Falha ao carregar os casos. <button onClick={() => location.reload()}>Tentar novamente</button></main>))
}
window.addEventListener("hashchange",mount)
mount()
