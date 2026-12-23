import unittest

from score import compare, hit


class Coverage(unittest.TestCase):
    def setUp(self):
        self.ref = dict(file="a", page=2, target="12/04/2020", kind="stamp",
                        group="test", sha256="a"*64)
        self.old = dict(file="a", pages=2, first="12/09/2020", second="", smooth="")
        self.new = dict(self.old, crops=[dict(target=self.ref["target"], text="", contrast=self.ref["target"])])

    def check(self):
        return compare([self.ref], [self.old], [self.new])["test"]

    def test_contrast(self):
        self.assertEqual(self.check()["gain"], 1)
        self.new["crops"][0]["contrast"] = "112/04/2020"
        self.assertEqual(self.check()["combined"], 0)
        self.assertFalse(hit("ação", "acao"))
        self.assertTrue(hit("ação", "AÇÃO"))

    def test_mismatched(self):
        for change in [dict(first=""), dict(crops=[]), dict(pages=1),
                       dict(crops=self.new["crops"]*2)]:
            with self.assertRaises(ValueError):
                compare([self.ref], [self.old], [dict(self.new, **change)])

    def test_duplicates(self):
        with self.assertRaises(ValueError):
            compare([self.ref]*2, [self.old], [self.new])
        with self.assertRaises(ValueError):
            compare([self.ref], [self.old]*2, [self.new])

    def test_blank(self):
        self.ref["kind"] = "blank"
        self.assertEqual(self.check()["date_like"], 1)
        self.new["crops"][0]["contrast"] = ""
        self.assertEqual(self.check()["date_like"], 0)
