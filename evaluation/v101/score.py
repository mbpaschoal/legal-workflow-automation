"""Compare literal target coverage in private page observations. Output counts only."""
import json
import re
from pathlib import Path
import sys
import unicodedata


def normalize(value):
    return " ".join(unicodedata.normalize("NFC", value).casefold().split())


def matches(target, text):
    left = r"(?<!\d)" if target[0].isdigit() else ""
    right = r"(?!\d)" if target[-1].isdigit() else ""
    return bool(re.search(left + re.escape(target) + right, normalize(text)))


def index(rows):
    result = {}
    for row in rows:
        key = (row["file"], row["pages"])
        if key in result or not isinstance(key[1], int) or key[1] < 1:
            raise ValueError("invalid or repeated page")
        result[key] = row
    return result


def compare(gold, baseline, candidate):
    before, after = index(baseline), index(candidate)
    totals, groups, files, digests = {}, {}, {}, {}
    if not gold:
        raise ValueError("no references")
    for ref in gold:
        key = (ref["file"], ref["page"])
        group = ref["group"]
        if group not in ("development", "holdout", "manual"):
            raise ValueError("unknown group")
        if groups.setdefault(key[0], group) != group:
            raise ValueError("document overlap")
        digest = ref["sha256"]
        if (not re.fullmatch("[0-9a-f]{64}", digest) or files.setdefault(digest, key[0]) != key[0]
                or digests.setdefault(key[0], digest) != digest):
            raise ValueError("duplicate document")
        row = after.pop(key, None)
        if not row or not all(normalize(row[k]) for k in ("first", "second", "smooth")):
            raise ValueError("missing page or reading")
        paired = group != "manual"
        if paired:
            previous = before.pop(key, None)
            if not previous or any(row[k] != previous[k] for k in ("first", "second")):
                raise ValueError("missing or changed original readings")
        counts = totals.setdefault(group, dict(pages=0, targets=0, first=0, second=0,
                                              smooth=0, pair=0, any_reading=0, additional=0))
        counts["pages"] += 1
        targets = list(map(normalize, ref["targets"]))
        if not targets or not all(targets) or len(set(targets)) != len(targets):
            raise ValueError("invalid targets")
        for target in targets:
            hits = {k for k in ("first", "second", "smooth") if matches(target, row[k])}
            counts["targets"] += 1
            for k in hits:
                counts[k] += 1
            counts["pair"] += bool(hits - {"smooth"})
            counts["any_reading"] += bool(hits)
            counts["additional"] += hits == {"smooth"}
    if before or after:
        raise ValueError("unmatched observations")
    return totals


if __name__ == "__main__":
    ref, old, new = map(Path, sys.argv[1:])
    runs = [[json.loads(line) for line in p.read_text().splitlines()] for p in (old, new)]
    print(json.dumps(compare(json.loads(ref.read_text()), *runs), indent=2))
