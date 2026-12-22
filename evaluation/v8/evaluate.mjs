import { createHash } from "node:crypto"
import { readFileSync } from "node:fs"
import { extract } from "../../ui/evidence.ts"

const hash = "6e77b9c5deed0b35bb306082341d7439bf00fb9e2921c0b62c0a18a2de38edde"
const buffer = readFileSync(new URL("./gold.json", import.meta.url))
if (createHash("sha256").update(buffer).digest("hex") !== hash) {
  throw new Error("O gabarito difere do congelado antes das medições")
}
const gold = JSON.parse(buffer)

const args = process.argv.slice(2)
if (args.some(arg => arg !== "--strict" && arg !== "--extraction-only")) {
  throw new Error("Uso: node evaluation/v8/evaluate.mjs [--strict] [--extraction-only]")
}
const extractionOnly = args.includes("--extraction-only")
const classes = ["initial", "defense", "decision", "unknown"]
const alertKinds = ["date", "amount", "dateMismatch", "amountMismatch", "polarity"]
const strata = ["clean", "negative", "adverse", "comparable"]

function metrics(pairs) {
  const tp = pairs.filter(([expected, actual]) => expected && actual).length
  const fp = pairs.filter(([expected, actual]) => !expected && actual).length
  const fn = pairs.filter(([expected, actual]) => expected && !actual).length
  const tn = pairs.length - tp - fp - fn
  return {
    tp, fp, fn, tn,
    precision: tp + fp ? tp / (tp + fp) : null,
    recall: tp + fn ? tp / (tp + fn) : null
  }
}

function amountMetrics(rows) {
  const pairs = rows.flatMap(({ expectedCents, actualCents }) => {
    if (expectedCents === actualCents) return [[expectedCents !== null, actualCents !== null]]
    // Uma quantia diferente é uma predição incorreta e uma perda do valor correto.
    return [
      ...(actualCents === null ? [] : [[false, true]]),
      ...(expectedCents === null ? [] : [[true, false]])
    ]
  })
  return metrics(pairs)
}

function scoreExtraction(rows) {
  return {
    documents: rows.length,
    amounts: amountMetrics(rows),
    urgent: metrics(rows.map(({ expectedUrgent, actualUrgent }) => [expectedUrgent, actualUrgent])),
    abstention: {
      ...metrics(rows.map(({ expectedCents, actualCents }) => [expectedCents === null, actualCents === null])),
      byReason: Object.fromEntries(["missing", "ambiguous", "conflict", "unreadable"].map(reason => {
        const expected = rows.filter(row => row.abstention === reason)
        return [reason, { expected: expected.length, observed: expected.filter(row => row.actualCents === null).length }]
      }))
    }
  }
}

function scoreClassification(rows) {
  const classLabels = [...new Set([...classes, ...rows.map(row => row.actualType)])]
  return {
    correct: rows.filter(row => row.expectedType === row.actualType).length,
    total: rows.length,
    perClass: Object.fromEntries(classes.map(type => {
      return [type, metrics(rows.map(row => [row.expectedType === type, row.actualType === type]))]
    })),
    confusion: Object.fromEntries(classes.map(expected => [expected, Object.fromEntries(classLabels.map(actual => {
      return [actual, rows.filter(row => row.expectedType === expected && row.actualType === actual).length]
    }))]))
  }
}

function scoreAlerts(rows) {
  return {
    cases: rows.length,
    correct: rows.filter(row => !row.missing.length && !row.unexpected.length).length,
    perKind: Object.fromEntries(alertKinds.map(kind => {
      return [kind, metrics(rows.map(row => [row.expected.includes(kind), row.actual.includes(kind)]))]
    }))
  }
}

function byStratum(rows, score) {
  return Object.fromEntries(strata.map(stratum => [stratum, score(rows.filter(row => row.stratum === stratum))]))
}

function inspectProfile(profile, facts, page) {
  const issues = []
  if (!classes.includes(profile.type)) issues.push("tipo inválido")
  if (typeof profile.title !== "string" ||
      (profile.type !== "unknown" && (!profile.title || !page.includes(profile.title))) ||
      (profile.type === "unknown" && profile.title !== "")) issues.push("título sem correspondência na primeira página")
  if (!Array.isArray(profile.groups)) return [...issues, "grupos ausentes"]
  const seen = new Set()
  const seenPairs = new Set()
  for (const { speaker, stance, indexes } of profile.groups) {
    if (!["author", "defense", "court", "opinion", "unknown"].includes(speaker) ||
        !["own", "reported", "opposition", "unclear"].includes(stance)) issues.push("grupo usa rótulo desconhecido")
    const pair = JSON.stringify([speaker, stance])
    if (seenPairs.has(pair)) issues.push("grupo repetido")
    seenPairs.add(pair)
    if (!Array.isArray(indexes) || !indexes.length) {
      issues.push("grupo sem índice")
      continue
    }
    for (const index of indexes) {
      const fact = facts[index]
      if (!Number.isInteger(index) || !fact || ["amount", "uncertain"].includes(fact.kind)) {
        issues.push("índice fora do contrato de tutela")
        continue
      }
      if (seen.has(index)) issues.push("índice repetido")
      if ((fact.speaker && fact.speaker !== speaker) || (fact.stance && fact.stance !== stance)) {
        issues.push("rótulo diverge da atribuição original")
      }
      seen.add(index)
    }
  }
  for (const [index, fact] of facts.entries()) {
    if (["request", "decision", "precedent"].includes(fact.kind) && !seen.has(index)) {
      issues.push("fato de tutela sem grupo")
    }
  }
  return issues
}

const documents = gold.documents.map(entry => ({
  entry, reading: extract(entry.pages)
}))
const extraction = documents.map(({ entry, reading }) => ({
  id: entry.id,
  stratum: entry.stratum,
  expectedCents: entry.cents,
  actualCents: reading.cents,
  expectedUrgent: entry.urgent,
  actualUrgent: reading.priority === 1,
  abstention: entry.abstention ?? null
}))
const extractionErrors = extraction.filter(row => row.expectedCents !== row.actualCents || row.expectedUrgent !== row.actualUrgent)
const report = {
  version: gold.version, sample: gold.sample, goldSha256: hash, node: process.version,
  extraction: {
    overall: scoreExtraction(extraction), byStratum: byStratum(extraction, scoreExtraction),
    mismatches: extractionErrors
  }
}

let failures = extractionErrors.length
if (!extractionOnly) {
  const [{ documentProfile }, { checkReadings }] = await Promise.all([
    import("../../ui/documentProfile.ts"), import("../../ui/ocrChecks.ts")
  ])
  const profiles = documents.map(({ entry, reading }) => {
    const profile = documentProfile(entry.pages[0], reading.evidence)
    return {
      id: entry.id, stratum: entry.stratum, expectedType: entry.type, actualType: profile.type,
      evidenceIssues: inspectProfile(profile, reading.evidence, entry.pages[0])
    }
  })
  const alertRows = gold.ocr.map(entry => {
    const observed = checkReadings(entry.first, entry.second)
    const expected = [...new Set(entry.expected.filter(check => !check.pass).map(check => check.kind))]
    const actual = [...new Set(observed.map(check => check.kind))]
    const evidenceIssues = observed.flatMap(check => {
      const source = check.pass === 1 ? entry.first : check.pass === 2 ? entry.second : null
      const line = source?.split(/\r?\n/u)[check.line - 1]
      const errors = []
      if (!alertKinds.includes(check.kind)) errors.push("tipo inválido")
      if (!Number.isInteger(check.line) || !line || typeof check.raw !== "string" || !check.raw.trim()) {
        errors.push("referência de linha ou trecho inválido")
      } else if (!line.includes(check.raw)) {
        errors.push("trecho não consta na linha indicada")
      }
      return errors.map(reason => ({ ...check, reason }))
    })
    return {
      id: entry.id, stratum: entry.stratum, expected, actual, evidenceIssues,
      missing: expected.filter(kind => !actual.includes(kind)),
      unexpected: actual.filter(kind => !expected.includes(kind))
    }
  })
  const profileErrors = profiles.filter(row => row.expectedType !== row.actualType || row.evidenceIssues.length)
  const alertErrors = alertRows.filter(row => row.missing.length || row.unexpected.length || row.evidenceIssues.length)
  report.profile = {
    overall: scoreClassification(profiles), byStratum: byStratum(profiles, scoreClassification),
    mismatches: profileErrors
  }
  report.ocr = {
    unit: "presença de alerta por tipo e por par de leituras",
    overall: scoreAlerts(alertRows), byStratum: byStratum(alertRows, scoreAlerts),
    mismatches: alertErrors
  }
  failures += profileErrors.length + alertErrors.length
}

console.log(JSON.stringify(report, null, 2))
if (failures && args.includes("--strict")) process.exitCode = 1
