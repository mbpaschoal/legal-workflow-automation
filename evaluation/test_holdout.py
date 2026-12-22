import unittest

from evaluation.holdout import compare


class HoldoutTest(unittest.TestCase):
    def test_order_missing_wrong_and_blank(self):
        gold = [dict(id=str(i), priority=p, cents=c)
                for i, (p, c) in enumerate([(1, 50), (2, 0), (1, None), (2, None), (1, 30)])]
        rows = [dict(id=str(i), priority=p, cents=c, needsReview=r)
                for i, (p, c, r) in enumerate([(2, None, True), (1, 0, False), (1, None, True),
                                                (2, 90, False), (1, 20, True)])]
        self.assertEqual(compare(gold, rows[::-1]), dict(
            total=5, tp=2, tn=1, fp=1, fn=1, numericCorrect=1, numericWrong=1,
            missing=1, expectedBlank=1, unexpectedAmount=1, both=1, review=3,
            errorsWithoutReview=2))

    def test_reject_incomplete_or_invalid_data(self):
        case = dict(id="x", priority=1, cents=0, needsReview=False)
        for rows in [[], [case, case], [dict(case, id="y")], [dict(case, cents=False)],
                     [dict(case, priority=True)], [dict(case, needsReview=1)]]:
            with self.assertRaises(ValueError):
                compare([case], rows)
