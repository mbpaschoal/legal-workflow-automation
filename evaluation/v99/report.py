"""Report changes in exact fields and complete clauses for paired OCR runs."""

from pathlib import Path
import sys

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "v98"))
from paired import paired
from score import fields


def report(gold, old, new):
    if not gold or len(gold) != len(old) or len(gold) != len(new):
        raise ValueError("incomplete sample")
    if len({row["file"] for row in gold}) != len(gold):
        raise ValueError("duplicate reference file")
    for reference, before, after in zip(gold, old, new, strict=True):
        key = (reference["file"], reference.get("pages", 1))
        for observation in (before, after):
            if (observation["file"], observation["pages"]) != key:
                raise ValueError("observations must follow reference file and page order")
            if any(not isinstance(observation[pass_name], str) or not observation[pass_name].strip()
                   for pass_name in ("first", "second")):
                raise ValueError("missing OCR output")

    result = paired(gold, old, new)
    for arm in ("before", "after"):
        del result[arm]["p95_ms"]

    clause_files = [row["file"] for row in gold if "statement" in row]
    before_misses = set(result.get("before_clause_misses", ()))
    after_misses = set(result.get("after_clause_misses", ()))
    recovered = before_misses - after_misses
    lost = after_misses - before_misses
    result.update(
        clause_gain=[file for file in clause_files if file in recovered],
        clause_loss=[file for file in clause_files if file in lost],
        clauses_expected=len(clause_files),
        before_clauses=len(clause_files) - len(before_misses),
        after_clauses=len(clause_files) - len(after_misses),
    )
    for ref, before, after in zip(gold, old, new, strict=True):
        expected = fields("R$ " + ref["money"]) if ref["money"] else []
        previous = fields(before["second"])
        current = fields(after["second"])
        if current and current != expected and current != previous:
            result.setdefault("new_wrong_amount", []).append(ref["file"])
    return result


def regressions(result):
    """Reject per-page losses even when a different page compensates."""
    losses = {k: result[k] for k in ("date_loss", "amount_loss", "negation_loss", "clause_loss", "new_wrong_amount")
              if result.get(k)}
    for k in ("wrong_or_extra", "false_positives"):
        delta = result["after"]["second"][k] - result["before"]["second"][k]
        if delta > 0:
            losses[k] = delta
    return losses


if __name__ == "__main__":
    import json

    reference, previous, current = map(Path, sys.argv[1:])
    records = [[json.loads(line) for line in path.read_text().splitlines()]
               for path in (previous, current)]
    result = report(json.loads(reference.read_text()), *records)
    print(json.dumps(result, indent=2))
    if regressions(result):
        raise SystemExit("Review the per-page OCR regressions before publication.")
