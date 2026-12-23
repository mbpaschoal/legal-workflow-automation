"""Operational counterexamples for the offline v16 ERP."""

import tempfile
from pathlib import Path
import unittest

from evaluation.v16 import operations as qa
from pilot.integration import ERP


class OperationsTest(unittest.TestCase):
    def setUp(self):
        self.directory = tempfile.TemporaryDirectory(prefix="erp-v16-qa-")
        self.addCleanup(self.directory.cleanup)
        self.path = Path(self.directory.name)

    def test_new_incident_journey_for_both_profiles(self):
        results = qa.run_incident(self.path / "journey")
        self.assertEqual([result["profile"] for result in results], ["bank", "firm"])
        for result in results:
            with self.subTest(profile=result["profile"]):
                self.assertEqual(result["lost_batches_before_replay"], 1)
                self.assertEqual(result["missing_before_replay"], ["U-01"])
                self.assertEqual(result["checkpoint_integrity"], "ok")
                self.assertEqual(result["alert_while_missing"], "interrupt")
                self.assertEqual(result["decision_after_replay"], "continue")
                self.assertFalse(any(result["after_replay"].values()))

    def test_new_independent_oracle_discriminates_source_priority_and_duplicate(self):
        urgent = {"id": "U-01", "outcome": "requested",
                  "source": {"page": 3, "excerpt": "Requer a suspensão imediata da cobrança."},
                  "priority": "urgent"}
        precedent = {"id": "P-02", "outcome": "precedent",
                     "source": {"page": 3, "excerpt": "Em outro processo, foi deferida a liminar."},
                     "priority": "urgent"}
        result = qa.compare([urgent, precedent, urgent, {**urgent, "id": "unexpected"}], qa.GOLD)
        self.assertEqual(result, {"missing": ["M-03"], "extra": ["unexpected"],
                                  "divergent": ["P-02", "U-01"], "duplicate": ["U-01"]})

    def test_new_wrong_urgency_blocks_expansion_and_conflicting_retry(self):
        erp = ERP(self.path / "wrong-urgency.sqlite")
        request = qa.payload("U-01", "U-01")
        request["priority"] = "normal"
        erp.receive("bank-analyst", "bank", request)
        qa.receive(erp, "bank", "P-02", "P-02")
        qa.receive(erp, "bank", "M-03", "M-03")
        observed = erp.metrics("bank-reviewer", "bank")
        self.assertEqual(observed["missing_urgent"], ["U-01"])
        self.assertEqual(observed["decision"], "interrupt")
        self.assertEqual(qa.compare(qa.read(erp, "bank"), qa.GOLD)["divergent"], ["U-01"])
        qa.expect_error(lambda: qa.receive(erp, "bank", "U-01", "U-01"), "content_conflict")

    def test_new_material_correction_is_auditable_and_survives_reconciliation(self):
        results = qa.run_material_correction(self.path / "correction")
        self.assertEqual([result["profile"] for result in results], ["bank", "firm"])
        for result in results:
            self.assertEqual(result["stale_priority"], ["U-01"])
            self.assertFalse(any(result["after_replay"].values()))
            self.assertEqual((result["decision_before"], result["decision_after"]),
                             ("interrupt", "continue"))

    def test_new_recovery_compares_retirement_and_refuses_unrelated_authority(self):
        erp = ERP(self.path / "authority.sqlite")
        unrelated = ERP(self.path / "unrelated.sqlite")
        qa.receive(erp, "bank", "P-02", "P-02")
        qa.receive(erp, "firm", "firm-exclusive", "U-01")
        checkpoint = self.path / "checkpoint.sqlite"
        erp.backup("bank-reviewer", "bank", checkpoint)
        qa.expect_error(lambda: ERP.restore("firm-reviewer", "firm", checkpoint, self.path / "wrong.sqlite"),
                        "forbidden")
        erp.retire("bank-reviewer", "bank", "P-02", purge=True)
        recovered = ERP.restore("bank-reviewer", "bank", checkpoint, self.path / "recover.sqlite")
        qa.expect_error(lambda: recovered.reconcile("bank-reviewer", "bank", unrelated, replay=True),
                        "invalid_authority")
        before = recovered.reconcile("bank-reviewer", "bank", erp)
        self.assertEqual(before["divergent"], ["P-02"])
        self.assertEqual(before["missing"], [])
        self.assertEqual(before["extra"], [])
        after = recovered.reconcile("bank-reviewer", "bank", erp, replay=True)
        self.assertFalse(any(after["remaining"].values()))
        self.assertEqual(qa.read(recovered, "bank"), [{"id": "P-02", "status": "purged"}])
        qa.expect_error(lambda: qa.receive(recovered, "bank", "P-02", "P-02"), "retired_id")
        self.assertEqual([row["id"] for row in qa.read(erp, "firm")], ["firm-exclusive"])

    def test_contract_regression_rejects_malformed_inputs_without_new_records(self):
        erp = ERP(self.path / "contract.sqlite")
        qa.receive(erp, "bank", "P-02", "P-02", schema=1)
        for changes in ({"schema": 3}, {"source": {}}, {"priority": "unknown"}):
            with self.subTest(changes=changes):
                record = {**qa.payload("U-01", "U-01"), **changes}
                qa.expect_error(lambda: erp.receive("bank-analyst", "bank", record))
        qa.expect_clean(qa.read(erp, "bank"), {"P-02": qa.GOLD["P-02"]})
        self.assertEqual(qa.read(erp, "firm"), [])
        events = erp.events("bank-auditor", "bank")
        self.assertEqual(len(events), 4)
        self.assertTrue(all(set(event) == {"operation", "result", "elapsed_us"} for event in events))
        qa.expect_error(lambda: erp.events("bank-analyst", "bank"), "forbidden")

    def test_priority_guard_rejects_invalid_inputs_and_blocks_legacy_inconsistency(self):
        results = qa.run_priority_guard(self.path / "priority")
        self.assertEqual([result["profile"] for result in results], ["bank", "firm"])
        for result in results:
            self.assertEqual(
                {(row["schema"], row["outcome"]) for row in result["rejections"]},
                {(1, "precedent"), (1, "merit"), (2, "precedent"), (2, "merit")},
            )
            self.assertEqual((result["accepted_before"], result["accepted_after"]), (3, 3))
            self.assertEqual((result["qualified_urgent_before"], result["qualified_urgent_after"]), (1, 1))
            self.assertEqual(result["legacy_decision"], "interrupt")
            self.assertIn("urgent_integrity", result["legacy_alerts"])
            self.assertEqual(result["impostor_qualified_urgent"], 0)
