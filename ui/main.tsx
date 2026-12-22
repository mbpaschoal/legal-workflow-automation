import React, { useEffect, useState } from "react"
import { createRoot } from "react-dom/client"
import { Layers, RotateCcw, Download, Check, ArrowUpRight, FileText, ChevronRight, AlertTriangle, CircleCheck, Clock3, Languages, Scale, Inbox, ArrowLeft } from "lucide-react"
import "@fontsource-variable/public-sans"
import "./style.css"

type Fact = { page: number; quote: string; kind: string; cents?: number }
type Case = { id: number; priority: number | null; cents: number | null; evidence: Fact[]; reason: string }
type Data = { mode: "snapshot" | "api"; cases: Case[] }
type Review = { cents: number | null; action: "approved" | "forwarded" }

function App({ data }: { data: Data }) {
  const [english, setEnglish] = useState(false)
  const [selected, select] = useState(data.cases[0].id)
  const [reviews, save] = useState<Record<number, Review>>({})
  const [mobileOpen, open] = useState(false)
  const [resetting, reset] = useState(false)
  const [amount, edit] = useState("")
  const t = (pt: string, en: string) => english ? en : pt
  const current = data.cases.find(c => c.id === selected)!
  const done = reviews[selected]
  const pending = data.cases.filter(c => c.priority && !reviews[c.id])
  const urgent = pending.filter(c => c.priority === 1).length
  const money = (value: number) => new Intl.NumberFormat(english ? "en-US" : "pt-BR", {
    style: "currency", currency: "BRL"
  }).format(value / 100)
  const title = (c: Case) => c.priority === 1 ? t("Tutela de urgência","Urgent relief")
    : c.priority ? t("Valores divergentes","Conflicting amounts") : t("Citação de precedente","Cited precedent")
  const status = (r: Review) => r.action === "approved" ? t("Aprovado","Approved") : t("Encaminhado","Referred")
  const hasRequest = current.evidence.some(f => f.kind === "request")
  const cents = amount === "" ? current.cents : /^\d{1,10}([.,]\d{1,2})?$/.test(amount)
    ? Math.round(Number(amount.replace(",", ".")) * 100) : null

  useEffect(() => {
    document.documentElement.lang = english ? "en" : "pt-BR"
    document.title = "LegalFlow AI · " + (english ? "Review" : "Triagem")
  }, [english])

  function choose(id: number) {
    select(id)
    edit("")
    open(true)
  }

  function exportResults() {
    const rows = data.cases.map(c => ({ ...c, review: reviews[c.id] ?? null }))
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

  return <>
    <header><div className="bar">
      <strong className="brand"><Layers size={28}/>LegalFlow <small>AI</small></strong>
      <span className="mode">{t("Dados fictícios","Sample data")} · {data.mode === "api" ? "FastAPI" : t("Pré-processados","Precomputed")}</span>
      <button onClick={() => setEnglish(!english)}><Languages/>{english ? "PT" : "EN"}</button>
      <button onClick={() => reset(true)}><RotateCcw/>{t("Reiniciar","Reset")}</button>
    </div></header>
    <main className={mobileOpen ? "detail" : ""}>
      <div className="heading"><h1>{t("Triagem de petições","Petition review")}</h1>
        <button className="outline" onClick={exportResults}><Download/>{t("Exportar JSON","Export JSON")}</button>
      </div>
      <div className="summary">
        <span><Inbox/>{data.cases.length} {t("recebidas","received")}</span>
        <span><Clock3/>{pending.length} {t("pendentes","pending")}</span>
        <span><AlertTriangle/>{urgent} {t("com urgência","urgent")}</span>
        <span><CircleCheck/>{Object.keys(reviews).length} {t("revisadas","reviewed")}</span>
      </div>
      <div className="workspace">
        <aside><h2>{t("Fila de revisão","Review queue")}</h2>
          {[...data.cases].sort((a,b) => Number(!!reviews[a.id]) - Number(!!reviews[b.id])).map(c =>
            <button key={c.id} className="row" aria-pressed={selected === c.id} onClick={() => choose(c.id)}>
              <span className="id">LF-00{c.id}</span>
              <b>{title(c)}</b>
              <span className={"tag " + (reviews[c.id] ? "green" : c.priority === 1 ? "red" : c.priority ? "gold" : "")}>
                {reviews[c.id] ? status(reviews[c.id]) : c.priority === 1 ? t("Prioritária","Priority") : c.priority ? t("Conferir valor","Check amount") : t("Fora da fila","No review needed")}
              </span>
              <ChevronRight/>
            </button>)}
        </aside>
        <section className="file">
          <button className="back" onClick={() => open(false)}><ArrowLeft/>{t("Voltar à fila","Back to queue")}</button>
          <div className="filetitle"><FileText/> LF-00{selected} <span>{t("Trechos da petição","Petition excerpts")}</span></div>
          <article>
            <Scale size={28}/><h2>{t("Petição inicial","Initial petition")}</h2>
            {current.evidence.map((fact,i) => <div className="excerpt" key={i}>
              <span>{t("Página","Page")} {fact.page}</span>
              <p><mark>{fact.quote}</mark></p>
            </div>)}
          </article>
        </section>
        <section className="decision">
          <h2>{t("Análise do caso","Case analysis")}</h2>
          <p>{hasRequest ? t("O pedido expresso exige conferência prioritária.","The explicit request requires priority review.")
            : current.priority ? t("Os valores das páginas 1 e 2 divergem. Confira a fonte ou encaminhe o caso.","The amounts on pages 1 and 2 disagree. Verify the source or refer the case.")
            : t("A tutela aparece apenas em um precedente. A regra dispensa revisão.","Relief is mentioned only in a precedent. The rule skips review.")}</p>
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
            <button className="primary" disabled={cents === null} onClick={() => decide("approved")}><Check/>{t("Aprovar","Approve")}</button>
            <button className="outline" onClick={() => decide("forwarded")}><ArrowUpRight/>{t("Encaminhar para análise","Refer for review")}</button>
          </>}
          <small>{t("Simulação por regras. As decisões duram até recarregar a página.","Rule-based simulation. Decisions last until you reload.")}</small>
        </section>
      </div>
    </main>
    {resetting && <dialog ref={el => {if (el && !el.open) el.showModal()}} onCancel={() => reset(false)}>
      <h2>{t("Limpar as decisões desta sessão?","Clear this session’s decisions?")}</h2>
      <button onClick={() => reset(false)}>{t("Cancelar","Cancel")}</button>
      <button className="primary" onClick={() => {save({}); choose(data.cases[0].id); open(false); reset(false)}}>{t("Reiniciar","Reset")}</button>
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
