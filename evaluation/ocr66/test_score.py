import json
import unittest
from datetime import datetime
from pathlib import Path

from score import fields, score


class ExactTests(unittest.TestCase):
    rows = json.loads(Path(__file__).with_name("gold.json").read_text())
    sample = "A decisão não concede a tutela de urgência\nData 03/07/2026\nValor R$ 1.234,56"

    def test_gold(self):
        self.assertEqual(len(self.rows), 12)
        self.assertEqual(sum(r["negative"] for r in self.rows), 9)
        for row in self.rows:
            datetime.strptime(row["date"], "%d/%m/%Y")
            self.assertRegex(row["amount"], r"^R\$ \d{1,3}(?:\.\d{3})+,\d{2}$")
        for key in ("date", "amount", "id"):
            self.assertEqual(len({r[key] for r in self.rows}), 12)

    def test_minimal_pair(self):
        for i, expected in [(0, True), (9, False)]:
            self.assertEqual(fields(self.rows[i], self.sample)[0], expected)
            self.assertEqual(fields(self.rows[i], self.sample.replace("não ", ""))[0], not expected)

    def test_strict(self):
        row = self.rows[0]
        for source, replacement, result in [
            ("não", "nao", (False, True, True)),
            ("03/07", "07/03", (True, False, True)),
            ("56", "65", (True, True, False)),
            ("56", "560", (True, True, False)),
            ("não", "  NÃO  ", (True, True, True)),
        ]:
            self.assertEqual(fields(row, self.sample.replace(source, replacement)), result)
        self.assertEqual(fields(row, ""), (False,)*3)
        self.assertEqual(fields(row, self.sample+"\n"+self.sample), (False,)*3)

    def test_missing_page(self):
        with self.assertRaises(AssertionError):
            score({})

    def test_secondary_diagnostics(self):
        from diagnose import classify
        row = self.rows[0]
        for key in ("date", "amount"):
            self.assertEqual(classify(row, self.sample + " RECEBIDO", key), "exact")
            self.assertEqual(classify(row, self.sample * 2 + "\n" + self.sample, key), "multiple")
            self.assertEqual(classify(row, "", key), "missing")
        self.assertEqual(classify(row, "R$ 1.234,65", "amount"), "different")
        self.assertEqual(classify(row, "R$ 1.234,560", "amount"), "missing")
        self.assertEqual(classify(row, "07/03/2026", "date"), "different")

    def test_published_totals(self):
        from collections import Counter
        from diagnose import classify, CUES
        from score import MODES, normalize
        root = Path(__file__).parent
        results = json.loads((root / "observed.json").read_text())["results"]
        totals = Counter()
        for row in self.rows:
            for mode in MODES[1:]:
                text = results[f"{row['id']}-{mode}.pdf"]
                statement, date, amount = fields(row, text)
                totals["negative" if row["negative"] else "positive"] += statement
                totals["date"] += date
                totals["amount"] += amount
                totals["joint"] += statement and date and amount
                for key in ("date", "amount"):
                    totals[key+"_"+classify(row, text, key)] += 1
                if row["negative"]:
                    totals["cue"] += CUES[int(row["id"])-1] in normalize(text).split()
        self.assertEqual(dict(totals), dict(negative=26, positive=9, date=44, amount=41,
                         joint=21, cue=38, date_exact=44, amount_exact=44,
                         date_different=3, amount_different=3, date_missing=13, amount_missing=13))
        self.assertIn("26/45** | **9/15** | **44/60** | **41/60** | **21/60", (root/"README.md").read_text())
