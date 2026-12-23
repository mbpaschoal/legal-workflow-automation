import json
import subprocess
import sys
import unittest
from pathlib import Path

from evaluation.v16.rollout import adoption, recovery_check, report, rollout_acceptance


class RolloutTests(unittest.TestCase):
    def test_reproduction_matches_checked_in_result(self):
        fixture = Path(__file__).with_name("rollout.json").read_bytes()
        run = subprocess.check_output([sys.executable, "-m", "evaluation.v16.rollout"])
        self.assertEqual(run, fixture)
        self.assertEqual(json.loads(run)["kind"], "synthetic simulation")

    def test_eligible_cohort_and_two_week_denominators(self):
        profiles = report()["profiles"]
        expected = {
            "bank": ([(8, 8), (7, 8), (6, 7), (1, 7)], "expand"),
            "firm": ([(3, 4), (2, 3), (1, 2), (1, 2)], "correct"),
        }
        for name, (counts, decision) in expected.items():
            with self.subTest(profile=name):
                profile = profiles[name]
                self.assertEqual(
                    [(row["numerator"], row["denominator"]) for row in profile["cohort"]["rates"].values()],
                    counts,
                )
                self.assertEqual(profile["decision"]["operation"], decision)
                self.assertEqual(profile["cohort"]["opted_out_after_training"], [profile["support"]["actor"]])

    def test_impossible_adoption_or_duplicate_participation(self):
        with self.assertRaises(ValueError):
            adoption(["1", "2"], ["1"], ["2"], [], [])
        with self.assertRaises(ValueError):
            adoption(["1"], ["1"], ["1"], ["1"], ["1"])
        participation = adoption(["1", "1"], ["1"], ["1", "1"], ["1"], [])
        self.assertEqual(participation["rates"]["activation"]["denominator"], 1)

    def test_no_expansion_with_no_data_or_without_reviewer(self):
        complete = adoption(["1"], ["1"], ["1"], ["1"], [])
        empty = adoption([], [], [], [], [])
        self.assertIsNone(empty["rates"]["training"]["ratio"])
        self.assertEqual(rollout_acceptance(empty, 0, "assisted", "operation", "reviewer"), "correct")
        self.assertEqual(rollout_acceptance(complete, 0, "assisted", "operation", None), "correct")
        with self.assertRaises(PermissionError):
            rollout_acceptance(complete, 0, "assisted", "operation", "operation")
        with self.assertRaises(PermissionError):
            rollout_acceptance(complete, 0, "assisted", "analyst", "reviewer")

    def test_exact_boundary_passes_but_open_p1_and_manual_block(self):
        people = ["1", "2", "3", "4"]
        boundary = adoption(people, people, people, people[:-1], [])
        self.assertEqual(rollout_acceptance(boundary, 0, "assisted", "operation", "reviewer"), "expand")
        self.assertEqual(rollout_acceptance(boundary, 1, "assisted", "operation", "reviewer"), "interrupt")
        self.assertEqual(rollout_acceptance(boundary, 0, "manual", "operation", "reviewer"), "interrupt")

    def test_negative_contract_retest_rejects_loss_and_version_drift(self):
        source = {"id": "U", "source_ref": "exercise", "source_page": 2, "disposition": "requested"}
        expected = source | {"priority": "urgent"}
        for version, payload in (
            (2, source), (2, expected), (1, source | {"triage_priority": "urgent"}),
            (2, source | {"triage_priority": "normal"}),
            (2, source | {"triage_priority": "urgent", "source_page": 3}),
            (2, source | {"triage_priority": "urgent", "disposition": "granted"}),
            (3, expected),
        ):
            with self.subTest(version=version, payload=payload):
                self.assertFalse(recovery_check(version, payload, expected))
        self.assertTrue(recovery_check(1, expected, expected))
        self.assertTrue(recovery_check(2, source | {"triage_priority": "urgent"}, expected))

    def test_exercise_orders_manual_routing_veto_and_retest(self):
        for profile in report()["profiles"].values():
            incident = profile["incident"]
            self.assertEqual([row["step"] for row in incident], list(range(1, 12)))
            self.assertEqual(incident[1]["handoff"]["priority"], "urgent")
            self.assertEqual(incident[1]["handoff"]["disposition"], "requested")
            self.assertEqual(incident[2]["delivery"], "local exercise only")
            self.assertEqual((incident[4]["actor"], incident[4]["decision"]), ("reviewer", "interrupt"))
            self.assertEqual(incident[5]["ticket"], incident[10]["ticket"])
            self.assertEqual([row["contract"] for row in incident[7:10]], [2, 1, 2])
            self.assertEqual([row["records_matched"] for row in incident[7:10]], [1, 1, 1])
            self.assertEqual(incident[10]["mode"], "assisted")
            self.assertEqual([row["id"] for row in profile["maintenance"]["queue"]], ["R-01", "R-02", "R-03"])

    def test_same_horizon_alternatives_and_synthetic_switches(self):
        expected = {
            "bank": ("64800.00", "build", ("0.00", "560.00", "-2420.00")),
            "firm": ("21600.00", "contract_hypothetical", ("0.00", "40.00", "250.00")),
        }
        for name, data in report()["profiles"].items():
            economics = data["economics"]
            baseline, winner, net_values = expected[name]
            self.assertEqual(economics["base"]["manual_baseline_labor_brl"], baseline)
            self.assertEqual(economics["base"]["best_modeled_net_benefit"], winner)
            self.assertEqual(tuple(row["net_benefit_brl"] for row in economics["base"]["options"].values()), net_values)
            self.assertEqual(economics["conservative"]["best_modeled_net_benefit"], "keep")
            for case in economics.values():
                self.assertEqual({row["assumptions"]["horizon_months"] for row in case["options"].values()}, {12})
                self.assertIsNone(case["options"]["keep"]["roi"])



class CriticalGate(unittest.TestCase):
    def test_new_critical_ticket_always_vetoes_expansion(self):
        from unittest.mock import patch
        from evaluation.v16 import rollout
        for severity in (0,1):
            ticket=dict(id="R-99",severity=severity,value=4,owner="support",work="urgent issue")
            with patch.object(rollout,"CHANGE_QUEUE",rollout.CHANGE_QUEUE+(ticket,)):
                for profile in report()["profiles"].values():
                    decision=profile["decision"]
                    self.assertEqual(decision["critical_open"],1)
                    self.assertEqual(decision["reviewer"],"veto")
                    self.assertEqual(decision["operation"],"interrupt")
                    self.assertEqual(decision["service_mode"],"manual")

    def test_retests_belong_to_each_opening(self):
        from unittest.mock import patch
        from evaluation.v16 import rollout
        original = rollout.contract_exercise
        for severity in (0, 1):
            for reopen in (False, True):
                extra = dict(id="R-99", severity=severity, value=4, owner="support", work="review")
                queue = rollout.CHANGE_QUEUE if reopen else rollout.CHANGE_QUEUE + (extra,)

                def incomplete(profile, cohort):
                    events = original(profile, cohort)
                    ticket = profile + ("-R-01" if reopen else "-R-99")
                    return events + [
                        dict(ticket=ticket, action="ticket opened", actor="support"),
                        dict(ticket=ticket, action="ticket closed", actor="reviewer"),
                    ]

                with patch.object(rollout, "CHANGE_QUEUE", queue), patch.object(
                    rollout, "contract_exercise", incomplete
                ):
                    for result in report()["profiles"].values():
                        self.assertEqual(result["decision"]["critical_open"], 1)
                        self.assertEqual(result["decision"]["operation"], "interrupt")

    def test_invalid_issue_count_never_authorizes(self):
        for n in (-1,None,False,0.0):
            with self.assertRaises(ValueError):
                rollout_acceptance({},n,"assisted","operation","reviewer")

    def test_missing_retest_invalidates_closure(self):
        from unittest.mock import patch
        from evaluation.v16 import rollout
        original=rollout.contract_exercise
        def incomplete(*args):
            return [e for e in original(*args) if e["action"]!="correction retest"]
        with patch.object(rollout,"contract_exercise",incomplete):
            self.assertEqual(report()["profiles"]["bank"]["decision"]["operation"],"interrupt")


if __name__ == "__main__":
    unittest.main()
