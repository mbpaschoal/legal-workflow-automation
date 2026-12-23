"""Score one monetary field per synthetic page. Do not repair OCR digits."""
import json
import math
import re
import sys
from collections import Counter
from pathlib import Path

# Accept either grouped or ungrouped thousands. A sign is significant.
VALUE = re.compile(
    r"(?<!\w)([+−-]?)\s*R[ \t]*\$[ \t]*([+−-]?)[ \t]*"
    r"(\d{1,3}(?:\.\d{3})+|\d+),(\d{2})(?!\w|[.,]\d)"
)


def fields(text):
    values = []
    for outer, inner, whole, fraction in VALUE.findall(text):
        if outer and inner:
            continue
        cents = int(whole.replace(".", "")) * 100 + int(fraction)
        values.append(-cents if (outer or inner) in ("-", "−") else cents)
    return values


def score(gold, observations):
    assert len(gold) == len(observations) > 0
    assert len({g["file"] for g in gold}) == len(gold)
    counts = {"first": Counter(), "second": Counter()}
    for g, row in zip(gold, observations, strict=True):
        assert row["file"] == g["file"] and row["pages"] == g.get("pages", 1)
        for key, totals in counts.items():
            text = row[key]
            seen = fields(text)
            if g["money"] is None:
                totals["controls"] += 1
                totals["false_positives"] += int(bool(seen))
            else:
                target = int(g["money"].replace(".", "").replace(",", ""))
                totals["expected"] += 1
                totals["correct"] += int(seen == [target])
                totals["wrong_or_extra"] += int(bool(seen) and seen != [target])
                totals["missing_or_invalid"] += int(not seen)
                totals["literal"] += int("R$ "+g["money"] in text)
            totals["date"] += int(g["date"] in text)
            totals["negation"] += int(bool(text.strip()) and
                                     bool(re.search(r"\bnão\b", text, re.I)) == g["negative"])
    return {"pages": len(gold), "p95_ms": sorted(row["ms"] for row in observations)[math.ceil(.95*len(gold))-1],
            **counts}


def reference(suite):
    if suite in ("skew", "scan", "footer"):
        rows = []
        for name in ("gold", "holdout", "reserve"):
            src = Path(__file__).resolve().parents[1]/"v93"/(name+".json")
            rows.extend(dict(g, file=f"{name}/{i}-{suite}.pdf") for i,g in enumerate(json.loads(src.read_text())))
        return rows
    return json.loads(Path(suite).read_text())


if __name__ == "__main__":
    gold = reference(sys.argv[1])
    runs = [[json.loads(line) for line in Path(file).read_text().splitlines()] for file in sys.argv[2:]]
    assert len(runs) == 2
    assert [r["first"] for r in runs[0]] == [r["first"] for r in runs[1]]
    print(json.dumps(dict(zip(("before","after"), [score(gold, run) for run in runs])), indent=2))
