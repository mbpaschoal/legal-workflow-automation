import unittest
from score import compare


class CoverageTest(unittest.TestCase):
    ref = dict(file="x", page=2, targets=["NÃO", "R$ 11,00"], group="holdout", sha256="a"*64)
    row = dict(file="x", pages=2, first="na\u0303o", second="NÃO", smooth="R$  11,00")

    def test_count_once_without_rewriting_separators(self):
        r = compare([self.ref], [self.row], [self.row])["holdout"]
        self.assertEqual((r["pair"], r["any_reading"], r["additional"]), (1, 2, 1))
        altered = dict(self.row, smooth="R$ 11.00")
        self.assertEqual(compare([self.ref], [self.row], [altered])["holdout"]["additional"], 0)

    def test_manual_has_no_previous_reading(self):
        self.assertEqual(compare([dict(self.ref, group="manual")], [], [self.row])["manual"]["targets"], 2)

    def test_fail_closed(self):
        for change in (dict(first="new"), dict(pages=1), dict(smooth=""), dict(file="y")):
            with self.assertRaises(ValueError):
                compare([self.ref], [self.row], [dict(self.row, **change)])
        with self.assertRaises(ValueError):
            compare([self.ref], [self.row], [self.row]*2)
        with self.assertRaises(ValueError):
            compare([self.ref, dict(self.ref, file="copy")], [self.row], [self.row])
