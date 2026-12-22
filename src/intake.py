"""Local-only, persistent intake for synthetic evidence via automation."""

import os
import sqlite3
from contextlib import closing
from typing import Annotated, Literal, get_args

from fastapi import Depends, FastAPI, HTTPException, Query, Request, Response
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from pydantic import BaseModel, ConfigDict, Field

from .inbox import inbox
from .intake_types import Amount, Fact, SAFE_INTEGER
from .queue_index import queue_params, queue_page
from .local_policy import configure_local_http
from .legalflow import ingest
from .pdf_intake import PdfSubmission, ReaderVersion, save_pdf


class Mention(Fact):
    kind: Literal["request", "precedent", "decision"]


class Submission(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")
    id: int = Field(ge=1, le=SAFE_INTEGER)
    evidence: list[Annotated[Amount | Mention, Field(discriminator="kind")]] = Field(
        min_length=1, max_length=200
    )


app = FastAPI(title="LegalFlow synthetic intake")
configure_local_http(app)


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
              sha256: str | None = Query(None, pattern=r"^[a-f0-9]{64}$"),
              reader: ReaderVersion | None = None,
              params: dict = Depends(queue_params)):
    """Return summaries by default. Load excerpts only for a selected document."""
    if request.headers.get("x-legalflow") != "pdf:v3":
        raise HTTPException(403, "Local reader required")
    response.headers["Cache-Control"] = "no-store"
    path = os.environ.get("LEGALFLOW_DB")
    if not path or path == ":memory:":
        raise HTTPException(503, "Persistent storage not configured")
    try:
        with closing(sqlite3.connect(path)) as db:
            if not sha256:
                result = queue_page(db, PdfSubmission, **params)
                if os.getenv("LEGALFLOW_INBOX"):
                    result["folder"] = inbox.status()
                return result
            if db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='pdf_cases'").fetchone():
                versions = (reader,) if reader else get_args(ReaderVersion)
                keys = [v + ":" + sha256 for v in versions]
                placeholders = ",".join("?" for _ in keys)
                snapshots = dict(db.execute(
                    f"SELECT key,snapshot FROM pdf_cases WHERE key IN ({placeholders})",
                    keys,
                ))
                for key in reversed(keys):
                    if key not in snapshots:
                        continue
                    case = PdfSubmission.model_validate_json(snapshots[key])
                    if key != case.key:
                        raise ValueError("Invalid document key")
                    return case.model_dump(exclude_unset=True)
    except (sqlite3.Error, ValueError) as error:
        raise HTTPException(503, "Cannot read stored PDFs") from error
    raise HTTPException(404, "PDF not found")


@app.post("/folder/scan")
def scan_folder(request: Request):
    path = os.getenv("LEGALFLOW_INBOX")
    database = os.getenv("LEGALFLOW_DB")
    if not path or request.headers.get("x-legalflow") != "folder:v1":
        raise HTTPException(403, "Folder monitoring disabled")
    if not database or database == ":memory:":
        raise HTTPException(503, "Persistent storage required")
    try:
        return inbox.scan(path, database)
    except (OSError, sqlite3.Error, RuntimeError, ValueError):
        raise HTTPException(503, "Check inbox, reader and database") from None
