import { caseKey, type Entry } from "./history.ts"

type OpenCase = Parameters<typeof caseKey>[0] & {priority:number|null}

// Count a case once. Earlier decisions are events, not additional reviewed cases.
export function reviewStats(cases:OpenCase[], entries:Entry[]) {
  const eligible = new Set(cases.filter(c=>c.priority!==null).map(caseKey))
  const states = new Map<string,Entry["action"]>()
  let undone=0
  for (const entry of entries) {
    if (entry.action==="undone") undone++
    states.set(entry.key,entry.action)
  }
  let approved=0, forwarded=0, active=0
  for (const [key,action] of states) {
    if (action==="undone") continue
    active++
    if (!eligible.has(key)) continue
    if (action==="approved") approved++
    else forwarded++
  }
  const reviewed=approved+forwarded
  return { total:eligible.size, approved, forwarded, reviewed, pending:eligible.size-reviewed,
    percent:eligible.size ? Math.round(100*reviewed/eligible.size) : null,
    events:entries.length, distinct:states.size, active, undone }
}
