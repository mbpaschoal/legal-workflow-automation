import unittest

from report import report, regressions


DATE = "19/05/2026"
EXPECTED = "A oficina não consultou o pedido."
WRONG = "A oficina não consultou o recibo."


def reference(index, with_statement=True):
    page = dict(file=f"{index:02}.pdf", money="7.586,43", date=DATE, negative=True)
    if with_statement:
        page["statement"] = EXPECTED
    return page


def observation(index, statement=EXPECTED):
    text = f"{DATE}\nR$ 7.586,43\n{statement}"
    return dict(file=f"{index:02}.pdf", pages=1, ms=11, first="origem", second=text)


class ReportTests(unittest.TestCase):
    def test_gain_and_loss_are_visible_when_totals_do_not_change(self):
        gold = [reference(index) for index in range(1, 5)] + [reference(5, False)]
        old = [observation(1, WRONG), observation(2), observation(3), observation(4, WRONG),
               observation(5, WRONG)]
        new = [observation(1, "A   OFICINA não consultou o pedido,"), observation(2, WRONG),
               observation(3), observation(4, WRONG), observation(5)]
        result = report(gold, old, new)
        self.assertEqual(result["clause_gain"], ["01.pdf"])
        self.assertEqual(result["clause_loss"], ["02.pdf"])
        self.assertEqual(result["before_clause_misses"], ["01.pdf", "04.pdf"])
        self.assertEqual(result["after_clause_misses"], ["02.pdf", "04.pdf"])
        self.assertEqual(result["clauses_expected"], 4)
        for arm in ("before", "after"):
            self.assertEqual(result[f"{arm}_clauses"], 2)
            self.assertEqual(result[arm]["second"]["correct"], 5)
            self.assertEqual(result[arm]["second"]["negation"], 5)
            self.assertNotIn("p95_ms", result[arm])

    def test_duplicate_clause_does_not_count_as_one_correct_clause(self):
        gold = [reference(1)]
        once = [observation(1)]
        duplicate = [observation(1, EXPECTED + "\n" + EXPECTED)]
        result = report(gold, once, duplicate)
        self.assertEqual(result["clause_loss"], ["01.pdf"])
        self.assertEqual(result["after_clauses"], 0)

    def test_no_statements_is_a_valid_regression_set(self):
        rows = [observation(1)]
        result = report([reference(1, False)], rows, rows)
        self.assertEqual(result["clauses_expected"], 0)
        self.assertEqual(result["before_clauses"], 0)
        self.assertEqual(result["after_clauses"], 0)
        self.assertEqual(result["clause_gain"], [])
        self.assertEqual(result["clause_loss"], [])

    def test_rejects_incomplete_reordered_and_duplicate_cases(self):
        gold = [reference(1), reference(2)]
        rows = [observation(1), observation(2)]
        for reference_rows, candidate in (
            (gold, rows[:1]),
            (gold, rows[::-1]),
            (gold, [rows[0], rows[0]]),
            ([gold[0], gold[0]], rows),
            (gold, [rows[0], dict(rows[1], pages=2)]),
        ):
            with self.subTest(reference=reference_rows, candidate=candidate):
                with self.assertRaises(ValueError):
                    report(reference_rows, rows, candidate)

    def test_rejects_missing_output_or_changed_first_pass(self):
        gold = [reference(1)]
        old = [observation(1)]
        for replacement in (dict(first=""), dict(second=" \n"), dict(second=None),
                            dict(first="outra leitura")):
            with self.subTest(replacement=replacement):
                with self.assertRaises(ValueError):
                    report(gold, old, [dict(old[0], **replacement)])

    def test_cli_gate_rejects_balanced_losses_and_new_wrong_digit(self):
        gold = [reference(1), reference(2)]
        before = [observation(1), observation(2, WRONG)]
        after = [observation(1, WRONG), observation(2)]
        self.assertEqual(regressions(report(gold, before, after)), {"clause_loss": ["01.pdf"]})
        self.assertEqual(regressions(report(gold, before, before)), {})
        wrong = dict(before[0], second=before[0]["second"].replace("586", "536"))
        missing = dict(before[0], second=before[0]["second"].replace("R$", "RS"))
        previous = [wrong, missing | {"file": "02.pdf"}]
        current = [missing, wrong | {"file": "02.pdf"}]
        self.assertEqual(regressions(report(gold, previous, current)), {"new_wrong_amount": ["02.pdf"]})
