import { attributionLabel } from "./attribution"
import { useEffect, useRef, useState } from "react"
import { ChevronRight, RefreshCw, FileSearch, Search } from "lucide-react"
import { FolderReport, type FolderStatus } from "./FolderReport"
import type { Analysis } from "./PdfTools"
import { readerVersion, type Entry, type Review } from "./history"

type Summary = {
  reader: string
  sha256: string
  pages: number
  priority: number
  cents: number | null
  needsReview: boolean
  state: "pending" | "approved" | "forwarded"
}
export type Saved = Omit<Analysis, "source" | "profile"> & {
  source: {sha256: string; pages: number}
  reader: string
  history: Entry[]
  review: Review | null
}
type Props = {
  t: (pt: string, en: string) => string
  kinds: Record<string, string>
  money: (cents: number) => string
  resume: (file: File, data: Analysis, saved: Saved) => boolean
}

async function readQueue(params: URLSearchParams, signal: AbortSignal) {
  const response = await fetch("./api/pdf-queue?" + params, {
    headers: {"X-LegalFlow": "pdf:v3"}, cache: "no-store", signal
  })
  if (!response.ok) throw Error("Queue unavailable")
  return response.json()
}

export function StoredQueue({ t, kinds, money, resume }: Props) {
  const [folder, setFolder] = useState<FolderStatus>()
  const [rows, setRows] = useState<Summary[]>([])
  const [filter, setFilter] = useState("all")
  const [draft, setDraft] = useState("")
  const [query, setQuery] = useState("")
  const [page, setPage] = useState(1)
  const [size, setSize] = useState(25)
  const [counts, setCounts] = useState<Record<string,number>>({})
  const [pages, setPages] = useState(1)
  const [jump, setJump] = useState("1")
  const top = useRef<HTMLDivElement>(null)
  const [version, refresh] = useState(0)
  const [hash, select] = useState("")
  const [reader, setReader] = useState("")
  const [item, show] = useState<Saved>()
  const requestKey = JSON.stringify([hash,reader,version,query,page,size,filter])
  const [loaded, setLoaded] = useState({key:"", ok:false})
  const phase = loaded.key !== requestKey ? "loading" : loaded.ok ? "ready" : "error"
  const [match, setMatch] = useState("")
  const fileInput = useRef<HTMLInputElement>(null)
  const attachment = useRef<AbortController | null>(null)
  const detail = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    const controller = new AbortController()
    const { signal } = controller
    show(undefined)
    setMatch("")
    const params = hash ? new URLSearchParams({sha256:hash,reader}) :
      new URLSearchParams({q:query, state:filter, page:String(page), size:String(size)})
    readQueue(params, signal).then(data => {
      if (signal.aborted) return
      if (hash) show(data)
      else {
        setFolder(data.folder)
        setRows(data.cases)
        setCounts(data.counts)
        setPages(data.pages)
        setPage(data.page)
        setJump(String(data.page))
      }
      setLoaded({key:requestKey, ok:true})
    }).catch(() => { if (!signal.aborted) setLoaded({key:requestKey, ok:false}) })
    return () => { controller.abort(); attachment.current?.abort() }
  }, [requestKey])
  useEffect(() => { if (item) detail.current?.focus() }, [item])

  async function attach(file: File) {
    if (!item) return
    attachment.current?.abort()
    const controller = new AbortController()
    attachment.current = controller
    const timeout = setTimeout(() => controller.abort(),45_000)
    setMatch("reading")
    try {
      const {readPdf} = await import("./pdf")
      const data = await readPdf(file, controller.signal)
      controller.signal.throwIfAborted()
      if (!fileInput.current) return
      if (data.source.sha256 !== item.source.sha256) setMatch("wrong")
      else if (!resume(file, data, item)) setMatch("conflict")
    } catch {
      if (attachment.current === controller && fileInput.current) setMatch("invalid")
    } finally {
      clearTimeout(timeout)
      if (attachment.current === controller) attachment.current = null
    }
  }

  const labels = {
    pending: t("Pendente","Pending"), forwarded: t("Encaminhado","Referred"), approved: t("Aprovado","Approved")
  }
  const groups = [
    ["all", t("Todos","All")], ["pending", t("Pendentes","Pending")],
    ["urgent", t("Urgentes","Urgent")], ["forwarded", t("Encaminhados","Referred")],
    ["approved", t("Aprovados","Approved")]
  ]
  function move(next: number) {
    setPage(next)
    top.current?.scrollIntoView({block:"start"})
  }
  function search(value: string) {
    setDraft(value)
    setQuery(value.trim())
    setPage(1)
    refresh(v => v+1)
  }
  const amount = (c: number | null) => c === null ? t("Indeterminado","Unconfirmed") : money(c)
  const errors: Record<string,string> = {
    wrong: t("O PDF é diferente. Selecione o arquivo original.","Different PDF. Select the original file."),
    conflict: t("Histórico ou extração incompatível. Confira os dados antes de continuar.","History or extraction mismatch. Check the records before continuing."),
    invalid: t("Não foi possível ler o arquivo.","Could not read this file.")
  }
  return <section className="stored">
    <div className="stored-tools" ref={top}>
      {hash ? <button className="outline" disabled={match==="reading"} onClick={() => select("")}>{t("Voltar aos registros","Back to records")}</button>
        : <span>{t("PDFs recebidos pelo fluxo local · Somente envios confirmados","PDFs received via the local workflow · Confirmed submissions only")}</span>}
      <button disabled={phase==="loading" || match==="reading"} onClick={() => refresh(v => v+1)}><RefreshCw/>{t("Atualizar","Refresh")}</button>
    </div>
    {!hash && folder && phase==="ready" && <FolderReport folder={folder} t={t}/>}
    {!hash && <form className="queue-search" role="search" onSubmit={e => {e.preventDefault(); search(draft)}}>
      <input type="search" maxLength={120} value={draft} onChange={e => setDraft(e.target.value)}
        aria-label={t("Buscar na fila","Search queue")} placeholder={t("Início do ID ou trecho da evidência","ID prefix or evidence excerpt")}/>
      <button className="primary"><Search/>{t("Buscar","Search")}</button>
      {(query || draft) && <button type="button" onClick={() => search("")}>{t("Limpar","Clear")}</button>}
    </form>}
    {phase === "loading" ? <p role="status">{t("Carregando…","Loading…")}</p>
      : phase === "error" ? <p role="alert" className="warning">{t("Consulta indisponível. Confira a API de recebimento e atualize.","Queue unavailable. Check the intake API and refresh.")}</p>
      : item ? <div className="workspace">
        <article>
          <h2 tabIndex={-1} ref={detail}>PDF · {item.source.sha256.slice(0,12)}</h2>
          <details><summary>SHA-256</summary><code>{item.source.sha256}</code></details>
          {!item.evidence.length && <p>{t("Nenhum trecho reconhecido.","No recognized excerpts.")}</p>}
          {item.evidence.map((f,i) => <div className="excerpt" key={i}>
            <span>{t("Página","Page")} {f.page} · {kinds[f.kind]}{attributionLabel(f,t)} {f.check === "wording" && t("· Divergência por extenso","· Written amount mismatch")}</span>
            <p><mark lang="pt-BR">{f.quote}</mark></p>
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
          <small>{item.reader!==readerVersion ? t("Leitor anterior. Reabrir inicia uma revisão separada.", "Previous reader. Reopening starts a separate review.") : t("Para revisar, reabra o mesmo PDF. O histórico compatível será recuperado neste navegador. Reenvie as alterações ao fluxo local.","Reopen the same PDF to review. Matching history will be restored in this browser. Resend changes to the local workflow.")}</small>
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
          <button key={key} aria-pressed={filter===key} onClick={() => {setFilter(key);setPage(1)}}>{label} · {counts[key]}</button>)}</div>
        <div className="queue-range">
          <span role="status">{rows.length ? ((page-1)*size+1)+"–"+((page-1)*size+rows.length) : 0} {t("de","of")} {counts[filter]}{query && <> · “{query}”</>}</span>
          <label>{t("Por página","Per page")} <select value={size} onChange={e=>{setSize(Number(e.target.value));setPage(1)}}>
            {[10,25,50,100].map(n=><option key={n}>{n}</option>)}
          </select></label>
        </div>
        <div className="list">
          {!counts.all && !query ? <p>{t("Nenhum PDF recebido. Abra um PDF fictício nesta sessão e envie ao fluxo local.","No PDFs received. Open a synthetic PDF in this session and send it to the local workflow.")}</p>
            : !rows.length && <p>{query ? t("Nenhum PDF corresponde à busca e ao filtro.","No PDFs match the search and filter.")
              : t("Nenhum PDF neste filtro.","No PDFs match this filter.")}</p>}
          {rows.map(row => <button key={row.reader+row.sha256} className="row" onClick={() => {setReader(row.reader);select(row.sha256)}}>
            <span className="id">{row.reader.slice(4)} · {row.sha256.slice(0,10)}</span>
            <b>{amount(row.cents)}<small>{row.pages} {t("pág.","pp.")} {row.needsReview && t("· Confiança limitada","· Limited confidence")}</small></b>
            <span className={"tag "+(row.state==="approved" ? "green" : row.state==="pending" && row.priority===1 ? "red" : "gold")}>
              {labels[row.state]}{row.state==="pending" && row.priority===1 && t(" · Urgente"," · Urgent")}
            </span><ChevronRight/>
          </button>)}
        </div>
        {pages > 1 && <form className="queue-pages" onSubmit={e => {e.preventDefault();move(Number(jump))}}>
          <button type="button" className="outline" disabled={page===1} onClick={()=>move(page-1)}>{t("Anterior","Previous")}</button>
          <label>{t("Página","Page")} <input type="number" required min={1} max={pages} value={jump}
            onChange={e=>setJump(e.target.value)}/> / {pages}</label>
          <button type="submit">{t("Ir","Go")}</button>
          <button type="button" className="outline" disabled={page===pages} onClick={()=>move(page+1)}>{t("Próxima","Next")}</button>
        </form>}
      </>}
  </section>
}
