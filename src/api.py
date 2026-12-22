"""Serve the browser demo and generate the equivalent offline fixture."""

import json
import sqlite3
from contextlib import closing
from pathlib import Path

from fastapi import FastAPI, HTTPException
from fastapi.staticfiles import StaticFiles

from .legalflow import EXAMPLE, ingest

app = FastAPI(title="LegalFlow AI")
DIST = Path(__file__).resolve().parents[1] / "ui" / "dist"


def triage(cases):
    with closing(sqlite3.connect(":memory:")) as db:
        db.row_factory = sqlite3.Row
        ingest(db, cases)
        rows = db.execute("""
            SELECT * FROM cases ORDER BY priority IS NULL, priority, id
        """)
        return [dict(row, evidence=json.loads(row["evidence"])) for row in rows]


@app.get("/api/cases.json")
def examples():
    return {"mode": "api", "cases": triage(json.loads(EXAMPLE.read_text(encoding="utf-8")))}


@app.post("/api/triage")
def process(cases: list[dict]):
    try:
        return triage(cases)
    except (ValueError, OverflowError) as error:
        status = 409 if str(error).startswith("Conflicting evidence") else 422
        raise HTTPException(status, str(error)) from error


if DIST.is_dir():
    app.mount("/", StaticFiles(directory=DIST, html=True), name="ui")


if __name__ == "__main__":
    if not (DIST / "index.html").exists():
        raise SystemExit("Build ui first")
    target = DIST / "api" / "cases.json"
    target.parent.mkdir(exist_ok=True)
    payload = dict(examples(), mode="snapshot")
    target.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
