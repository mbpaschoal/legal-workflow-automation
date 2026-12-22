"""Compare two independent JSON lists without printing document identifiers."""
import argparse
import json
from collections import Counter
from pathlib import Path


def index(rows):
    result = {}
    for row in rows:
        key = row["id"]
        if not isinstance(key, str) or not key.strip() or key in result:
            raise ValueError("Invalid or duplicate ID")
        priority, cents = row["priority"], row["cents"]
        if type(priority) is not int or priority not in (1, 2):
            raise ValueError("Expected P1 or P2")
        if cents is not None and (type(cents) is not int or cents < 0):
            raise ValueError("Expected nonnegative cents or null")
        result[key] = row
    return result


def compare(gold, observed):
    expected, actual = index(gold), index(observed)
    if not expected or expected.keys() != actual.keys():
        raise ValueError("Expected identical, nonempty ID sets")
    counts = Counter(dict.fromkeys([
        "total", "tp", "tn", "fp", "fn", "numericCorrect", "numericWrong",
        "missing", "expectedBlank", "unexpectedAmount", "both", "review",
        "errorsWithoutReview"
    ], 0))
    for key, ref in expected.items():
        row = actual[key]
        if type(row["needsReview"]) is not bool:
            raise ValueError("Expected boolean review flag")
        match = ref["priority"] == row["priority"]
        correct = match and ref["cents"] == row["cents"]
        counts["total"] += 1
        counts[("t" if match else "f") + ("p" if row["priority"] == 1 else "n")] += 1
        if ref["cents"] is None:
            counts["expectedBlank" if row["cents"] is None else "unexpectedAmount"] += 1
        elif row["cents"] is None:
            counts["missing"] += 1
        else:
            counts["numericCorrect" if ref["cents"] == row["cents"] else "numericWrong"] += 1
        counts["both"] += correct
        counts["review"] += row["needsReview"]
        counts["errorsWithoutReview"] += not correct and not row["needsReview"]
    return dict(counts)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("gold", type=Path)
    parser.add_argument("observed", type=Path)
    args = parser.parse_args()
    print(json.dumps(compare(json.loads(args.gold.read_text(encoding="utf-8")),
                             json.loads(args.observed.read_text(encoding="utf-8"))), indent=2))
