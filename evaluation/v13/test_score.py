from copy import deepcopy
import unittest

from evaluation.v13.score import compare, field_counts


def reading(standard="", *, contrast="", native="", conflict=False, abstention=None):
    return {
        "texts": [standard, contrast, ""],
        "raw": native,
        "conflict": conflict,
        "abstention": abstention,
        "attributed": bool(standard or contrast or native),
    }


class LiteralScoringTests(unittest.TestCase):
    def test_right_and_wrong_choices_are_both_counted(self):
        result = field_counts("O41B809", reading("0418809", native="O41B809"))
        self.assertTrue(result["exact_with_wrong"])
        self.assertTrue(result["wrong_without_warning"])
        self.assertFalse(result["exact_standard"])
        self.assertTrue(result["exact_native"])

    def test_abstention_does_not_turn_a_wrong_reading_into_an_exact_one(self):
        result = field_counts("O41B809", reading("0418809", abstention="ambiguous"))
        self.assertTrue(result["abstained"])
        self.assertTrue(result["wrong"])
        self.assertTrue(result["exact_missing"])
        self.assertFalse(result["wrong_without_warning"])
        self.assertFalse(result["omission"])

    def test_literal_matching_keeps_internal_spaces_case_and_leading_zeroes(self):
        exact = field_counts("0B18", reading(" 0B18\n"))
        self.assertTrue(exact["exact"])
        for bad in ("0b18", "0 B18", "B18"):
            with self.subTest(bad=bad):
                self.assertFalse(field_counts("0B18", reading(bad))["exact"])

    def test_blank_false_fill_and_nonblank_omission(self):
        self.assertTrue(field_counts("", reading(native="000"))["false_fill_without_warning"])
        self.assertFalse(field_counts("", reading(abstention="empty"))["false_fill"])
        self.assertTrue(field_counts("I18B63O", reading(abstention="empty"))["omission"])

    def test_legacy_conflict_counts_as_warning(self):
        result = field_counts("00", reading("O0", contrast="00", conflict=True))
        self.assertTrue(result["exact_with_wrong"])
        self.assertFalse(result["abstained"])
        self.assertFalse(result["wrong_without_warning"])


class PairTests(unittest.TestCase):
    def setUp(self):
        self.refs = [{"id": "1", "kind": "mixed", "group": "new", "target": "I8"}]
        self.baseline = {name: [
            {"id": "1", "initial": reading("18"), "wide": reading("I8", contrast="18")}
        ] for name in ("chromium", "webkit")}
        self.candidate = deepcopy(self.baseline)
        for rows in self.candidate.values():
            rows[0]["initial"]["abstention"] = "ambiguous"
            rows[0]["wide"]["abstention"] = "conflict"

    def test_by_engine_and_phase_without_individual_readings(self):
        report = compare(self.refs, self.baseline, self.candidate)
        group = report["webkit"]["new"]["mixed"]
        self.assertEqual(group["initial"]["before"]["wrong_without_warning"], 1)
        self.assertEqual(group["initial"]["after"]["wrong_without_warning"], 0)
        self.assertIs(type(group["initial"]["after"]["wrong_without_warning"]), int)
        self.assertEqual(group["initial"]["after"]["exact"], 0)
        self.assertEqual(group["wide"]["after"]["exact_with_wrong"], 1)
        self.assertNotIn("I8", str(report))

    def test_rejects_reordered_fields_missing_engine_and_unpaired_wide(self):
        for broken in ("id", "engine", "wide"):
            with self.subTest(broken=broken):
                candidate = deepcopy(self.candidate)
                if broken == "engine":
                    del candidate["webkit"]
                else:
                    candidate["webkit"][0][broken] = None
                with self.assertRaises(ValueError):
                    compare(self.refs, self.baseline, candidate)

    def test_rejects_changed_raw_widened_or_attribution(self):
        for key, value in (("raw", "88"), ("texts", ["18", "", ""]), ("attributed", False)):
            with self.subTest(key=key):
                candidate = deepcopy(self.candidate)
                candidate["chromium"][0]["wide"][key] = value
                with self.assertRaisesRegex(ValueError, "prior behavior changed"):
                    compare(self.refs, self.baseline, candidate)

    def test_rejects_candidate_omission_of_explicit_abstention(self):
        self.candidate["webkit"][0]["initial"]["abstention"] = None
        with self.assertRaisesRegex(ValueError, "explicit abstention"):
            compare(self.refs, self.baseline, self.candidate)


if __name__ == "__main__":
    unittest.main()
