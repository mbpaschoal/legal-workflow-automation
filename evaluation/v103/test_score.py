import unittest
from score import compare, matches


class Paired(unittest.TestCase):
    def setUp(self):
        self.ref = dict(id="a", kind="date", target="23/06/2010")
        self.old = dict(id="a", kind="date", texts=["23/08/2010", "", ""])
        self.new = dict(self.old, alert=True, texts=["23/08/2010", "", "23/06/2010"],
                        wide=dict(texts=["23/08/2010", "", ""]))

    def test_alternatives(self):
        row = compare([self.ref], [self.old], [self.new])["date"]
        self.assertEqual((row["before"], row["same_box"], row["assisted"],
                          row["lost_if_replaced"]), (0, 1, 1, 1))

    def test_literal(self):
        self.assertFalse(matches("síntese,", ["sintese,", "síntese."]))
        self.assertTrue(matches("síntese,", ["SI\u0301NTESE,"]))
        self.assertFalse(matches("ação", ["contestação"]))
        self.assertFalse(matches("12/05/24", ["12/05/240"]))

    def test_missing_and_drift(self):
        for row in [dict(self.new, id="b"), dict(self.new, texts=["", "", ""]),
                    dict(self.new, texts=["one"])]:
            with self.assertRaises(ValueError):
                compare([self.ref], [self.old], [row])
        with self.assertRaises(ValueError):
            compare([self.ref], [self.old], [])
        with self.assertRaises(ValueError):
            compare([self.ref]*2, [self.old]*2, [self.new]*2)

    def test_blank(self):
        ref = dict(self.ref, kind="blank", target="")
        obs = dict(id="a", kind="blank", texts=["", "", ""])
        self.assertEqual(compare([ref], [obs], [obs])["blank"]["after_text"], 0)
