type FieldKind = "date" | "amount"
type Warning = {
  pass: 1 | 2
  line: number
  kind: FieldKind | "dateMismatch" | "amountMismatch" | "polarity"
  raw: string
}

type Field = {kind: FieldKind; raw: string; canonical: string | null}
type Context = {line: number; raw: string; fields: Field[]; negations: number; legal: boolean}

const MAX_READING = 64_000
const MAX_WARNINGS = 100
const MAX_RAW = 96

// The first monetary alternative consumes a CNJ number whole. It is an identifier.
const candidates = /(?<![\p{L}\p{N}])R[\t\p{Zs}]*\$(?:[\t\p{Zs}]*:)?[\t\p{Zs}]*(?<amount>[+-]?(?:[0-9o]{7}-[0-9o]{2}\.[0-9o]{4}\.[0-9o]\.[0-9o]{2}\.[0-9o]{4}|[0-9o.,]+))(?![\p{L}\p{N}])|(?<date>(?<![\p{L}\p{N}/])[0-9o]+\/[0-9o]+\/[0-9o]+)(?![\p{L}\p{N}/])/giu
const cnj = /^[0-9o]{7}-[0-9o]{2}\.[0-9o]{4}\.[0-9o]\.[0-9o]{2}\.[0-9o]{4}$/i
const negativeWord = /(?<![\p{L}\p{N}-])nao(?![\p{L}\p{N}-]|\s+(?:so|apenas|somente|obstante)(?![\p{L}\p{N}]))/gu

// Only the clause with the changed negative can justify a legal polarity warning.
const legalContext = /\b(?:juiz[oa]?|sentenca|acordao|tribunal|magistrad[oa]|tutela|liminar|cautelar|reconvencao|contestacao|juntada|deferiu|indeferiu|defiro|indefiro|condenacao|intimacao|citacao|requerente|requerid[oa]|reu|re|pedido judicial|provimento|recurso judicial|mandado|penhora|parte autora|parte requerida|processual)\b/u

function legalNegation(shape: string) {
  return shape.split(/[.;!?,:]|\b(?:mas|porem|contudo|e)\b/u)
    .some(clause => legalContext.test(clause) && clause.search(negativeWord) >= 0)
}

function canonicalDate(value: string) {
  const parts = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec(value)
  if (!parts) return null
  const day = Number(parts[1])
  const month = Number(parts[2])
  const year = Number(parts[3])
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  const lastDay = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][month - 1]
  return year && lastDay && day >= 1 && day <= lastDay ? `${year}/${month}/${day}` : null
}

function canonicalAmount(value: string) {
  const parts = /^([+-]?)(\d+|\d{1,3}(?:\.\d{3})+),(\d{2})$/.exec(value)
  if (!parts) return null
  const integer = parts[2].replaceAll(".", "").replace(/^0+(?=\d)/, "")
  const sign = parts[1] === "-" && (integer !== "0" || parts[3] !== "00") ? "-" : ""
  return `${sign}${integer},${parts[3]}`
}

function excerpt(raw: string) {
  if (raw.length <= MAX_RAW) return raw
  return raw.slice(0, MAX_RAW).replace(/[\uD800-\uDBFF]$/, "")
}

function indexReading(text: string, pass: 1 | 2, warnings: Warning[], compare: boolean) {
  let amountCount = 0
  const exact = new Map<string, Context | null>()
  const withoutNegation = new Map<string, Context | null>()
  const lines = text.split(/\r\n|[\r\n]/)

  for (const [index, line] of lines.entries()) {
    const fields: Field[] = []
    const fragments: string[] = []
    let cursor = 0

    for (const match of line.matchAll(candidates)) {
      const {date, amount} = match.groups!
      if (amount && (cnj.test(amount) || !/[0-9o]/i.test(amount))) continue

      if (amount) amountCount++
      const kind = date ? "date" : "amount"
      const value = date || amount.replace(/[.,]$/, "")
      const raw = date ? match[0] : match[0].slice(0, match[0].length - (amount.length - value.length))
      const canonical = date ? canonicalDate(value) : canonicalAmount(value)
      if (canonical === null && warnings.length < MAX_WARNINGS) {
        warnings.push({pass, line: index + 1, kind, raw: excerpt(raw)})
      }
      if (compare) {
        fields.push({kind, raw, canonical})
        fragments.push(line.slice(cursor, match.index).replaceAll("\u0000", " "), date ? "\u0000\u0001" : "\u0000\u0002")
        cursor = match.index + raw.length
      }
    }

    if (!compare) continue
    fragments.push(line.slice(cursor).replaceAll("\u0000", " "))
    // Strip existing marks before decomposition so arbitrary mark sequences are never reordered.
    const shape = fragments.join("").replace(/\p{M}/gu, "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    const negations = Array.from(shape.matchAll(negativeWord)).length
    const words = shape.match(/\p{L}+/gu) ?? []
    const context = {line: index + 1, raw: line.trim(), fields, negations, legal: negations === 1 && legalNegation(shape)}

    if (fields.length && words.length) {
      const key = shape.replace(/\s+/gu, " ").trim()
      exact.set(key, exact.has(key) ? null : context)
    }
    if (words.length - negations >= 3) {
      const key = shape.replace(negativeWord, "").replace(/\s+/gu, " ").trim()
      withoutNegation.set(key, withoutNegation.has(key) ? null : context)
    }
  }
  return {exact, withoutNegation, amountCount}
}

// Two valid amounts can disagree even when OCR also damages their label.
// Restrict the fallback to one amount per page and a nearly identical label.
function labelledAmount(reading:ReturnType<typeof indexReading>) {
  if (reading.amountCount!==1) return
  for (const [label,context] of reading.exact) {
    if (!context || context.fields.length!==1 || label.length>128) continue
    const [field]=context.fields
    if (field.kind!=="amount" || field.canonical===null) continue
    const words=label.match(/\p{L}{4,}/gu)
    if (words && words.length>=2) return {label,field,line:context.line}
  }
}

export function checkReadings(first: string, second: string | null): Warning[] {
  if (first.length > MAX_READING || (second?.length ?? 0) > MAX_READING) {
    throw new RangeError("OCR reading exceeds 64000 UTF-16 units")
  }

  const warnings: Warning[] = []
  const comparable = second !== null && first !== second
  const initial = indexReading(first, 1, warnings, comparable)
  if (second === null) return warnings
  const alternate = indexReading(second, 2, warnings, comparable)

  for (const [key, target] of alternate.exact) {
    if (warnings.length >= MAX_WARNINGS) return warnings
    const source = initial.exact.get(key)
    if (!source || !target || source.fields.length !== target.fields.length) continue
    for (const [index, field] of target.fields.entries()) {
      if (warnings.length >= MAX_WARNINGS) return warnings
      const original = source.fields[index]
      if (original.kind !== field.kind || original.canonical === null || field.canonical === null) continue
      if (original.canonical !== field.canonical) {
        const kind = field.kind === "date" ? "dateMismatch" : "amountMismatch"
        warnings.push({pass: 2, line: target.line, kind, raw: excerpt(field.raw)})
      }
    }
  }

  if (warnings.length<MAX_WARNINGS && !warnings.some(w=>w.kind==="amountMismatch")) {
    const a=labelledAmount(initial), b=labelledAmount(alternate)
    if (a && b && a.field.canonical!==b.field.canonical && a.label.length===b.label.length) {
      let differences=0
      for (let i=0;i<a.label.length;i++) if (a.label[i]!==b.label[i]) differences++
      if (differences<=2) warnings.push({pass:2,line:b.line,kind:"amountMismatch",raw:excerpt(b.field.raw)})
    }
  }

  for (const [key, target] of alternate.withoutNegation) {
    if (warnings.length >= MAX_WARNINGS) return warnings
    const source = initial.withoutNegation.get(key)
    if (!source || !target || source.negations + target.negations !== 1) continue
    const negative = source.negations ? source : target
    if (!negative.legal) continue
    warnings.push({pass: 2, line: target.line, kind: "polarity", raw: excerpt(target.raw)})
  }
  return warnings
}
