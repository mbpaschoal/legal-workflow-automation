import type { Fact } from "./evidence"

type DocumentType = "initial" | "defense" | "appeal" | "judgment" | "decision" | "unknown"
type ReliefGroup = {
  speaker: NonNullable<Fact["speaker"]>
  stance: NonNullable<Fact["stance"]>
  indexes: number[]
}

const headings: [Exclude<DocumentType, "unknown">, RegExp][] = [
  ["initial", /^petição inicial[:.]?$/iu],
  ["defense", /^contestação(?: (?:e|com) reconvenção)?[:.]?$/iu],
  ["appeal", /^(?:razões (?:d[ae] |do recurso de )|recurso de )?apelação(?: (?:cível|adesiva))?[:.]?$/iu],
  ["judgment", /^sentença[:.]?$/iu],
  ["decision", /^(?:decisão(?: (?:interlocutória|monocrática))?|acórdão)[:.]?$/iu],
]
const bodyHeading = /^(?:dos fatos|síntese dos fatos|relatório|fundamentação|mérito|dos pedidos|dispositivo)[:.]?$/iu
const citationLead = /^(?:[«“"]|(?:precedente|ementa|jurisprudência|transcrição|citação|trecho (?:da sentença|do acórdão))\b)/iu
const responseHeading = /^contra(?:r|-)?razões\b/iu
const reliefMention = /\b(?:tutela|liminar(?:mente)?|medida cautelar)\b/iu

function findTitle(firstPage: string): { type: DocumentType; title: string } {
  let profile: { type: DocumentType; title: string } = { type: "unknown", title: "" }
  const lines = firstPage.slice(0, 16_000).split(/\r\n?|\n/)
  if (firstPage.length > 16_000) lines.pop()
  for (const line of lines.filter(line => line.trim()).slice(0, 16)) {
    const title = line.trim()
    const normalized = title.normalize("NFC").replace(/\s+/g, " ")
    if (bodyHeading.test(normalized) || citationLead.test(normalized)) break
    if (responseHeading.test(normalized)) return { type: "unknown", title: "" }
    const match = headings.find(([, pattern]) => pattern.test(normalized))
    if (!match) continue
    const [type] = match
    if (profile.type === "unknown") profile = { type, title }
    else if (type !== profile.type) return { type: "unknown", title: "" }
  }
  return profile
}

// The title comes from page one. Every group points into the original evidence array.
export function documentProfile(firstPage: string, facts: Fact[]): {
  type: DocumentType
  title: string
  groups: ReliefGroup[]
} {
  const groups = new Map<string, ReliefGroup>()
  facts.forEach((fact, index) => {
    const isReliefMention = fact.kind === "mention" && (fact.speaker || reliefMention.test(fact.quote))
    if (!isReliefMention && fact.kind !== "request" && fact.kind !== "decision" && fact.kind !== "precedent") return
    const speaker = fact.speaker ?? "unknown"
    const stance = fact.stance ?? "unclear"
    const key = `${speaker}/${stance}`
    const group = groups.get(key)
    if (group) group.indexes.push(index)
    else groups.set(key, { speaker, stance, indexes: [index] })
  })
  return { ...findTitle(firstPage), groups: [...groups.values()] }
}

// Keep persisted pdf:v8.2 triage stable. UI-only headings must not change old approvals.
export function judicialV82(firstPage:string) {
  const headings: [Exclude<DocumentType, "unknown">, RegExp][] = [
    ["initial", /^petição inicial[:.]?$/iu],
    ["defense", /^contestação(?: (?:e|com) reconvenção)?[:.]?$/iu],
    ["decision", /^(?:decisão(?: (?:interlocutória|monocrática))?|sentença|acórdão)[:.]?$/iu],
  ]
  const bodyHeading = /^(?:dos fatos|síntese dos fatos|relatório|fundamentação|mérito|dos pedidos)[:.]?$/iu
  const citationLead = /^(?:precedente(?: citado)?|ementa|jurisprudência|transcrição)\b/iu


  function findTitle(firstPage: string): { type: DocumentType; title: string } {
    let profile: { type: DocumentType; title: string } = { type: "unknown", title: "" }
    const lines = firstPage.split(/\r\n?|\n/).filter(line => line.trim()).slice(0, 16)
    for (const line of lines) {
      const title = line.trim()
      const normalized = title.normalize("NFC").replace(/\s+/g, " ")
      if (bodyHeading.test(normalized) || citationLead.test(normalized)) break
      const match = headings.find(([, pattern]) => pattern.test(normalized))
      if (!match) continue
      const [type] = match
      if (profile.type === "unknown") profile = { type, title }
      else if (type !== profile.type) return { type: "unknown", title: "" }
    }
    return profile
  }

  return findTitle(firstPage).type === "decision"
}
