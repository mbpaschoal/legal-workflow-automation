"""Paired exact-field scores for one synthetic monetary field and date per page."""
import json
import re
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "v94"))
from score import score, fields


def exact_date(text, date):
    return re.findall(r"(?<!\d)\d{2}/\d{2}/\d{4}(?!\d)", text) == [date]


def compare(gold, old, new):
    if not len(gold) == len(old) == len(new) or not gold:
        raise ValueError("incomplete sample")
    result = {}
    for g, a, b in zip(gold, old, new, strict=True):
        if a["first"] != b["first"] or not a["first"] or not a["second"] or not b["second"]:
            raise ValueError("missing output or changed first reading")
        expected = fields("R$ " + g["money"]) if g["money"] else []
        if g["money"] and len(expected) != 1:
            raise ValueError("bad reference")
        for key, check in (
            ("amount", lambda t: fields(t) == expected),
            ("date", lambda t: exact_date(t, g["date"])),
        ):
            pair = tuple(check(r["second"]) for r in (a,b))
            if pair[0] != pair[1]:
                result.setdefault(key + ("_gain" if pair[1] else "_loss"), []).append(g["file"])
            if not pair[1]:
                result.setdefault(key + "_unresolved", []).append(g["file"])
    for name, rows in (("before", old), ("after", new)):
        result[name] = score(gold, rows)
        for key in ("first", "second"):
            result[name][key]["date"] = sum(exact_date(row[key], g["date"]) for row, g in zip(rows, gold, strict=True))
    return result


if __name__ == "__main__":
    ref, before, after = map(Path, sys.argv[1:])
    runs = [[json.loads(line) for line in path.read_text().splitlines()] for path in (before, after)]
    print(json.dumps(compare(json.loads(ref.read_text()), *runs), indent=2))
