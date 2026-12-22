import copy
import unittest

from score import read, score


class ScoreTests(unittest.TestCase):
    def setUp(self):
        self.gold = read("gold.json")
        self.run = read("observed.json")

    def test_baseline_preserves_failures(self):
        t, rows = score(self.gold, read("baseline.json"))
        self.assertEqual((t["exact"], t["hits"], t["tp"], t["fp"]), (16,35,7,1))
        self.assertEqual({k for k,(_,diff) in rows.items() if diff != "OK"},
                         {"LF-E04","LF-E08","LF-E11","LF-E17"})

    def test_coverage_and_precision_are_separate(self):
        row = self.run["rows"][0]
        row["evidence"].append(copy.deepcopy(row["evidence"][0]))
        t, _ = score(self.gold, self.run)
        self.assertEqual((t["found"],t["hits"],t["gold"]),(40,39,39))

    def test_wrong_page_is_not_credit(self):
        row = self.run["rows"][0]
        row["evidence"][0]["page"] += 1
        t, _ = score(self.gold, self.run)
        self.assertEqual((t["located"], t["exact"]), (38,19))

    def test_reject_missing_and_duplicate_files(self):
        row = self.run["rows"].pop()
        with self.assertRaises(ValueError):
            score(self.gold, self.run)
        self.run["rows"].extend([row,row])
        with self.assertRaises(ValueError):
            score(self.gold, self.run)

    def test_zero_differs_from_abstention(self):
        row = next(r for r in self.run["rows"] if r["cents"] is None)
        row["cents"] = 0
        t, _ = score(self.gold, self.run)
        self.assertEqual(t["null_ok"],4)
