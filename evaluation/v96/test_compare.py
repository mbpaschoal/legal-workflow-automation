import unittest
from compare import compare


class TestComparison(unittest.TestCase):
    def test_rejects_changed_first_reading(self):
        with self.assertRaises(ValueError):
            compare([{}], [dict(first="a")], [dict(first="b")])

    def test_controls_and_duplicated_dates(self):
        gold = [dict(file="01.pdf", money=None, date="01/02/2025", negative=False)]
        old = dict(file="01.pdf", pages=1, ms=1, first="x", second="01/02/2025")
        row = dict(old, second="R$ 1.234,56 01/02/2025 01/02/2025")
        result = compare(gold, [old], [row])
        self.assertEqual(result["amount_loss"], ["01.pdf"])
        self.assertEqual(result["date_loss"], ["01.pdf"])

    def test_invalid_group_does_not_yield_a_suffix(self):
        from compare import fields
        self.assertEqual(fields("R$ 1,234,56"), [])
        self.assertEqual(fields("R$ 1.234,56"), [123456])
