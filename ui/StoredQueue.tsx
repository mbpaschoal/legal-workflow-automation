import { useEffect, useRef, useState } from "react"
import { ChevronRight, RefreshCw, FileSearch } from "lucide-react"
import type { Analysis } from "./PdfTools"
import type { Entry, Review } from "./history"

type Summary = {
  sha256: string
  pages: number
  priority: number
  cents: number | null
  needsReview: boolean
  state: "pending" | "approved" | "forwarded"
}
export type Saved = Omit<Analysis, "source"> & {
  source: {sha256: string; pages: number}
  history: Entry[]
  review: Review | null
}
type Props = {
  t: (pt: string, en: string) => string
  kinds: Record<string, string>
  money: (cents: number) => string
  resume: (file: File, data: Analysis, saved: Saved) => boolean
}

async function readQueue(hash: string, signal: AbortSignal) {
  const response = await fetch("./api/pdf-queue" + (hash ? "?sha256=" + hash : ""), {
    headers: {"X-LegalFlow": "pdf:v3"}, cache: "no-store", signal
  })
  if (!response.ok) throw Error("Queue unavailable")
  return response.json()
}

export function StoredQueue({ t, kinds, money, resume }: Props) {
  const [rows, setRows] = useState<Summary[]>([])
  const [filter, setFilter] = useState("all")
  const [version, refresh] = useState(0)
  const [hash, select] = useState("")
  const [item, show] = useState<Saved>()
  const [phase, setPhase] = useState("loading")
  const [match, setMatch] = useState("")
  const fileInput = useRef<HTMLInputElement>(null)
  const detail = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    setPhase("loading")
    show(undefined)
    setMatch("")
    readQueue(hash, signal).then(data => {
      if (signal.aborted) return
      if (hash) show(data)
      else setRows(data.cases)
      setPhase("ready")
    }).catch(() => { if (!signal.aborted) setPhase("error") })
    return () => controller.abort()
  }, [hash, version])
  useEffect(() => { if (item) detail.current?.focus() }, [item])

  async function attach(file: File) {
    if (!item) return
    setMatch("reading")
    try {
      const {readPdf} = await import("./pdf")
      const data = await readPdf(file)
      if (!fileInput.current) return
      if (data.source.sha256 !== item.source.sha256) setMatch("wrong")
      else if (!resume(file, data, item)) setMatch("conflict")
    } catch { setMatch("invalid") }
  }

  const labels = {
    pending: t("Pendente","Pending"), forwarded: t("Encaminhado","Referred"), approved: t("Aprovado","Approved")
  }
  const groups = [
    ["all", t("Todos","All")], ["pending", t("Pendentes","Pending")],
    ["urgent", t("Urgentes","Urgent")], ["forwarded", t("Encaminhados","Referred")],
    ["approved", t("Aprovados","Approved")]
  ]
  const subset = (key:string) => rows.filter(r => key === "all" || r.state === key ||
    (key === "urgent" && r.state === "pending" && r.priority === 1))
  const amount = (c: number | null) => c === null ? t("Indeterminado","Unconfirmed") : money(c)
  const errors: Record<string,string> = {
    wrong: t("O PDF é diferente. Selecione o arquivo original.","Different PDF. Select the original file."),
    conflict: t("Histórico ou extração incompatível. Confira os dados antes de continuar.","History or extraction mismatch. Check the records before continuing."),
    invalid: t("Não foi possível ler o arquivo.","Could not read this file.")
  }
  return <section className="stored">
    <div className="stored-tools">
      {hash ? <button className="outline" disabled={match==="reading"} onClick={() => select("")}>{t("Voltar aos registros","Back to records")}</button>
        : <span>{t("PDFs recebidos pelo n8n · Somente envios confirmados","PDFs received via n8n · Confirmed submissions only")}</span>}
      <button disabled={phase==="loading" || match==="reading"} onClick={() => refresh(v => v+1)}><RefreshCw/>{t("Atualizar","Refresh")}</button>
    </div>
    {phase === "loading" ? <p role="status">{t("Carregando…","Loading…")}</p>
      : phase === "error" ? <p role="alert" className="warning">{t("Consulta indisponível. Confira a API de recebimento e atualize.","Queue unavailable. Check the intake API and refresh.")}</p>
      : item ? <div className="workspace">
        <article>
          <h2 tabIndex={-1} ref={detail}>PDF · {item.source.sha256.slice(0,12)}</h2>
          <details><summary>SHA-256</summary><code>{item.source.sha256}</code></details>
          {!item.evidence.length && <p>{t("Nenhum trecho reconhecido.","No recognized excerpts.")}</p>}
          {item.evidence.map((f,i) => <div className="excerpt" key={i}>
            <span>{t("Página","Page")} {f.page} · {kinds[f.kind]} {f.check === "wording" && t("· Divergência por extenso","· Written amount mismatch")}</span>
            <p><mark>{f.quote}</mark></p>
          </div>)}
        </article>
        <aside className="decision">
          <h2>{labels[item.review?.action ?? "pending"]}</h2>
          <p>{item.priority===1 ? t("Pedido de tutela","Relief requested") : t("Pedido não identificado","No request detected")}</p>
          {item.needsReview && <p className="saved-alert">{t("Extração com confiança limitada","Limited extraction confidence")}</p>}
          {item.conflict && <p>{t("Valores divergentes","Conflicting amounts")}</p>}
          {!!item.unreadable.length && <p>{t("Páginas sem texto","Unreadable pages")} · {item.unreadable.join(", ")}</p>}
          <dl><dt>{t("Valor original","Original amount")}</dt><dd>{amount(item.cents)}</dd>
            {item.review?.action==="approved" && <><dt>{t("Aprovado","Approved")}</dt><dd>{amount(item.review.cents)}</dd></>}</dl>
          {item.history.map((e,i) => <p key={i}>{e.action==="undone" ? t("Decisão desfeita","Decision undone") : labels[e.action]}
            {e.action==="approved" && " · "+amount(e.cents)}<br/>{new Date(e.at).toLocaleString(t("pt-BR","en-US"))}</p>)}
          <small>{t("Para revisar, reabra o mesmo PDF. O histórico compatível será recuperado neste navegador. Reenvie as alterações ao n8n.","Reopen the same PDF to review. Matching history will be restored in this browser. Resend changes to n8n.")}</small>
          <input type="file" hidden accept="application/pdf,.pdf" ref={fileInput} onChange={e => {
            const file = e.currentTarget.files?.[0]
            e.currentTarget.value = ""
            if (file) void attach(file)
          }}/>
          <button className="primary" disabled={match==="reading"} onClick={() => fileInput.current?.click()}><FileSearch/>{t("Reabrir original","Reopen original")}</button>
          {errors[match] && <p role="alert">{errors[match]}</p>}
        </aside>
      </div> : <>
        <div className="pager">{groups.map(([key,label]) =>
          <button key={key} aria-pressed={filter===key} onClick={() => setFilter(key)}>{label} · {subset(key).length}</button>)}</div>
        <div className="list">
          {!rows.length ? <p>{t("Nenhum PDF recebido. Abra um PDF fictício nesta sessão e envie ao n8n local.","No PDFs received. Open a synthetic PDF in this session and send it to local n8n.")}</p>
            : !subset(filter).length && <p>{t("Nenhum PDF neste filtro.","No PDFs match this filter.")}</p>}
          {subset(filter).map(row => <button key={row.sha256} className="row" onClick={() => select(row.sha256)}>
            <span className="id">{row.sha256.slice(0,10)}</span>
            <b>{amount(row.cents)}<small>{row.pages} {t("pág.","pp.")} {row.needsReview && t("· Confiança limitada","· Limited confidence")}</small></b>
            <span className={"tag "+(row.state==="approved" ? "green" : row.state==="pending" && row.priority===1 ? "red" : "gold")}>
              {labels[row.state]}{row.state==="pending" && row.priority===1 && t(" · Urgente"," · Urgent")}
            </span><ChevronRight/>
          </button>)}
        </div>
      </>}
  </section>
}
