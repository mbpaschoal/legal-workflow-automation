"""Exact recognition for preselected, isolated numeric fields only."""
import re
import unicodedata
from collections import Counter


def classify(expected: str, reading: str) -> str:
    expected, reading = [unicodedata.normalize("NFC", x.strip()) for x in (expected, reading)]
    if not expected:
        return "extra" if reading else "blank"
    if not reading:
        return "missing"
    if expected == reading:
        return "exact"
    # Do not split the punctuation inside one amount or date.
    tokens = re.findall(r"\d+(?:[.,/-]\d+)*", reading)
    return "extra" if len(tokens) > 1 else "wrong"


def summarize(refs, rows):
    if not refs or len({r["id"] for r in refs}) != len(refs):
        raise ValueError("invalid references")
    totals = {}
    for ref, row in zip(refs, rows, strict=True):
        if row["id"] != ref["id"]:
            raise ValueError("unpaired observations")
        texts = row["texts"]
        if len(texts) != 3 or any(not isinstance(s, str) for s in texts):
            raise ValueError("invalid OCR output")
        widened = row["widened"]
        if len(widened) != (3 if any(s.strip() for s in texts) else 0) or any(
                not isinstance(s, str) for s in widened):
            raise ValueError("incomplete second crop")
        group = totals.setdefault(ref["kind"], Counter())
        results = [classify(ref["target"], s) for s in texts]
        group["n"] += 1
        group["first_" + results[0]] += 1
        if ref["target"].strip():
            wide = [classify(ref["target"], s) for s in widened]
            group["either_box"] += "exact" in results + wide
            group["wide_exact"] += "exact" in wide
            group["any_exact"] += "exact" in results
            group["conflicting"] += len({s.strip() for s in texts if s.strip()}) > 1
            group["exact_with_error"] += "exact" in results and any(r in ("wrong", "extra") for r in results)
        else:
            group["any_noise"] += "extra" in results
    return totals
