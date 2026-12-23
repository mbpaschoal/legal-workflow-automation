"""Checks for the local synthetic dossier contract."""

from concurrent.futures import ThreadPoolExecutor
from contextlib import closing
from pathlib import Path
import sqlite3
from tempfile import TemporaryDirectory
from threading import Barrier
import unittest

from pilot.ledger import KINDS, Ledger, LedgerError


def piece(doc_id, kind, outcome=None, *, version=1, amount=None, page=1):
    source = {"page": page, "excerpt": f"Trecho sintético da peça {doc_id}."}
    findings = []
    if outcome is not None:
        finding = {"request_id": "claim-1", "outcome": outcome, "source": source}
        if amount is not None:
            finding["amount_cents"] = amount
        findings.append(finding)
    return {
        "doc_id": doc_id,
        "kind": kind,
        "version": version,
        "priority": "high",
        "source": source,
        "findings": findings,
    }


class LedgerTest(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = Path(folder.name) / "dossier.sqlite"
        self.ledger = Ledger(self.path)
        self.case = "synthetic-01"
        self.revision = 0
        self.change("create", {})

    def change(self, action, data, *, actor="bank-analyst"):
        event = self.ledger.apply(
            actor, "bank", self.case, action, data,
            key=f"operation-{self.revision + 1}", expected_revision=self.revision,
        )
        self.revision = event["revision"]
        return event

    def read(self):
        return self.ledger.read("bank-auditor", "bank", self.case)

    def export(self):
        return self.ledger.export("bank-auditor", "bank", self.case)

    def assert_code(self, code, operation, *args, **kwargs):
        with self.assertRaises(LedgerError) as caught:
            operation(*args, **kwargs)
        self.assertEqual(caught.exception.code, code)

    def test_checklist_sources_and_requested_value_remain_distinct_from_rulings(self):
        self.assertEqual(self.read()["missing"], list(KINDS))
        self.change("submit", piece("init", "initial", "requested", amount=1000, page=2))
        self.change("submit", piece("proof", "receipt"))
        self.change("submit", piece("order", "injunction", "granted", amount=600))
        self.change("submit", piece("answer", "defense", "challenged"))
        self.change("submit", piece("reply", "reply", "precedent"))
        self.change("submit", piece("ruling", "judgment", "denied"))
        self.change("submit", piece("appeal", "appeal", "challenged", amount=1000))
        case = self.read()
        self.assertEqual(case["missing"], [])
        self.assertEqual(case["missing_requests"], [])
        self.assertEqual(
            [item["outcome"] for item in case["findings"]],
            ["requested", "granted", "challenged", "precedent", "denied", "challenged"],
        )
        self.assertEqual(case["findings"][0]["amount_cents"], 1000)
        self.assertEqual(case["findings"][0]["source"]["page"], 2)
        self.assertEqual(case["findings"][1]["amount_cents"], 600)
        self.assertEqual(case["findings"][1]["priority"], "high")
        conflict = case["conflicts"][0]
        self.assertEqual(conflict["type"], "ruling_disagreement")
        self.assertEqual([item["doc_id"] for item in conflict["evidence"]], ["order", "ruling"])

    def test_missing_request_and_amount_disagreement_are_visible(self):
        self.change("submit", piece("proof", "receipt", "precedent"))
        self.change("submit", piece("order", "injunction", "granted", amount=50))
        self.change("submit", piece("ruling", "judgment", "granted", amount=100))
        case = self.read()
        self.assertIn("initial", case["missing"])
        self.assertEqual(case["missing_requests"], ["claim-1"])
        self.assertEqual(case["conflicts"][0]["type"], "amount_disagreement")
        self.assertEqual([item["amount_cents"] for item in case["conflicts"][0]["evidence"]], [50, 100])

    def test_deny_by_default_and_isolate_same_case_and_document_ids(self):
        self.change("submit", piece("init", "initial", "requested"))
        self.assert_code("forbidden", self.ledger.read, "firm-auditor", "bank", self.case)
        self.assert_code("forbidden", self.ledger.read, "new-auditor", "bank", self.case)
        self.assert_code("forbidden", self.ledger.export, "bank-analyst", "bank", self.case)
        self.assert_code("forbidden", self.ledger.apply, "bank-auditor", "bank", self.case,
                         "create", {}, key="firm-create", expected_revision=0)
        self.assert_code("forbidden", self.ledger.export, "firm-reviewer", "bank", self.case)
        self.assert_code("case_not_found", self.ledger.export, "firm-auditor", "firm", self.case)
        self.ledger.apply("firm-analyst", "firm", self.case, "create", {}, key="firm-create", expected_revision=0)
        self.ledger.apply("firm-analyst", "firm", self.case, "submit", piece("init", "receipt"),
                          key="firm-submit", expected_revision=1)
        bank = self.export()
        firm = self.ledger.export("firm-auditor", "firm", self.case)
        self.assertEqual(bank["case"]["documents"]["init"]["kind"], "initial")
        self.assertEqual(firm["case"]["documents"]["init"]["kind"], "receipt")
        self.assertEqual({event["actor"] for event in firm["events"]}, {"firm-analyst"})
        self.assertEqual({event["actor"] for event in bank["events"]}, {"bank-analyst"})

    def test_idempotency_and_stale_revision_after_restart(self):
        data = piece("init", "initial")
        revision = self.revision
        event = self.change("submit", data)
        self.change("submit", piece("proof", "receipt"))
        self.ledger = Ledger(self.path)
        retry = self.ledger.apply("bank-analyst", "bank", self.case, "submit", data,
                                  key=f"operation-{revision + 1}", expected_revision=revision)
        self.assertEqual(retry, event)
        self.assert_code("idempotency_conflict", self.ledger.apply, "bank-analyst", "bank", self.case,
                         "submit", piece("other", "initial"),
                         key=f"operation-{revision + 1}", expected_revision=revision)
        self.assert_code("stale_revision", self.ledger.apply, "bank-analyst", "bank", self.case,
                         "submit", piece("other", "initial"), key="other", expected_revision=revision)
        self.assertEqual(len(self.export()["events"]), self.revision)

    def test_review_is_for_current_version_and_explicit_on_reopen(self):
        self.change("submit", piece("init", "initial"))
        review = {"doc_id": "init", "version": 1, "decision": "approved", "reason": "Conferi a página."}
        self.assert_code("forbidden", self.change, "review", review)
        self.change("review", review, actor="bank-reviewer")
        reopen = {"doc_id": "init", "version": 1, "reason": "Solicitado novo exame."}
        self.change("reopen", reopen)
        current = self.read()["documents"]["init"]["versions"]["1"]
        self.assertEqual(current["status"], "pending")
        self.assertIsNone(current["review"])
        self.change("review", review, actor="bank-reviewer")
        self.change("submit", piece("init", "initial", version=2))
        self.change("submit", piece("appeal", "appeal"))
        self.assert_code("stale_version", self.change, "review", review, actor="bank-reviewer")
        case = self.read()
        self.assertEqual(case["documents"]["init"]["versions"]["1"]["review"]["actor"], "bank-reviewer")
        self.assertIsNone(case["documents"]["init"]["versions"]["2"]["review"])
        self.assertIsNone(case["documents"]["appeal"]["versions"]["1"]["review"])
        self.assertEqual([e["action"] for e in self.export()["events"]].count("review"), 2)

    def test_link_and_revocation_are_auditable_and_reversible_without_restoring_review(self):
        self.change("submit", piece("init", "initial"))
        self.change("submit", piece("proof", "receipt"))
        self.change("review", {"doc_id": "proof", "version": 1, "decision": "approved", "reason": "Visto."},
                    actor="bank-reviewer")
        self.change("link", {"link_id": "proof-for-init", "from_doc": "proof", "from_version": 1,
                             "to_doc": "init", "to_version": 1})
        reversal = {"link_id": "proof-for-init", "reason": "Conferir a associação."}
        self.change("unlink", reversal)
        self.ledger = Ledger(self.path)
        self.assertEqual(self.read()["links"]["proof-for-init"]["status"], "unlinked")
        self.change("relink", reversal)
        revoke = {"doc_id": "proof", "version": 1, "reason": "Reenviar comprovante."}
        for action in ("revoke", "resend"):
            event = self.change(action, revoke)
            self.ledger = Ledger(self.path)
            retry = self.ledger.apply("bank-analyst", "bank", self.case, action, revoke,
                                      key=f"operation-{self.revision}", expected_revision=self.revision - 1)
            self.assertEqual(event, retry)
        case = self.read()
        self.assertEqual(case["links"]["proof-for-init"]["status"], "unlinked")
        self.assertIsNone(case["documents"]["proof"]["versions"]["1"]["review"])
        self.change("relink", reversal)
        self.change("submit", piece("proof", "receipt", version=2))
        self.assertEqual(self.read()["links"]["proof-for-init"]["reason"], "superseded_version")
        self.assert_code("stale_version", self.change, "relink", reversal)

    def test_invalid_metadata_and_non_ruling_cannot_record_grant(self):
        self.assert_code("incompatible_outcome", self.change, "submit", piece("init", "initial", "granted"))
        self.assert_code("invalid_payload", self.change, "submit", piece("init", "initial", page=True))
        self.assert_code("invalid_payload", self.change, "submit",
                         {**piece("init", "initial"), "customer_name": "Pessoa sintética"})
        self.assertEqual(self.read()["documents"], {})
        self.assertEqual(len(self.export()["events"]), 1)

    def test_unlink_only_removes_relation_and_detach_removes_piece_from_active_dossier(self):
        self.change("submit", piece("init", "initial", "requested"))
        self.change("submit", piece("proof", "receipt", "precedent"))
        review = {"doc_id": "proof", "version": 1, "decision": "approved", "reason": "Conferi."}
        self.change("review", review, actor="bank-reviewer")
        self.change("link", {"link_id": "proof-for-init", "from_doc": "proof", "from_version": 1,
                             "to_doc": "init", "to_version": 1})
        self.assertEqual(self.read()["linked_evidence"]["init"][0]["doc_id"], "proof")
        relation = {"link_id": "proof-for-init", "reason": "Associação em revisão."}
        self.change("unlink", relation)
        self.assertEqual(self.read()["linked_evidence"]["init"], [])
        self.assertNotIn("receipt", self.read()["missing"])
        self.change("relink", relation)
        association = {"doc_id": "proof", "version": 1, "reason": "Rever associação ao processo."}
        self.change("detach", association)
        self.ledger = Ledger(self.path)
        case = self.read()
        self.assertEqual(case["linked_evidence"]["init"], [])
        self.assertEqual(case["inactive_links"]["proof-for-init"]["reason"], "detached_document")
        self.assertEqual(case["documents"]["proof"]["association"]["status"], "detached")
        self.assertEqual(case["documents"]["proof"]["versions"]["1"]["status"], "approved")
        self.assertIn("receipt", case["missing"])
        self.assert_code("invalid_link", self.change, "relink", relation)
        self.change("attach", association)
        case = self.read()
        self.assertEqual(case["documents"]["proof"]["versions"]["1"]["status"], "pending")
        self.assertIsNone(case["documents"]["proof"]["versions"]["1"]["review"])
        self.assertEqual(case["linked_evidence"]["init"], [])
        self.assertNotIn("receipt", case["missing"])

    def test_rejected_source_is_visible_but_does_not_contribute_active_evidence(self):
        self.change("submit", piece("init", "initial", "requested"))
        self.change("submit", piece("order", "injunction", "granted"))
        self.change("link", {"link_id": "order-for-init", "from_doc": "order", "from_version": 1,
                             "to_doc": "init", "to_version": 1})
        rejection = {"doc_id": "order", "version": 1, "decision": "rejected", "reason": "Fonte insuficiente."}
        self.change("review", rejection, actor="bank-reviewer")
        case = self.read()
        self.assertEqual(case["rejected_reviews"][0]["reason"], rejection["reason"])
        self.assertEqual(case["rejected_reviews"][0]["actor"], "bank-reviewer")
        self.assertEqual(case["inactive_links"]["order-for-init"]["reason"], "rejected_document")
        self.assertEqual(case["linked_evidence"]["init"], [])
        self.assertIn("injunction", case["missing"])
        self.assertEqual([item["outcome"] for item in case["findings"]], ["requested"])

    def test_failure_appending_event_rolls_back_projection(self):
        with closing(sqlite3.connect(self.path, autocommit=True)) as conn:
            conn.executescript("""
                CREATE TRIGGER pause_event BEFORE INSERT ON dossier_event
                BEGIN SELECT RAISE(ABORT, 'synthetic interruption'); END;
            """)
            with self.assertRaises(sqlite3.IntegrityError):
                self.change("submit", piece("init", "initial"))
            conn.execute("DROP TRIGGER pause_event")
        self.assertEqual(self.read()["documents"], {})
        self.assertEqual(len(self.export()["events"]), 1)
        self.assertEqual(self.change("submit", piece("init", "initial"))["revision"], 2)

    def test_two_writes_with_same_base_do_not_overwrite_each_other(self):
        barrier = Barrier(2)

        def submit(doc_id):
            barrier.wait(timeout=5)
            try:
                self.ledger.apply("bank-analyst", "bank", self.case, "submit", piece(doc_id, "receipt"),
                                  key=doc_id, expected_revision=1)
            except LedgerError as error:
                return error.code
            return "committed"

        with ThreadPoolExecutor(max_workers=2) as pool:
            results = list(pool.map(submit, ("proof-1", "proof-2")))
        self.assertCountEqual(results, ["committed", "stale_revision"])
        case = self.export()
        self.assertEqual(case["case"]["revision"], 2)
        self.assertEqual(len(case["case"]["documents"]), 1)
        self.assertEqual([event["revision"] for event in case["events"]], [1, 2])


if __name__ == "__main__":
    unittest.main()
