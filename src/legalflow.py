"""Deterministic triage of pre-labelled synthetic evidence."""

import argparse
import json
import sqlite3
from contextlib import closing
from pathlib import Path


EXAMPLE = Path(__file__).resolve().parents[1] / "examples" / "cases.json"
QUEUE = """
    SELECT id, priority, reason, cents FROM cases
    WHERE priority IS NOT NULL
    ORDER BY priority, id
"""


def classify(case):
    if type(case.get("id")) is not int or case["id"] <= 0:
        raise ValueError("Expected a positive case ID")
    evidence = case.get("evidence")
    if not isinstance(evidence, list) or not evidence:
        raise ValueError("Missing evidence")

    urgent = False
    amounts = set()
    for fact in evidence:
        if not isinstance(fact, dict):
            raise ValueError("Invalid evidence")
        page, quote = fact.get("page"), fact.get("quote")
        if type(page) is not int or page < 1 or not isinstance(quote, str) or not quote.strip():
            raise ValueError("Expected a page and a quote")
        kind = fact.get("kind")
        if kind == "request":
            urgent = True
        elif kind == "amount":
            cents = fact.get("cents")
            if type(cents) is not int or not 0 <= cents <= 2**63 - 1:
                raise ValueError("Invalid amount in cents")
            amounts.add(cents)
        elif kind not in ("precedent", "decision"):
            raise ValueError("Unknown evidence type")

    reasons = []
    if urgent:
        reasons.append("Pedido expresso de tutela")
    if len(amounts) != 1:
        reasons.append("Valores divergentes" if amounts else "Valor ausente")
    priority = 1 if urgent else 2 if reasons else None
    amount = next(iter(amounts)) if len(amounts) == 1 else None
    return priority, " / ".join(reasons), amount


def ingest(db, cases):
    if not isinstance(cases, list) or not all(isinstance(case, dict) for case in cases):
        raise ValueError("Expected an array of cases")
    db.execute("""
        CREATE TABLE IF NOT EXISTS cases (
            id INTEGER PRIMARY KEY,
            evidence TEXT NOT NULL,
            priority INTEGER,
            reason TEXT NOT NULL,
            cents INTEGER
        )
    """)
    with db:
        for case in cases:
            priority, reason, amount = classify(case)
            evidence = json.dumps(case["evidence"], sort_keys=True, ensure_ascii=False)
            db.execute("""
                INSERT INTO cases (id, evidence, priority, reason, cents)
                VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO NOTHING
            """, (case["id"], evidence, priority, reason, amount))
            saved = db.execute("SELECT evidence FROM cases WHERE id = ?", (case["id"],)).fetchone()
            if saved[0] != evidence:
                raise ValueError(f"Conflicting evidence for case {case['id']}")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, default=EXAMPLE)
    parser.add_argument("--db", default="legalflow.sqlite3")
    args = parser.parse_args()
    cases = json.loads(args.input.read_text(encoding="utf-8"))
    with closing(sqlite3.connect(args.db)) as db:
        ingest(db, cases)
        print(json.dumps(db.execute(QUEUE).fetchall(), ensure_ascii=False))


if __name__ == "__main__":
    main()
