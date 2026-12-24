export type Finding = {
  kind: 'ruling' | 'merit' | 'urgent' | 'conditional' | 'precedent' | 'correction' | 'denial' | 'other'
  page: number
  quote: string
  cents?: number
  when?: string
  needsContext?: true
}

type Section = 'neutral' | 'merit' | 'urgent' | 'precedent' | 'correction' | 'response'

// Match the page reader's limit. A truncated page may lose qualifiers.
const MAX_PAGE = 64_000
const MAX_QUOTE = 2_000
const ITEM = /^(?:\d{1,3}|[a-z]|[ivxlcdm]{1,7})[.)]\s+/u
const URGENT_ITEM = /^(?:(?:pedido (?:de tutela|liminar)|tutela|liminar)\s+(?:\d{1,3}|[ivxlcdm]{1,7})[.): –-]\s*|(?:tutela|liminar)\s*:)/u
const MERIT_ITEM = /^pedido(?: de merito)?\s+\d{1,3}[.): –-]\s*/u
const CONDITION = /(?:^|[,.!?;:]\s+)(?:desde que|na hipotese de|em caso de|caso(?! (?:de|concreto|anterior|citado)\b)|se\s+(?:nao|faltar|houver|ocorrer|for))\b|\b(?:(?:somente|apenas|exclusivamente) (?:se|em caso de|na hipotese)|condicionad[ao] (?:a|ao)|fica condicionad[ao]|em carater (?:alternativo|subsidiario)|pedido subsidiario|alternativa condicionada)\b/u
const DISCLAIMED = /\b(?:nao\s+(?:(?:se|foi|esta|sera|e)\s+)?(?:requer\w*|pede\w*|postul\w*|solicit\w*|pleite\w*|formul\w*|pretend\w*|retific\w*)|(?:sem|nao ha)\s+(?:qualquer\s+)?(?:pedido|pleito|requerimento)|(?:tutela|liminar|pedido)\s+(?:(?:foi|esta|sera|e)\s+)?(?:dispensad[ao]|retirad[ao]|desistid[ao]|nao\s+(?:(?:e|foi|sera)\s+)?(?:formulad[ao]|requerid[ao]|pleitead[ao]|solicitad[ao])))\b/u
const DISPOSED = /^(?:(?:ja |nao |anteriormente )?(?:foi|esta) )?(?:deferid[ao]|indeferid[ao]|negad[ao]|desistid[ao]|retirad[ao]|dispensad[ao]|revogad[ao])\b/u
const OPPOSITION = /\b(?:indeferir|indeferimento|rejeicao|nao concessao|revogacao|se opoe|impugna)\b[^.!?;]{0,50}\b(?:tutela|liminar)\b|\b(?:seja|fosse) (?:negad[ao]|indeferid[ao]|rejeitad[ao])\b/u
// A judicial act can be quoted by either party. It is never proof of a new request.
const ORDER = /^(?:(?:o |a )?(?:juiz[ao]?|juizo|magistrad[ao]|tribunal|decisao)(?: de origem)? (?:ja )?)?(?:defiro|indefiro|concedo|nego|deferiu|indeferiu|concedeu|negou|revogou)\b|^(?:foi |ja foi )?(?:deferid[ao]|indeferid[ao]|concedid[ao]|negad[ao])\b/u
const ASK = /^(?:(?:em carater (?:de urgencia|liminar)|liminarmente|em sede (?:liminar|de tutela(?: de urgencia)?)),? )?(?:(?:a |o )?(?:autora?|requerente|demandante|re|reu|parte autora|associacao|empresa|cooperativa|instituicao|entidade|consumidor[a]?) )?(?:requer(?:emos)?|pede|solicita|pleiteia|postula)(?:-se)?\b/u
const RELIEF = /\b(?:tutela|liminar|liminarmente|medida urgente|em carater de urgencia)\b/u
const MAIN = /^(?:aqui|agora|neste feito|no presente caso|no merito|ao final|nesta (?:acao|peca)|quanto ao merito),? /u
const PAST_ORDER = /^(?:(?:a|o) )?(?:tutela|liminar|pedido|medida)(?: anterior)? (?:ja )?(?:foi |esta )?(?:deferid[ao]|concedid[ao]|indeferid[ao]|negad[ao]|revogad[ao]|retirad[ao])\b/u
const RENEWED = /[.!?;,]\s*(?:(?:agora|contudo|porem|ainda assim)[, ]+)?(?=(?:(?:a autora|o autor|a re|o reu) )?(?:requer|pede|solicita|pleiteia|renova)\b)/u
const REPORTED = /^(?:(?:a|o) (?:parte|autora?|re|reu|defesa|requerente|requerid[ao]|demandante)\s+)?(?:requereu|pediu|pedira|solicitou|pleiteou|postulou|desistiu|retirou)\b/u
const DENIED = /\b(?:negamos|recusamos|indefiro|indeferimos|negad[ao]|recusad[ao]|indeferid[ao]|(?:nega|recusa|indeferiu|negou|recusou)\s+(?:a|o|as|os)\s+|nao\s+(?:autorizamos|entregaremos|atenderemos|forneceremos))\b/u
const DISCLAIMER_DENIAL = /\b(?:nao (?:(?:se|foi|houve|esta) )?(?:negamos|recusamos|indeferimos|negou|recusou|indeferiu|negad[ao]|recusad[ao]|indeferid[ao]|negativa|recusa|indeferimento)|sem (?:negativa|recusa|indeferimento))\b/u
const BUDGET = /\b(?:orcamento|cotacao|estimativa|proposta comercial|valor previsto)\b/u
const PAYMENT = /\b(?:pagamento|desembolso|quantia paga|valor pago|paga|pago|quitacao|quitad[ao]|comprovante|recibo)\b/u
const AMENDMENT = /\b(?:retific\w*|corrige|corrig\w*|onde (?:se )?(?:consta|le)|leia-se)\b/u
const REFERENCE = /^(?:(?:segundo|conforme|no) (?:o )?(?:precedente|julgado)\b|naquele outro processo\b|em outro processo\b|(?:precedente|julgado|referencia) citad[ao]\b)/u
const REQUEST = /^(?:requer\w*|pede\w*|pleite\w*|postul\w*|solicita\w*|deferir|determinar|condenar|preservar|entregar|fornecer|suspender|manter|bloquear|impedir|restabelecer|reembolsar|restituir|substituir)\b/u
const DATE = '(\\d{1,2})[/-](\\d{1,2})[/-](\\d{4})'
const CLOCK = '(\\d{1,2})(?:h(?:\\s*(\\d{2})(?:min)?)?|:(\\d{2}))'
const TIME_FIRST = new RegExp('\\b' + CLOCK + '\\s*(?:do dia|de|em|no dia)\\s+' + DATE + '\\b', 'u')
const DATE_FIRST = new RegExp('\\b' + DATE + '\\b\\s*,?\\s*(?:as\\s+)?' + CLOCK + '\\b', 'u')

function fold(text: string) {
  return text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/gu, ' ').trim()
}

function sectionOf(line: string): Section | undefined {
  // A section label may have filing metadata after a bar or dash.
  const label = line.split(/\s+(?:\||[–—])\s+/u, 1)[0].replace(/:$/u, '')
  if (/^(?:(?:dos )?pedidos(?: de merito)?|merito)$/u.test(label)) return 'merit'
  if (/^(?:(?:das? )?tutelas?(?: de urgencia| requeridas?(?: na inicial)?| antecipadas?)?|pedidos? liminares?|(?:pedidos?|requerimentos?) de tutela(?: de urgencia)?|medidas provisorias|urgencia)$/u.test(label)) return 'urgent'
  if (/^(?:(?:precedente|julgado)(?: ficticio| citado| de referencia)?|jurisprudencia(?: citada)?|referencia jurisprudencial)$/u.test(label)) return 'precedent'
  if (/^(?:(?:termo de |peticao de )?retificacao(?: tardia| d[ao] [\p{L} ]{1,60})?|aditamento(?: a inicial)?|correcao do (?:pedido|valor))$/u.test(label)) return 'correction'
  if (/^(?:(?:resposta|negativa|manifestacao|decisao|registro|indeferimento) administrativ[ao](?: d[ao] [\p{L} ]{1,60})?|resposta d[eoao] [\p{L} ]{1,60}|oficio de indeferimento|decisao anterior(?: e [\p{L} ]{1,60})?)$/u.test(label)) return 'response'
  if (/^(?:(?:peticao )?inicial|dos fatos|fundamentos|anexo(?: \d+)?|documento anexo)$/u.test(label)) return 'neutral'
  return undefined
}

function currency(text: string): number[] {
  const amounts: number[] = []
  for (const match of text.matchAll(/\br\s*\$\s*((?:\d{1,3}(?:\.\d{3}){1,5}|\d{1,18}),\d{2})(?!\d|[.,]\d)/gu)) {
    const cents = Number(match[1].replace(/[.,]/gu, ''))
    if (Number.isSafeInteger(cents)) amounts.push(cents)
  }
  return amounts
}

function correctionAmount(text: string): number | undefined {
  const replacement = /\b(?:leia-se|passa a (?:ser|constar)|(?:valor |quantia )?(?:corret[ao]|corrigid[ao]|retificad[ao]) (?:e|de|para)|retific\w*[^!?;]{0,100}?\bpara)\s*:?\s*(?:o valor de |a quantia de )?(r\s*\$\s*[\d.,]+)/u.exec(text)
  return replacement ? currency(replacement[1])[0] : undefined
}

function explicitTime(text: string): string | undefined {
  const deadline = /\b(?:ate|antes d[aeo]s?|prazo(?: expresso)?(?: (?:final|limite|indicado))?(?: (?:de|para))?)\s*:?\s*/u.exec(text)
  if (!deadline) {
    // Only an explicit time followed by its own date. An earlier document
    // date followed by a time may identify the source rather than the action.
    const start = /\bas (?=\d{1,2}:\d{2}\s)/u.exec(text)
    if (!start || /\d{1,2}[/-]\d{1,2}[/-]\d{4}/u.test(text.slice(0, start.index))) return undefined
    const following = text.slice(start.index + start[0].length)
    if (TIME_FIRST.exec(following)?.index !== 0) return undefined
    return explicitTime('ate ' + following)
  }
  const clause = text.slice(deadline.index + deadline[0].length, deadline.index + deadline[0].length + 80)
  const timeFirst = TIME_FIRST.exec(clause)
  const dateFirst = DATE_FIRST.exec(clause)
  const parts = timeFirst
    ? [timeFirst[4], timeFirst[5], timeFirst[6], timeFirst[1], timeFirst[2] ?? timeFirst[3]]
    : dateFirst && [dateFirst[1], dateFirst[2], dateFirst[3], dateFirst[4], dateFirst[5] ?? dateFirst[6]]
  if (!parts) return undefined
  const [day, month, year, hour, minute = '00'] = parts
  const values = [Number(year), Number(month), Number(day), Number(hour), Number(minute)]
  const instant = new Date(Date.UTC(values[0], values[1] - 1, values[2], values[3], values[4]))
  if (instant.getUTCFullYear() !== values[0] || instant.getUTCMonth() + 1 !== values[1] ||
    instant.getUTCDate() !== values[2] || instant.getUTCHours() !== values[3] || instant.getUTCMinutes() !== values[4]) return undefined
  return [year, month.padStart(2, '0'), day.padStart(2, '0')].join('-')
    + 'T' + hour.padStart(2, '0') + ':' + minute
}

// A missing heading is not permission to promote every mention of relief.
// Require a direct present-tense request and its object in one clause.
function directRelief(subject: string): boolean {
  if (subject.length > 400 || /["“”«»!?;]|\.(?!$)/u.test(subject)) return false
  if (/\b(?:se|caso|quando|assim que|logo que|apos|no futuro|se vier|a depender|desde que|na dependencia|sob condicao|condicion\w*|subsidiari\w*|alternativ\w*|eventual\w*|hipotese|hipotetic\w*|exempl\w*|ilustra\w*|relat\w*|aleg\w*|anterior\w*|precedente|citado|citada|outro processo|(?<!usado por )(?<!usada por )terceiro|indefer\w*|negad\w*|sem efeito|nao(?! contratad[ao]s?\b)|revoga\w*|rejeit\w*|desist\w*|deferid\w*|concedid\w*)\b/u.test(subject)) return false
  return /^(?:(?:a autora|o autor|a parte autora|a parte re|o reu|a re|[ao] requerente) )?(?:requer|pede|pleiteia|solicita|postula|requeremos) (?:a |uma )?(?:(?:concessao|deferimento) (?:de |da |de uma ))?(?:medida liminar|liminar|tutela (?:provisoria de urgencia|de urgencia|antecipada|cautelar))\b/u.test(subject)
}

// Treat uncertain authorship conservatively. Only the new fallback is affected.
export function reportedContext(text: string) {
  return /[“”«»"]|\b(?:acordao|sentenca|decisao|ementa|relatorio|transcri\w*|jurisprudencia|precedente|reproducao|reproduz\w*|cita\w*|certifico|formulou|narr\w*|relat\w*|informou|sustentou|argumentou|defendeu|aduziu|asseverou|afirmava|consta|alegou|afirmou|relatou|outro processo|autos anteriores|inicial anterior|inteiro teor)\b/u.test(fold(text))
}

export function requests(text: string, page: number, onLimit?: () => void, allowDirect = true): Finding[] {
  if (typeof text !== 'string' || text.length > MAX_PAGE || !Number.isSafeInteger(page) || page < 1) return []
  const directAllowed = allowDirect && !reportedContext(text)
  let section: Section = 'neutral'
  let start: number | undefined
  let end = 0
  let previous = ''
  const findings: Finding[] = []

  function flush() {
    if (start === undefined) return
    const quote = text.slice(start, end).trim()
    start = undefined
    if (quote.length > MAX_QUOTE) { onLimit?.(); return }
    if (!quote) return
    // Preserve literal text and page when requests share a paragraph.
    if (section === 'merit') {
      const prefix = quote.match(/^(?:\d{1,3}|[a-z]|[ivxlcdm]{1,7})[.)]\s+/iu)?.[0] ?? ''
      const pieces = quote.slice(prefix.length).split(/(?<=[.!?])\s+(?=[\p{Lu}])/u)
      if (pieces.length > 1) {
        pieces[0] = prefix + pieces[0]
        for (const piece of pieces) classify(piece)
        return
      }
    }
    classify(quote)
  }

  function classify(quote:string) {
    const body = fold(quote)
    const subject = body.replace(ITEM, '').replace(URGENT_ITEM, '').replace(MERIT_ITEM, '').trimStart()
    const reportedGrant = /^(?:por decisao|na decisao|na acao anterior|em processo anterior|nos autos anteriores)\b.{0,140}\b(?:deferiu|concedeu|foi (?:deferid[ao]|concedid[ao]))\b/u.test(subject)
    const historical = reportedGrant || ORDER.test(subject) || DISPOSED.test(subject) || REPORTED.test(subject) || PAST_ORDER.test(subject)
    const renewal = historical && RENEWED.exec(subject)
    const action = renewal ? subject.slice(renewal.index + renewal[0].length) : body
    const current = subject.replace(MAIN,'').replace(/^(?:com (?:apoio|base|fundamento) (?:em|no)|a (?:luz|vista) d[oa]) (?:precedente|julgado|jurisprudencia)\b[^,]{0,140},\s*/u,'')
    const amounts = currency(body)
    const oneAmount = amounts.length === 1 ? amounts[0] : undefined
    const add = (kind: Finding['kind'], cents?: number, when?: string, needsContext = false) => {
      findings.push({kind, page, quote, ...(needsContext ? {needsContext: true as const} : {}), ...(cents === undefined ? {} : {cents}), ...(when === undefined ? {} : {when})})
    }

    if (section === 'precedent' || REFERENCE.test(subject) || /^(?:o precedente|o julgado|a jurisprudencia)\b/u.test(subject)) {
      add('precedent')
    } else if (reportedGrant && !renewal) {
      add('ruling')
    } else if ((ORDER.test(subject) || PAST_ORDER.test(subject)) && !renewal && /\b(?:deferiu|defiro|deferid[ao]|concedeu|concedo|concedid[ao])\b/u.test(subject) && section !== 'response') {
      add('ruling')
    } else if (section === 'response') {
      if (DENIED.test(body) && !DISCLAIMER_DENIAL.test(body)) add('denial')
      if (BUDGET.test(body) || PAYMENT.test(body)) add('other', oneAmount)
    } else if (section === 'correction' || AMENDMENT.test(body)) {
      const replacement = correctionAmount(body)
      if (replacement !== undefined && !DISCLAIMED.test(body)) add('correction', replacement)
    } else if (section === 'merit' && /\blimita (?:o pedido|o pleito) a condenacao\b/u.test(subject)) {
      add('merit', oneAmount)
    } else if (DISCLAIMED.test(action) || OPPOSITION.test(action) || (historical && !renewal)) {
      return
    } else if (CONDITION.test(subject)) {
      if (URGENT_ITEM.test(body) || MERIT_ITEM.test(body) || section === 'urgent' || section === 'merit' || /\b(?:tutela|pedido|requer\w*|aceita)\b/u.test(subject)) add('conditional')
    } else if ((section === 'merit' && ASK.test(current) && RELIEF.test(current)) || URGENT_ITEM.test(body) || (section === 'urgent' && (ITEM.test(body) || REQUEST.test(subject)))) {
      add('urgent', undefined, explicitTime(action))
    } else if (section === 'merit' && ASK.test(current) && !BUDGET.test(body)) {
      add('merit', oneAmount)
    } else if (MERIT_ITEM.test(body) || (section === 'merit' && (ITEM.test(body) || REQUEST.test(subject)))) {
      add('merit', BUDGET.test(body) || PAYMENT.test(body) ? undefined : oneAmount)
    } else {
      if (BUDGET.test(body) || PAYMENT.test(body)) add('other', oneAmount)
      if (directAllowed && section === 'neutral' && directRelief(subject)) {
        add('urgent', undefined, explicitTime(action), true)
      }
    }
  }

  for (const line of text.matchAll(/[^\r\n]+/gu)) {
    const cleaned = fold(line[0])
    if (!cleaned || /^(?:documento ficticio de treinamento\b|pagina\s+\d+\s*(?:(?:de|\/)\s*\d+)?$)/u.test(cleaned)) {
      flush()
      previous = ''
      continue
    }
    const next = sectionOf(cleaned)
    if (next !== undefined) {
      flush()
      section = next
      if (section !== 'precedent') {
        previous = ''
        continue
      }
    }
    const entry = ITEM.test(cleaned) || URGENT_ITEM.test(cleaned) || MERIT_ITEM.test(cleaned) || (CONDITION.test(cleaned) && !/[,–:]$/u.test(previous) && !/^(?:somente se|apenas se|desde que|condicionad[ao])\b/u.test(cleaned))
    if (section !== 'precedent' && (entry || /[.!?;]$/u.test(previous))) flush()
    start ??= line.index
    end = line.index + line[0].length
    previous = cleaned
  }
  flush()

  return findings.sort((a, b) => {
    if (a.kind !== 'urgent' || b.kind !== 'urgent') return Number(b.kind === 'urgent') - Number(a.kind === 'urgent')
    if (!a.when || !b.when) return Number(Boolean(b.when)) - Number(Boolean(a.when))
    return a.when.localeCompare(b.when)
  })
}
