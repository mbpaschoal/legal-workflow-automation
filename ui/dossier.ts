export type SourceId = "initial" | "receipt" | "injunction" | "defense" | "reply" | "judgment" | "appeal"
type Bilingual = [pt: string, en: string]
type Source = {
  id: SourceId
  title: Bilingual
  role: Bilingual
  page: number
  quote: string
  translation: string
  cents?: number
}

const requested = 120_000
const documented = 90_000
const contested = requested - documented

export const dossierSources: Source[] = [
  {
    id: "initial", title: ["Petição inicial", "Initial petition"],
    role: ["Pedido da autora", "Claimant’s request"], page: 2, cents: requested,
    quote: "A autora afirma ter pago R$ 1.200,00 pelo débito em discussão e pede a restituição integral desse valor.",
    translation: "The claimant alleges a payment of BRL 1,200.00 toward the disputed debt and requests a full refund.",
  },
  {
    id: "receipt", title: ["Comprovante", "Payment receipt"],
    role: ["Registro de pagamento", "Payment record"], page: 1, cents: documented,
    quote: "Pagamento confirmado. Referência do débito: DEMO-15. Valor pago: R$ 900,00.",
    translation: "Payment confirmed. Debt reference: DEMO-15. Amount paid: BRL 900.00.",
  },
  {
    id: "injunction", title: ["Liminar", "Interim order"],
    role: ["Decisão provisória", "Interim ruling"], page: 1,
    quote: "Defiro a suspensão das cobranças futuras relativas ao débito DEMO-15. A restituição será apreciada na sentença.",
    translation: "I order the suspension of future collections of debt DEMO-15. The refund will be considered in the judgment.",
  },
  {
    id: "defense", title: ["Contestação", "Defense"],
    role: ["Impugnação da ré", "Defendant’s objection"], page: 3, cents: contested,
    quote: "A ré sustenta que o pagamento foi de R$ 900,00 e impugna os R$ 300,00 remanescentes do pedido.",
    translation: "The defendant maintains that BRL 900.00 was paid and disputes the remaining BRL 300.00 of the claim.",
  },
  {
    id: "reply", title: ["Réplica", "Reply"],
    role: ["Manifestação da autora", "Claimant’s response"], page: 2,
    quote: "A autora reitera o pedido de R$ 1.200,00 e informa que apresentará um segundo comprovante de R$ 300,00.",
    translation: "The claimant maintains the BRL 1,200.00 claim and says she will submit a second receipt for BRL 300.00.",
  },
  {
    id: "judgment", title: ["Sentença", "Judgment"],
    role: ["Decisão sobre o mérito", "Ruling on the merits"], page: 4, cents: documented,
    quote: "Julgo parcialmente procedente o pedido e condeno a ré a restituir R$ 900,00, valor do pagamento comprovado.",
    translation: "I grant the claim in part and order the defendant to refund the documented payment of BRL 900.00.",
  },
  {
    id: "appeal", title: ["Recurso", "Appeal"],
    role: ["Pedido recursal da autora", "Claimant’s appeal request"], page: 2,
    quote: "A autora pede a reforma parcial da sentença para incluir os R$ 300,00 remanescentes na restituição.",
    translation: "The claimant seeks a partial reversal to include the remaining BRL 300.00 in the refund.",
  },
]

type Event =
  | { kind: "link" | "unlink"; source: SourceId; invalidatesReview: boolean }
  | { kind: "review"; sources: SourceId[] }

export type DossierState = {
  linked: SourceId[]
  history: Event[]
}

export function openDossier(): DossierState {
  return {
    linked: dossierSources.filter(source => source.id !== "receipt").map(source => source.id),
    history: [],
  }
}

export function isDossierReviewed({ history }: DossierState) {
  return history.at(-1)?.kind === "review"
}

export function toggleDossierLink(state: DossierState, source: SourceId): DossierState {
  const linked = state.linked.includes(source)
  const event: Event = {
    kind: linked ? "unlink" : "link",
    source,
    invalidatesReview: isDossierReviewed(state),
  }
  return {
    linked: linked ? state.linked.filter(id => id !== source) : [...state.linked, source],
    history: [...state.history, event],
  }
}

export function reviewDossier(state: DossierState): DossierState {
  if (!state.linked.length || isDossierReviewed(state)) return state
  return { ...state, history: [...state.history, { kind: "review", sources: [...state.linked] }] }
}
