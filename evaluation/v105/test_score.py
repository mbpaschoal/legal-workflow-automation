import unittest
from score import compare


class TestPair(unittest.TestCase):
    def setUp(self):
        self.ref = dict(id="1", kind="code", target="00731")
        row = dict(id="1", texts=["00/31", "", ""], raw="", wideRaw="", widened=["731", "", ""], conflict=False)
        self.old = {k: [row] for k in ("chromium", "webkit")}
        self.new = {k: [dict(row, raw="00731", conflict=True)] for k in self.old}

    def test_assistance_is_not_first(self):
        m = compare([self.ref], self.old, self.new)["webkit"]["legacy_code"]
        self.assertEqual((m["first"], m["before"], m["after"], m["wider"], m["exact_with_error"]), (0, 0, 1, 0, 1))

    def test_no_coercion(self):
        for raw in ["0O731", "731", "00731 3", "0073I"]:
            self.new["chromium"][0]["raw"] = raw
            m = compare([self.ref], self.old, self.new)["chromium"]["legacy_code"]
            self.assertEqual((m["after"], m["added_wrong"]), (0, 1))

    def test_incomplete(self):
        for refs in ([], [self.ref] * 2, [dict(self.ref, id="2")]):
            with self.assertRaises(ValueError):
                compare(refs, self.old, self.new)
        with self.assertRaises(ValueError):
            compare([self.ref], self.old, {})

    def test_mutation(self):
        self.new["webkit"][0]["texts"] = ["00731", "", ""]
        with self.assertRaises(ValueError):
            compare([self.ref], self.old, self.new)
