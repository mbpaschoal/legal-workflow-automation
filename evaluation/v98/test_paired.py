from paired import paired
import unittest


class ClauseTests(unittest.TestCase):
    def test_polarity_and_literal_line_are_distinct(self):
        gold = [dict(file="01.pdf", date="30/06/2026", money=None, negative=True,
                     statement="A oficina não confirmou a entrega.")]
        a = dict(file="01.pdf", pages=1, ms=5, first="origem",
                 second="30/06/2026\nA oficina confirmou a entrega.")
        b = dict(a, second="30/06/2026\nA oficina não confirmou a retirada.")
        result = paired(gold, [a], [b])
        self.assertEqual(result["negation_gain"], ["01.pdf"])
        self.assertEqual(result["after_clause_misses"], ["01.pdf"])
        b["second"] = "30/06/2026\nA OFICINA não confirmou a entrega,"
        self.assertNotIn("after_clause_misses", paired(gold, [a], [b]))
        b["second"] += "\n" + gold[0]["statement"]
        self.assertIn("after_clause_misses", paired(gold, [a], [b]))
