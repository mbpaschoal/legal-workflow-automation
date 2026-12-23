import json
from pathlib import Path
import unittest
from .monitor import inspect


class MonitorTest(unittest.TestCase):
    def setUp(self):
        self.report = json.loads(Path(__file__).with_name("results.json").read_text())
        self.item = self.report["engines"]["webkit"]["reserve13-b"]["code"]["initial"]

    def test_snapshot(self):
        self.assertEqual(inspect(self.report), [])

    def test_drop_despite_irrelevant_improvement(self):
        self.item["before"]["exact_standard"] = 1
        self.item["after"]["exact_standard"] = 0

        self.assertIn("exact_standard", inspect(self.report)[0][-1])

    def test_silent_wrong(self):
        self.item["after"]["wrong_without_warning"] = 1
        self.assertTrue(inspect(self.report))

    def test_incomplete(self):
        self.item["after"]["fields_read"] = 0
        with self.assertRaises(ValueError):
            inspect(self.report)

    def test_metadata(self):
        for key in ("sample", "baseline", "candidate", "method"):
            with self.assertRaises(ValueError):
                inspect({k:v for k,v in self.report.items() if k != key})

    def test_warning_loss(self):
        self.item["after"]["warned"] = 0
        self.assertTrue(inspect(self.report))
        del self.item["after"]["warned"]
        with self.assertRaises(ValueError):
            inspect(self.report)

    def test_smaller_paired_reread(self):
        wide = self.report["engines"]["chromium"]["reserve13-a"]["code"]["wide"]
        for row in wide.values():
            row["fields_read"] = 1
        with self.assertRaises(ValueError):
            inspect(self.report)
