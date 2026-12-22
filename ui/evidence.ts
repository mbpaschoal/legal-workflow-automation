export type Fact = { page: number; quote: string; kind: string; cents?: number }

function reliefKind(line: string) {
  // Distinguish a supporting citation from an excerpt attributed to another case.
  const claim = line.replace(/^(?:com base|com fundamento|em conformidade) na jurisprudência(?: consolidada| dominante)?,\s+/, "")
  if (/precedente|jurisprudência|ementa|acórdão|outro processo/.test(claim)) return "precedent"
  if (/\b(defiro|indefiro|concedo|nego)\b/.test(claim)) return "decision"
  const request = /\b(?:requer|solicita|pede|pleiteia|postula)(?:-se)?,?\s+(.{0,70}?)\btutela\b/.exec(claim)
  if (!request || /\b(não|sem|dispensa|desiste)\b/.test(claim)) return "mention"
  // Only inspect the words leading up to the relief, not the remedy it seeks.
  if (/\b(?:afaste|afastamento|revogue|revogação|indeferimento|indefira|cassação|casse)\b/.test(request[1])) return "mention"
  return "request"
}

export function extract(pages: string[]) {
  const evidence: Fact[] = []
  const unreadable: number[] = []
  pages.forEach((text, index) => {
    const page = index + 1
    if (!text.trim()) unreadable.push(page)
    // Keep source line breaks in quotes. Join only wrapped legal phrases for matching.
    const blocks: string[] = []
    for (const part of text.split(/(?<=[.!?;])\s+|\n+/)) {
      const previous = blocks.at(-1) ?? ""
      const wraps = /(?:\b(?:requer|solicita|pede|pleiteia|postula)\b[^.!?;]{0,65}|valor(?: da causa)?(?: de| é|:)?|à causa|R\$)\s*$/i
      if (wraps.test(previous) && !/[.!?;]$/.test(previous.trim())) {
        blocks[blocks.length - 1] += "\n" + part
      } else {
        blocks.push(part)
      }
    }
    for (const sentence of blocks) {
      const quote = sentence.trim()
      const line = quote.normalize("NFC").toLowerCase().replace(/\s+/g, " ")
      if (/\btutela\b/.test(line)) {
        evidence.push({ page, quote, kind: reliefKind(line) })
      }
      if (!/valor\s+da\s+causa|dá-se\s+à\s+causa|atribui(?:-se)?\s+à\s+causa/.test(line)) continue
      const prices = [...line.matchAll(/r\$\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{2}))?(?!\d|[.,]\d)/g)]
      // Two amounts in one sentence may include unrelated damages. Abstain.
      if (prices.length !== 1) {
        evidence.push({ page, quote, kind: "uncertain" })
        continue
      }
      for (const price of prices) {
        const cents = Number(price[1].replaceAll(".", "") + (price[2] ?? "00"))
        if (Number.isSafeInteger(cents)) evidence.push({ page, quote, kind: "amount", cents })
      }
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
  return { evidence, cents, unreadable, conflict, priority: urgent ? 1 : 2, reason: reasons.join(" / ") }
}
