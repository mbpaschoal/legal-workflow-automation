export type Review = { cents: number | null; action: "approved" | "forwarded" }
export type Entry = {
  key: string
  at: string
  action: Review["action"] | "undone"
  original: number | null
  cents: number | null
}

export const readerVersion = "pdf:v8.2"
export const storageKey = "legalflow:series:reviews:v1"

// Bump the sample version when replacing fixtures or changing extraction semantics.
export function caseKey(item: {id: number; source?: {sha256: string}}) {
  return item.source ? readerVersion + ":" + item.source.sha256 : "sample:1:" + item.id
}

export function latest(entries: Entry[], key: string): Review | null {
  let last: Entry | undefined
  for (let i = entries.length - 1; i >= 0; i--) {
    if (entries[i].key === key) { last = entries[i]; break }
  }
  return !last || last.action === "undone" ? null : {action:last.action, cents:last.cents}
}

export function append(entries: Entry[], entry: Entry) {
  const previous = latest(entries, entry.key)
  if ((entry.action === "undone") !== !!previous) throw Error("Invalid transition")
  if (entry.action === "approved" && entry.cents === null) throw Error("Missing amount")
  if (entry.action !== "approved" && entry.cents !== entry.original) throw Error("Incorrect amount")
  return [...entries, entry]
}

function validMoney(value: unknown) {
  return value === null || (typeof value === "number" && Number.isSafeInteger(value) && value >= 0)
}

export function parseLog(raw: string | null): Entry[] {
  if (raw === null) return []
  const rows = JSON.parse(raw)
  if (!Array.isArray(rows)) throw Error("Invalid history")
  const state = new Map<string, Entry>()
  return rows.map(({key, at, action, original, cents}) => {
    if (typeof key !== "string" || !/^(sample:1:[1-9]\d*|pdf:(?:(?:v[23456]|v6\.[123]|v8\.[12]):)?[a-f0-9]{64})$/.test(key)
      || typeof at !== "string" || new Date(at).toISOString() !== at
      || !["approved","forwarded","undone"].includes(action)
      || !validMoney(original) || !validMoney(cents)) throw Error("Invalid entry")
    const entry = {key, at, action, original, cents}
    const prev = state.get(key)
    if (prev && prev.original !== original) throw Error("Inconsistent source")
    append(prev ? [prev] : [], entry)
    state.set(key, entry)
    return entry
  })
}

type Log = {
  raw: string | null
  entries: Entry[]
  error: "" | "unavailable" | "invalid" | "write" | "conflict"
}

export function loadLog(): Log {
  let raw: string | null
  try {
    raw = localStorage.getItem(storageKey)
  } catch {
    return {raw:null, entries:[], error:"unavailable"}
  }
  try {
    return {raw, entries:parseLog(raw), error:""}
  } catch {
    return {raw, entries:[], error:"invalid"}
  }
}

export function persist(log: Log, entries: Entry[]): Log {
  if (log.error === "unavailable") return {...log, entries}
  try {
    if (localStorage.getItem(storageKey) !== log.raw) return {...log,error:"conflict"}
    const raw = entries.length ? JSON.stringify(entries) : null
    if (raw === null) localStorage.removeItem(storageKey)
    else localStorage.setItem(storageKey, raw)
    return {raw, entries, error:""}
  } catch {
    // A failed deletion must leave the old records visible.
    if (entries.length < log.entries.length || log.error === "invalid") return log.error === "invalid" ? log : {...log,error:"write"}
    return {...log, entries, error:"write"}
  }
}

// Keep unsent decisions. Only import a matching continuation of this PDF's history.
export function reconcile(entries: Entry[], key: string, saved: Entry[]) {
  const incoming = parseLog(JSON.stringify(saved))
  const local = entries.filter(e => e.key === key)
  if (incoming.some(e => e.key !== key) ||
      incoming.slice(0, local.length).some((e,i) =>
        e.at !== local[i].at || e.action !== local[i].action ||
        e.original !== local[i].original || e.cents !== local[i].cents)) {
    throw Error("Divergent history")
  }
  return entries.concat(incoming.slice(local.length))
}
