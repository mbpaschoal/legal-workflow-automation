import unittest
from score import summarize


class FieldSummary(unittest.TestCase):
    def test_wrong_first_reading_and_later_match(self):
        refs = [dict(id="a", kind="code", target="0112")]
        rows = [dict(id="a", texts=["112", "0112", ""], widened=["112", "", ""])]
        result = summarize(refs, rows)["code"]
        self.assertEqual(result["first_exact"], 0)
        self.assertEqual(result["wide_exact"], 0)
        self.assertEqual(result["either_box"], 1)
        self.assertEqual(result["first_wrong"], 1)
        self.assertEqual(result["any_exact"], 1)
        self.assertEqual(result["exact_with_error"], 1)

    def test_noise_and_empty(self):
        ref = dict(id="a", kind="blank", target="")
        row = dict(id="a", texts=["", "", "noise"], widened=["", "", ""])
        result = summarize([ref], [row])["blank"]
        self.assertEqual(result["first_blank"], 1)
        self.assertEqual(result["any_noise"], 1)

    def test_pairing(self):
        ref = dict(id="a", kind="date", target="01/02/2020")
        row = dict(id="a", texts=["", "", ""], widened=[])
        for targets, observations in [([], []), ([ref], []), ([ref, ref], [row, row]),
                                      ([ref], [dict(row, id="b")]), ([ref], [dict(row, texts=[])])]:
            with self.assertRaises(ValueError):
                summarize(targets, observations)
