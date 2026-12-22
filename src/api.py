"""Serve the browser demo and generate the equivalent offline fixture."""

import json
import os
import sqlite3
from contextlib import closing
from pathlib import Path

import httpx
from fastapi import Depends, FastAPI, HTTPException, Query, Request
from fastapi.responses import JSONResponse
from pydantic import ValidationError
from fastapi.staticfiles import StaticFiles

from .delivery import deliver
from .pdf_intake import ReaderVersion
from .queue_index import queue_params
from .local_policy import configure_local_http
from .legalflow import EXAMPLE, ingest

app = FastAPI(title="LegalFlow AI")
configure_local_http(app)
DIST = Path(__file__).resolve().parents[1] / "ui" / "dist"


def triage(cases):
    with closing(sqlite3.connect(":memory:")) as db:
        db.row_factory = sqlite3.Row
        ingest(db, cases)
        rows = db.execute("""
            SELECT * FROM cases ORDER BY priority IS NULL, priority, id
        """)
        return [dict(row, evidence=json.loads(row["evidence"])) for row in rows]


def automation_enabled():
    return os.getenv("LEGALFLOW_AUTOMATION", os.getenv("LEGALFLOW_N8N")) == "1"


@app.get("/api/cases.json")
def examples():
    data = {"mode": "api", "cases": triage(json.loads(EXAMPLE.read_text(encoding="utf-8")))}
    if automation_enabled():
        data["automation"] = True
        if os.getenv("LEGALFLOW_ENGINE") == "n8n" or (
            "LEGALFLOW_AUTOMATION" not in os.environ and os.getenv("LEGALFLOW_N8N") == "1"
        ):
            data["n8n"] = True
    return data


def require_reader(request: Request):
    if not automation_enabled() or request.headers.get("x-legalflow") != "pdf:v3":
        raise HTTPException(403, "Local delivery disabled")


@app.get("/api/pdf-queue")
def stored_pdfs(request: Request, sha256: str | None = Query(None, pattern=r"^[a-f0-9]{64}$"),
                reader: ReaderVersion | None = None,
                params: dict = Depends(queue_params)):
    require_reader(request)
    try:
        with httpx.Client(trust_env=False, timeout=10) as client:
            result = client.get("http://127.0.0.1:18727/pdf-queue",
                                params=({"sha256": sha256, **({"reader":reader} if reader else {})} if sha256 else params),
                                headers={"X-LegalFlow": "pdf:v3"})
        if result.status_code == 404:
            raise HTTPException(404, "PDF not found")
        result.raise_for_status()
        return JSONResponse(result.json(), headers={"Cache-Control": "no-store"})
    except (httpx.HTTPError, ValueError):
        raise HTTPException(503, "Queue unavailable") from None


@app.post("/api/send-pdf")
def forward_pdf(data: dict, request: Request):
    require_reader(request)
    try:
        code, result = deliver(data)
    except ValidationError:
        raise HTTPException(422, "Invalid reader data") from None
    except (httpx.HTTPError, ValueError):
        raise HTTPException(503, "Delivery not confirmed") from None
    return JSONResponse(result, status_code=code)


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
    payload = dict(cases=examples()["cases"], mode="snapshot")
    target.write_text(json.dumps(payload, ensure_ascii=False, indent=2), encoding="utf-8")
