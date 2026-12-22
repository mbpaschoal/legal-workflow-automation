import json
import unittest
from compare import ROOT, MODES, compare


class PairedChecks(unittest.TestCase):
    def setUp(self):
        self.run = {"suite":"blind","results":{}}
        for row in json.loads((ROOT/"gold.json").read_text()):
            text = f"{row['phrase']}\nData {row['date']}\nValor {row['amount']}"
            for mode in MODES:
                self.run["results"][f"{row['id']}-{mode}.pdf"] = dict(first=text, second=text, state="same")

    def test_identical(self):
        self.assertEqual(compare(self.run)["degraded"], [45,15,60,60,60]*2+[0]*5)

    def test_paired_changes(self):
        records = self.run["results"]
        records["01-skew.pdf"].update(first="",state="different")
        records["02-skew.pdf"].update(second="",state="different")
        records["03-skew.pdf"].update(first="erro",second="erro")
        records["04-skew.pdf"].update(first="",second="",state="empty")
        self.assertEqual(compare(self.run)["skew"][-5:], [1,1,2,2,2])

    def test_unreported_divergence(self):
        self.run["results"]["01-low.pdf"]["second"] = "sem valor"
        with self.assertRaises(AssertionError):
            compare(self.run)

    def test_missing(self):
        self.run["results"].pop("01-low.pdf")
        with self.assertRaises(AssertionError):
            compare(self.run)
