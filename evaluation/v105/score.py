"""Paired literal scoring. Never infer a correct output from consensus."""
import unicodedata


def literal(s):
    return unicodedata.normalize("NFC", s.strip())


def compare(refs, baseline, candidate):
    if not refs or len({r["id"] for r in refs}) != len(refs):
        raise ValueError("missing or duplicated reference")
    if set(baseline) != {"chromium", "webkit"} or baseline.keys() != candidate.keys():
        raise ValueError("missing engine")
    report = {}
    for engine, rows in candidate.items():
        counts = report[engine] = {}
        for ref, old, new in zip(refs, baseline[engine], rows, strict=True):
            if old["id"] != ref["id"] or new["id"] != ref["id"]:
                raise ValueError("unpaired field")
            if old["raw"] or old["wideRaw"] or old["conflict"]:
                raise ValueError("unexpected baseline")
            for name in ("texts", "widened"):
                size = 3 if name == "texts" or any(old["texts"]) else 0
                if old[name] != new[name] or len(new[name]) != size:
                    raise ValueError("previous readings changed")
            key = ref.get("group", "legacy") + "_" + ref["kind"]
            target = literal(ref["target"])
            prior = list(map(literal, new["texts"]))
            current = prior + [literal(new["raw"])]
            wider = list(map(literal, new["widened"])) + [literal(new["wideRaw"])]
            metrics = {"fields": 1}
            if target:
                metrics.update(first=target == prior[0], before=target in prior, after=target in current,
                               wider=target in wider, warning=new["conflict"],
                               exact_with_error=target in current and bool(set(current) - {"", target}),
                               added_wrong=bool(current[-1]) and current[-1] != target)
            else:
                metrics.update(nonempty=any(current + wider))
            group = counts.setdefault(key, {})
            for name, value in metrics.items():
                group[name] = group.get(name, 0) + int(value)
    return report
