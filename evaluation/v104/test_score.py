import unittest

from score import classify


class NumericField(unittest.TestCase):
    def test_number_keeps_zeros_and_punctuation(self):
        cases = (
            ("0123", "exact"),
            (" \t0123\n", "exact"),
            ("123", "wrong"),
            ("1,0123", "wrong"),
            ("０１２３", "wrong"),
            ("x0123", "wrong"),
            ("0123?", "wrong"),
            ("0123 0123", "extra"),
            ("0123 999", "extra"),
            ("999\n0123", "extra"),
        )
        for reading, outcome in cases:
            with self.subTest(reading=reading):
                self.assertEqual(classify("0123", reading), outcome)

    def test_surrounding_text_cannot_match(self):
        for reading in ("ref 0123", "0123 total"):
            with self.subTest(reading=reading):
                self.assertNotEqual(classify("0123", reading), "exact")

    def test_date_keeps_printed_format(self):
        cases = (
            ("02/03/1925", "exact"),
            ("02/03/1926", "wrong"),
            ("2/03/1925", "wrong"),
            ("02-03-1925", "wrong"),
            ("02/03/1925 03/03/1925", "extra"),
        )
        for reading, outcome in cases:
            with self.subTest(reading=reading):
                self.assertEqual(classify("02/03/1925", reading), outcome)

    def test_money_keeps_sign_currency_and_separators(self):
        cases = (
            ("-R$1.234,50", "exact"),
            ("R$1.234,50", "wrong"),
            ("+R$1.234,50", "wrong"),
            ("−R$1.234,50", "wrong"),
            ("-1.234,50", "wrong"),
            ("-R$1,234.50", "wrong"),
            ("-R$1.234,5", "wrong"),
            ("-R$1.234,50 R$9,00", "extra"),
        )
        for reading, outcome in cases:
            with self.subTest(reading=reading):
                self.assertEqual(classify("-R$1.234,50", reading), outcome)

    def test_blank_target_distinguishes_missing_from_unexpected_output(self):
        for reading in ("", " \t\n"):
            with self.subTest(reading=reading):
                self.assertEqual(classify("0123", reading), "missing")
                self.assertEqual(classify("", reading), "blank")

        for reading in ("0123", "0123 999", "x", "?"):
            with self.subTest(reading=reading):
                self.assertEqual(classify("", reading), "extra")
