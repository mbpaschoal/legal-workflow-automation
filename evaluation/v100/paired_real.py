"""Compare private page-one observations. Only aggregate counts leave this module."""
import json
from pathlib import Path
import re
import sys

FIELDS = dict(m="amount", d="date", i="identifier", p="phrase")
GROUPS = ("development", "source", "year", "fresh")


def hit(expected, text):
    def normalize(s):
        return " ".join(s.casefold().split())
    value = normalize(expected)
    if not value:
        raise ValueError("blank target")
    pattern = re.escape(value).replace(r"r\$\ ", r"r\$\s*")
    if value[0].isdigit() or value.startswith("r$"):
        pattern = r"(?<!\d)" + pattern
    if value[-1].isdigit():
        pattern += r"(?!\d)"
    return bool(re.search(pattern, normalize(text)))


def compare(reference, old, new):
    if not reference or len({g["sha256"] for g in reference}) != len(reference):
        raise ValueError("missing or duplicate PDF")
    if len({g["file"] for g in reference}) != len(reference):
        raise ValueError("duplicate name")
    result = {}
    for gold, before, after in zip(reference, old, new, strict=True):
        if gold["group"] not in GROUPS or not gold["fields"]:
            raise ValueError("unknown group or empty reference")
        for row in (before, after):
            if row["file"] != gold["file"] or row["pages"] != 1:
                raise ValueError("wrong page or order")
            if row["state"] in ("notOffered", "missing"):
                if row["first"] or row["second"]:
                    raise ValueError("unexpected transcript")
            elif row["state"] not in ("same", "different") or not row["first"] or not row["second"]:
                raise ValueError("incomplete reading")
        available = before["state"] != "notOffered"
        if after["state"] in ("missing", "notOffered") or (before["first"] and before["first"] != after["first"]):
            raise ValueError("lost access or first reading changed")
        stats = result.setdefault(gold["group"], dict(pages=0, already_available=0,
                                                      newly_available=0, blank_before=0, fields={}))
        stats["pages"] += 1
        stats["blank_before"] += before["state"] == "missing"
        stats["already_available" if available else "newly_available"] += 1
        for key, value in gold["fields"].items():
            metric = stats["fields"].setdefault(FIELDS[key], dict(paired=0, before=0, after=0,
                                                                  gains=0, losses=0, unlocked=0,
                                                                  unlocked_hits=0))
            current = hit(value, after["second"])
            if available:
                previous = hit(value, before["second"])
                metric["paired"] += 1
                metric["before"] += previous
                metric["after"] += current
                metric["gains"] += current and not previous
                metric["losses"] += previous and not current
            else:
                metric["unlocked"] += 1
                metric["unlocked_hits"] += current
    return result


if __name__ == "__main__":
    ref, *arms = map(Path, sys.argv[1:])
    runs = [[json.loads(line) for line in path.read_text().splitlines()] for path in arms]
    scores = compare(json.loads(ref.read_text()), *runs)
    print(json.dumps(scores, indent=2))
    if any(m["losses"] for s in scores.values() for m in s["fields"].values()):
        raise SystemExit("Review individual losses before publishing.")
