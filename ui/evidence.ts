import { documentProfile } from "./documentProfile.ts"

export type Fact = { page: number; quote: string; kind: string; speaker?: Speaker; stance?: Stance; cents?: number; check?: "wording" | "written" | "correction" }

const clean = (s: string) => s.normalize("NFC").toLowerCase().replace(/\s+/g, " ").replace(/r\$ *:/g, "r$").trim()
const amountCue = /(?:\bdá à causa (?=o valor\b)|\bvlr[.]? da causa|\bvalor (?:da|atribuído à) causa|\b(?:d[áa]\s*-\s*se|atribui(?:ndo)?(?:\s*-\s*se)?) (?:à|a esta|à presente|a presente|a) (?:causa|ação)|\b(?:dá-se|atribui-se) à presente(?= (?:o valor|a quantia|r\$))|(?:^| )à (?:presente )?causa (?:se atribui|atribui-se|dá-se))\b/
const otherAmount = /\b(?:multas?|astreintes|honorários?|parcelas?|indenizaç(?:ão|ões)|danos (?:morais|materiais)|custas|juros|saldo devedor)\b/

// A fee calculation refers to the claim but does not declare its amount.
function declaration(line: string) {
  if (/^(?:\d+[.)] )?(?:do )?valor da causa\.$/.test(line)) return null
  for (const cue of line.matchAll(new RegExp(amountCue, "g"))) {
    const left = line.slice(0, cue.index).trimEnd()
    const right = line.slice(cue.index + cue[0].length)
    if (/^(?:valor|vlr)/.test(cue[0]) && (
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

// Invert a bounded vocabulary, not arbitrary token sums ("dois três" is invalid).
function tripletWords(n: number): string {
  if (n <= 20 || n === 100 || n % 100 === 0) return numberWords(n)
  const base = n < 100 ? 10 : 100
  const remainder = n % base
  const head = n < 100 ? tens[Math.floor(n / base)] : hundreds[Math.floor(n / base)]
  return remainder ? head + " e " + tripletWords(remainder) : head
}
const triplets = new Map(Array.from({length:999}, (_,i) => [tripletWords(i+1), i+1] as const))

function writtenReais(words: string) {
  const parts = words.split(/\bmil\b/)
  if (parts.length === 1) return triplets.get(words)
  if (parts.length !== 2) return
  const thousands = parts[0] ? triplets.get(parts[0].trim()) : 1
  if (!thousands) return
  if (!parts[1]) return thousands * 1000
  const remainder = triplets.get(parts[1].trim().replace(/^e /,""))
  if (!remainder || parts[1].startsWith(" e ") !== (remainder < 100 || remainder % 100 === 0)) return
  return thousands * 1000 + remainder
}

// Limit new inferences to a direct declaration, never a quotation or attribution.
const directClaim = /^(?:valor da causa|(?:atribui(?:-se)?|dá-se) à causa(?: (?:o valor|a quantia))?)(?:\s*[:=]\s*| (?:de |é (?:de )?)?)(.+?)\.?$/u
function writtenAmount(line: string) {
  if (line.length > 260) return
  const text = directClaim.exec(line)?.[1].replace(/\bcatorze\b/g,"quatorze")
  if (!text) return
  const match = /^([\p{L} ]+) (real|reais)(?: e ([\p{L} ]+) (centavo|centavos))?$/u.exec(text)
  if (!match) return
  const whole = writtenReais(match[1])
  const fraction = match[3] ? triplets.get(match[3]) : 0
  if (!whole || (whole === 1) !== (match[2] === "real") || fraction === undefined || fraction > 99
      || (fraction === 1) !== (match[4] === "centavo")) return
  return whole * 100 + fraction
}

// A running heading must not detach a quoted declaration from its introduction.
function reportedAmount(context: string) {
  return /(?:[:“"]|\b(?:transcreve|alega|afirma|sustenta|relata|declara) que)$/.test(context)
    || /^(?:declaração|alegações|manifestação|transcrição|pedido|impugnação) (?:d[ao]|pel[ao]) /.test(context)
    || /\bretificação\b.*(?:não |indeferida|rejeitada|negada|impugnada|recusada)/.test(context)
}

const exactPrice = /^r\$\s*(?:\d{1,3}(?:\.\d{3})+|\d+),\d{2}$/
function applyCorrection(facts: Fact[]) {
  const monetary = facts.filter(f => f.kind === "amount" || f.kind === "uncertain")
  if (monetary.length !== 2) return
  const [original, amendment] = monetary
  if (original.kind !== "amount" || original.check || amendment.kind !== "uncertain" || amendment.check) return
  // clean() tolerates OCR punctuation in legacy numbers. Do not relax corrections.
  if (/r\$\s*:/i.test(original.quote) || /r\$\s*:/i.test(amendment.quote)) return
  const declared = directClaim.exec(clean(original.quote))?.[1]
  if (!declared || !exactPrice.test(declared)) return
  const pair = /^retificação: onde (?:consta|se lê) (.+?), o valor correto da causa é (.+?)\.?$/.exec(clean(amendment.quote))
  if (!pair || !exactPrice.test(pair[1]) || !exactPrice.test(pair[2])) return
  const previous = claimAmount(pair[1]), replacement = claimAmount(pair[2])
  if (previous !== original.cents || replacement === null || replacement === previous) return
  original.kind = "superseded"
  amendment.kind = "amount"
  amendment.cents = replacement
  amendment.check = "correction"
}

function wordingMismatch(tail: string, cents: number) {
  const rest = tail.slice(tail.search(/r\$/)).replace(/^r\$\s*[\d.]+(?:,\d{2})?/, "").trim()
  const words = rest.match(/^(?:[-–—]\s*)?\(([^)]{1,260})/)?.[1]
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
  // A bare amount is accepted only with an explicit decimal pair and currency unit.
  if (!tail.includes("r$") && /^\s*[:=-]?\s*(?:de )?[\d.]+,\d{2} reais\.?$/.test(tail)) {
    tail = tail.replace(/\d/, digit => "r$ " + digit)
  }
  const prices = [...tail.matchAll(money)]
  const first = prices[0]
  if (!first || first.index > 250 || prices.length !== (tail.match(/r\$/g) ?? []).length) return null
  // Reject partial matches such as 8.O0O,0O, 12,3O and split thousands.
  const after = tail.slice(first.index + first[0].length)
  if (/^(?:[\p{L}\d?%_]|[.,][\p{L}\d?.,]|\s+\d{3}(?:\D|$)|\s+[,.]\s*\d|[,.]\s+\d|\s+(?:mil|milhão|milhões|bilhão|bilhões)\b)/u.test(after)) return null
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
// Normalize only the matching copy. Persist the untouched source in each fact.
function requestText(line: string) {
  return line.replace(/\bnao\b/g, "não")
    .replace(/\btu-\s*tela\b|\btute1a\b|\bt u t e l a\b/g, "tutela")
    .replace(/\blimi-\s*nar\b|\bl i m i n a r\b/g, "liminar")
    .replace(/\b(?:requ?ero|requeiro)\b/g, "requer")
    .replace(/\breq\.\s*lim\.(?=\s|$)/g, "requer liminar")
}

const verb = /\b(?:requer(?:em)?|solicita[m]?|pede[m]?|pleiteia[m]?|postula[m]?)(?:-se)?\b/
const relief = /\b(?:tutela|liminar(?:mente)?|medida cautelar)\b/
const explicit = /\b(?:com|c\/c) (?:pedido|requerimento) (?:de )?(?:concessão de )?(?:medida )?(?:tutela|liminar)\b/
const prosecutorRequest = /^(?:(?:isso|isto)\s+posto,\s*)?requer\s+o\s+(?:mp|ministério\s+público(?:\s+(?:do|da|de)\s+[^,:;.!?]{1,100})?)\s*,?\s+com\s+(?:fundamento|fulcro)\s+/iu
const petitionList = /\brequer-se\s+(?:respeitosamente\s+)?a\s+apreciação\s+dos\s+pedidos\s+a\s+seguir\s*$/iu
const listedRelief = /:\s*[a-z]\)\s+a\s+concessão\s+d[ae]\s+(?:antecipaç[ãa]o\s+(?:dos\s+efeitos\s+)?da\s+)?tutela\b/iu
const doctrineHeading = /^(?:(?:[ivxlcdm]+|\d+)\s*[-–.)]\s*)?(?:da )?antecipação (?:dos efeitos )?da tutela[.:]?$/
const sentenceEnd = /[!?;]|(?<!\b(?:arts?|n|n[º°]|inc|al|fls?|p|r))\.(?=\s|$)/iu

function requestListEnd(text: string) {
  const item = text.match(listedRelief)
  if (!item || item.index === undefined) return 0
  const introduction = text.slice(0, item.index)
  if (amountCue.test(clean(introduction)) || /r\$/i.test(introduction)) return 0
  if (sentenceEnd.test(introduction) || !(prosecutorRequest.test(introduction) || petitionList.test(introduction))) return 0
  return introduction.length + item[0].length
}

// Keep contextual evidence, but do not attribute a reported claim to this filing.
function citedCaption(body: string, blocks: string[], index: number) {
  if (!explicit.test(body) || verb.test(body)) return false
  const heading = clean(blocks[index-1] ?? "")
  if (!/^(?:agravo de instrumento|apelação cível|recurso especial)\.$/.test(heading)) return false
  const lead = clean(blocks.slice(Math.max(0,index-4),index-1).join(" "))
  return /(?:jurisprud[eê]nci(?:a|al)|ementa|precedente)\b[^.!?;]{0,160}:$/.test(lead)
}

const refusalBefore = /\b(?:indeferid|negad|rejeitad|revogad|cassad)[ao]s?\s+(?:(?:a|o|os|as|de|da|do|das|dos|pedido|pedidos|medida|concessão|presente|referida)\s+){0,6}$/
const refusalAfter = /\b(?:tutela|liminar)(?: provisória| antecipada)?(?: de (?:urgência|evidência))?(?: (?:pleiteada|solicitada|requerida) pel[ao] (?:autor[a]?|réu|ré|parte autora))? (?:seja|fosse) (?:indeferida|negada|rejeitada|revogada|cassada)\b/
const reportedAction = /^trata-se de (?:uma )?(?:ação|demanda|recurso|agravo)\b/

// A listed remedy inherits only an affirmative introduction on the same page.
function appellateItem(body: string, blocks: string[], index: number) {
  if (!/^[a-z]\)\s+(?:a )?concessão (?:de|do) efeito suspensivo ativo\b[^.;!?]{0,75}\btutela (?:antecipada )?recursal\b/.test(body)) return false
  const lead = clean(blocks.slice(Math.max(0,index-5),index).join(" "))
  const introduction = lead.match(/(?:^|[.!?] )([^.!?]{0,120}\brequer(?:-se)?):(?: [a-z]\) [^.!?]{1,300};)?$/)
  return !!introduction && !/\b(?:não|contra|contesta|impugna|opõe|negue|rejeite|indeferimento)\b/.test(introduction[1])
}

// An opinion or denial about a precautionary measure is context, not a new request.
const precautionaryContext = /\b(?:(?:in)?deferimento (?:da medida|do pedido(?: de concessão de medida)?) cautelar|pedido de medida cautelar\b.{0,100}\bindeferimento)\b/

function reliefKind(line: string) {
  const claim = line
    .replace(/^.*\b(?:mas|porém|contudo),? (?=(?:não )?(?:requer|pede|solicita)\b)/, "")
    .replace(/^(?:à luz|nos termos) do precedente(?: citado)?,\s+/, "")
    .replace(/^(?:com base|com fundamento|em conformidade) na jurisprudência(?: consolidada| dominante)?,\s+/, "")
  if (/\b(?:alegou|afirmou|relatou|informou|disse) que\b|\b(?:em|na) (?:ação diversa|outra ação)\b/.test(claim)) return "mention"
  if (/\b(?:precedentes?|jurisprudência|ementas?|acórdãos?|outro processo)\b/.test(claim)) return "precedent"
  if (/\b(defiro|indefiro|concedo|nego)\b/.test(claim)) return "decision"
  if (/^(?:da )?tutela (?:provisória |de )*urgência \d+[.)] que .{0,80}\bimediatamente\b/.test(claim)
      && !/\b(?:não|sem efeito|revogue)\b/.test(claim)) return "request"
  // Accept a standalone caption, never a narrative about an earlier petition.
  if (/^(?:\(?com pedido de|(?:[ivxlcdm]+|\d+)\s*[-–.)]\s*do pedido de) antecipaç[ãa]o (?:dos efeitos )?da tutela\)?[.:]?$/.test(claim)) return "request"
  if (reportedAction.test(claim) && !verb.test(claim)) return "mention"
  const start = claim.search(verb)
  const tail = start >= 0 ? claim.slice(start) : claim
  const listEnd = requestListEnd(claim)
  const end = tail.search(relief)
  if (!listEnd && (end < 0 || end > 170)) return "mention"
  // Negation or opposition before relief matters. "Sem ouvir a ré" after it does not.
  const prefix = claim.slice(0, listEnd ? listEnd - "tutela".length : Math.max(0, start) + end)
  if (refusalBefore.test(prefix.slice(Math.max(0,start))) || refusalAfter.test(tail)) return "mention"
  if (/\b(?:não|dispensa|desiste|afaste|afastamento|revogue|revogação|indeferimento|indefira|rejeição|rejeite|negue|cassação|casse)\b|sem (?:pedido|requerer)/.test(prefix)) return "mention"
  if (/^\d+[.)-] deferimento\b.{0,100}\bantecipaç[ãa]o dos efeitos da tutela\b/.test(claim)) return "request"
  if (start >= 0 || explicit.test(claim) || /^(?:\d+\s*[-–)]\s*)?a determinação liminar para que\b/.test(claim)) return "request"
  return "mention"
}

const numericField = /^valor da causa\s*:\s*(\d{1,3}(?:\.\d{3})+|\d+),(\d{2})$/

function pageBlocks(text: string) {
  const blocks: string[] = []
  // Keep the original text and never cross a page boundary.
  const parts = text.split(/((?<!\b[Aa][Rr][Tt]\.)(?<=[.!?;])\s+|\n+)/)
  let offset = 0
  let joinListUntil = 0
  for (let i = 0; i < parts.length; i += 2) {
    const part = parts[i]
    const partStart = offset
    offset += part.length + (parts[i + 1]?.length ?? 0)
    if (!part.trim()) continue
    const prev = clean(blocks.at(-1) ?? "")
    const current = clean(part)
    const tail = declaration(prev)
    const pendingValue = tail !== null && !numericField.test(prev) && !/r\$\s*\d/.test(tail)
    const wrappedWords = tail !== null && /r\$\s*[\d.,]+\s*\([^)]*$/.test(tail)
    const pendingRequest = (/^\d+[.)-] deferimento\b/.test(prev) || verb.test(prev) || /(?:com|c\/c) (pedido|requerimento)( de)?$/.test(prev)) && !relief.test(prev)
    const splitVerb = /\bd[áa]\s*-$/.test(prev) && /^se (?:à|a) causa\b/.test(current)
    const continuation = /(?:\bvalor(?: da)?|à causa|dá-se à(?: presente)?|atribui-se à(?: presente)?)$/.test(prev)
    const heading = /^(?:da )?tutela (?:provisória |de )*urgência$/.test(prev) && /^\d+[.)]$/.test(part.trim())
    const numbered = /\btutela .*\d+[.)]$/.test(prev) && /^que /i.test(part.trim())
    const broken = /(?:\btu-|\blimi-|\breq\.|\bvalor correto)$/.test(prev)
    const judicialAbbreviation = pendingRequest && /\br\.$/.test(prev) && /^juízo\b/.test(current)
    const anticipationContinuation = pendingRequest && /\b(?:a|da|concessão|deferimento|requer|pede|solicita)$/.test(prev) && /^(?:da )?antecipação\b/.test(current)
    const ordinaryContinuation = prev.length < 265
      && (heading || numbered || splitVerb || broken || pendingValue || wrappedWords || pendingRequest || continuation || (tail !== null && /^\s*(?:[-–—]\s*)?\(/.test(part)))
      && (numbered || !/[.!?;]$/.test(prev) || /\b(?:art|req)\.$/.test(prev)) && !amountCue.test(current)
      && (!doctrineHeading.test(current) || anticipationContinuation)
    if (partStart < joinListUntil || judicialAbbreviation || ordinaryContinuation) {
      blocks[blocks.length - 1] += parts[i - 1] + part
    } else {
      blocks.push(part)
      const candidate = text.slice(partStart, partStart + 1800)
      const trimmed = candidate.trimStart()
      const listEnd = requestListEnd(trimmed)
      joinListUntil = listEnd ? partStart + candidate.length - trimmed.length + listEnd : 0
    }
  }
  return blocks
}

// Only use the edges of adjacent pages. Never combine two pages in one quote.
function pageEdges(pages: string[]) {
  const lines = pages.map(text => text.split(/\n+/).map(s=>s.trim()).filter(Boolean))
  const headingKey = (line:string) => line.replace(/\bp[áa]g(?:ina)?\.?\s*\d+\s*(?:de|\/)\s*\d+$/iu, "#")
  const headings = new Map<string, number>()
  for (const page of lines) {
    for (const line of new Set(page.slice(0,3).map(headingKey))) headings.set(line,(headings.get(line) ?? 0)+1)
  }
  return lines.map(page => page.filter((line,i) => {
    const normalized = clean(line)
    if (i >= page.length-2 && /(?:p[áa]g(?:ina)?\.?\s*)?\d+\s*(?:de|\/)\s*\d+$/i.test(normalized)
        && !/r\$|tutela|liminar/.test(normalized)) return false
    if (i < 3 && (headings.get(headingKey(line)) ?? 0)>1 && !/r\$|tutela|liminar|causa|requer|solicita|pede|não|nega|revoga|indefer|cautelar/.test(normalized)) return false
    return true
  }))
}

type Speaker = "author" | "defense" | "court" | "opinion" | "unknown"
type Stance = "own" | "reported" | "opposition" | "unclear"

// Distinguish a defense filing from an initial petition mentioning a future defense.
const defenseHeader = /(?:^|[\n])\s*contestaç[ãa]o(?:\s|$)|(?:apresenta(?:r)?|oferece(?:r)?|por meio de|em forma de|objeto:|tempestivamente,)\s+(?:a\s+)?(?:sua\s+)?contestaç[ãa]o\b|contestaç[ãa]o\s+(?:polo passivo|contestaç[ãa]o)/
const defenseSubject = /\b(?:defesa|réus?|rés?|reconvintes?|requerid[oa]s?|contestantes?)\s+(?:ainda |também |agora |não |subsidiariamente,? )*(?:requer|pede|solicita|postula|pleiteia|se opõe|impugna|contesta|relata|transcreve|informa)/
const authorSubject = /\b(?:autor(?:a|es|as)?|demandantes?|requerentes?|petição inicial)\s+(?:ainda |também |agora |não )*(?:requer|pede|pediu|pleiteia|postula|solicita|relata|informa)/
const narrative = /\b(?:na (?:petição )?inicial|segundo|relata|alega|afirma|transcreve|narra|informou|informa|sustenta|requereu|pediu|pleiteou|já deferida|ambas requerem)\b/
const counter = /\b(?:em (?:sede de )?reconvenção|pedido contraposto|em favor d[ao] (?:réu|ré|reconvinte|defesa)(?=\s|[.,;:]|$))/
const refusal = /\b(?:não (?:requer|pede|solicita)|opõe|impugna|contesta|indeferimento|indeferiu|revogação|revogar|cassação|rejeição|indeferida|revogada|negada|rejeitada)\b/
const switchVoice = /(?<=\S)\s+(?=(?:e|mas|porém|contudo) (?:não )?(?:requer|pede|solicita)\b)|(?<=,)\s+(?=(?:(?:mas|porém|contudo|enquanto|e)\s+)?(?:a|o) (?:defesa|réu|ré|autor|autora|reconvinte) (?:não |também )?(?:requer|pede|solicita|se opõe|impugna))|(?<=\S)\s+(?=(?:mas|enquanto|e) (?:a|o) (?:defesa|réu|ré|autor|autora|reconvinte) (?:não )?(?:pede|requer|solicita|impugna|se opõe))/iu

function voiceBlocks(block: string) {
  const clauses: string[] = []
  let start = 0
  for (const boundary of block.matchAll(new RegExp(switchVoice, "giu"))) {
    const prev = block.slice(start, boundary.index)
    if (!relief.test(clean(prev.slice(-600)))) continue
    // Only split an implicit subject if both clauses concern relief.
    if (/^(?:e|mas|porém|contudo) (?:não )?(?:pede|requer|solicita)\b/.test(clean(block.slice(boundary.index,boundary.index+55))) &&
        !relief.test(clean(block.slice(boundary.index,boundary.index+220)))) continue
    clauses.push(prev)
    start = boundary.index + boundary[0].length
  }
  clauses.push(block.slice(start))
  return clauses
}

function attribute(line: string, kind: string, defense: boolean, next: string): Pick<Fact,"kind"|"speaker"|"stance"> {
  if (kind === "precedent" || kind === "decision" || /\bna origem, trata-se/.test(line))
    return {kind:kind==="decision" ? kind : "precedent",speaker:"court",stance:"reported"}
  if (/\b(?:opina|opinou|parecer favorável)\b/.test(line))
    return {kind:"mention",speaker:"opinion",stance:"reported"}
  const defendant = defenseSubject.test(line) || /\brequer (?:o réu|a ré|a defesa|[ao] reconvinte)(?=\s|[,:.])/.test(line)
  const plaintiff = authorSubject.test(line)
  const reported = narrative.test(line) || /\b(?:na origem|conforme a inicial|pedido do autor|da inicial)\b/.test(line)
  const asks = kind === "request"
  const ownCounter = counter.test(line) && !reported
  const operative = defense && asks && (/\b(?:requer|pede|solicita)\b.{0,110}em nome próprio/.test(line) || /\b(?:requer(?:-se)? (?:seja concedida|a concessão)|requer [ao] [\p{L} -]{2,60}: [a-z]\) (?:a )?concessão|reconvenção com pedido de)\b/u.test(line))
  const object = line.split(/\bpara (?:que |impedir |evitar |obstar |suspender )/,1)[0]
  const rejects = refusal.test(object) && (!asks || /(?:manutenção .{0,55}indeferiu|(?:revogação|cassação) d[ao] (?:medida |decisão )?(?:tutela|liminar))/.test(object))
    || /(?:tutela|liminar)[^.;!?]{0,100}$/.test(line) && /^(?:a sua |sua |a )?(?:revogação|cassação)\b/.test(next)
  if (rejects && (defendant || defense) && !plaintiff && !/\b(?:transcreve|relata)\b/.test(line))
    return {kind:"mention",speaker:"defense",stance:"opposition"}
  if (reported && (plaintiff || defendant || defense)) {
    const speaker = plaintiff && (!defendant || line.search(authorSubject)>line.search(defenseSubject)) ? "author"
      : defendant ? "defense" : "unknown"
    return {kind:"mention",speaker,stance:"reported"}
  }
  if (plaintiff && defense) return {kind:"mention",speaker:"author",stance:"reported"}
  if (defendant || ownCounter || operative)
    return {kind:rejects ? "mention" : kind,speaker:"defense",stance:rejects ? "opposition" : asks ? "own" : "unclear"}
  if (plaintiff) return {kind,speaker:"author",stance:rejects ? "opposition" : asks ? "own" : "unclear"}
  // An unattributed quotation of the initial petition can look like an operative request.
  if (defense) return {kind:"mention",speaker:"unknown",stance:"unclear"}
  return {kind}
}

// Only data needed for the final decision survives a block, plus one boundary page.
export function documentReader() {
  const evidence: Fact[] = []
  const unreadable: number[] = []
  // A bare number in a form field can corroborate a currency declaration, never replace it.
  const formValues = new Map<Fact, number>()
  let processed = 0
  let priorPage = ""
  let quotedAmount = false
  let judicial = false
  let defense = false
  let response = false

  // Up to three leading lines can become running headers in a later block.
  // A possible numeric continuation underneath them invalidates a partial amount
  // even before the next occurrence of that header has been read.
  const fragment = /^(?:[.,]\s*\d|\d{3}(?:[.,]|\s|$))/
  function splitAmount(tail: string, next: string, following: string[] = []) {
    if (!/r\$\s*[\d.]*\d[.,]?$/.test(tail)) return false
    return next ? fragment.test(next) : following.slice(0,4).some(line => fragment.test(clean(line)))
  }

  function consume(block: string[], lookahead?: string) {
    if (!block.length) return
    if (!processed) {
      judicial = documentProfile(block[0], []).type === "decision"
      defense = defenseHeader.test(block.slice(0,3).map(p=>p.slice(0,5000)).join("\n").toLowerCase())
      const opening = clean(block.slice(0,2).map(p=>p.slice(0,3000)).join(" ")).slice(0,3000)
      response = /\brequerente\s*:/.test(opening) && /\b(?:manifestação|parecer)\b/.test(opening)
    }
    // Neighbors participate only in boundary matching, never in the extraction loop.
    const edges = pageEdges([priorPage, ...block, lookahead ?? ""])
    block.forEach((text, offset) => {
      const index = offset + 1
      const page = processed + index
      if (!text.trim()) unreadable.push(page)
      const blocks = pageBlocks(text).flatMap(block => relief.test(clean(block)) ? voiceBlocks(block) : [block])
      const before = clean(edges[index-1]?.at(-1) ?? "")
      const first = edges[index][0]
      const possibleHeader = first && first === first.toUpperCase() && /[-–|]/.test(first) && first.length <= 90
        && !/tutela|liminar|n[aã]o|valor|r\$/i.test(first)
      for (const [i,sentence] of blocks.entries()) {
        const quote = sentence.trim()
        const line = clean(quote)
        const next = clean(blocks[i+1] ?? "")
        const quoted = reportedAmount(clean(blocks[i-1] ?? before))
          || (i > 0 && i <= 3 && possibleHeader && reportedAmount(before))
        if (quoted && (amountCue.test(line) || line.startsWith("retificação"))) quotedAmount = true
        const body = requestText(line.replace(/(?:promotoria de justiça de |de )tutela coletiva\b/g, ""))
        const startsPage = !!first && quote.startsWith(first)
        const atBoundary = startsPage || (possibleHeader && quote===edges[index][1])
        const previousRequest = atBoundary && /\b(?:requer|pede|solicita)(?: a concessão d[ae]|, nos termos do art\. \d+,)$/.test(before)
        const immediate = !/\b(?:não|revogação|cancelamento da tutela)\b/.test(body)
          && /^(?:peço|solicito|requeiro)\b.{0,100}\b(?:agora|imediatamente)\b/.test(body)
          && /\bantes (?:de ouvir|da defesa|da citação)\b/.test(body+(!/[.!?;]$/.test(body) ? " "+next : ""))
        const reply = defenseSubject.test(body) && refusal.test(body) && /\b(?:sua|seu|respectiva)\b/.test(body)
          && relief.test(clean(blocks[i-1] ?? ""))
        if (relief.test(body) || immediate || precautionaryContext.test(body) || reply) {
          let kind = immediate || appellateItem(body, blocks, i) ? "request" : reliefKind(body)
          if (previousRequest && /^(?:a )?(?:tutela|liminar)\b/.test(body) && reliefKind(requestText(before)+" "+body)==="request") {
            evidence.push({page:page-1,quote:edges[index-1].at(-1)!,kind:"mention"})
            kind = "request"
          }
          if (kind==="request" && citedCaption(body, blocks, i)) kind="precedent"
          if (kind==="request" && line.endsWith("?") && !/^(?:sim)\b/.test(next)) kind="mention"
          const lead = clean(blocks[i-1] ?? "")
          const counterHeader = defense && /(?:contestaç[ãa]o (?:e|com) )?reconvenção$/.test(lead)
            && /^com pedido de /.test(body)
          const coordinated = /^(?:e|mas|porém|contudo) (?:não )?(?:pede|requer|solicita)\b/.test(body)
            && !/[.;!?]$/.test(lead) && relief.test(lead)
          const subject = coordinated && !narrative.test(lead)
            ? defenseSubject.test(lead) ? "a defesa " : authorSubject.test(lead) ? "o autor " : "" : ""
          const context = previousRequest ? before+" "+body : counterHeader ? lead+" "+body
            : subject ? subject+body.replace(/^\S+ /,"") : body
          if (kind==="mention" && !line.endsWith("?") && counter.test(body) && /\b(?:concessão|deferimento) (?:d[ae] )?(?:medida )?(?:liminar|tutela)\b/.test(body)
              && !/\b(?:não|contra|sem|indeferimento|revogação|nega|impugna|indeferiu|negou|rejeitou|mantém|indeferido|negado)\b/.test(body)) kind="request"
          const switchesToDefense = authorSubject.test(body) && defenseSubject.test(next) && /^(?:mas|porém|contudo|enquanto) /.test(next)
          const attribution = attribute(context,kind,defense || switchesToDefense,next)
          // A party's request in a ruling is reported, even in the present tense.
          if (judicial && attribution.kind === "request")
            evidence.push({page, quote, kind:"mention", speaker:attribution.speaker ?? "unknown",
              stance:attribution.speaker ? "reported" : "unclear"})
          else if (response && !attribution.speaker && kind==="request" && /medida cautelar/.test(body))
            evidence.push({page,quote,kind:"mention",speaker:"unknown",stance:"unclear"})
          else evidence.push({page,quote,...attribution})
        }
        if (/^(?:retificação[: ]+)?(?:retira-se|desiste-se|desiste|retira) (?:integralmente )?(?:o |do )?pedido (?:anterior|de (?:tutela|liminar))\b/.test(line)) {
          const last = [...evidence].reverse().find(f=>f.kind==="request")
          if (last && page-last.page<=1 && !/pedido anterior de /.test(line)) {
            last.kind="mention"
            if (last.speaker) last.stance="opposition"
            evidence.push({page,quote,kind:"mention"})
          }
        }
        if (startsPage && /^(?:[-–—]\s*)?\([^)]{1,260}\b(?:real|reais|centavos?)\b/.test(line) && /r\$\s*[\d.,]+$/.test(before)) {
          const prior = [...evidence].reverse().find(f=>f.page===page-1 && f.kind==="amount")
          if (prior && prior.cents !== undefined && clean(prior.quote).endsWith(before)
              && wordingMismatch(before+" "+line,prior.cents)) {
            evidence.push({page,quote,kind:"uncertain",check:"wording"})
          }
        }
        if (startsPage && /^r\$/.test(line) && /\bvalor (?:da causa:?|de)$/.test(before)
            && declaration(before)!==null && evidence.at(-1)?.kind==="uncertain"
            && evidence.at(-1)?.page===page-1) {
          const value = claimAmount(line)
          if (value!==null && !splitAmount(line,next,edges[index+1]) && !wordingMismatch(line,value) && !otherAmount.test(before) && !/a apurar|superior|inferior/.test(before)) {
            evidence.at(-1)!.kind="mention"
            evidence.push({page,quote,kind:"amount",cents:value})
          }
        }
        // A refusal may precede or follow the proposed correction, even on another page.
        if (/\bretificação\b/.test(line)
            && /\b(?:não|indeferid[ao]|indefiro|indeferiu|rejeitad[ao]|rejeito|rejeitou|negad[ao]|negou|impugnad[ao]|recusad[ao]|revogad[ao]|cancelad[ao]|sem efeito|desconsiderar|desconsidere)\b/.test(line)) {
          evidence.push({page,quote,kind:"uncertain"})
          quotedAmount = true
          continue
        }
        if (/\b(?:retificaç[ãa]o|retific[ao]|onde (?:consta|se lê)|leia-se)\b/.test(line)
            && /\b(?:valor (?:correto )?da causa|causa (?:é|passa))\b/.test(line)) {
          evidence.push({page,quote,kind:"uncertain"})
          continue
        }
        const sectionTitle = /^(?:(?:[ivxlcdm]+|\d+)\s*[-–.)]\s*)?(?:do )?valor da causa\s*:?$/.test(line)
        // A heading or procedural comment is not a competing amount.
        if (sectionTitle && declaration(next) !== null) continue
        if (/\b(?:identificação|indicação|fixação) do valor da causa,/.test(line)
            && /\b(?:objeto|direitos?) de valor inestimável\b/.test(line)
            && !/r\$|\d|reais|retifica|a apurar|por extenso/.test(line)
            && [...line.matchAll(new RegExp(amountCue, "g"))].length === 1) continue
        const field = line.match(numericField)
        if (field) {
          const fact = {page, quote, kind:"uncertain"}
          formValues.set(fact, Number(field[1].replaceAll(".", "") + field[2]))
          evidence.push(fact)
          continue
        }
        const tail = declaration(line)
        if (tail === null) continue
        const splitDigits = splitAmount(tail, next, edges[index+1])
        const cents = splitDigits ? null : claimAmount(tail)
        const written = cents === null && !quoted && !judicial && !defense && !response ? writtenAmount(line) : undefined
        if (written !== undefined) evidence.push({page,quote,kind:"amount",cents:written,check:"written"})
        else if (cents === null) evidence.push({page,quote,kind:"uncertain"})
        else if (wordingMismatch(tail,cents)) evidence.push({page,quote,kind:"uncertain",check:"wording"})
        else evidence.push({page,quote,kind:"amount",cents})
      }
      if (evidence.length > 500) throw Error("text")
    })
    priorPage = block[block.length-1]
    processed += block.length
  }

  function finish() {
    if (evidence.some(f => f.quote.length > 4000)) throw Error("text")
    // Wait for the whole document so later conflicts cannot be silently replaced.
    if (!quotedAmount && !judicial && !defense && !response && !unreadable.length) applyCorrection(evidence)
    const amounts = new Set(evidence.flatMap(f => f.kind === "amount" && f.cents !== undefined ? [f.cents] : []))
    for (const [fact, value] of formValues) {
      if (amounts.size === 1 && amounts.has(value)) fact.kind = "mention"
    }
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
    const needsReview = cents === null || !urgent || ambiguous || evidence.some(f => f.check || f.speaker === "defense" || f.speaker === "unknown" || f.stance === "unclear")
    const confidence = needsReview ? "limited" : "direct"
    return { evidence, cents, unreadable, conflict, confidence, needsReview, priority: urgent ? 1 : 2, reason: reasons.join(" / ") }
  }
  return { consume, finish }
}

export function extract(pages: string[]) {
  const reader = documentReader()
  reader.consume(pages)
  return reader.finish()
}
