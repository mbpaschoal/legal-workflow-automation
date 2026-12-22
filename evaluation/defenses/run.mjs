import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { extract } from "../../ui/evidence.ts"

const load = name => JSON.parse(readFileSync(new URL(name, import.meta.url), "utf8"))
const cases = load("controls.json")
assert.equal(new Set(cases.map(row => row.id)).size, cases.length)
const results = { tn: [], fp: [], tp: [], fn: [] }
for (const { id, negative, positive } of cases) {
  assert.ok(negative.trim() && positive.trim() && negative !== positive)
  for (const [text, urgent, routine] of [[negative, "fp", "tn"], [positive, "tp", "fn"]]) {
    const { priority, evidence } = extract([text])
    if (process.argv.includes("--check") && text === positive) {
      assert.ok(evidence.some(f => f.kind === "request" && f.speaker === "defense" && f.stance === "own"), id)
    }
    assert.ok(priority === 1 || priority === 2)
    results[priority === 1 ? urgent : routine].push(id)
  }
}
if (process.argv.includes("--check")) assert.deepEqual(results, load("baseline-v62.json"))
console.log(JSON.stringify(results, null, 2))
