export type BriefExcerpt = {
  kind: "claim" | "material" | "moral" | "proof" | "argument" | "request" | "ruling" | "party"
  quote: string
  page: number
}

const maxPageLength = 64_000
const maxQuoteLength = 220
const maxQuotesPerKind = 3

const topics: [BriefExcerpt["kind"], RegExp][] = [
  ["claim", /\b(?:alega(?:m|ção|ções)?|alegou|narra(?:m|tiva)?|relata(?:m)?|não reconhec(?:e|em|eu) a contratação|causa de pedir)\b/iu],
  ["material", /\b(?:danos? (?:materia(?:l|is)|patrimonia(?:l|is)|emergentes?)|condenação material|prejuízos? materia(?:l|is)|lucros cessantes)\b/iu],
  ["moral", /\b(?:danos? (?:mora(?:l|is)|extrapatrimonia(?:l|is))|condenação moral)\b/iu],
  ["proof", /\b(?:prova(?:s| documental| pericial| testemunhal)?|documentos? (?:anexos?|juntados?)|laudos? pericia(?:l|is)|depoimentos?|comprovantes?|extratos? (?:de consignações|bancários?|registram?|confirmam?))\b/iu],
  ["argument", /\b(?:preliminar(?:es|mente)?|impugna(?:m|ção|ções)?|impugnou|sustenta(?:m|ção)?|defendem? que|contestam?|inépcia|ilegitimidade|prescrição|decadência|fundamentação)\b/iu],
  ["request", /\b(?:provimento (?:ao |d[eo] )(?:presente )?recurso|pugna(?:m)?|improcedência|julgad[ao]s? (?:totalmente )?improcedentes?|requer(?:em)?|pedem?|pleiteiam?|postulam?|reforma da (?:r\. )?sentença|efeito suspensivo|tutela (?:de urgência|provisória|antecipada)|pedido liminar)\b/iu],
  ["ruling", /\b(?:julgo|decido|condeno|absolvo|defiro|indefiro|extingo|dou provimento|nego provimento|sentença (?:julgou|condenou|reconheceu|extinguiu))\b|^dispositivo[:.]?$/iu],
  ["party", /^(?:partes|(?:parte )?(?:autor(?:a|es|as)?|ré(?:u?s?)?)|requerentes?|requerid[oa]s?|apelantes?|apelad[oa]s?|recorrentes?|recorrid[oa]s?)\s*:\s*\S/iu],
]

// Topics are navigation hints. Keep the line and its physical page as the source.
export function briefPage(text: string, page: number): BriefExcerpt[] {
  if (!Number.isSafeInteger(page) || page < 1 || text.length > maxPageLength) return []
  const excerpts: BriefExcerpt[] = []
  const seen = new Map<BriefExcerpt["kind"], Set<string>>()
  for (const rawLine of text.split(/\r\n?|\n/)) {
    const line = rawLine.trim()
    if (!line) continue
    for (const [kind, pattern] of topics) {
      if (kind==="request" && /\bpedem?(?:-se)? (?:e esperam? )?deferimento[.!]?$/iu.test(line)) continue
      const quotes = seen.get(kind)
      if (quotes && quotes.size >= maxQuotesPerKind) continue
      const match = pattern.exec(line)
      if (!match) continue

      // For long lines, keep the cue and some surrounding text. Trim split surrogate pairs.
      const start = Math.max(0, Math.min(match.index - 55, line.length - maxQuoteLength))
      const quote = line.slice(start, start + maxQuoteLength)
        .replace(/^[\uDC00-\uDFFF]|[\uD800-\uDBFF]$/gu, "").trim()
      if (quotes?.has(quote)) continue
      if (quotes) quotes.add(quote)
      else seen.set(kind, new Set([quote]))
      excerpts.push({ kind, quote, page })
    }
    if (excerpts.length === topics.length * maxQuotesPerKind) break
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
      const replace=same[3].page===page ? same[3] : same[2]
      excerpts.splice(excerpts.indexOf(replace),1)
    }
    excerpts.push(item)
  }
}
