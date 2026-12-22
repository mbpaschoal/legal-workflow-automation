import { writtenAmount } from "./evidence.ts"

export type BriefExcerpt = {
  kind: "claim" | "material" | "moral" | "proof" | "argument" | "request" | "ruling" | "party" | "valueReview" | "reliefReview"
  quote: string
  page: number
  ambiguousContinuation?: boolean
}

const maxPageLength = 64_000
const maxQuoteLength = 220
const maxQuotesPerKind = 3

const topics: [BriefExcerpt["kind"], RegExp][] = [
  ["valueReview", /(?:\bvalor (?:da|atribuído à) causa\b|(?:à|\ba) causa[,\s]+(?:o )?valor\b)/iu],
  ["reliefReview", /\b(?:concessão|deferimento|deferir|conceder|requer(?:-se)?|pede|pedido)\s+(?:(?:a|o|da|do|de|uma|medida|em|caráter|sede)\s+){0,5}\(?(?:liminar|tutela (?:antecipad[ao]|antecipatória|provisória|de urgência)|antecipação (?:parcial )?d[ae] tutela)\b/iu],
  ["claim", /\b(?:alega(?:m|ção|ções)?|alegou|narra(?:m|tiva)?|relata(?:m)?|não reconhec(?:e|em|eu) a contratação|causa de pedir)\b/iu],
  ["material", /\b(?:danos? (?:materia(?:l|is)|patrimonia(?:l|is)|emergentes?)|condenação material|prejuízos? materia(?:l|is)|lucros cessantes)\b/iu],
  ["moral", /\b(?:danos? (?:mora(?:l|is)|extrapatrimonia(?:l|is))|condenação moral)\b/iu],
  ["proof", /\b(?:prova(?:s| documental| pericial| testemunhal)?|documentos? (?:anexos?|juntados?)|laudos? pericia(?:l|is)|depoimentos?|comprovantes?|extratos? (?:de consignações|bancários?|registram?|confirmam?))\b/iu],
  ["argument", /\b(?:preliminar(?:es|mente)?|impugna(?:m|ção|ções)?|impugnou|sustenta(?:m|ção)?|defendem? que|contestam?|inépcia|ilegitimidade|prescrição|decadência|fundamentação)\b/iu],
  ["request", /\b(?:provimento (?:ao |d[eo] )(?:presente )?recurso|pugna(?:m)?|improcedência|julgad[ao]s? (?:totalmente )?improcedentes?|requer(?:em)?|pedem?|pleiteiam?|postulam?|reforma da (?:r\. )?sentença|efeito suspensivo|tutela (?:de urgência|provisória|antecipada)|pedido liminar)\b/iu],
  ["ruling", /\b(?:julgo|decido|condeno|absolvo|defiro|indefiro|extingo|dou provimento|nego provimento|sentença (?:julgou|condenou|reconheceu|extinguiu))\b|^dispositivo[:.]?$/iu],
  ["party", /^(?:partes|(?:parte )?(?:autor(?:a|es|as)?|ré(?:u?s?)?)|requerentes?|requerid[oa]s?|apelantes?|apelad[oa]s?|recorrentes?|recorrid[oa]s?)\s*:\s*\S/iu],
]

// Give operative clauses a place even when procedural requests follow.
const remedy = /\b(?:seja (?:o (?:banco|réu) )?condenado|condenar (?:o|a)|condenação (?:em danos|d[oa]s? (?:ré|réu|banco|requerid[oa]|demandad[oa]))|(?:julgar|julgad[ao]s?) (?:totalmente )?procedente[s]?|procedente (?:o pedido|a presente ação)|tutela antecipatória)(?=\s|[.,;:)]|$)/iu

// Topics are navigation hints. Keep the line and its physical page as the source.
export function briefPage(text: string, page: number): BriefExcerpt[] {
  if (!Number.isSafeInteger(page) || page < 1 || text.length > maxPageLength) return []
  const excerpts: BriefExcerpt[] = []
  const seen = new Map<BriefExcerpt["kind"], Set<string>>()
  const lines = text.split(/\r\n?|\n/)
  for (const rawLine of lines) {
    const line = rawLine.trim()
    if (!line) continue
    for (const [kind, pattern] of topics) {
      if (kind==="request" && /\bpedem?(?:-se)? (?:e esperam? )?deferimento[.!]?$/iu.test(line)) continue
      if (kind==="reliefReview" && /\b(?:anterior(?:mente)?|indefer\w*|indefiro|negad[ao]|nego|revogad[ao]|histórico|pretérito|desistiu|dispensa|sem pedido)\b/iu.test(line)) continue
      const quotes = seen.get(kind)
      if (kind!=="request" && quotes && quotes.size >= maxQuotesPerKind) continue
      const match = (kind==="request" && remedy.exec(line)) || pattern.exec(line)
      if (!match) continue
      if (kind==="reliefReview" && /\b(?:não|jamais|nunca)\b/iu.test(line.slice(0,match.index).split(/[,;]\s+(?:a parte autora|o autor|a autora)\s+/iu).at(-1)!)) continue

      // For long lines, keep the cue and some surrounding text. Trim split surrogate pairs.
      const start = Math.max(0, Math.min(match.index - 55, line.length - maxQuoteLength))
      const quote = line.slice(start, start + maxQuoteLength)
        .replace(/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/gu, "").trim()
      if (quotes?.has(quote)) continue
      if (quotes && quotes.size >= maxQuotesPerKind) {
        const requests = excerpts.filter(item=>item.kind==="request")
        const ordinary = requests.filter(item=>!remedy.test(item.quote))
        // Preserve the first cue and rotate later ones unless they are
        // stronger than the incoming procedural request.
        const replace = ordinary.find(item=>item!==requests[0]) ??
          (remedy.test(quote) ? ordinary[0] ?? requests[1] : undefined)
        if (!replace) continue
        quotes.delete(replace.quote)
        excerpts.splice(excerpts.indexOf(replace),1)
      }
      if (quotes) quotes.add(quote)
      else seen.set(kind, new Set([quote]))
      excerpts.push({ kind, quote, page })
    }
  }
  // Include a wrapped value label without reconstructing or changing the text.
  const wrapped = /(?:\bd[áa]-se\s+[aà] causa[,]?\s+o\s+valor|\bvalor da\s+causa)\s+(?:de\s+)?R\$[^\r\n]{0,80}/giu
  for (const match of text.matchAll(wrapped)) {
    if (!/[\r\n]/.test(match[0]) || match[0].length>maxQuoteLength) continue
    const embedded = excerpts.find(item=>item.kind==="valueReview" && match[0].includes(item.quote))
    if (embedded) {
      embedded.quote=match[0]
      continue
    }
    if (excerpts.filter(item=>item.kind==="valueReview").length>=maxQuotesPerKind) break
    excerpts.push({kind:"valueReview",quote:match[0],page})
  }
  // A conflicting continuation may sit outside the displayed excerpt.
  for (const item of excerpts) {
    if (item.kind!=="valueReview") continue
    const at=text.indexOf(item.quote)
    const rest=text.slice(at+item.quote.length,at+item.quote.length+320)
    if (text.lastIndexOf(item.quote)!==at || /^[ \t]*(?:[\r\n]\s*)?(?:\(|ou\b|R\$|retific|corrij|[-–—]\s*\()/iu.test(rest))
      item.ambiguousContinuation=true
  }
  return excerpts
}

// Reserve space for the closing requests even in long filings. Keep the
// original page order and a fixed memory bound for every topic.
export function addBriefPage(excerpts:BriefExcerpt[], text:string, page:number) {
  for (const item of briefPage(text,page)) {
    const same = excerpts.filter(e=>e.kind===item.kind)
    if (same.length>=4) {
      if (item.kind!=="request") continue
      // Avoid filling both closing slots with the very same page.
      if (same[3].page===page && remedy.test(same[3].quote) && !remedy.test(item.quote)) continue
      const replace=same[3].page===page ? same[3] : same[2]
      excerpts.splice(excerpts.indexOf(replace),1)
    }
    excerpts.push(item)
  }
}

// An explicitly duplicated symbol is a transcription warning. Never feed a
// suggestion back into persisted triage or use it to resolve conflicting values.
export function repeatedCurrency(excerpts:BriefExcerpt[]) {
  const labels = excerpts.filter(item=>item.kind==="valueReview")
  if (labels.length!==1 || labels[0].ambiguousContinuation) return null
  const source = labels[0].quote
  if (source.length>=maxQuoteLength-1 || (source.match(/R\$/giu) ?? []).length!==2 ||
      /[()]|\b(?:ou|retifico|corrijo|reais|centavos)\b/iu.test(source)) return null
  const match = /^(?:d[áa]-se [aà] causa,? o valor(?: na ordem)? de|valor da causa[: ]+)\s*R\$\s+R\$\s+(\d{1,3}(?:\.\d{3}){0,2},\d{2})(?=[,.;]?(?:\s|$))/iu.exec(source)
  return match ? Number(match[1].replace(/[.,]/g,"")) : null
}

// A heading alone is not a competing declaration. Require a complete
// declaration, including the verb, across the line boundary.
export function amountForReview(excerpts:BriefExcerpt[]) {
  if (excerpts.some(item=>item.ambiguousContinuation)) return null
  const duplicate = repeatedCurrency(excerpts)
  if (duplicate!==null) return duplicate
  const labels=excerpts.filter(item=>item.kind==="valueReview" && !/^(?:do )?valor da causa[:.]?$/iu.test(item.quote))
  // For a single formal declaration, check the complete written amount.
  // A fee percentage elsewhere on the page is not itself a declaration.
  const declarations=labels.filter(item=>/R\$|d[áa]-se [aà] causa/iu.test(item.quote))
  if (declarations.length===1) {
    const line=declarations[0].quote.toLowerCase()
    const formal=/^d[áa]-se [aà] causa o valor de r\$\s*(\d{1,3}(?:\.\d{3}){0,2},\d{2})\s+\([a-záàâãéêíóôõúç, ]+ reais(?: e [a-zç ]+ centavos?)?\)\.?$/u.exec(line)
    if (formal) {
      const cents=Number(formal[1].replace(/[.,]/g,""))
      const words=line.slice(line.indexOf("(")+1,line.lastIndexOf(")")).replace(/mil, /g,"mil ")
      if (writtenAmount("valor da causa "+words)===cents) return cents
    }
  }
  if (labels.length!==1 || labels[0].ambiguousContinuation) return null
  const source=labels[0].quote
  if (!/[\r\n]/.test(source) || (source.match(/R\$/giu) ?? []).length!==1 ||
      /[()]|\b(?:ou|retifico|corrijo|reais|centavos)\b/iu.test(source)) return null
  const match=/^d[áa]-se\s+[aà] causa,?\s+o\s+valor\s+de\s+R\$\s*(\d{1,3}(?:\.\d{3}){0,2},\d{2})(?=[,.;]?(?:\s|$))/iu.exec(source)
  return match ? Number(match[1].replace(/[.,]/g,"")) : null
}
