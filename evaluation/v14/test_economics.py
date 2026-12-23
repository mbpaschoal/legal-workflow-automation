import json
import subprocess
import sys
import unittest
from decimal import Decimal, Inexact, ROUND_UP, localcontext
from pathlib import Path

from evaluation.v14.economics import scenarios, simulate


def scenario_input(**overrides):
    assumptions = {
        "volume_monthly": 1,
        "horizon_months": 1,
        "adoption": 1,
        "conversion": 1,
        "initial_costs_brl": {"implementation": 0, "integration": 0, "training": 0},
        "monthly_costs_brl": {"infrastructure": 0, "maintenance": 0, "supervision": 0, "support": 0},
    }
    return assumptions | overrides


class EconomicsTests(unittest.TestCase):
    def setUp(self):
        self.by_id = {row["id"]: row for row in scenarios()}

    def test_bank_base_uses_signed_converted_benefit_without_adding_capacity(self):
        result = self.by_id["bank_base"]
        self.assertEqual(result["assumptions"]["volume_monthly"], 300)
        self.assertEqual(result["assumptions"]["horizon_months"], 12)
        self.assertEqual(result["manual_labor_per_case_brl"], "18.00")
        self.assertEqual(result["assisted_labor_per_case_brl"], "14.67")
        self.assertEqual(result["released_hours"], "180.000000")
        self.assertEqual(result["capacity_value_brl"], "9000.00")
        self.assertEqual(result["realizable_benefit_brl"], "5400.00")
        self.assertEqual(result["total_cost_brl"], "4840.00")
        self.assertEqual(result["net_benefit_brl"], "560.00")
        self.assertEqual(result["monthly_net_benefit_brl"], "230.00")
        self.assertEqual(result["roi"], "0.115702")
        self.assertEqual(result["break_even_months"], "9.565217")

    def test_law_firm_base_uses_its_own_volume_and_costs(self):
        result = self.by_id["law_firm_base"]
        self.assertEqual(result["assumptions"]["volume_monthly"], 100)
        self.assertEqual(result["released_hours"], "60.000000")
        self.assertEqual(result["capacity_value_brl"], "3000.00")
        self.assertEqual(result["realizable_benefit_brl"], "1800.00")
        self.assertEqual(result["total_cost_brl"], "1760.00")
        self.assertEqual(result["net_benefit_brl"], "40.00")
        self.assertEqual(result["roi"], "0.022727")
        self.assertEqual(result["break_even_months"], "11.428571")

    def test_sensitivity_can_change_the_sign_for_each_profile(self):
        for profile in ("bank", "law_firm"):
            with self.subTest(profile=profile):
                conservative, base, optimistic = (
                    Decimal(self.by_id[f"{profile}_{case}"]["net_benefit_brl"])
                    for case in ("conservative", "base", "optimistic")
                )
                self.assertLess(conservative, 0)
                self.assertGreater(base, 0)
                self.assertGreater(optimistic, base)

    def test_zero_volume_and_adoption_preserve_fixed_costs(self):
        for case in ("zero_volume", "zero_adoption"):
            with self.subTest(case=case):
                result = self.by_id[case]
                self.assertEqual(result["released_hours"], "0.000000")
                self.assertEqual(result["capacity_value_brl"], "0.00")
                self.assertEqual(result["realizable_benefit_brl"], "0.00")
                self.assertEqual(result["net_benefit_brl"], "-4840.00")
                self.assertEqual(result["roi"], "-1.000000")
                self.assertIsNone(result["break_even_months"])

    def test_negative_gain_is_preserved(self):
        result = self.by_id["negative_gain"]
        self.assertEqual(result["released_hours"], "-180.000000")
        self.assertEqual(result["capacity_value_brl"], "-9000.00")
        self.assertEqual(result["realizable_benefit_brl"], "-5400.00")
        self.assertEqual(result["net_benefit_brl"], "-10240.00")
        self.assertIsNone(result["break_even_months"])

    def test_high_operating_cost_and_zero_total_cost(self):
        high = self.by_id["high_cost"]
        self.assertEqual(high["capacity_value_brl"], "9000.00")
        self.assertEqual(high["total_cost_brl"], "64240.00")
        self.assertEqual(high["net_benefit_brl"], "-58840.00")
        self.assertIsNone(high["break_even_months"])
        zero = self.by_id["zero_cost"]
        self.assertEqual(zero["total_cost_brl"], "0.00")
        self.assertEqual(zero["net_benefit_brl"], "5400.00")
        self.assertIsNone(zero["roi"])
        self.assertEqual(zero["break_even_months"], "0.000000")

    def test_zero_conversion_and_break_even_with_nonpositive_recurring_net(self):
        base_costs = scenario_input()["initial_costs_brl"]
        for investment, expected in ((0, "0.000000"), (1, None)):
            with self.subTest(investment=investment):
                inputs = scenario_input(conversion=0, initial_costs_brl=base_costs | {"training": investment})
                result = simulate("zero_conversion", **inputs)
                self.assertEqual(result["capacity_value_brl"], "3.33")
                self.assertEqual(result["realizable_benefit_brl"], "0.00")
                self.assertEqual(result["break_even_months"], expected)

    def test_labor_weighting_can_show_a_loss_even_with_more_time_released(self):
        result = simulate("swapped_roles", **scenario_input(assisted_reviewer_minutes=6))
        self.assertEqual(result["released_hours"], "0.033333")
        self.assertEqual(result["capacity_value_brl"], "-0.67")
        self.assertEqual(result["realizable_benefit_brl"], "-0.67")
        self.assertIsNone(result["break_even_months"])

    def test_cent_rounding_and_hostile_decimal_context(self):
        inputs = scenario_input(analyst_hourly_brl="0.30", assisted_analyst_minutes=11)
        with localcontext() as context:
            context.prec = 3
            context.rounding = ROUND_UP
            context.traps[Inexact] = True
            self.assertEqual(simulate("half_cent", **inputs)["realizable_benefit_brl"], "0.00")
            self.assertEqual(simulate("annual", **(inputs | {"horizon_months": 12}))["realizable_benefit_brl"], "0.06")
            self.assertEqual(simulate("odd_cent", **(inputs | {"analyst_hourly_brl": "0.90"}))["realizable_benefit_brl"], "0.02")
            self.assertEqual(context.prec, 3)

    def test_rejects_invalid_types_ranges_and_nonfinite_values(self):
        invalid = (
            ("volume_monthly", True), ("volume_monthly", -1), ("horizon_months", 0),
            ("horizon_months", "12"), ("adoption", 0.25), ("adoption", "1.01"),
            ("conversion", "-0.01"), ("conversion", Decimal("NaN")),
            ("manual_analyst_minutes", "Infinity"), ("manual_reviewer_minutes", Decimal("sNaN")),
            ("assisted_analyst_minutes", "1.0000001"), ("assisted_reviewer_minutes", []),
            ("analyst_hourly_brl", "oops"), ("reviewer_hourly_brl", 10**13),
            ("initial_costs_brl", {"training": 1}), ("monthly_costs_brl", []),
        )
        for field, value in invalid:
            with self.subTest(field=field, value=value), self.assertRaisesRegex(ValueError, field):
                simulate("bad_input", **scenario_input(**{field: value}))
        for training in ("0.001", True, "-0.01", "NaN"):
            with self.subTest(training=training), self.assertRaisesRegex(ValueError, "initial_costs_brl.training"):
                initial_costs = scenario_input()["initial_costs_brl"] | {"training": training}
                simulate("bad_cost", **scenario_input(initial_costs_brl=initial_costs))

    def test_accepted_large_values_preserve_cost_cents(self):
        inputs = scenario_input(
            volume_monthly=10**12,
            horizon_months=10**12,
            monthly_costs_brl=scenario_input()["monthly_costs_brl"] | {"maintenance": "999999999999.99"},
            initial_costs_brl=scenario_input()["initial_costs_brl"] | {"training": "0.01"},
        )
        result = simulate("large", **inputs)
        expected = "999_999_999_999_990_000_000_000.01".replace("_", "")
        self.assertEqual(result["total_cost_brl"], expected)

    def test_json_contract_and_cli(self):
        rows = scenarios()
        self.assertEqual(len(rows), 11)
        self.assertEqual(len(self.by_id), len(rows))
        self.assertTrue(all(row["kind"] == "simulation" and row["currency"] == "BRL" for row in rows))
        self.assertEqual(json.loads(json.dumps(rows, allow_nan=False)), rows)
        script = Path(__file__).with_name("economics.py")
        command = [sys.executable, "-B", str(script), "--scenario", "bank_base"]
        output = subprocess.check_output(command, text=True)
        self.assertEqual(json.loads(output), [self.by_id["bank_base"]])


if __name__ == "__main__":
    unittest.main()
