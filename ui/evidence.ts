export type Fact = { page: number; quote: string; kind: string; cents?: number }

const clean = (s: string) => s.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim()
const amountCue = /\b(?:valor (?:da|atribuído à) causa|d[áa]\s*-\s*se (?:à|a esta|à presente|a presente|a) causa|atribui(?:ndo)?(?:\s*-\s*se)? (?:à|a esta|à presente|a) causa)\b/
const verb = /\b(?:requer(?:em)?|solicita[m]?|pede[m]?|pleiteia[m]?|postula[m]?)(?:-se)?\b/
const relief = /\b(?:tutela|liminar(?:mente)?)\b/
const explicit = /\bcom (?:pedido|requerimento) (?:de )?(?:concessão de )?(?:medida )?(?:tutela|liminar)\b/

function reliefKind(line: string) {
  const claim = line.replace(/^(?:com base|com fundamento|em conformidade) na jurisprudência(?: consolidada| dominante)?,\s+/, "")
  if (/precedente|jurisprudência|ementa|acórdão|outro processo/.test(claim)) return "precedent"
  if (/\b(defiro|indefiro|concedo|nego)\b/.test(claim)) return "decision"
  const start = claim.search(verb)
  const tail = start >= 0 ? claim.slice(start) : claim
  const end = tail.search(relief)
  if (end < 0 || end > 170) return "mention"
  // Negation or opposition before relief matters. "Sem ouvir a ré" after it does not.
  const prefix = claim.slice(0, Math.max(0,start) + end)
  if (/\b(?:não|dispensa|desiste|afaste|afastamento|revogue|revogação|indeferimento|indefira|cassação|casse)\b|sem (?:pedido|requerer)/.test(prefix)) return "mention"
  if (start >= 0 || explicit.test(claim)) return "request"
  return "mention"
}

function pageBlocks(text: string) {
  const blocks: string[] = []
  // Keep the original text and never cross a page boundary.
  for (const part of text.split(/(?<!\b[Aa][Rr][Tt]\.)(?<=[.!?;])\s+|\n+/)) {
    if (!part.trim()) continue
    const prev = clean(blocks.at(-1) ?? "")
    const pendingValue = amountCue.test(prev) && !/r\$\s*\d/.test(prev)
    const pendingRequest = (verb.test(prev) || /com (pedido|requerimento)( de)?$/.test(prev)) && !relief.test(prev)
    const continuation = /(?:\bvalor(?: da)?|à causa|dá-se à|atribui-se à)$/.test(prev)
    if (prev.length < 265 && (pendingValue || pendingRequest || continuation)
        && (!/[.!?;]$/.test(prev) || /\bart\.$/.test(prev)) && !amountCue.test(clean(part))) {
      blocks[blocks.length - 1] += "\n" + part
    } else blocks.push(part)
  }
  return blocks
}

export function extract(pages: string[]) {
  const evidence: Fact[] = []
  const unreadable: number[] = []
  pages.forEach((text, index) => {
    const page = index + 1
    if (!text.trim()) unreadable.push(page)
    for (const sentence of pageBlocks(text)) {
      const quote = sentence.trim()
      const line = clean(quote)
      const body = line.replace(/(?:promotoria de justiça de |de )tutela coletiva\b/g, "")
      if (relief.test(body)) evidence.push({page, quote, kind: reliefKind(body)})
      const cue = amountCue.exec(line)
      if (!cue) continue
      const tail = line.slice(cue.index + cue[0].length)
      const prices = [...tail.matchAll(/r\$\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{2}))?(?!\d|[.,]\d)/g)]
      const prefix = tail.slice(0, prices[0]?.index)
      const price = prices[0]
      const cents = price ? Number(price[1].replaceAll(".", "") + (price[2] ?? "00")) : null
      if (prices.length !== 1 || prefix.length > 250 || /\b(?:multa|honorários|parcela|indenização)\b/.test(prefix)
          || cents === null || !Number.isSafeInteger(cents)) {
        evidence.push({page,quote,kind:"uncertain"})
      } else evidence.push({page,quote,kind:"amount",cents})
    }
  })
  const amounts = new Set(evidence.flatMap(f => f.cents === undefined ? [] : [f.cents]))
  const urgent = evidence.some(f => f.kind === "request")
  const conflict = amounts.size > 1
  const ambiguous = evidence.some(f => f.kind === "uncertain")
  const cents = amounts.size === 1 && !unreadable.length && !ambiguous ? [...amounts][0] : null
  const reasons = ["Conferência de PDF"]
  if (urgent) reasons.push("Pedido de tutela")
  if (unreadable.length) reasons.push("Leitura incompleta")
  if (ambiguous) reasons.push("Quantia ambígua")
  if (conflict) reasons.push("Valores divergentes")
  if (!amounts.size) reasons.push("Valor não identificado")
  const needsReview = cents === null || !urgent || evidence.some(f => f.kind === "uncertain")
  const confidence = needsReview ? "limited" : "direct"
  return { evidence, cents, unreadable, conflict, confidence, needsReview, priority: urgent ? 1 : 2, reason: reasons.join(" / ") }
}
