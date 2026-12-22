import json
import sqlite3
import unittest

from src.legalflow import EXAMPLE, QUEUE, ingest


class TriageTests(unittest.TestCase):
    def setUp(self):
        self.db = sqlite3.connect(":memory:")
        self.addCleanup(self.db.close)
        self.cases = json.loads(EXAMPLE.read_text(encoding="utf-8"))
        ingest(self.db, self.cases)

    def queue(self):
        return self.db.execute(QUEUE).fetchall()

    def test_order_and_reason(self):
        self.assertEqual(self.queue(), [
            (1, 1, "Pedido expresso de tutela", 2500000),
            (3, 2, "Valores divergentes", None),
        ])

    def test_replay(self):
        ingest(self.db, self.cases)
        self.assertEqual(self.db.execute("SELECT count(*) FROM cases").fetchone(), (3,))

    def test_tie(self):
        ingest(self.db, [dict(self.cases[0], id=4)])
        self.assertEqual([row[0] for row in self.queue()], [1, 4, 3])

    def test_conflicting_replay_rolls_back_batch(self):
        with self.assertRaisesRegex(ValueError, "Conflicting"):
            ingest(self.db, [dict(self.cases[0], id=4), dict(self.cases[1], id=1)])
        self.assertEqual(self.db.execute("SELECT count(*) FROM cases").fetchone(), (3,))
        self.assertEqual(self.queue()[0][0], 1)

    def test_missing_page(self):
        del self.cases[0]["evidence"][0]["page"]
        with self.assertRaisesRegex(ValueError, "page"):
            ingest(self.db, self.cases)

    def test_zero_is_known(self):
        case = dict(self.cases[0], id=4)
        case["evidence"][1].update(cents=0, quote="Valor de R$ 0,00.")
        ingest(self.db, [case])
        self.assertEqual(self.queue()[1][-1], 0)

    def test_missing_amount_and_decision(self):
        fact = {"page": 1, "quote": "Defiro a tutela.", "kind": "decision"}
        ingest(self.db, [{"id": 4, "evidence": [fact]}])
        self.assertEqual(self.queue()[-1], (4, 2, "Valor ausente", None))

    def test_urgent_with_conflict_retains_evidence(self):
        facts = self.cases[2]["evidence"] + self.cases[0]["evidence"][:1]
        ingest(self.db, [{"id": 4, "evidence": facts}])
        self.assertEqual(self.queue()[1], (4, 1, "Pedido expresso de tutela / Valores divergentes", None))
        saved = self.db.execute("SELECT evidence FROM cases WHERE id = 4").fetchone()
        self.assertEqual(json.loads(saved[0]), facts)
