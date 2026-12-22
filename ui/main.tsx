import React, { useEffect, useState } from "react"
import { createRoot } from "react-dom/client"
import { RotateCcw, Download, Check, ArrowUpRight, FileText, ChevronRight, CircleCheck, Languages, ArrowLeft } from "lucide-react"
import "@fontsource-variable/public-sans"
import "./style.css"

import { PdfTools, PageViewer, type Analysis } from "./PdfTools"
import type { Fact } from "./evidence"
type Case = Partial<Analysis> & { id: number; priority: number | null; cents: number | null; evidence: Fact[]; reason: string }
type Data = { mode: "snapshot" | "api"; cases: Case[] }
type Review = { cents: number | null; action: "approved" | "forwarded" }

function App({ data }: { data: Data }) {
  const [english, setEnglish] = useState(false)
  const [selected, select] = useState(data.cases[0].id)
  const [reviews, save] = useState<Record<number, Review>>({})
  const [view, setView] = useState<"home" | "queue" | "review">("home")
  const [filter, setFilter] = useState(0)
  const [sheet, setSheet] = useState(0)
  const heading = React.useRef<HTMLHeadingElement>(null)
  const idLabel = (id: number) => "LF-" + String(id).padStart(3, "0")
  const [resetting, reset] = useState(false)
  const [amount, edit] = useState("")
  const t = (pt: string, en: string) => english ? en : pt
  const [imports, setImports] = useState<(Analysis & { id: number; file: File })[]>([])
  const [generation, restart] = useState(0)
  const [page, preview] = useState<number | null>(null)
  const cases: Case[] = [...data.cases, ...imports.map(({file, ...item}) => item)]
  const pdf = imports.find(item => item.id === selected)
  const current = cases.find(c => c.id === selected)!
  const done = reviews[selected]
  const pending = cases.filter(c => c.priority && !reviews[c.id])
    .sort((a,b) => (a.priority ?? 3) - (b.priority ?? 3) || a.id - b.id)
  const money = (value: number) => new Intl.NumberFormat(english ? "en-US" : "pt-BR", {
    style: "currency", currency: "BRL"
  }).format(value / 100)
  const title = (c: Case) => c.source?.name || (c.priority === 1 ? t("Tutela de urgência","Urgent relief")
    : c.priority ? t("Valores divergentes","Conflicting amounts") : t("Citação de precedente","Cited precedent"))
  const status = (r: Review) => r.action === "approved" ? t("Aprovado","Approved") : t("Encaminhado","Referred")
  const hasRequest = current.evidence.some(f => f.kind === "request")
  const kinds: Record<string, string> = {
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

  function navigate(next: typeof view) {
    if (next === "home") setFilter(0)
    setView(next)
    requestAnimationFrame(() => {
      heading.current?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    })
  }

  function choose(id: number) {
    select(id)
    edit("")
    setSheet(0)
    navigate("review")
  }

  function exportResults() {
    const rows = cases.map(c => ({ ...c, review: reviews[c.id] ?? null }))
    const url = URL.createObjectURL(new Blob([JSON.stringify(rows, null, 2)], {type:"application/json"}))
    const link = document.createElement("a")
    link.href = url
    link.download = "legalflow.json"
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function decide(action: Review["action"]) {
    save({ ...reviews, [selected]: { action, cents: action === "approved" ? cents : current.cents } })
    edit("")
  }

  const groups = [
    { label: t("Recebidas","Received"), rows: cases },
    { label: t("Pendentes","Pending"), rows: pending },
    { label: t("Urgentes","Urgent"), rows: pending.filter(c => c.priority === 1) },
    { label: t("Revisadas","Reviewed"), rows: cases.filter(c => reviews[c.id]) }
  ]
  const pages = [...new Set(current.evidence.map(f => f.page))].sort((a,b) => a-b)
  const mode = data.mode === "api" ? "FastAPI" : t("Exemplos pré-processados","Precomputed examples")
  const tabs = { home: t("Visão geral","Overview"), queue: t("Fila","Queue"), review: t("Revisão","Review") }

  return <>
    <header>
      <button className="brand" onClick={() => navigate("home")}><img src="./mark.svg" alt=""/>LegalFlow AI</button>
      <nav aria-label={t("Navegação principal","Main navigation")}>
        {(Object.keys(tabs) as (keyof typeof tabs)[]).map(key =>
          <button key={key} aria-current={view === key ? "page" : undefined}
            onClick={() => { if (key === "queue") setFilter(0); navigate(key) }}>{tabs[key]}</button>)}
      </nav>
      <button className="language" aria-label={english ? "PT" : "EN"} title={english ? "Português" : "English"} onClick={() => setEnglish(!english)}><Languages/>{english ? "PT" : "EN"}</button>
    </header>
    <main className={view}>
      {view === "home" ? <div className="hero">
        <div className="copy">
          <div className="kicker">{t("Triagem de petições","Petition review")}</div>
          <h1 ref={heading} tabIndex={-1}>{t("Leia os","Read the")}<br/>{t("sinais","signs")}<em>.</em></h1>
          <p>{t("Confira o pedido de tutela e compare os valores citados na petição.","Check the request for relief and compare the amounts in the petition.")}</p>
          <button className="primary" onClick={() => choose(pending[0]?.id ?? selected)}>
            {t("Revisar petição","Review petition")}<ArrowUpRight/></button>
        </div>
        <img className="art" src="./wave.svg" alt=""/>
      </div> : <div className="mast">
        <div>
          <div className="kicker">{view === "queue" ? t("Triagem de petições","Petition review") :
            idLabel(selected) + " · " + (pdf ? t("PDF local","Local PDF") : mode)}</div>
          <h1 ref={heading} tabIndex={-1}>{view === "queue" ? t("Fila de revisão","Review queue") : t("Revisão da petição","Petition review")}<em>.</em></h1>
        </div>
        <img className="ribbon" src="./ribbon.svg" alt=""/>
      </div>}
      {view === "home" && <div className="metrics">
        {groups.map(({label,rows},i) => <button key={i} onClick={() => {setFilter(i); navigate("queue")}}>
          <span>{label}</span><strong>{rows.length}<ArrowUpRight/></strong>
        </button>)}
      </div>}
      <PdfTools key={generation} t={t} add={(file, result) => {
        const existing = imports.find(item => item.source.sha256 === result.source.sha256)
        const id = existing?.id ?? Math.max(...cases.map(c => c.id)) + 1
        if (!existing) setImports([...imports, { ...result, id, file }])
        setFilter(0)
        choose(id)
        return !existing
      }}/>
      {view === "queue" && <>
        <div className="pager">{groups.map(({label,rows},i) =>
          <button key={i} aria-pressed={filter === i} onClick={() => setFilter(i)}>{label} · {rows.length}</button>)}</div>
        <section className="list">
          {!groups[filter].rows.length && <p>{t("Nenhuma petição neste filtro.","No petitions match this filter.")}</p>}
          {[...groups[filter].rows].sort((a,b) => Number(!!reviews[a.id]) - Number(!!reviews[b.id]) || (a.priority ?? 3) - (b.priority ?? 3) || a.id - b.id).map(c =>
            <button key={c.id} className="row" aria-pressed={selected === c.id} onClick={() => choose(c.id)}>
              <span className="id">{idLabel(c.id)}</span>
              <b>{title(c)}</b>
              <span className={"tag " + (reviews[c.id] ? "green" : c.priority === 1 ? "red" : c.priority ? "gold" : "")}>
                {reviews[c.id] ? status(reviews[c.id]) : c.priority === 1 ? t("Prioritária","Priority") : c.source ? t("Revisar PDF","Review PDF") : c.priority ? t("Conferir valor","Check amount") : t("Fora da fila","No review needed")}
              </span>
              <ChevronRight/>
            </button>)}
        </section>
      </>}
      {view === "review" && <div className="workspace">
        <section className="file">
          <div className="controls">
            <h2>{t("Petição inicial","Initial petition")}</h2>
            {pages.length > 1 && <div className="pager">
              {pages.length > 4 ? <select aria-label={t("Evidências por página","Evidence by page")} value={sheet} onChange={e => setSheet(Number(e.target.value))}>
                <option value={0}>{t("Todas","All")}</option>
                {pages.map(n => <option key={n} value={n}>{t("Página","Page")} {n}</option>)}
              </select> : [0,...pages].map(n => <button key={n} aria-pressed={sheet === n} onClick={() => setSheet(n)}>
                {n ? t("Pág. ","Pg. ") + n : t("Todas","All")}</button>)}
            </div>}
          </div>
          <article key={selected}>
            {pdf && <p className="source">{pdf.source.name} · {pdf.source.pages} {t("páginas","pages")}</p>}
            {pdf && <details><summary>{t("Abrir página original", "View original page")}</summary>
              <div className="pages">{Array.from({length: pdf.source.pages}, (_, index) =>
                <button key={index} className="outline" onClick={() => preview(index + 1)}>{index + 1}</button>)}</div>
            </details>}
            {!current.evidence.length && <p>{t("Nenhum trecho reconhecido. Confira o original.", "No recognized excerpts. Check the original.")}</p>}
            {current.evidence.filter(f => !sheet || sheet === f.page).map((fact,i) => <div className="excerpt" key={i}>
              {pdf ? <button className="outline" onClick={() => preview(fact.page)}>
                <FileText/>{t("Página","Page")} {fact.page} · {kinds[fact.kind]}
              </button> : <span>{t("Página","Page")} {fact.page}</span>}
              <p><mark>{fact.quote}</mark></p>
            </div>)}
          </article>
        </section>
        <section className="decision">
          <h2>{t("Análise do caso","Case analysis")}</h2>
          {pdf && <>
            <p>{t("Confira os trechos na página original antes de decidir.", "Verify each excerpt on the source page before deciding.")}</p>
            {pdf.evidence.some(f => f.kind === "uncertain") && <p role="alert">{t("Quantia ambígua. Confira o trecho.", "Ambiguous amount. Check the excerpt.")}</p>}
            {pdf.conflict && <p role="alert">{t("Valores divergentes. Confirme a quantia ou encaminhe.", "Conflicting amounts. Verify the amount or refer.")}</p>}
            {pdf.unreadable.length > 0 && <p role="alert">{t("Páginas sem texto legível", "Pages without readable text")} · {pdf.unreadable.join(", ")}. {t("Encaminhe para revisão manual.", "Refer for manual review.")}</p>}
          </>}
          {(!pdf || hasRequest) && <p>{hasRequest ? t("O pedido expresso exige conferência prioritária.","The explicit request requires priority review.")
            : current.priority ? t("Os valores das páginas 1 e 2 divergem. Confira a fonte ou encaminhe o caso.","The amounts on pages 1 and 2 disagree. Verify the source or refer the case.")
            : t("A tutela aparece apenas em um precedente. A regra dispensa revisão.","Relief is mentioned only in a precedent. The rule skips review.")}</p>}
          <dl><dt>{t("Pedido de tutela","Relief requested")}</dt><dd>{hasRequest ? t("Sim","Yes") : t("Não identificado","Not identified")}</dd>
          <dt>{t("Valor original","Original amount")}</dt><dd>{current.cents === null ? t("Indeterminado","Unconfirmed") : money(current.cents)}</dd></dl>
          {done ? <div role="status"><strong><CircleCheck/> {status(done)}</strong>
            {done.action === "approved" && done.cents !== null && <p>{money(done.cents)}</p>}
            {pending.length > 0 && <button className="primary" onClick={() => choose(pending[0].id)}>{t("Próximo caso","Next case")}<ChevronRight/></button>}
            <button onClick={() => {const next = {...reviews}; delete next[selected]; save(next)}}>{t("Desfazer decisão","Undo decision")}</button>
          </div> : current.priority && <>
            <label>{t("Corrigir valor (R$)","Correct amount (BRL)")}
              <input inputMode="decimal" placeholder={current.cents === null ? t("Informe o valor","Enter amount") : t("Manter original","Keep original")} value={amount} onChange={e => edit(e.target.value)}/>
            </label>
            {amount && cents === null && <p role="alert">{t("Use até 10 dígitos e 2 casas decimais, sem milhar.","Use up to 10 digits and 2 decimals, without grouping.")}</p>}
            <button className="primary" disabled={cents === null || !!pdf?.unreadable.length || !current.evidence.length} onClick={() => decide("approved")}><Check/>{t("Aprovar","Approve")}</button>
            <button className="outline" onClick={() => decide("forwarded")}><ArrowUpRight/>{t("Encaminhar para análise","Refer for review")}</button>
          </>}
          <small>{t("Simulação por regras. As decisões duram até recarregar a página.","Rule-based simulation. Decisions last until you reload.")}</small>
        </section>
      </div>}
      <div className="actions">
        {view === "review" && <button onClick={() => navigate("queue")}><ArrowLeft/>{t("Voltar à fila","Back to queue")}</button>}
        <button onClick={exportResults}><Download/>{t("Exportar JSON","Export JSON")}</button>
        <button onClick={() => reset(true)}><RotateCcw/>{t("Reiniciar","Reset")}</button>
      </div>
    </main>
    <footer><strong>Maria Beatriz Paschoal</strong><span>{imports.length ? t("PDFs locais · Sessão temporária","Local PDFs · Temporary session") : mode + t(" · Dados sintéticos"," · Synthetic data")}</span></footer>
    {pdf && page && <PageViewer file={pdf.file} page={page} t={t} close={() => preview(null)}/>}
    {resetting && <dialog ref={el => {if (el && !el.open) el.showModal()}} onCancel={() => reset(false)}>
      <h2>{t("Limpar PDFs e decisões desta sessão?","Clear PDFs and decisions?")}</h2>
      <button onClick={() => reset(false)}>{t("Cancelar","Cancel")}</button>
      <button className="primary" onClick={() => {restart(generation + 1); setImports([]); save({}); select(data.cases[0].id); setFilter(0); setSheet(0); edit(""); navigate("home"); reset(false)}}>{t("Reiniciar","Reset")}</button>
    </dialog>}
  </>
}

const root = createRoot(document.getElementById("root")!)
root.render(<main>Carregando…</main>)
fetch("./api/cases.json").then(response => {
  if (!response.ok) throw Error()
  return response.json()
}).then(data => {
  if (!data.cases?.length) throw Error()
  root.render(<App data={data}/>)
}).catch(() => root.render(<main role="alert">Falha ao carregar os casos. <button onClick={() => location.reload()}>Tentar novamente</button></main>))
