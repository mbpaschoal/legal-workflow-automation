"""Add paired negation and clause checks to the v9.6 page evaluator."""
import json
from pathlib import Path
import re
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "v96"))
from compare import compare


def clause(text):
    return " ".join(text.casefold().split()).rstrip(".,;:")


def paired(gold, old, new):
    result = compare(gold, old, new)
    for g, a, b in zip(gold, old, new, strict=True):
        states = [bool(re.search(r"\bnão\b", row["second"], re.I)) == g["negative"] for row in (a, b)]
        if states[0] != states[1]:
            result.setdefault("negation_gain" if states[1] else "negation_loss", []).append(g["file"])
        if "statement" in g:
            for arm, row in (("before", a), ("after", b)):
                lines = [clause(s) for s in row["second"].splitlines()]
                if lines.count(clause(g["statement"])) != 1:
                    result.setdefault(arm + "_clause_misses", []).append(g["file"])
    return result


if __name__ == "__main__":
    ref, before, after = map(Path, sys.argv[1:])
    runs = [[json.loads(line) for line in path.read_text().splitlines()] for path in (before, after)]
    print(json.dumps(paired(json.loads(ref.read_text()), *runs), indent=2))
