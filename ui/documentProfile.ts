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

type Opening = { type: DocumentType; title:string; cuePage?:number }
const individualAct = /\b(?:ajuizar|apresentar|propor|intentar|interpor|promover|mover|ingressar\s+com)\s+(?:(?:a|esta|uma)\s+)?(?:(?:presente|competente),?\s+)?ação\s+(?:ordinária\s+)?(?:declaratória|anulatória|revisional|indenizatória|de\s+(?:repetição\s+de\s+indébito|resolução\s+(?:de|do)\s+(?:contrato|mútuo)|indenização|reparação|restituição|obrigação\s+de\s+fazer))\b/iu
// A missing verb needs three independent cues: direct address, formal
// uppercase heading and a named opposing side in the same opening.
const directHeading = /(?:,\s*|\n\s*)AÇÃO\s+(?:DECLARATÓRIA|ANULATÓRIA|REVISIONAL)\b(?=[^.!?;]{1,180}\bem\s+face\s+d[ao]\b)/u
const actions: [DocumentType,RegExp][] = [
  ["initial", /\b(?:ajuizar|propor|intentar)\s+(?:(?:a|esta)\s+)?(?:(?:presente|competente)(?:\s+|[.…]{1,3}\s+[.…]{0,3}))?ação\s+civil\s+públ?ica(?=\d|\s|[.,:;]|$)/iu],
  ["initial", individualAct],
  ["initial", directHeading],
  ["defense", /\b(?:(?:apresentar|oferecer)\s+(?:(?:a|sua|presente)\s+){0,2}contestação|conte\s?star\s+a\s+ação)\b/iu],
  ["appeal", /\binterpor\s+(?:(?:o|a|presente|seu|sua)\s+){0,3}(?:recurso\s+de\s+)?apelação\b/iu]
]

// A reference to a waived, hypothetical or third-party act is not a filing.
// Check before accepting a standalone line too, since the verb may wrap.
function indirectAct(prefix:string) {
  const clause=prefix.slice(-240).replace(/\s+/g," ").trim()
  return /(?:^|\s)(?:não|poder[áa]|deve|pretende|deverá|irá|prazo para|para|deixou de|pode|sem|vedado|vai|deveria|que iria|autorizado a|intimad[ao] a|possa[m]?|querendo,?|desistiu de|renunciou a|absteve-se de)\s*$/iu.test(clause)
    || /\b(?:desist\w*|renunci\w*|dispens\w*|absteve|abstém|deix\w* de|prazo para|para que|requerer a intimação|solicitar a citação)\b[^.!?;]{0,100}$/iu.test(clause)
}

function safeTitle(page:string):Opening {
  const title=findTitle(page)
  if (title.type==="decision" || title.type==="judgment" || !title.title) return title
  const before=page.slice(0,page.indexOf(title.title))
  if (indirectAct(before.replace(/(?:interpor(?: o presente)?(?: recurso de)?|apresentar|oferecer)\s*$/iu,""))) {
    return {type:"unknown",title:""}
  }
  return title
}

// Look for the filing act, never just the case class on a docket cover.
function opening(first:string,second:string):Opening {
  const unknown:Opening={type:"unknown",title:""}
  const cover=/\b(?:pje|processo judicial eletr[oô]nico|classe judicial)\b/iu.test(first.slice(0,2000))
  const address=/\bexcelentíssim[oa]\b.{0,70}\bju[ií]z/iu.test(first.slice(0,1500))
  // PJe may print the case class on its own line. It is not a filing title.
  const docket=cover && /(?:^|\n)\s*classe(?: judicial)?\s*:/iu.test(first)
  if(!docket){
    const explicit=safeTitle(first)
    if(explicit.type!=="unknown") return explicit
  }
  const pages=cover || address ? [first,second] : [first]
  for(const [index,page] of pages.entries()){
    const start=page.slice(0,4000)
    if(index===0 && docket) continue
    const lines=start.split(/\r?\n/).map(l=>l.trim())
    if(lines.some(l=>responseHeading.test(l))) return unknown
    if(index===1 && docket){
      const next=safeTitle(start)
      if(next.type!=="unknown")return {...next,cuePage:2}
    }
    const titles=headings.filter(([,re])=>lines.some(l=>re.test(l)))
    if(titles.length>1 || titles.some(([type])=>type==="judgment" || type==="decision"))return unknown
    const found:Opening[]=[]
    for(const [type,pattern] of actions){
      const match=pattern.exec(start)
      if(!match)continue
      const prefix=start.slice(0,match.index)
      if(/(?:^|\n)\s*(?:precedente|ementa|jurisprudência|transcrição|relatório|dos fatos|fundamentação|dispositivo)\b/imu.test(prefix))continue
      const directPurpose=pattern===individualAct &&
        /\bv[eê]m\s+(?:à\s+presença\s+de\s+)?vossa\s+excelência\s+para\s*$/iu.test(prefix)
      if(indirectAct(prefix) && !directPurpose)continue
      const near=prefix.slice(-900).replace(/\s+/g," ").trim()
      if(!/\bv[eê]m\b/iu.test(near)) continue
      if(/\b(?:certifico|certidão|relata|noticia|informou|alegou|transcreve|intime-se)\b/iu.test(near.slice(-200))) continue
      if(pattern===individualAct || pattern===directHeading){
        if (/\b(?:não|jamais|nunca)\s+v[eê]m\b|(?:^|[.!?]\s+)(?:se|caso|conforme|segundo|na hipótese)\b[^.!?]*\bv[eê]m\b/iu.test(near)) continue
        const clause=near.split(/\bv[eê]m\b/iu).at(-1)!
        if (/(?:[.!?]\s+(?:em data|posteriormente|a parte|[oa] (?:autor|réu|terceir[oa]))|\b(?:resolveu|resolve|optou|decide)\b)/iu.test(clause)) continue
        if(/\b(?:futuramente|intenção|planeja|cogita|informar|esclarecer|narrar|relatar|dizer|comunicar|decidiu|pretendia|poderia|teria|caso|se quiser|não|deixou|intimar|autorizar)\b/iu.test(clause))continue
        if(/\bque\b/iu.test(clause.replace(/\b(?:advogad[oa]|procurador[a]?) que (?:esta|essa|a presente|subscreve)\b/giu,"")))continue
        if(pattern===directHeading && (!/\b(?:vossa|v\.)\s*(?:excelência|meritíssima|ex[aª])/iu.test(clause) ||
          /\b(?:propor|interpor|ajuizar|intentar|mover|promover|ingressar)\b/iu.test(clause)))continue
      }
      // A closed quotation in a legal reference does not quote the filing act.
      const lead=near.slice(-200)
      if(lead.lastIndexOf("“")>lead.lastIndexOf("”") || lead.lastIndexOf("«")>lead.lastIndexOf("»") ||
        (lead.match(/"/g)?.length ?? 0)%2) continue
      found.push({type,title:match[0],cuePage:index+1})
    }
    if(found.length>1)return unknown
    if(found.length===1){
      if(titles.length && titles[0][0]!==found[0].type)return unknown
      return found[0]
    }
    if(titles.length)return unknown
  }
  return unknown
}

export function documentProfile(firstPage: string, facts: Fact[], secondPage=""): Opening & {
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
  return { ...opening(firstPage,secondPage), groups: [...groups.values()] }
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
