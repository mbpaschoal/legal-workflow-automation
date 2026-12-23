import { useLayoutEffect, useRef, useState } from "react"
import {
  dossierSources, isDossierReviewed, openDossier, reviewDossier, toggleDossierLink, type SourceId,
} from "./dossier"
import "./dossier.css"

function sourceById(id: SourceId) {
  return dossierSources.find(source => source.id === id)!
}

export function Dossier({ t }: { t: (pt: string, en: string) => string }) {
  const english = t("pt", "en") === "en"
  const [selected, select] = useState<SourceId>("initial")
  const [state, setState] = useState(openDossier)
  const evidenceHeading = useRef<HTMLHeadingElement>(null)
  const inspectAfterSelection = useRef(false)
  const source = sourceById(selected)
  const linked = state.linked.includes(selected)
  const reviewed = isDossierReviewed(state)
  const lastEvent = state.history.at(-1)
  const sourceName = (id: SourceId) => t(...sourceById(id).title)
  const page = (number: number) => `${t("Página", "Page")} ${number}`
  const money = new Intl.NumberFormat(t("pt-BR", "en-US"), { style: "currency", currency: "BRL" })
  const linkLabel = (isLinked: boolean) => isLinked ? t("Vinculada", "Linked") : t("Desvinculada", "Unlinked")
  const reviewLabel = reviewed ? t("Conferência registrada", "Review recorded") : t("Conferência pendente", "Review pending")
  const reviewUnavailable = reviewed || !state.linked.length

  useLayoutEffect(() => {
    if (inspectAfterSelection.current) {
      inspectAfterSelection.current = false
      evidenceHeading.current?.focus()
    }
  }, [selected])

  function inspect(id: SourceId) {
    if (id === selected) {
      evidenceHeading.current?.focus()
      return
    }
    inspectAfterSelection.current = true
    select(id)
  }

  function citation(id: SourceId) {
    return <button type="button" className="dossier-citation" onClick={() => inspect(id)}>
      {sourceName(id)} · {page(sourceById(id).page)}
    </button>
  }

  const changeLabel = (kind: "link" | "unlink") =>
    kind === "link" ? t("Vínculo adicionado", "Link added") : t("Vínculo removido", "Link removed")
  const status = lastEvent && lastEvent.kind !== "review"
    ? `${changeLabel(lastEvent.kind)} · ${sourceName(lastEvent.source)}. ${reviewLabel}.`
    : `${reviewLabel}.`
  const unlinked = dossierSources.filter(item => !state.linked.includes(item.id))
  const compareWith = state.linked.includes("receipt") ? "receipt" : "defense"
  const showConflict = state.linked.includes("initial") && state.linked.includes(compareWith)
  const replyLinked = state.linked.includes("reply")
  const appealLinked = state.linked.includes("appeal")
  const amounts = [
    { key: "requested", label: t("Valor pedido", "Amount requested"), source: "initial" },
    { key: "granted", label: t("Valor deferido", "Amount awarded"), source: "judgment" },
    { key: "contested", label: t("Valor impugnado", "Amount disputed"), source: "defense" },
  ] as const

  return <section className="dossier-preview" aria-labelledby="dossier-case-title" data-testid="dossier">
    <div className="dossier-intro">
      <div className="dossier-overline"><span className="dossier-ribbon" aria-hidden="true" /> DEMO-15</div>
      <h2 id="dossier-case-title">{t("Cobrança contestada", "Disputed charge")}</h2>
      <p>{t(
        "Prévia com peças sintéticas. As alterações e o histórico ficam na memória desta página até você recarregá-la. A versão persistente roda localmente, sem conexão.",
        "Preview with synthetic documents. Changes and history stay in this page’s memory until you reload it. The persistent version runs locally, offline.",
      )}</p>
    </div>
    <div className="dossier-layout">
      <div className="dossier-documents">
        <h3>{t("Peças do processo", "Case documents")}</h3>
        <ul className="dossier-sources">
          {dossierSources.map(item => <li key={item.id}>
            <button type="button" aria-pressed={item.id === selected} aria-controls="dossier-source-evidence"
              onClick={() => select(item.id)} data-testid={`dossier-source-${item.id}`}>
              <strong>{t(...item.title)}</strong>
              <span>{linkLabel(state.linked.includes(item.id))}</span>
            </button>
          </li>)}
        </ul>
        <section id="dossier-source-evidence" className="dossier-source-detail"
          aria-labelledby="dossier-source-title" data-testid="dossier-source-evidence">
          <p className="dossier-meta">{t(...source.role)} · {page(source.page)}</p>
          <h3 id="dossier-source-title" tabIndex={-1} ref={evidenceHeading}>{sourceName(source.id)}</h3>
          <blockquote lang="pt-BR">{source.quote}</blockquote>
          {english && <p className="dossier-translation">
            <strong>Translation for reference</strong> {source.translation}
          </p>}
          <button className="outline" type="button" onClick={() => setState(old => toggleDossierLink(old, selected))}
            data-testid="dossier-link-toggle">
            {linked ? t("Desvincular peça", "Unlink document") : t("Vincular peça", "Link document")}
          </button>
        </section>
      </div>
      <aside className="dossier-review-panel" aria-labelledby="dossier-review-title">
        <h3 id="dossier-review-title">{t("Conferência do dossiê", "Case file review")}</h3>
        <dl className="dossier-amounts">
          {amounts.map(item => {
            const evidence = sourceById(item.source)
            return <div key={item.key} data-testid={`dossier-amount-${item.key}`}>
              <dt>{item.label}</dt>
              <dd className="dossier-amount-value">{state.linked.includes(item.source) && evidence.cents !== undefined
                ? money.format(evidence.cents / 100)
                : t("Fonte desvinculada", "Source unlinked")}</dd>
              <dd>{citation(item.source)}</dd>
            </div>
          })}
        </dl>
        <div className="dossier-findings" data-testid="dossier-conflicts">
          <h4>{t("Divergências", "Conflicts")}</h4>
          {showConflict ? <>
            <p>{compareWith === "receipt"
              ? t("O comprovante registra um pagamento menor que o informado na inicial.",
                "The receipt records a smaller payment than the one alleged in the initial petition.")
              : t("A contestação informa um pagamento menor que o alegado na inicial.",
                "The defense reports a smaller payment than the one alleged in the initial petition.")}</p>
            <div className="dossier-citations">{citation("initial")}{citation(compareWith)}</div>
          </> : <p>{t("Nenhuma divergência de pagamento exibida com os vínculos atuais.",
            "The current links show no payment conflict.")}</p>}
        </div>
        <div className="dossier-findings" data-testid="dossier-gaps">
          <h4>{t("Lacunas", "Gaps")}</h4>
          <ul>
            {unlinked.map(item => <li key={item.id}>
              {t("Peça desvinculada", "Unlinked document")} · {citation(item.id)}
            </li>)}
            {replyLinked && <li>{t("Falta o segundo comprovante citado na réplica.",
              "The second receipt mentioned in the reply is missing.")} {citation("reply")}</li>}
            {appealLinked && <li>{t("Falta a decisão sobre o recurso no conjunto de peças.",
              "The appeal ruling is missing from the document set.")} {citation("appeal")}</li>}
          </ul>
        </div>
        <div className="dossier-review-action">
          <p className="dossier-status" role="status" data-testid="dossier-status">{status}</p>
          <p id="dossier-review-help">{state.linked.length ? t(
            "Registre que você conferiu as peças vinculadas. As divergências e lacunas continuam no dossiê.",
            "Record that you checked the linked documents. Conflicts and gaps remain in the case file.",
          ) : t("Vincule uma peça para registrar a conferência.", "Link a document to record the review.")}</p>
          <button className="primary" type="button" aria-disabled={reviewUnavailable}
            aria-describedby="dossier-review-help" onClick={() => setState(reviewDossier)} data-testid="dossier-review">
            {t("Registrar conferência", "Record review")}
          </button>
        </div>
      </aside>
    </div>
    <section className="dossier-history" aria-labelledby="dossier-history-title">
      <h3 id="dossier-history-title">{t("Histórico desta sessão", "Session history")}</h3>
      {state.history.length ? <ol data-testid="dossier-history">
        {state.history.map((event, index) => <li key={index}>
          {event.kind === "review" ? <>
            <strong>{t("Conferência humana registrada", "Human review recorded")}</strong>
            <p>{dossierSources.filter(item => event.sources.includes(item.id)).map(item => sourceName(item.id)).join(" · ")}</p>
          </> : <>
            <strong>{changeLabel(event.kind)} · {sourceName(event.source)}</strong>
            {event.invalidatesReview && <p>{t("Nova conferência pendente após a mudança no vínculo.",
              "A new review is pending after this link changed.")}</p>}
          </>}
        </li>)}
      </ol> : <p>{t("Nenhuma alteração ou conferência registrada nesta sessão.",
        "No changes or reviews recorded in this session.")}</p>}
    </section>
  </section>
}
