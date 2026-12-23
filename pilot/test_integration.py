"""Synthetic ERP contract and recovery regression checks."""

from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

from pilot.integration import ERP, IntegrationError
from pilot.ledger import Ledger


def message(ident="U-01", *, schema=2):
    outcome, page, priority = {
        "U-01": ("requested", 2, "urgent"),
        "P-02": ("precedent", 3, "normal"),
        "M-03": ("merit", 1, "normal"),
    }[ident]
    source = {"page": page, "excerpt": f"Fonte sintética da peça {ident}."}
    data = {"schema": schema, "id": ident, "outcome": outcome, "priority": priority}
    return {**data, **source} if schema == 1 else {**data, "source": source}


class IntegrationTest(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.erp = ERP(self.root / "live.sqlite")

    def test_urgency_requires_a_request_in_both_schemas(self):
        for schema in (1, 2):
            for ident in ("P-02", "M-03"):
                wrong = dict(message(ident, schema=schema), priority="urgent")
                self.assert_code("invalid_content", self.erp.receive, "bank-analyst", "bank", wrong)
        self.assertEqual(self.erp.records("bank-auditor", "bank"), [])

    def assert_code(self, code, operation, *args, **kwargs):
        with self.assertRaises(IntegrationError) as caught:
            operation(*args, **kwargs)
        self.assertEqual(caught.exception.code, code)

    def bank_records(self):
        return self.erp.records("bank-auditor", "bank")

    def send(self, envelope, **kwargs):
        return self.erp.receive("bank-analyst", "bank", envelope, **kwargs)

    def test_versions_share_idempotency_and_conflicts_keep_original_source(self):
        self.assertEqual(self.send(message(schema=1))["status"], "accepted")
        self.assertEqual(self.send(message())["status"], "duplicate")
        changed = message()
        changed["source"]["page"] = 7
        self.assert_code("content_conflict", self.send, changed)
        self.assert_code("invalid_format", self.send, {**message(), "schema": True})
        self.assert_code("invalid_content", self.send, {**message(), "priority": "unknown"})
        self.assertEqual(self.bank_records()[0]["source"]["page"], 2)
        events = self.erp.events("bank-auditor", "bank")
        self.assertEqual([event["result"] for event in events],
                         ["accepted", "duplicate", "content_conflict", "invalid_format", "invalid_content"])
        self.assertTrue(all(set(event) == {"operation", "result", "elapsed_us"} for event in events))

    def test_failures_before_and_after_commit_are_distinguishable_by_retry(self):
        self.assert_code("before_commit", self.send, message(), fault="before_commit")
        self.assertEqual(self.bank_records(), [])
        self.assert_code("unavailable", self.send, message(), fault="unavailable")
        self.assertEqual(self.bank_records(), [])
        self.assert_code("after_commit", self.send, message(), fault="after_commit")
        self.erp = ERP(self.root / "live.sqlite")
        self.assertEqual(self.send(message(schema=1))["status"], "duplicate")
        metrics = self.erp.metrics("bank-reviewer", "bank")
        self.assertEqual(metrics["attempts"], 4)
        self.assertEqual(metrics["accepted"], 1)
        self.assertEqual(metrics["errors"], 3)
        self.assertCountEqual(metrics["alerts"], ["before_commit", "after_commit", "unavailable"])

    def test_urgency_is_an_integrity_gate(self):
        self.send(message("P-02"))
        self.send(message("M-03"))
        self.assertEqual(self.erp.metrics("bank-analyst", "bank")["decision"], "interrupt")
        self.send({**message(), "priority": "normal"})
        self.assertEqual(self.erp.metrics("bank-analyst", "bank")["missing_urgent"], ["U-01"])
        self.assert_code("content_conflict", self.send, message())

    def test_reviewer_corrects_only_a_request_and_recovery_preserves_the_correction(self):
        original = {**message(), "priority": "normal"}
        self.send(original)
        self.send(message("P-02"))
        snapshot = self.root / "before-correction.sqlite"
        self.erp.backup("bank-reviewer", "bank", snapshot)
        self.assert_code("forbidden", self.erp.confirm_urgent, "bank-analyst", "bank", "U-01", reason="source")
        self.assert_code("record_not_found", self.erp.confirm_urgent, "bank-reviewer", "bank", "M-03", reason="source")
        self.assert_code("incompatible_outcome", self.erp.confirm_urgent, "bank-reviewer", "bank", "P-02",
                         reason="source")
        self.assert_code("invalid_content", self.erp.confirm_urgent, "bank-reviewer", "bank", "U-01", reason="other")
        corrected = self.erp.confirm_urgent("bank-reviewer", "bank", "U-01", reason="source")
        self.assertEqual(corrected, {"id": "U-01", "priority": "urgent"})
        self.assertEqual(self.erp.confirm_urgent("bank-reviewer", "bank", "U-01", reason="source"), corrected)
        self.assertEqual(self.send(original)["status"], "duplicate")
        self.assert_code("content_conflict", self.send, message())
        self.assertEqual(self.erp.metrics("bank-auditor", "bank")["decision"], "continue")
        restored = ERP.restore("bank-reviewer", "bank", snapshot, self.root / "corrected.sqlite")
        result = restored.reconcile("bank-reviewer", "bank", self.erp, replay=True)
        self.assertEqual(result["divergent"], ["U-01"])
        self.assertEqual(result["remaining"], {"missing": [], "extra": [], "divergent": []})
        case = restored.records("bank-auditor", "bank")[1]
        self.assertEqual(case["source"], original["source"])
        self.assertEqual(case["priority"], "urgent")
        self.assertEqual(case["original_priority"], "normal")
        self.assertEqual(case["priority_reason"], "source")
        self.assertEqual(restored.receive("bank-analyst", "bank", original)["status"], "duplicate")
        confirmed = [e for e in restored.events("bank-auditor", "bank") if e["operation"] == "confirm_urgent"]
        self.assertEqual(len(confirmed), 1)

    def test_roles_and_orgs_segregate_reads_actions_and_recovery(self):
        self.send(message())
        self.erp.receive("firm-analyst", "firm", message("M-03"))
        self.assertEqual([item["id"] for item in self.erp.records("firm-auditor", "firm")], ["M-03"])
        self.assert_code("forbidden", self.erp.records, "firm-auditor", "bank")
        self.assert_code("forbidden", self.erp.events, "bank-analyst", "bank")
        self.assert_code("forbidden", self.erp.receive, "bank-reviewer", "bank", message())
        self.assert_code("forbidden", self.erp.retire, "bank-analyst", "bank", "U-01")
        backup = self.root / "bank.sqlite"
        self.assert_code("forbidden", self.erp.backup, "bank-auditor", "bank", backup)
        self.erp.backup("bank-reviewer", "bank", backup)
        self.assert_code("destination_exists", self.erp.backup, "bank-reviewer", "bank", backup)
        self.assert_code("forbidden", ERP.restore, "firm-reviewer", "firm", backup, self.root / "other.sqlite")
        self.assertNotIn(b"M-03", backup.read_bytes())

    def test_stale_backup_reconciles_all_ids_and_never_revives_tombstones(self):
        self.send(message())
        self.send(message("P-02"))
        snapshot = self.root / "snapshot.sqlite"
        self.erp.backup("bank-reviewer", "bank", snapshot)
        self.erp.retire("bank-reviewer", "bank", "U-01")
        self.erp.retire("bank-reviewer", "bank", "P-02", purge=True)
        self.send(message("M-03"))
        destination = self.root / "recovered.sqlite"
        restored = ERP.restore("bank-reviewer", "bank", snapshot, destination)
        self.assert_code("recovery_required", restored.records, "bank-auditor", "bank")
        self.assert_code("recovery_required", ERP(destination).receive, "bank-analyst", "bank", message())
        self.assert_code("invalid_authority", restored.reconcile, "bank-reviewer", "bank",
                         ERP(self.root / "wrong.sqlite"), replay=True)
        diff = restored.reconcile("bank-reviewer", "bank", self.erp)
        self.assertEqual(diff["missing"], ["M-03"])
        self.assertEqual(diff["divergent"], ["P-02", "U-01"])
        self.assertFalse(diff["replayed"])
        final = restored.reconcile("bank-reviewer", "bank", self.erp, replay=True)
        self.assertEqual(final["remaining"], {"missing": [], "extra": [], "divergent": []})
        self.assertEqual(restored.records("bank-auditor", "bank"), self.bank_records())
        self.assertEqual(restored.records("bank-auditor", "bank")[1], {"id": "P-02", "status": "purged"})
        for ident in ("P-02", "U-01"):
            self.assert_code("retired_id", restored.receive, "bank-analyst", "bank", message(ident))
        self.assert_code("forbidden", restored.records, "firm-auditor", "firm")

    def test_invalid_snapshot_never_creates_destination(self):
        broken = self.root / "broken.sqlite"
        broken.write_bytes(b"interrupcao sintetica")
        destination = self.root / "recovered.sqlite"
        self.assert_code("invalid_backup", ERP.restore, "bank-reviewer", "bank", broken, destination)
        self.assertFalse(destination.exists())

    def test_existing_dossier_database_cannot_be_used_as_erp(self):
        dossier = self.root / "dossier.sqlite"
        Ledger(dossier)
        self.assert_code("invalid_database", ERP, dossier)


if __name__ == "__main__":
    unittest.main()
