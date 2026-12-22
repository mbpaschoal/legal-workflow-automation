"""Validate versioned reader snapshots and append-only human decisions."""

import json
import sqlite3
from datetime import datetime
from typing import Annotated, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

from .queue_index import build_index, index_case
from .intake_types import Amount, Fact, SAFE_INTEGER

# Oldest first, also used to select the latest stored reader for a PDF.
ReaderVersion = Literal[
    "pdf:v3", "pdf:v4", "pdf:v5", "pdf:v6", "pdf:v6.1", "pdf:v6.2", "pdf:v6.3", "pdf:v8.1"
]
CURRENT_READER: ReaderVersion = "pdf:v8.1"
MAX_PDF_PAGES = 250
Money = Annotated[int, Field(ge=0, le=SAFE_INTEGER)]
Page = Annotated[int, Field(ge=1, le=MAX_PDF_PAGES)]


class Strict(BaseModel):
    model_config = ConfigDict(strict=True, extra="forbid")


class Source(Strict):
    sha256: str = Field(pattern=r"^[a-f0-9]{64}$")
    pages: Page


class PdfFact(Fact):
    page: Page


class PdfAmount(Amount):
    page: Page


class Reference(PdfFact):
    kind: Literal["request", "precedent", "decision", "mention"]
    speaker: Literal["author", "defense", "court", "opinion", "unknown"] | None = None
    stance: Literal["own", "reported", "opposition", "unclear"] | None = None

    @model_validator(mode="after")
    def validate_attribution(self):
        if {"speaker", "stance"} & self.model_fields_set and (self.speaker is None or self.stance is None):
            raise ValueError("Incomplete attribution")
        if self.speaker and ((self.kind == "request") != (self.stance == "own")
                             or (self.stance == "own" and self.speaker not in {"author", "defense"})):
            raise ValueError("Inconsistent request attribution")
        return self


class Uncertain(PdfFact):
    kind: Literal["uncertain"]
    check: Literal["wording"] | None = None


class Review(Strict):
    action: Literal["approved", "forwarded"]
    cents: Money | None


class Event(Strict):
    key: str
    at: str = Field(pattern=r"^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$")
    original: Money | None
    action: Literal["approved", "forwarded", "undone"]
    cents: Money | None


class PdfSubmission(Strict):
    reader: ReaderVersion
    source: Source
    evidence: list[Annotated[PdfAmount | Reference | Uncertain, Field(discriminator="kind")]] = Field(max_length=500)
    unreadable: list[Page] = Field(max_length=MAX_PDF_PAGES)
    conflict: bool
    confidence: Literal["limited", "direct"]
    needsReview: bool
    priority: int = Field(ge=1, le=2)
    reason: str
    cents: Money | None
    review: Review | None
    history: list[Event] = Field(max_length=500)

    @property
    def key(self):
        return f"{self.reader}:{self.source.sha256}"

    @model_validator(mode="after")
    def verify(self):
        if self.reader not in ("pdf:v6.3", "pdf:v8.1") and self.source.pages > 50:
            raise ValueError("Page limit exceeded for legacy reader")
        unreadable = set(self.unreadable)
        if self.unreadable != sorted(unreadable) or any(
            p > self.source.pages for p in self.unreadable
        ):
            raise ValueError("Invalid unreadable pages")
        for fact in self.evidence:
            if fact.page > self.source.pages or fact.page in unreadable or not fact.quote.strip():
                raise ValueError("Invalid source reference")
            if (isinstance(fact, Reference) and fact.speaker is not None
                    and self.reader not in ("pdf:v6.2", "pdf:v6.3", "pdf:v8.1")):
                raise ValueError("Unexpected attribution for legacy reader")
        amounts = {f.cents for f in self.evidence if isinstance(f, PdfAmount)}
        urgent = any(f.kind == "request" for f in self.evidence)
        uncertain = any(f.kind == "uncertain" for f in self.evidence)
        cents = next(iter(amounts)) if len(amounts) == 1 and not (uncertain or self.unreadable) else None
        review_attribution = any(
            isinstance(f, Reference) and (f.speaker in {"defense", "unknown"} or f.stance == "unclear")
            for f in self.evidence
        )
        limited = cents is None or not urgent or review_attribution
        reasons = ["Conferência de PDF"]
        if urgent:
            reasons.append("Pedido de tutela")
        if self.unreadable:
            reasons.append("Leitura incompleta")
        if uncertain:
            reasons.append("Quantia ambígua")
        if len(amounts) > 1:
            reasons.append("Valores divergentes")
        if not amounts:
            reasons.append("Valor não identificado")
        if (self.cents != cents or self.priority != (1 if urgent else 2)
                or self.conflict != (len(amounts) > 1) or self.needsReview != limited
                or self.confidence != ("limited" if limited else "direct")
                or self.reason != " / ".join(reasons)):
            raise ValueError("Inconsistent reader data")

        current = None
        for event in self.history:
            datetime.fromisoformat(event.at)
            if event.key != self.key or event.original != cents:
                raise ValueError("Wrong document or original amount")
            if (event.action == "undone") != (current is not None):
                raise ValueError("Invalid transition")
            if event.action == "approved":
                if event.cents is None or self.unreadable or not self.evidence:
                    raise ValueError("Manual referral required")
            elif event.cents != cents:
                raise ValueError("Changed original amount")
            current = None if event.action == "undone" else Review(action=event.action, cents=event.cents)
        if self.review != current:
            raise ValueError("Inconsistent review")
        return self


def save_pdf(db: sqlite3.Connection, case: PdfSubmission):
    payload = case.model_dump(exclude_unset=True)
    with db:
        db.execute("""CREATE TABLE IF NOT EXISTS pdf_cases (
            key TEXT PRIMARY KEY, snapshot TEXT NOT NULL
        )""")
        db.execute("BEGIN IMMEDIATE")
        build_index(db, PdfSubmission)
        row = db.execute("SELECT snapshot FROM pdf_cases WHERE key=?", (case.key,)).fetchone()
        status = "created"
        if row:
            old = json.loads(row[0])
            previous = old["history"]
            fixed = {k for k in payload if k not in ("history", "review")}
            if (any(old[k] != payload[k] for k in fixed)
                    or previous != payload["history"][:len(previous)]):
                raise ValueError("Conflicting evidence or history")
            status = "replayed" if old == payload else "updated"
        if status != "replayed":
            db.execute("""INSERT INTO pdf_cases VALUES (?, ?)
                ON CONFLICT(key) DO UPDATE SET snapshot=excluded.snapshot""",
                       (case.key, json.dumps(payload, ensure_ascii=False)))
            index_case(db, case)
    return dict(key=case.key, status=status, needsReview=case.needsReview,
                evidenceCount=len(case.evidence), historyCount=len(case.history))
