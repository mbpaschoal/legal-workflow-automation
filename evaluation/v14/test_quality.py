"""QA independente com entradas sintéticas e aritmética de referência.

CheckList orienta a cobertura por comportamento. Green Book orienta a
sensibilidade. Decimal da biblioteca padrão permite cálculos exatos.
As referências são informativas e os testes não copiam código externo.
"""

import json
import re
import subprocess
import unittest
from decimal import Decimal
from fractions import Fraction
from pathlib import Path

from evaluation.v14.economics import scenarios, simulate

HERE = Path(__file__).resolve().parent
REPO = HERE.parents[1]
MONEY = re.compile(r"R\$ (\d{1,3}(?:\.\d{3})*,\d{2})\b")
RUN_PAIRED = """
import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {paired, summary} from './evaluation/v14/paired.mjs'

const cases = JSON.parse(readFileSync(0, 'utf8'))
const mode = process.argv[1]
const reference = new Map(cases.map(item => [item.text, item]))
const changed = mode !== 'real' && {
  miss: cases.find(item => item.urgent).id,
  falseAlert: cases.find(item => !item.urgent).id,
  amount: cases.find(item => item.cents !== null).id,
}[mode]

function simulatedExtractor(text) {
  const item = reference.get(text)
  const urgent = item.id === changed && mode === 'miss' ? false
    : item.id === changed && mode === 'falseAlert' ? true : item.urgent
  const cents = item.id === changed && mode === 'amount' ? item.cents + 1 : item.cents
  const findings = []
  if (urgent) findings.push({kind: 'urgent'})
  if (cents !== null) findings.push({kind: 'merit', cents})
  return findings
}

const rows = mode === 'real' ? paired(cases) : paired(cases, simulatedExtractor)
if (changed) assert.equal(rows.filter(row => row.assisted.rework).length, 1)
console.log(JSON.stringify({rows, report: summary(rows)}))
"""
SAMPLES = (("control.json", 12, 8), ("reserve.json", 6, 4), ("blind.json", 6, 4))
FRESH_CASES = (
    (
        "LF14-F01",
        "Em caráter liminar, a autora requer que se conserve o protótipo lacrado. "
        "No mérito, pede a restituição de R$ 1.211,09 pela guarda.",
        True,
        121109,
    ),
    (
        "LF14-F02",
        "Com base no precedente citado sobre sementes, a cooperativa requer tutela de urgência "
        "para restabelecer o acesso ao viveiro. Ao final, pede a entrega do inventário atualizado.",
        True,
        None,
    ),
    (
        "LF14-F03",
        "Em decisão anterior, o juízo deferiu o resguardo do caderno. "
        "A autora solicita agora, em tutela antecipada, a exibição do índice do caderno. "
        "No mérito, pede reembolso de R$ 760,81 pelo armazenamento.",
        True,
        76081,
    ),
    (
        "LF14-F04",
        "Em outro processo, o juízo deferiu a liminar sobre o protótipo. "
        "A autora requer aqui somente reembolso de R$ 1.099,15 pela guarda.",
        False,
        109915,
    ),
    (
        "LF14-F05",
        "Conforme precedente citado, o autor daquele feito solicitou medida liminar. "
        "Quanto ao mérito, a cooperativa requer restituição de R$ 902,73.",
        False,
        90273,
    ),
    (
        "LF14-F06",
        "Se vier a faltar ventilação, a parte avaliará pedir liminar em outra petição. "
        "Requer, desde já, a declaração de conformidade do sistema.",
        False,
        None,
    ),
)


def load_cases(name):
    return json.loads((HERE / name).read_text(encoding="utf-8"))


def run_paired(cases, mode):
    run = subprocess.run(
        ["node", "--input-type=module", "-e", RUN_PAIRED, mode],
        cwd=REPO,
        input=json.dumps(cases),
        capture_output=True,
        text=True,
        timeout=15,
    )
    if run.returncode:
        raise AssertionError(run.stderr)
    return json.loads(run.stdout)


class QualityTest(unittest.TestCase):
    def test_controls_are_disjoint_and_values_match_visible_text(self):
        all_ids = set()
        all_texts = set()
        for name, size, with_value in SAMPLES:
            cases = load_cases(name)
            self.assertEqual(len(cases), size, name)
            self.assertEqual(sum(item["urgent"] for item in cases), size // 2, name)
            self.assertEqual(sum(item["cents"] is not None for item in cases), with_value, name)
            for item in cases:
                with self.subTest(case=item["id"]):
                    self.assertEqual(set(item), {"id", "text", "urgent", "cents"})
                    self.assertNotIn(item["id"], all_ids)
                    self.assertNotIn(item["text"], all_texts)
                    all_ids.add(item["id"])
                    all_texts.add(item["text"])
                    self.assertIs(type(item["urgent"]), bool)
                    self.assertTrue(item["text"].startswith("Dos pedidos\n"))
                    self.assertNotRegex(item["text"], r"(?i)retific\w*|leia-se")
                    amounts = MONEY.findall(item["text"])
                    if item["cents"] is None:
                        self.assertEqual(amounts, [])
                        self.assertNotIn("R$", item["text"])
                    else:
                        self.assertIs(type(item["cents"]), int)
                        self.assertEqual(len(amounts), 1)
                        self.assertEqual(item["text"].count("R$"), 1)
                        self.assertEqual(Decimal(amounts[0].replace(".", "").replace(",", ".")) * 100, item["cents"])

    def test_real_extractor_and_decision_match_independent_scoring(self):
        for name, _, _ in SAMPLES:
            cases = load_cases(name)
            result = run_paired(cases, "real")
            self.assertEqual(len(result["rows"]), len(cases))
            totals = dict.fromkeys(("missed", "falseAlert", "amountError", "rework"), 0)
            for index, (expected, row) in enumerate(zip(cases, result["rows"])):
                with self.subTest(case=expected["id"]):
                    self.assertEqual(row["id"], expected["id"])
                    self.assertEqual(row["order"][index % 2], "manual")
                    self.assertEqual(row["order"][(index + 1) % 2], "assisted")
                    self.assertEqual(row["manual"]["actual"], {key: expected[key] for key in ("urgent", "cents")})
                    self.assertIsNone(row["manual"]["elapsedMs"])
                    self.assertGreaterEqual(row["assisted"]["elapsedMs"], 0)
                    actual = row["assisted"]["actual"]
                    errors = {
                        "missed": int(expected["urgent"] and not actual["urgent"]),
                        "falseAlert": int(actual["urgent"] and not expected["urgent"]),
                        "amountError": int(expected["cents"] != actual["cents"]),
                    }
                    self.assertEqual(row["assisted"]["errors"], errors)
                    self.assertEqual(row["assisted"]["rework"], any(errors.values()))
                    for metric, count in errors.items():
                        totals[metric] += count
                    totals["rework"] += any(errors.values())
            report = result["report"]
            self.assertEqual(report["assisted"]["cases"], len(cases))
            self.assertEqual({metric: report["assisted"][metric] for metric in totals}, totals)
            self.assertEqual(report["decision"], "HOLD" if totals["rework"] else "HUMAN REVIEW")

    def test_each_error_holds_even_when_simulated_time_is_lower(self):
        for mode, metric in (
            ("miss", "missed"),
            ("falseAlert", "falseAlert"),
            ("amount", "amountError"),
        ):
            with self.subTest(mode=mode):
                report = run_paired(load_cases("control.json"), mode)["report"]
                self.assertEqual(report["decision"], "HOLD")
                self.assertEqual(report["assisted"][metric], 1)
                self.assertEqual(report["assisted"]["rework"], 1)
                self.assertLess(report["assisted"]["analystMinutes"], report["manual"]["analystMinutes"])
        corrected = run_paired(load_cases("control.json"), "corrected")["report"]
        self.assertEqual(corrected["assisted"]["rework"], 0)
        self.assertEqual(corrected["decision"], "HUMAN REVIEW")

    def test_fresh_language_variations(self):
        cases = [
            {"id": case_id, "text": f"Dos pedidos\n{text}", "urgent": urgent, "cents": cents}
            for case_id, text, urgent, cents in FRESH_CASES
        ]
        result = run_paired(cases, "real")
        self.assertEqual(len(result["rows"]), len(cases))
        for expected, row in zip(cases, result["rows"]):
            with self.subTest(case=expected["id"]):
                self.assertEqual(row["assisted"]["actual"], {"urgent": expected["urgent"], "cents": expected["cents"]})


def reference_decimal(value, places):
    rounded = round(value, places)
    return Decimal(rounded.numerator) / rounded.denominator


class EconomicsQualityTest(unittest.TestCase):
    def test_scenarios_match_independent_rational_arithmetic(self):
        results = scenarios()
        by_id = {item["id"]: item for item in results}
        expected_ids = {
            f"{profile}_{band}"
            for profile in ("bank", "law_firm")
            for band in ("conservative", "base", "optimistic")
        } | {"zero_volume", "zero_adoption", "negative_gain", "high_cost", "zero_cost"}
        self.assertEqual(len(results), len(expected_ids))
        self.assertEqual(set(by_id), expected_ids)
        for row in results:
            with self.subTest(scenario=row["id"]):
                self.assertEqual(row["kind"], "simulation")
                self.assertEqual(row["currency"], "BRL")
                assumptions = row["assumptions"]
                months = assumptions["horizon_months"]
                assisted_cases = Fraction(assumptions["adoption"]) * assumptions["volume_monthly"]
                start = sum(map(Fraction, assumptions["initial_costs_brl"].values()))
                recurring = sum(map(Fraction, assumptions["monthly_costs_brl"].values()))
                self.assertEqual(set(assumptions["initial_costs_brl"]), {"implementation", "integration", "training"})
                self.assertEqual(set(assumptions["monthly_costs_brl"]), {"infrastructure", "maintenance", "supervision", "support"})
                spent = start + recurring * months
                hours = {}
                labor = {}
                for arm in ("manual", "assisted"):
                    analyst = Fraction(assumptions[f"{arm}_analyst_minutes"]) / 60
                    reviewer = Fraction(assumptions[f"{arm}_reviewer_minutes"]) / 60
                    hours[arm] = analyst + reviewer
                    labor[arm] = (
                        analyst * Fraction(assumptions["analyst_hourly_brl"])
                        + reviewer * Fraction(assumptions["reviewer_hourly_brl"])
                    )
                    self.assertEqual(
                        Decimal(row[f"{arm}_labor_per_case_brl"]), reference_decimal(labor[arm], 2)
                    )
                capacity = (labor["manual"] - labor["assisted"]) * assisted_cases * months
                converted = capacity * Fraction(assumptions["conversion"])
                monthly_margin = converted / months - recurring
                gain = round(converted, 2) - spent
                expected_amounts = {
                    "released_hours": ((hours["manual"] - hours["assisted"]) * assisted_cases * months, 6),
                    "capacity_value_brl": (capacity, 2),
                    "realizable_benefit_brl": (converted, 2),
                    "total_cost_brl": (spent, 2),
                    "net_benefit_brl": (gain, 2),
                    "monthly_net_benefit_brl": (monthly_margin, 2),
                }
                for key, (amount, places) in expected_amounts.items():
                    self.assertIs(type(row[key]), str)
                    self.assertEqual(Decimal(row[key]), reference_decimal(amount, places), key)
                if spent:
                    self.assertEqual(Decimal(row["roi"]), reference_decimal(gain / spent, 6))
                else:
                    self.assertIsNone(row["roi"])
                if monthly_margin > 0:
                    self.assertEqual(Decimal(row["break_even_months"]), reference_decimal(start / monthly_margin, 6))
                elif monthly_margin == start == 0:
                    self.assertEqual(Decimal(row["break_even_months"]), 0)
                else:
                    self.assertIsNone(row["break_even_months"])

    def test_sensitivity_and_boundary_scenarios_can_reverse_the_result(self):
        by_id = {item["id"]: item for item in scenarios()}
        for profile, volume in (("bank", 300), ("law_firm", 100)):
            cases = [by_id[f"{profile}_{band}"] for band in ("conservative", "base", "optimistic")]
            self.assertTrue(all(row["assumptions"]["volume_monthly"] == volume for row in cases))
            low, base, high = (Decimal(row["net_benefit_brl"]) for row in cases)
            self.assertLess(low, 0)
            self.assertGreater(base, 0)
            self.assertGreater(high, base)
        self.assertEqual(by_id["bank_base"]["capacity_value_brl"], "9000.00")
        self.assertEqual(by_id["bank_base"]["total_cost_brl"], "4840.00")
        self.assertEqual(by_id["bank_base"]["net_benefit_brl"], "560.00")
        for key in ("zero_volume", "zero_adoption"):
            with self.subTest(key=key):
                self.assertEqual(Decimal(by_id[key]["released_hours"]), 0)
                self.assertLess(Decimal(by_id[key]["net_benefit_brl"]), 0)
                self.assertIsNone(by_id[key]["break_even_months"])
        self.assertLess(Decimal(by_id["negative_gain"]["released_hours"]), 0)
        self.assertLess(Decimal(by_id["high_cost"]["net_benefit_brl"]), 0)
        self.assertIsNone(by_id["zero_cost"]["roi"])
        self.assertEqual(Decimal(by_id["zero_cost"]["break_even_months"]), 0)

    def test_nonfinite_values_and_omitted_costs_are_rejected(self):
        assumptions = next(row["assumptions"] for row in scenarios() if row["id"] == "bank_base")
        cases = (
            {"adoption": "NaN"},
            {"conversion": "Infinity"},
            {"conversion": "1.01"},
            {"monthly_costs_brl": {"infrastructure": "20.00"}},
            {"volume_monthly": True},
        )
        for invalid in cases:
            with self.subTest(invalid=invalid), self.assertRaises(ValueError):
                simulate("invalid", **(assumptions | invalid))


if __name__ == "__main__":
    unittest.main()
