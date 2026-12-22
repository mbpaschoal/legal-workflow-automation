import { useState } from "react"
import { Send } from "lucide-react"
import type { Analysis } from "./PdfTools"
import { readerVersion, type Entry, type Review } from "./history"

type Props = {
  pdf: Analysis
  history: Entry[]
  review: Review | null
  t: (pt: string, en: string) => string
  disabled: boolean
}

export function Delivery({ pdf, history, review, t, disabled }: Props) {
  const [state, set] = useState("idle")
  const messages: Record<string, string> = {
    created: t("Caso registrado.", "Case saved."),
    replayed: t("Caso já registrado. Nenhuma duplicata.", "Already saved. No duplicate."),
    updated: t("Histórico atualizado.", "History updated."),
    conflict: t("O registro difere do envio. Confira as evidências e o histórico.", "Record mismatch. Check evidence and history."),
    invalid: t("Dados recusados. Confira o PDF e o histórico.", "Invalid submission. Check PDF and history."),
    failed: t("Sem confirmação. Verifique os serviços e reenvie.", "Unconfirmed. Check services and retry.")
  }
  async function send() {
    set("sending")
    const { source, evidence, unreadable, conflict, confidence, needsReview, priority, reason, cents } = pdf
    try {
      const response = await fetch("./api/send-pdf", {
        method: "POST",
        headers: {"Content-Type":"application/json", "X-LegalFlow":"pdf:v3"},
        body: JSON.stringify({ reader:readerVersion, source:{sha256:source.sha256, pages:source.pages},
          evidence, unreadable, conflict, confidence, needsReview, priority, reason, cents, review, history })
      })
      if (response.ok) set((await response.json()).status)
      else set(response.status === 409 ? "conflict" : response.status === 422 ? "invalid" : "failed")
    } catch { set("failed") }
  }
  return <div className="delivery">
    <button className="outline" disabled={disabled || state === "sending"} onClick={send}>
      <Send/>{state === "sending" ? t("Enviando…","Sending…") : t("Enviar ao fluxo local","Send to local workflow")}
    </button>
    <small>{t("Somente dados fictícios. Envia trechos, alertas e histórico salvo. O PDF fica aqui.",
      "Synthetic data only. Sends excerpts, flags and saved history. The PDF stays here.")}</small>
    {disabled && <small>{t("Conclua a edição ou confira o histórico antes do envio.", "Finish editing or check history before sending.")}</small>}
    <span role="status">{messages[state]}</span>
  </div>
}
