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
    const { priority } = extract([text])
    assert.ok(priority === 1 || priority === 2)
    results[priority === 1 ? urgent : routine].push(id)
  }
}
if (process.argv.includes("--check")) assert.deepEqual(results, load("baseline.json"))
console.log(JSON.stringify(results, null, 2))
