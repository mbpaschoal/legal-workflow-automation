export type Fact = { page: number; quote: string; kind: string; cents?: number; check?: "wording" }

const clean = (s: string) => s.normalize("NFC").toLowerCase().replace(/\s+/g, " ").trim()
const amountCue = /(?:\bvalor (?:da|atribuído à) causa|\b(?:d[áa]\s*-\s*se|atribui(?:ndo)?(?:\s*-\s*se)?) (?:à|a esta|à presente|a presente|a) (?:causa|ação)|\b(?:dá-se|atribui-se) à presente(?= (?:o valor|a quantia|r\$))|(?:^| )à (?:presente )?causa (?:se atribui|atribui-se|dá-se))\b/
const otherAmount = /\b(?:multas?|astreintes|honorários?|parcelas?|indenizaç(?:ão|ões)|danos (?:morais|materiais)|custas|juros|saldo devedor)\b/

// A fee calculation refers to the claim but does not declare its amount.
function declaration(line: string) {
  if (/^(?:\d+[.)] )?(?:do )?valor da causa\.$/.test(line)) return null
  for (const cue of line.matchAll(new RegExp(amountCue, "g"))) {
    const left = line.slice(0, cue.index).trimEnd()
    const right = line.slice(cue.index + cue[0].length)
    if (cue[0].startsWith("valor") && (
      /(?:\bsobre(?: o)?|%(?: \([^)]{1,50}\))? (?:do|sobre o)|por cento do|advocatícios do)$/.test(left)
      || /^,?\s*(?:devidos? ao|dado o valor inestimável|como base (?:de|para))\b/.test(right)
    )) continue
    return right
  }
  return null
}

const units = "zero um dois três quatro cinco seis sete oito nove dez onze doze treze quatorze quinze dezesseis dezessete dezoito dezenove".split(" ")
const tens = "zero dez vinte trinta quarenta cinquenta sessenta setenta oitenta noventa".split(" ")
const hundreds = "zero cento duzentos trezentos quatrocentos quinhentos seiscentos setecentos oitocentos novecentos".split(" ")

// Compare a parenthetical amount with the digits, never replace the digits by a guess.
function numberWords(n: number): string {
  if (n < 20) return units[n]
  if (n === 100) return "cem"
  for (const [scale, singular, plural] of [
    [1e12,"trilhão","trilhões"], [1e9,"bilhão","bilhões"],
    [1e6,"milhão","milhões"], [1000,"mil","mil"]
  ] as const) {
    if (n < scale) continue
    const count = Math.floor(n / scale)
    const head = n < 2000 ? "mil" : numberWords(count) + " " + (count === 1 ? singular : plural)
    return head + (n % scale ? " " + numberWords(n % scale) : "")
  }
  const scale = n >= 100 ? 100 : 10
  const word = (n >= 100 ? hundreds : tens)[Math.floor(n / scale)]
  return word + (n % scale ? " " + numberWords(n % scale) : "")
}

function wordingMismatch(tail: string, cents: number) {
  const rest = tail.slice(tail.search(/r\$/)).replace(/^r\$\s*[\d.]+(?:,\d{2})?/, "").trim()
  const words = rest.match(/^\(([^)]{1,260})/)?.[1]
  if (!words || !/\b(?:real|reais|centavos?)\b/.test(words)) return false
  const normalized = words.replace(/ü/g,"u").replace(/\bhum\b/g, "um").replace(/\bcatorze\b/g, "quatorze")
    .replace(/\bum mil\b/g,"mil").replace(/\b(?:e|de)\b|,/g," ").replace(/\s+/g," ").trim()
  const reais = Math.floor(cents / 100), fraction = cents % 100
  const expected = [
    reais || !fraction ? numberWords(reais) + (reais === 1 ? " real" : " reais") : "",
    fraction ? numberWords(fraction) + (fraction === 1 ? " centavo" : " centavos") : ""
  ].filter(Boolean).join(" ")
  return normalized !== expected
}

function claimAmount(tail: string): number | null {
  const money = /r\$\s*(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d{2}))?(?!\d|[.,]\d)/g
  const prices = [...tail.matchAll(money)]
  const first = prices[0]
  if (!first || first.index > 250 || prices.length !== (tail.match(/r\$/g) ?? []).length) return null
  const prefix = tail.slice(0, first.index)
  if (amountCue.test(prefix) || otherAmount.test(prefix) || /(?:%|a apurar|não definido|não informado|em vez de|inferior a|superior a)/.test(prefix)) return null
  // Ignore later amounts only if explicitly labelled as other obligations.
  for (const [i, next] of prices.slice(1).entries()) {
    const between = tail.slice(prices[i].index + prices[i][0].length, next.index)
    if (!otherAmount.test(between) || amountCue.test(between) || /\bou\b/.test(between)) return null
  }
  const cents = Number(first[1].replaceAll(".", "") + (first[2] ?? "00"))
  return Number.isSafeInteger(cents) ? cents : null
}
const verb = /\b(?:requer(?:em)?|solicita[m]?|pede[m]?|pleiteia[m]?|postula[m]?)(?:-se)?\b/
const relief = /\b(?:tutela|liminar(?:mente)?)\b/
const explicit = /\b(?:com|c\/c) (?:pedido|requerimento) (?:de )?(?:concessão de )?(?:medida )?(?:tutela|liminar)\b/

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
  if (start >= 0 || explicit.test(claim) || /^(?:\d+\s*[-–)]\s*)?a determinação liminar para que\b/.test(claim)) return "request"
  return "mention"
}

function pageBlocks(text: string) {
  const blocks: string[] = []
  // Keep the original text and never cross a page boundary.
  for (const part of text.split(/(?<!\b[Aa][Rr][Tt]\.)(?<=[.!?;])\s+|\n+/)) {
    if (!part.trim()) continue
    const prev = clean(blocks.at(-1) ?? "")
    const tail = declaration(prev)
    const pendingValue = tail !== null && !/r\$\s*\d/.test(tail)
    const wrappedWords = tail !== null && /r\$\s*[\d.,]+\s*\([^)]*$/.test(tail)
    const pendingRequest = (verb.test(prev) || /(?:com|c\/c) (pedido|requerimento)( de)?$/.test(prev)) && !relief.test(prev)
    const continuation = /(?:\bvalor(?: da)?|à causa|dá-se à(?: presente)?|atribui-se à(?: presente)?)$/.test(prev)
    if (prev.length < 265 && (pendingValue || wrappedWords || pendingRequest || continuation || (tail !== null && /^\s*\(/.test(part)))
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
      const tail = declaration(line)
      if (tail === null) continue
      const cents = claimAmount(tail)
      if (cents === null) evidence.push({page,quote,kind:"uncertain"})
      else if (wordingMismatch(tail,cents)) evidence.push({page,quote,kind:"uncertain",check:"wording"})
      else evidence.push({page,quote,kind:"amount",cents})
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
