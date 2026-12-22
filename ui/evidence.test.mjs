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

test("a supporting citation is distinct from a quoted request", () => {
  assert.equal(extract(["Com fundamento na jurisprudência dominante, pede tutela."]).priority, 1)
  assert.equal(extract(["Jurisprudência citada: postula tutela."]).priority, 2)
  assert.equal(extract(["Em outro processo, requer, de imediato, tutela."]).priority, 2)
})

test("interpolated phrases and additional request verbs can span lines", () => {
  for (const text of ["Requer, em caráter provisório, a tutela.", "Postula a concessão de\ntutela."]) {
    assert.equal(extract([text]).priority, 1)
  }
  assert.equal(extract(["Não postula tutela."]).priority, 2)
})

test("opposing relief differs from seeking relief to remove a restriction", () => {
  for (const text of ["Pede a revogação da tutela.", "Requer que se afaste a tutela anterior."]) {
    assert.equal(extract([text]).priority, 2)
  }
  assert.equal(extract(["Requer tutela para que se afaste o bloqueio."]).priority, 1)
})
