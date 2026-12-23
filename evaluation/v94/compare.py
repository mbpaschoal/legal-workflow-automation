"""Summarize two paired synthetic runs. Never select a pass by its gold value."""
from pathlib import Path
from collections import defaultdict
import json
import re
import sys

from score import fields, reference, score


def compare(source, old, new):
    labels = reference(source)
    runs = [[json.loads(line) for line in Path(p).read_text().splitlines()] for p in (old, new)]
    result = {name:score(labels, run) for name, run in zip(("before", "after"), runs)}
    groups = defaultdict(lambda: dict(expected=0, before=0, after=0, gains=0, losses=0, controls=0))
    triggered = []
    for g, a, b in zip(labels, *runs, strict=True):
        assert a["first"] == b["first"]
        # All v94 fixture pages render with both sides >= 1600 px.
        if re.search(r"R[ \t]*\$[ \t]*\d{1,3}(?:,\d{3}){1,3},\d{2}(?!\d)", b["first"], re.I):
            triggered.append(g["file"])
        group = groups[g.get("group", "v93")]
        if not g["money"]:
            group["controls"] += 1
            continue
        target = int(g["money"].replace(".", "").replace(",", ""))
        before, after = [fields(row["second"]) == [target] for row in (a,b)]
        group["expected"] += 1
        group["before"] += before
        group["after"] += after
        group["gains"] += after and not before
        group["losses"] += before and not after
    return dict(**result, second_by_group=groups, malformed_first=triggered)


if __name__ == "__main__":
    print(json.dumps(compare(*sys.argv[1:]), indent=2, ensure_ascii=False))
