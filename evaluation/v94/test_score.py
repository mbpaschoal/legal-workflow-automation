import unittest

from score import fields, score


class Scoring(unittest.TestCase):
    def test_centavos_and_sign(self):
        self.assertEqual(fields("R$ 1.234,56 e R$ 1234,56"), [123456]*2)
        self.assertEqual(fields("−R$ 0,05 e R$ -0,05"), [-5, -5])
        self.assertEqual(fields("11/02/2024 R$ 9.2O6,57 R$ 80,302"), [])
        self.assertNotEqual(fields("R$ 1234,56"), fields("R$ 1234,58"))

    def test_money_on_another_page_is_not_accepted(self):
        gold = [dict(file="01.pdf", money="0,05", date="20/02/2026", negative=False)]
        row = dict(file="01.pdf", pages=1, first="R$ 0,05", second="R$ 0,05 R$ 0,05", ms=50)
        self.assertEqual(score(gold, [row])["second"]["wrong_or_extra"], 1)
        with self.assertRaises(AssertionError):
            score(gold, [dict(row, pages=2)])
        self.assertEqual(score([dict(gold[0], money=None)], [row])["first"]["false_positives"], 1)
