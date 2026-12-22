"""Paired, predeclared exact-line measurements. No automatic arbitration."""
import unicodedata
import hashlib
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent
sys.path.insert(0, str(ROOT.parent/"ocr66"))
from score import MODES, fields


def compare(run):
    suite = run["suite"]
    assert suite in ("known", "blind")
    directory = ROOT if suite == "blind" else ROOT.parent/"ocr66"
    gold = (directory/"gold.json").read_bytes()
    manifest = json.loads((directory/"manifest.json").read_text())
    assert hashlib.sha256(gold).hexdigest() == manifest["gold"]
    rows = json.loads(gold)
    data = run["results"]
    assert len(rows) == 12 and sum(r["negative"] for r in rows) == 9
    assert set(data) == set(manifest["files"]) == {f"{r['id']}-{m}.pdf" for r in rows for m in MODES}
    if suite == "known":
        archive = json.loads((directory/"observed.json").read_text())["results"]
        assert archive == {k:v["first"] for k,v in data.items()}
    report = {}
    for mode in (*MODES, "degraded"):
        totals = [0]*15
        for row in rows:
            for variant in (MODES[1:] if mode=="degraded" else [mode]):
                sample = data[f"{row['id']}-{variant}.pdf"]
                both = [fields(row,sample[k]) for k in ("first", "second")]
                a, b = map(all, both)
                different = unicodedata.normalize("NFC", sample["first"]) != unicodedata.normalize("NFC", sample["second"])
                assert sample["state"] == ("different" if different else "same" if sample["first"] else "empty")
                flags = []
                for phrase,date,amount in both:
                    flags.extend([phrase and row["negative"],phrase and not row["negative"],date,amount,
                                  phrase and date and amount])
                flags.extend([not a and b, a and not b, different, not different and not a, not a and not b])
                totals = [x+y for x,y in zip(totals,flags)]
        report[mode] = totals
    return report


if __name__ == "__main__":
    for path in sys.argv[1:]:
        run = json.loads(Path(path).read_text())
        print(run["suite"], "neg pos date value joint ×2 | gained lost alerts silent-errors both-wrong")
        for mode, counts in compare(run).items():
            print(mode, *counts)
