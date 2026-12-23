"""Score page and crop observations without emitting text or file identifiers."""
import json
from pathlib import Path
import re
import sys
import unicodedata


def normalized(s):
    return " ".join(unicodedata.normalize("NFC", s).casefold().split())


def hit(target, text):
    value = normalized(target)
    if not value:
        raise ValueError("missing target")
    return bool(re.search(r"(?<!\d)" + re.escape(value) + r"(?!\d)", normalized(text)))


def index(rows):
    result = {}
    for row in rows:
        key = (row["file"], row["pages"])
        if key in result or key[1] < 1:
            raise ValueError("duplicate or invalid page")
        result[key] = row
    return result


def compare(refs, baseline, candidate):
    old, new = index(baseline), index(candidate)
    groups, digests, files, seen, result = {}, {}, {}, set(), {}
    if not refs or old.keys() != new.keys():
        raise ValueError("incomplete paired sample")
    for ref in refs:
        name, page, target = ref["file"], ref["page"], ref["target"]
        group, digest = ref["group"], ref["sha256"]
        if (not re.fullmatch("[a-f0-9]{64}", digest) or
                digests.setdefault(digest, name) != name or files.setdefault(name, digest) != digest or
                groups.setdefault(name, group) != group):
            raise ValueError("reused document")
        key = (name, page)
        before, after = old[key], new[key]
        if any(before[k] != after[k] for k in ("first", "second", "smooth")):
            raise ValueError("original readings changed")
        item = (key, normalized(target))
        crops = [c for c in after["crops"] if c["target"] == target]
        if item in seen or len(crops) != 1:
            raise ValueError("missing or duplicate region")
        seen.add(item)
        crop = crops[0]
        texts = [crop["text"], crop["contrast"]]
        if ref["kind"] == "blank":
            count = result.setdefault(group, dict(controls=0, date_like=0))
            count["controls"] += 1
            count["date_like"] += any(re.search(r"\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}", s) for s in texts)
            continue
        count = result.setdefault(group, dict(targets=0, page=0, crop=0, combined=0, gain=0, crop_only_misses=0))
        a = any(hit(target, before[k]) for k in ("first", "second", "smooth"))
        b = any(hit(target, text) for text in texts)
        count["targets"] += 1
        count["page"] += a
        count["crop"] += b
        count["combined"] += a or b
        count["gain"] += b and not a
        count["crop_only_misses"] += a and not b
    if sum(len(row["crops"]) for row in new.values()) != len(seen) or set(new) != {item[0] for item in seen}:
        raise ValueError("unmatched page or crop")
    return result


if __name__ == "__main__":
    ref, base, candidate = map(Path, sys.argv[1:])
    runs = [[json.loads(line) for line in p.read_text().splitlines()] for p in (base, candidate)]
    print(json.dumps(compare(json.loads(ref.read_text()), *runs), indent=2))
