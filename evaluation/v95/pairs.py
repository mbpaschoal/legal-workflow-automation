"""Compare matched synthetic pages. Only aggregate counts and synthetic IDs leave the runner."""
import json
import re
import sys
from collections import Counter
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "v94"))
from score import fields, score

TRIGGER = re.compile(r"R[ \t]*\$[ \t]*\d{1,3}(?:,\d{3}){1,3},\d{2}(?!\d)", re.I)


def resized(a, b):
    w, h, w0, h0 = a["dimensions"]
    x, y, w1, h1 = b["dimensions"]
    assert (w, h) == (x, y) == (w0, h0)
    changed = (w1, h1) != (w, h)
    assert changed == (min(w, h) >= 1600 and bool(TRIGGER.search(a["first"])))
    if changed:
        assert (w1, h1) == (int(w*.6), int(h*.6))
    else:
        assert a["second"] == b["second"]
    return changed


def paired(gold, baseline, candidate, scale):
    assert len(gold) in ((24,36) if scale else (24,))
    assert [r["first"] for r in baseline] == [r["first"] for r in candidate]
    arms = [score(gold, rows) for rows in (baseline, candidate)]
    groups = {}
    dimensions = Counter()
    gains, losses, unsafe = [], [], []
    for g,a,b in zip(gold, baseline, candidate, strict=True):
        active = scale and resized(a, b)
        if scale:
            dimensions["x".join(map(str,b["dimensions"]))] += 1
        group = ("valid" if g["money"] else "invalid" if g["group"]=="invalid" else "empty")
        counts = groups.setdefault(group, Counter())
        counts["pages"] += 1
        counts["scaled"] += int(active)
        values = [fields(r["second"]) for r in (a,b)]
        if not g["money"]:
            for mode,v in zip(("before","after"),values):
                counts[mode+"_false"] += bool(v)
            if values[1]:
                unsafe.append(g["file"])
            continue
        expected = [int(g["money"].replace(".","").replace(",",""))]
        old, new = [v==expected for v in values]
        for mode,ok,v in zip(("before","after"),(old,new),values):
            counts[mode+"_correct"] += ok
            counts[mode+"_wrong"] += bool(v) and not ok
            counts[mode+"_missing"] += not v
            if active:
                counts[mode+"_scaled_correct"] += ok
        if old != new:
            (gains if new else losses).append(g["file"])
    return dict(before=arms[0], after=arms[1], groups=groups, gains=gains, losses=losses,
                unexpected_values=unsafe, raster_dimensions=dimensions)


if __name__ == "__main__":
    gold, before, after, mode = sys.argv[1:]
    assert mode in ("scale","shadow")
    runs = [[json.loads(line) for line in Path(p).read_text().splitlines()] for p in (before,after)]
    print(json.dumps(paired(json.loads(Path(gold).read_text()), *runs, mode=="scale"), indent=2))
