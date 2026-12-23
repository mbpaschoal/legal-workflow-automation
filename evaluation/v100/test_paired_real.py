import unittest
from paired_real import compare, hit


class PairedTest(unittest.TestCase):
    gold = dict(file="a", sha256="0"*64, fields={"m": "R$ 2,00"}, group="source")
    ok = dict(file="a", pages=1, first="A", second="R$2,00", state="different")

    def score(self, old, new):
        return compare([self.gold], [old], [new])["source"]["fields"]["amount"]

    def test_boundaries(self):
        self.assertTrue(hit("R$ 2,00", "r$2,00"))
        self.assertFalse(hit("R$ 2,00", "R$ 2,001"))
        self.assertFalse(hit("7/98", "47/98"))
        self.assertFalse(hit("7/98", "7/987"))

    def test_access_is_not_paired_gain(self):
        old = dict(self.ok, first="", second="", state="notOffered")
        s = self.score(old, self.ok)
        self.assertEqual((s["paired"], s["gains"], s["unlocked_hits"]), (0, 0, 1))
        blank = self.score(dict(old, state="missing"), self.ok)
        self.assertEqual((blank["paired"], blank["gains"]), (1, 1))

    def test_fail_closed(self):
        for change in (dict(first="B"), dict(file="b"), dict(pages=2),
                       dict(first="", second="", state="missing"), dict(second="")):
            with self.assertRaises(ValueError):
                self.score(self.ok, dict(self.ok, **change))
        with self.assertRaises(ValueError):
            compare([self.gold]*2, [self.ok]*2, [self.ok]*2)
        with self.assertRaises(ValueError):
            compare([self.gold], [], [self.ok])

    def test_loss(self):
        self.assertEqual(self.score(self.ok, dict(self.ok, second="R$ 2,01"))["losses"], 1)
