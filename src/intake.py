"""Local-only, persistent intake for synthetic evidence via n8n."""

import os
import sqlite3
from contextlib import closing
from typing import Annotated, Literal

from fastapi import FastAPI, HTTPException, Response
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
