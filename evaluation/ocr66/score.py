"""Strict whole-line preservation, including labels, accents and currency."""
import json
import sys
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent
MODES = ("clean", "low", "shadow", "skew", "stamp", "mixed")


def normalize(line):
    return " ".join(unicodedata.normalize("NFC", line).casefold().split())


def fields(row, text):
    lines = [normalize(line) for line in text.splitlines()]
    expected = [row["phrase"], "Data " + row["date"], "Valor " + row["amount"]]
    return tuple(lines.count(normalize(s)) == 1 for s in expected)


def score(data):
    rows = json.loads((ROOT / "gold.json").read_text())
    assert len(rows) == 12 and sum(r["negative"] for r in rows) == 9
    assert set(data) == {f"{r['id']}-{m}.pdf" for r in rows for m in MODES}
    print("mode negative/9 positive/3 date/12 amount/12 joint/12 blank/12")
    for mode in MODES:
        counts = [0]*6
        for row in rows:
            text = data[f"{row['id']}-{mode}.pdf"]
            phrase, date, amount = fields(row, text)
            counts[0 if row["negative"] else 1] += phrase
            counts[2] += date
            counts[3] += amount
            counts[4] += phrase and date and amount
            counts[5] += not text.strip()
        print(mode, *counts)


if __name__ == "__main__":
    score(json.loads(Path(sys.argv[1]).read_text())["results"])
