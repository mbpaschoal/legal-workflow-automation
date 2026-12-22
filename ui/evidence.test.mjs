import test from "node:test"
import assert from "node:assert/strict"
import { extract } from "./evidence.ts"

test("a cited request, negation and judicial ruling are not a current request", () => {
  for (const line of ["Precedente: requer a tutela.", "Não requer tutela.", "Defiro a tutela."]) {
    assert.equal(extract([line]).priority, 2)
  }
})

test("retain page numbers, quotes and urgent status despite amount conflict", () => {
  const pages = ["Valor da causa: R$ 8.000,00.", "Requer a concessão de\ntutela de urgência.", "Dá-se à causa o valor de R$ 9.000,00."]
  const result = extract(pages)
  assert.equal(result.priority, 1)
  assert.equal(result.conflict, true)
  assert.equal(result.cents, null)
  assert.deepEqual(result.evidence.map(f => f.page), [1,2,3])
  assert.deepEqual(result.evidence.map(f => f.quote), pages)
})

test("repeated values agree and zero is not missing", () => {
  assert.equal(extract(["Valor da causa R$ 0,00"]).cents, 0)
  const amount = "Valor da causa:\nR$ 1.234,56."
  assert.equal(extract([amount, amount]).cents, 123456)
})

test("blank pages and empty text require review", () => {
  assert.deepEqual(extract([" "]).unreadable, [1])
  const result = extract(["Valor da causa R$ 100.", ""])
  assert.deepEqual(result.unreadable, [2])
  assert.equal(result.cents, null)
})

test("do not guess which amount belongs to the claim", () => {
  assert.equal(extract(["Valor da causa R$ 10 e danos R$ 20."]).cents, null)
  assert.equal(extract(["Danos morais de R$ 10."]).cents, null)
})
