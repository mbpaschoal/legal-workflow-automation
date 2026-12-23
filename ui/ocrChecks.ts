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

function formLabel(lines:string[],index:number) {
  const label=(lines[index-1]?.trim() || lines[index-2]?.trim() || "").replace(/[ \t]*[|]$/u,"").toLowerCase()
  return /^(?:valor|total|montante) [\p{L} ]{4,64}:?$/u.test(label) ? label : ""
}

function indexReading(text: string, pass: 1 | 2, warnings: Warning[], compare: boolean) {
  let amountCount = 0
  let standalone:{label:string,field:Field,line:number}|undefined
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

    // A dropped currency symbol is a review cue, never a valid amount.
    // Constrain it to a form label and an isolated two-decimal number.
    if(warnings.length<MAX_WARNINGS && line.length<=96 &&
      /(?:^|[ \t])R[S5][ \t]*\d{1,3}(?:\.\d{3})*,\d{2}$/iu.test(line.trim()) &&
      (/^(?:valor|total|montante) [\p{L} ]{4,64}:? [Rr][S5]/iu.test(line.trim()) ||
       (/^R[S5]/iu.test(line.trim()) && formLabel(lines,index)))) {
      warnings.push({pass,line:index+1,kind:"amount",raw:line.trim()})
    }
    if (!compare) continue
    fragments.push(line.slice(cursor).replaceAll("\u0000", " "))
    // Strip existing marks before decomposition so arbitrary mark sequences are never reordered.
    const shape = fragments.join("").replace(/\p{M}/gu, "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase()
    const negations = Array.from(shape.matchAll(negativeWord)).length
    const words = shape.match(/\p{L}+/gu) ?? []
    const context = {line: index + 1, raw: line.trim(), fields, negations, legal: negations === 1 && legalNegation(shape)}

    // A form may print its label just above a single amount. Never
    // pair amounts by position alone or search past intervening text.
    if(fields.length===1 && fields[0].kind==="amount" && fields[0].canonical!==null &&
       line.trim()===fields[0].raw && index>0) {
      const label=formLabel(lines,index)
      if(label)
        standalone={label,field:fields[0],line:index+1}
    }
    if (fields.length && words.length) {
      const key = shape.replace(/\s+/gu, " ").trim()
      exact.set(key, exact.has(key) ? null : context)
    }
    if (words.length - negations >= 3) {
      const key = shape.replace(negativeWord, "").replace(/\s+/gu, " ").trim()
      withoutNegation.set(key, withoutNegation.has(key) ? null : context)
    }
  }
  return {exact, withoutNegation, amountCount, standalone}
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

  if(warnings.length<MAX_WARNINGS && initial.amountCount===1 && alternate.amountCount===1) {
    const a=initial.standalone, b=alternate.standalone
    if(a && b && a.label===b.label && a.field.canonical!==b.field.canonical)
      warnings.push({pass:2,line:b.line,kind:"amountMismatch",raw:excerpt(b.field.raw)})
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

// A bounded retry for short scans. It can replace a complete comparison
// reading, never individual characters, lines or the first transcription.
function scanFields(text:string) {
  const dates:string[]=[], amounts:string[]=[]
  for(const m of text.matchAll(candidates)) {
    const {date,amount}=m.groups!
    const value=date ? canonicalDate(date) : canonicalAmount(amount.replace(/[.,]$/, ""))
    if(value) (date ? dates : amounts).push(value)
  }
  return {dates,amounts}
}

// A shadow can hide a closed loop in a digit. Re-read the entire raster
// only on date disagreement. Keep the first reading visible for review.
export function shadowConflict(first:string,second:string) {
  if(!second || Math.max(first.length,second.length)>1600) return false
  const a=scanFields(first), b=scanFields(second)
  return a.dates.length===1 && b.dates.length<=1 && a.dates[0]!==b.dates[0] &&
    a.amounts.length===1 && b.amounts.length===1 && a.amounts[0]===b.amounts[0] &&
    !/[+−-][ \t]*R[$S5]/iu.test(first+"\n"+second)
}

export function preferShadow(first:string,second:string,next:string) {
  if(!shadowConflict(first,second) || next.length<second.length*.75 || next.length>1600 ||
    /[+−-][ \t]*R[$S5]/iu.test(next)) return second
  const a=scanFields(first), b=scanFields(second), c=scanFields(next)
  if(c.dates.length!==1 || c.amounts.length!==1) return second
  // Never replace a valid date with a third, unseen date. When the
  // comparison date was invalid, require the amount to stay identical.
  if(b.dates.length ? c.dates[0]!==a.dates[0] : c.amounts[0]!==b.amounts[0]) return second
  if(c.dates[0]!==a.dates[0] && !checkReadings(first,next).slice(0,6).some(w=>w.kind==="dateMismatch")) return second
  const negatives=(s:string)=>s.match(/\bn[aã]o\b/giu)?.length ?? 0
  if(negatives(next)!==negatives(second)) return second
  const lines=next.split(/\r?\n/u).map(l=>l.trim()).filter(Boolean)
  if(new Set(lines).size!==lines.length) return second
  for(const line of second.split(/\r?\n/u)) {
    if(negatives(line) && !lines.includes(line.trim())) return second
  }
  // A different amount must remain a comparable reading, not a sign or
  // magnitude change. Show the disagreement to the reviewer.
  if(c.amounts[0]!==a.amounts[0]) {
    if(!checkReadings(first,next).slice(0,6).some(w=>w.kind==="amountMismatch")) return second
    const digits=(s:string)=>s.replace(/\D/gu,"")
    const from=digits(a.amounts[0]), to=digits(c.amounts[0])
    if(from.length!==to.length || a.amounts[0].startsWith("-")!==c.amounts[0].startsWith("-") ||
      [...from].filter((digit,i)=>digit!==to[i]).length!==1) return second
  }
  return next
}

export function recoverReading(first:string,second:string,read:(strong:boolean,clause:boolean)=>string) {
  if(!second || Math.max(first.length,second.length)>1600) return second
  const a=scanFields(first), b=scanFields(second)
  const negatives=(s:string)=>s.match(/\bn[aã]o\b/giu)?.length ?? 0
  const lostNegative=b.dates.length===1 && b.amounts.length===1 && negatives(first)===1 && negatives(second)===0
  const negativeLine=(s:string)=>s.split(/\r?\n/u).find(line=>negatives(line))?.trim()
  const source=negativeLine(first)
  const wording=(s?:string)=>s?.normalize("NFD").replace(/\p{M}/gu,"").toLowerCase().replace(/[.,;:]+$/u,"")
  const changedClause=!!source && negatives(first)===1 && negatives(second)===1 &&
    wording(source)!==wording(negativeLine(second)) && /R\$[ \t]*\d{1,3}(?:,\d{3}){1,3},\d{2}\b/u.test(first)
  if(b.dates.length && b.amounts.length && !lostNegative && !changedClause) return second
  if([a,b].some(f=>f.dates.length>1 || f.amounts.length>1)) return second
  const combined=first+"\n"+second
  const markers=/\bR[$S5][ \t]*\d/iu.test(combined)
  const dateHint=/\bdata\b/iu.test(combined)
  if(!markers && !(dateHint && b.dates.length)) return second
  if(!dateHint && !b.amounts.length) return second
  try {
    const next=read(!markers,changedClause)
    if(!next || next.length>MAX_READING || next.length<second.length*.75) return second
    // An external sign is not part of the field parser. Never infer it.
    if(/[+−-][ \t]*R[$S5]/iu.test(combined+"\n"+next)) return second
    const c=scanFields(next)
    if(c.dates.length!==1) return second
    if(changedClause && (negatives(next)!==1 || negativeLine(next)?.toLowerCase()!==source.toLowerCase())) return second
    // Preserve an invalid amount as invalid when only the wording improves.
    const rawGroup=(text:string)=>text.match(/R\$[ \t]*\d{1,3}(?:,\d{3}){1,3},\d{2}(?![\p{L}\p{N}.,])/u)?.[0]
    const original=rawGroup(first)
    const sameInvalid=changedClause && !a.amounts.length && !b.amounts.length &&
      !!original && original===rawGroup(second)
    if(sameInvalid && (c.amounts.length || original!==rawGroup(next) ||
      [first,second,next].some(t=>t.match(/R\$/gu)?.length!==1))) return second
    if(changedClause) {
      const stable=first.split(/\r?\n/u).map(l=>l.trim()).filter(Boolean)
      const prior=new Set(second.split(/\r?\n/u).map(l=>l.trim()))
      const after=new Set(next.split(/\r?\n/u).map(l=>l.trim()))
      if(stable.some(line=>prior.has(line) && !after.has(line))) return second
    }
    if(!sameInvalid && c.amounts.length!==1) return second
    for(const f of [a,b]) {
      if(f.dates.length && c.dates[0]!==f.dates[0]) return second
      if(f.amounts.length && c.amounts[0]!==f.amounts[0]) return second
    }
    // A malformed group may be reread only if its digits are unchanged.
    for(const m of combined.matchAll(/\bR[$S5][ \t]*([+-]?\d{1,3}(?:[.,]\d{3}){1,3},\d{2})(?!\d)/giu)) {
      if(!sameInvalid && m[1].replace(/[.,+]/g,"")!==c.amounts[0].replace(",","")) return second
    }
    // Guard a compact date with legible digits and reject duplicated lines.
    for(const m of combined.matchAll(/\bdata\b[^\d\n]{0,40}(\d{2})\/?(\d{2})\/?(\d{4})\b/giu)) {
      if(canonicalDate(m[1]+"/"+m[2]+"/"+m[3])!==c.dates[0]) return second
    }
    const lines=next.split(/\r?\n/u).map(l=>l.trim()).filter(Boolean)
    if(new Set(lines).size!==lines.length) return second
    // Never insert a negation. Accept a complete alternative only if it
    // reproduces the first reading's entire negative line, not just "não".
    if(lostNegative) {
      const negativeLine=first.split(/\r?\n/u).find(line=>negatives(line))?.trim()
      if(!negativeLine || negatives(next)!==1 || !lines.includes(negativeLine)) return second
    } else if(negatives(next)!==negatives(second)) return second
    return next
  } catch {
    return second
  }
}

// A visible round ending can contradict the last digits even if both
// passes agree. This is only a review cue, never a full words-to-money parser.
function checkRoundEnding(text:string, pass:1|2, warnings:Warning[]) {
  if(text.length>MAX_READING || warnings.length>=MAX_WARNINGS) return
  const pair=/(?<![\p{L}\p{N}])R\$\s{0,4}(\d{1,3}(?:\.\d{3}){0,4}|\d{1,15}),(\d{2})\s{0,6}\(([\p{L}\s,.:]{1,72})\)/giu
  let cursor=0, line=1
  for(const m of text.matchAll(pair)) {
    if(m[0].length>MAX_RAW || m[0].split(/\r\n|[\r\n]/).length>3) continue
    const ending=/\b(mil|cem|duzentos|trezentos|quatrocentos|quinhentos|seiscentos|setecentos|oitocentos|novecentos)\s+reais$/iu.exec(m[3].trim())
    if(!ending) continue
    const digits=m[1].replaceAll(".","")
    if(m[2]==="00" && digits.endsWith(ending[1].toLowerCase()==="mil"?"000":"00")) continue
    line+=text.slice(cursor,m.index).split(/\r\n|[\r\n]/).length-1
    cursor=m.index
    warnings.push({pass,line,kind:"amount",raw:m[0]})
    if(warnings.length>=MAX_WARNINGS) break
  }
}

// Display-only fallback. It cannot affect OCR selection, the text, or approval.
// A damaged heading can prevent an exact match even with an identical amount.
export function reviewWarnings(first:string,second:string|null) {
  const warnings=checkReadings(first,second)
  checkRoundEnding(first,1,warnings)
  if(second && first!==second) checkRoundEnding(second,2,warnings)
  if(!second || first===second || warnings.length>=MAX_WARNINGS ||
     Math.max(first.length,second.length)>1600) return warnings
  // A broken final letter of “não” can hide a polarity change. Require
  // one complete, otherwise identical line. Keep both literal readings.
  if(!warnings.some(w=>w.kind==="polarity")) {
    const lines=(text:string)=>text.split(/\r\n|[\r\n]/).map(s=>s.trim().toLowerCase())
    const before=lines(first), after=lines(second)
    for(const [i,line] of after.entries()) {
      if(line.length<12 || line.length>MAX_RAW || !/\bnã[\p{L}\d]\b/u.test(line)) continue
      const shape=(s:string)=>s.replace(/\bnã[\p{L}\d]\b/u,"não")
      const matches=before.filter(s=>shape(s)===shape(line))
      if(matches.length!==1 || after.filter(s=>shape(s)===shape(line)).length!==1 ||
         /\bnão\b/u.test(matches[0])===/\bnão\b/u.test(line)) continue
      warnings.push({pass:2,line:i+1,kind:"polarity",raw:second.split(/\r\n|[\r\n]/)[i].trim()})
      break
    }
  }
  if(warnings.length>=MAX_WARNINGS || warnings.some(w=>w.kind==="dateMismatch")) return warnings
  const a=scanFields(first), b=scanFields(second)
  if(a.dates.length!==1 || b.dates.length!==1 || a.dates[0]===b.dates[0] ||
     a.amounts.length!==1 || b.amounts.length!==1 || a.amounts[0]!==b.amounts[0]) return warnings

  function labeledDate(text:string) {
    const lines=text.split(/\r\n|[\r\n]/)
    for(const [i,line] of lines.entries()) {
      const match=/^([\p{L} ]{10,64})[:;]?\s+(\d{2}\/\d{2}\/\d{4})$/u.exec(line.trim())
      if(match && canonicalDate(match[2])) return {label:match[1].toLowerCase(),line:i+1,raw:match[2]}
    }
  }
  const left=labeledDate(first), right=labeledDate(second)
  if(left && right && left.label.length===right.label.length &&
    (left.label.startsWith("data ") || right.label.startsWith("data ")) &&
    [...left.label].filter((letter,i)=>letter!==right.label[i]).length<=1) {
    warnings.push({pass:2,line:right.line,kind:"dateMismatch",raw:right.raw})
  }
  return warnings
}

// Only a standalone heading near the top of a short scan can request
// confirmation. A citation in prose must not trigger a full-page retry.
function lawNumber(text:string) {
  const lines=text.split(/\r?\n/u)
  const headings=lines.filter(line=>/^lei[ \t]*n[º°o]/iu.test(line.trim()))
  if(headings.length!==1 || text.indexOf(headings[0])>320) return
  return /^lei[ \t]*n[º°o][.,]?[ \t]*(\d{1,6}\/\d{2}(?:\d{2})?)$/iu.exec(headings[0].trim())?.[1]
}

export function missingLawHeading(first:string,second:string) {
  if(!second || Math.max(first.length,second.length)>3200) return false
  const id=lawNumber(first)
  return !!id && !lawNumber(second) && !second.includes(id)
}

export function recoverLawHeading(first:string,second:string,read:()=>string) {
  if(!missingLawHeading(first,second)) return second
  try {
    const next=read()
    if(next.length>3200 || next.length<.85*second.length || lawNumber(next)!==lawNumber(first)) return second
    // Compare complete lists, including repetitions. Do not trade a number
    // for a better title or splice one part of a reading into another.
    const protectedLines=(s:string)=>s.split(/\r?\n/u).map(l=>l.trim())
      .filter(l=>/\b(?:n[aã]o|sem|nem|nunca|jamais|nenhu(?:m|ma|ns|mas))\b/iu.test(l))
    const extraFields=/\b\d{1,2}[./-]\d{1,2}[./-]\d{2,4}\b|\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}(?:º)?\s+de\s+(?:janeiro|fevereiro|março|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s+de\s+\d\.?\d{3}\b|(?:[+\p{Dash}−][\t\p{Zs}]*)?\d+(?:[.,]\d+)?\s*%/giu
    const protectedFields=(s:string)=>JSON.stringify([scanFields(s),protectedLines(s),s.match(extraFields)])
    if(protectedFields(second)!==protectedFields(next)) return second
    if(/[\p{Dash}+−][\t\p{Zs}]*R[$S5]/iu.test(second+"\n"+next)) return second
    return next
  } catch {
    return second
  }
}
