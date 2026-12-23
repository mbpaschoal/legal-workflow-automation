import assert from "node:assert/strict"
import test from "node:test"
import { isDossierReviewed, openDossier, reviewDossier, toggleDossierLink } from "./dossier.ts"

test("restoring links keeps the historical review without restoring its validity", () => {
  const initial = openDossier()
  const reviewed = reviewDossier(initial)
  assert.equal(isDossierReviewed(reviewed), true)
  assert.equal(reviewDossier(reviewed), reviewed)
  assert.deepEqual(reviewed.history, [{ kind: "review", sources: initial.linked }])

  const removed = toggleDossierLink(reviewed, "judgment")
  const restored = toggleDossierLink(removed, "judgment")
  assert.equal(isDossierReviewed(removed), false)
  assert.equal(isDossierReviewed(restored), false)
  assert.deepEqual([...restored.linked].sort(), [...initial.linked].sort())
  assert.deepEqual(restored.history, [
    { kind: "review", sources: initial.linked },
    { kind: "unlink", source: "judgment", invalidatesReview: true },
    { kind: "link", source: "judgment", invalidatesReview: false },
  ])
  assert.equal(isDossierReviewed(reviewDossier(restored)), true)
  assert.deepEqual(openDossier(), initial)
})

test("an empty case file cannot be reviewed", () => {
  const initial = openDossier()
  const empty = initial.linked.reduce(toggleDossierLink, initial)
  assert.deepEqual(empty.linked, [])
  assert.equal(reviewDossier(empty), empty)
  const restored = toggleDossierLink(empty, "receipt")
  assert.deepEqual(reviewDossier(restored).history.at(-1), { kind: "review", sources: ["receipt"] })
})
