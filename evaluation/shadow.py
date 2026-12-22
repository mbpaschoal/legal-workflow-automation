"""Compare an optional local second reader with rules on synthetic cases only."""
import json
from pathlib import Path
from collections import Counter
import sys

root = Path(__file__).resolve().parent

def load(file):
    return json.loads((root / file).read_text(encoding="utf8"))

if sys.argv[1:] == ["input"]:
    for doc in load("documents.json"):
        text = "\n".join(line for page in doc["pages"] for line in page)
        print(json.dumps({"id":doc["id"],"text":text},ensure_ascii=False))
else:
    model = {row["id"]:row["answer"] for row in map(json.loads,sys.stdin)}
    rules = {Path(row["source"]["name"]).stem:row["priority"] for row in load("observed.json")["rows"]}
    gold = {row["id"]:row["priority"] for row in load("gold.json")}
    if not model.keys() == rules.keys() == gold.keys():
        raise ValueError("Missing or unexpected cases")
    results = Counter()
    for key, expected in gold.items():
        answer = {"SIM":1,"NAO":2,"NÃO":2}.get(model[key])
        results["abstained" if not answer else "correct" if answer == expected else "wrong"] += 1
        # A discrepancy can request additional review, never downgrade a rule alert.
        results["agreement" if answer == rules[key] else "extra_check"] += 1
    print(dict(results))
