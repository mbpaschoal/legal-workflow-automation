"""Paired, ordered crop observations. Emit only aggregate coverage counts."""
import json
import re
import sys
import unicodedata
from pathlib import Path


def normalize(value):
    return " ".join(unicodedata.normalize("NFC", value).casefold().split())


def matches(target, texts):
    value = normalize(target)
    if not value:
        raise ValueError("empty target")
    start = r"(?<!\w)" if value[0].isalnum() else ""
    end = r"(?!\w)" if value[-1].isalnum() else ""
    return any(re.search(start + re.escape(value) + end, normalize(s)) for s in texts)


def compare(refs, before, after):
    seen, groups = set(), {}
    if not refs:
        raise ValueError("empty sample")
    for ref, old, new in zip(refs, before, after, strict=True):
        kind, page = ref["kind"], ref["id"]
        if kind not in ("date", "punctuation", "spelling", "synthetic", "blank"):
            raise ValueError("unknown group")
        key = (page, normalize(ref["target"]))
        if key in seen or any((row["id"], row["kind"]) != (page, kind) for row in (old, new)):
            raise ValueError("duplicate or mismatched target")
        seen.add(key)
        base, same = old["texts"], new["texts"]
        wide = new.get("wide", {}).get("texts", ["", "", ""])
        if any(len(x) != 3 or not all(isinstance(s, str) for s in x) for x in (base, same, wide)):
            raise ValueError("missing readings")
        if base[2] or base[:2] != same[:2] or ("wide" in new) != any(t.strip() for t in same):
            raise ValueError("baseline drift or incomplete widening")
        if kind == "blank":
            counts = groups.setdefault(kind, dict(n=0, before_text=0, after_text=0))
            counts["n"] += 1
            counts["before_text"] += any(base)
            counts["after_text"] += any(same + wide)
            continue
        counts = groups.setdefault(kind, dict(n=0, before=0, same_box=0, wide_only=0,
                                               assisted=0, lost_if_replaced=0, alerts=0))
        a, b, c = (matches(ref["target"], texts) for texts in (base, same, wide))
        counts["n"] += 1
        counts["before"] += a
        counts["same_box"] += b
        counts["wide_only"] += c
        counts["assisted"] += b or c
        counts["lost_if_replaced"] += b and not c
        counts["alerts"] += bool(new["alert"])
    return groups


if __name__ == "__main__":
    refs, before, after = map(Path, sys.argv[1:])
    runs = [[json.loads(s) for s in f.read_text().splitlines()] for f in (before, after)]
    print(json.dumps(compare(json.loads(refs.read_text()), *runs), indent=2))
