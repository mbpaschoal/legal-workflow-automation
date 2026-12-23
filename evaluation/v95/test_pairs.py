import unittest
from pairs import paired, resized


class ScaleTests(unittest.TestCase):
    def test_independent_axis_rounding_and_disabled_control(self):
        before=dict(dimensions=[1880,2659,1880,2659], first="R$ 8,432,10", second="texto")
        self.assertTrue(resized(before,dict(before, dimensions=[1880,2659,1128,1595])))
        with self.assertRaises(AssertionError):
            resized(before,dict(before, dimensions=[1880,2659,1128,1596]))
        with self.assertRaises(AssertionError):
            resized(before,before)
        small=dict(before,dimensions=[1599,1700,1599,1700])
        self.assertFalse(resized(small,small))

    def test_invalid_printed_amount_does_not_count_as_recovery(self):
        gold=[dict(file=str(i), money=None, group="invalid", date="01/01/2025", negative=False)
              for i in range(24)]
        a=[dict(file=str(i), pages=1, first="R$ 1,000,00", second="R$ 1,000,00",
                ms=1, dimensions=[1600,1600,1600,1600]) for i in range(24)]
        b=[dict(item, dimensions=[1600,1600,960,960]) for item in a]
        b[0]["second"]="R$ 1.000,00"
        result=paired(gold,a,b,True)
        self.assertEqual(result["unexpected_values"],["0"])
        self.assertEqual(result["gains"],[])
