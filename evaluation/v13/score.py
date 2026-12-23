"""Summarize paired field transcriptions without retaining individual readings."""

from collections import Counter
from unicodedata import normalize


ENGINES = {"chromium", "webkit"}
CHANNELS = ("standard", "contrast", "scale", "native")


def channels(phase):
    if len(phase["texts"]) != 3:
        raise ValueError("missing OCR channel")
    return [normalize("NFC", text.strip()) for text in (*phase["texts"], phase["raw"])]


def field_counts(target, phase):
    readings = channels(phase)
    filled = {reading for reading in readings if reading}
    abstention = phase["abstention"]
    warned = phase["conflict"] or abstention is not None
    metrics = {
        "fields_read": 1,
        "attributed": phase["attributed"],
        "legacy_disagreement": phase["conflict"],
        "abstained": abstention is not None,
        "warned": warned,
    }
    if abstention:
        metrics[f"abstention_{abstention}"] = 1

    if target:
        exact = target in filled
        wrong = bool(filled - {target})
        metrics.update(
            exact=exact,
            wrong=wrong,
            exact_with_wrong=exact and wrong,
            wrong_without_warning=wrong and not warned,
            omission=not filled,
            exact_missing=not exact,
        )
        metrics.update({f"exact_{name}": target == reading for name, reading in zip(CHANNELS, readings)})
    else:
        metrics.update(
            false_fill=bool(filled),
            false_fill_without_warning=bool(filled) and not warned,
        )
    return {name: int(value) for name, value in metrics.items()}


def add_pair(group, name, target, before, after):
    if (before is None) != (after is None):
        raise ValueError("paired phase availability changed")
    if before is None:
        return
    if any(before[key] != after[key] for key in ("texts", "raw", "conflict", "attributed")):
        raise ValueError("OCR readings or prior behavior changed")
    if before["abstention"] is not None or after["abstention"] is None:
        raise ValueError("unexpected availability of the explicit abstention")
    pair = group.setdefault(name, {"before": Counter(), "after": Counter()})
    pair["before"].update(field_counts(target, before))
    pair["after"].update(field_counts(target, after))


def compare(refs, baseline, candidate):
    """Aggregate by engine, frozen group, field kind, crop phase and build."""
    if not refs or len({ref["id"] for ref in refs}) != len(refs):
        raise ValueError("missing or duplicated reference")
    if set(baseline) != ENGINES or set(candidate) != ENGINES:
        raise ValueError("missing engine")

    report = {}
    for engine in sorted(ENGINES):
        engine_report = report[engine] = {}
        for ref, before, after in zip(refs, baseline[engine], candidate[engine], strict=True):
            if before["id"] != ref["id"] or after["id"] != ref["id"]:
                raise ValueError("unpaired controls")
            batch = engine_report.setdefault(ref["group"], {})
            group = batch.setdefault(ref["kind"], {"fields": 0})
            group["fields"] += 1
            target = normalize("NFC", ref["target"].strip())
            for phase in ("initial", "wide"):
                add_pair(group, phase, target, before[phase], after[phase])
    return report
