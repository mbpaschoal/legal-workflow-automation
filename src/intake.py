"""Local-only, persistent intake for synthetic evidence via n8n."""

import os
import sqlite3
from contextlib import closing
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException, Query, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from .intake_types import Amount, Fact, SAFE_INTEGER
from .legalflow import ingest
from .pdf_intake import PdfSubmission, save_pdf


class Mention(Fact):
    kind: Literal["request", "precedent", "decision"]


class Submission(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    id: int = Field(ge=1, le=SAFE_INTEGER)
    evidence: list[Annotated[Amount | Mention, Field(discriminator="kind")]] = Field(
        min_length=1, max_length=200
    )


app = FastAPI(title="LegalFlow synthetic intake")


@app.exception_handler(RequestValidationError)
async def invalid_input(request, exc):
    return JSONResponse({"detail": "Invalid submission"}, status_code=422)


@app.post("/submissions")
def submit(case: Submission | PdfSubmission, response: Response):
    path = os.environ.get("LEGALFLOW_DB")
    if not path or path == ":memory:":
        raise HTTPException(503, "Persistent storage not configured")
    try:
        with closing(sqlite3.connect(path)) as db:
            if isinstance(case, PdfSubmission):
                receipt = save_pdf(db, case)
                response.status_code = 201 if receipt["status"] == "created" else 200
                return receipt
            ingest(db, [case.model_dump()])
            created = db.total_changes == 1
            priority, reason, cents = db.execute(
                "SELECT priority, reason, cents FROM cases WHERE id = ?", (case.id,)
            ).fetchone()
    except ValueError as error:
        code = 409 if str(error).startswith("Conflicting evidence") else 422
        raise HTTPException(code, "Conflicting evidence" if code == 409 else "Invalid submission") from error
    except sqlite3.Error as error:
        raise HTTPException(503, "Storage unavailable, retry with the same ID") from error
    response.status_code = 201 if created else 200
    return dict(id=case.id, created=created, priority=priority, reason=reason, cents=cents)


@app.get("/pdf-queue")
def pdf_queue(response: Response, request: Request,
              sha256: str | None = Query(None, pattern=r"^[a-f0-9]{64}$")):
    """Return summaries by default. Load excerpts only for a selected document."""
    if request.headers.get("x-legalflow") != "pdf:v3":
        raise HTTPException(403, "Local reader required")
    response.headers["Cache-Control"] = "no-store"
    path = os.environ.get("LEGALFLOW_DB")
    if not path or path == ":memory:":
        raise HTTPException(503, "Persistent storage not configured")
    rows = []
    try:
        # The first submission normally creates both database and table.
        with closing(sqlite3.connect(path)) as db:
            db.execute("PRAGMA query_only=ON")
            if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='pdf_cases'").fetchone():
                sql = "SELECT key, snapshot FROM pdf_cases"
                records = (db.execute(sql + " WHERE key=?", ("pdf:v3:" + sha256,))
                           if sha256 else db.execute(sql))
                for key, raw in records:
                    case = PdfSubmission.model_validate_json(raw)
                    if key != case.key:
                        raise ValueError("Invalid document key")
                    if sha256:
                        return case.model_dump(exclude_unset=True)
                    rows.append(dict(sha256=case.source.sha256, pages=case.source.pages,
                                     priority=case.priority, needsReview=case.needsReview,
                                     state=case.review.action if case.review else "pending",
                                     cents=case.review.cents if case.review else case.cents))
    except (sqlite3.Error, ValueError) as error:
        raise HTTPException(503, "Cannot read stored PDFs") from error
    if sha256:
        raise HTTPException(404, "PDF not found")
    order = {"pending": 0, "forwarded": 1, "approved": 2}
    rows.sort(key=lambda r: (order[r["state"]], r["priority"], r["sha256"]))
    return {"cases": rows}
