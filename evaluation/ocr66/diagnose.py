"""Exploratory checks added after the first run. Keep separate from score.py."""
import json
import re
import sys
from collections import Counter
from pathlib import Path
from score import MODES, ROOT, normalize

CUES = ["não", "indeferiu", "rejeitou", "nenhum", "incabível", "sem", "afastou", "negou", "inexiste"]
PATTERNS = {
    "date": r"(?<!\S)\d{2}/\d{2}/\d{4}(?!\S)",
    "amount": r"(?<!\S)r\$ \d{1,3}(?:\.\d{3})+,\d{2}(?!\S)",
}


def classify(row, text, key):
    candidates = re.findall(PATTERNS[key], normalize(text))
    if not candidates:
        return "missing"
    if len(candidates) > 1:
        return "multiple"
    return "exact" if candidates[0] == normalize(row[key]) else "different"


def analyze(data):
    rows = json.loads((ROOT / "gold.json").read_text())
    for mode in MODES:
        counts = Counter()
        for row in rows:
            name = f"{row['id']}-{mode}.pdf"
            text = data[name]
            words = normalize(text).split()
            if row["negative"]:
                cue = CUES[int(row["id"])-1]
                assert cue in normalize(row["phrase"]).split()
                counts["cue"] += cue in words
            else:
                counts["unexpected"] += bool(set(CUES).intersection(words))
            for key in PATTERNS:
                result = classify(row, text, key)
                counts[key+"_"+result] += 1
                if result == "different":
                    print(name, key, row[key], re.findall(PATTERNS[key], normalize(text)))
        print(mode, dict(counts))


if __name__ == "__main__":
    analyze(json.loads(Path(sys.argv[1]).read_text())["results"])
