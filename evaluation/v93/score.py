"""Aggregate run.cjs results without mixing versions or treating missing OCR as a hit."""
import json
from pathlib import Path
import sys


def score(paths):
    groups = {}
    for filename in paths:
        result = json.loads(Path(filename).read_text())
        assert result["blank"] and result["modelFailure"]
        for mode, rows in result["stats"].items():
            assert rows and mode in ("native", "scan", "footer", "skew")
            group = groups.setdefault(mode, {"pages": 0})
            for row in rows:
                group["pages"] += 1
                for key, value in row.items():
                    group[key] = group.get(key, 0) + int(value)
    for key, group in groups.items():
        if key == "native":
            continue
        # CER is only meaningful for the pages actually read.
        if group.get("chars"):
            for column in ("edits", "secondEdits"):
                if column in group:
                    group[column + "Pct"] = round(100 * group[column] / group["chars"], 3)
    return groups


if __name__ == "__main__":
    if not sys.argv[1:]:
        raise SystemExit("Pass one or more run.cjs output paths from the same version")
    print(json.dumps(score(sys.argv[1:]), indent=2))
