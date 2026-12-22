"""Rebuildable SQLite projection. The validated snapshot remains authoritative."""
import sqlite3
import unicodedata
from typing import Literal

from fastapi import Query

State = Literal["all", "pending", "urgent", "forwarded", "approved"]
STATES = ("pending", "forwarded", "approved")


def queue_params(state: State = "all", q: str = Query("", max_length=120),
                 page: int = Query(1, ge=1, le=2**31-1),
                 size: int = Query(25, ge=1, le=100)):
    return dict(state=state, q=q, page=page, size=size)


def normalize(text):
    return " ".join("".join(c for c in unicodedata.normalize("NFD", text.casefold())
                            if not unicodedata.combining(c)).split())


def index_case(db, case):
    rank = STATES.index(case.review.action) if case.review else 0
    words = "\n".join(normalize(f.quote) for f in case.evidence)
    db.execute("INSERT OR REPLACE INTO queue_v1 VALUES (?,?,?,?)",
               (case.key, rank, case.priority, words))


def indexed(db):
    return db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='queue_v1'").fetchone()


def build_index(db, model):
    """Caller holds an IMMEDIATE transaction, including during legacy migration."""
    if indexed(db):
        return
    db.execute("""CREATE TABLE queue_v1 (
        key TEXT PRIMARY KEY, rank INTEGER NOT NULL, priority INTEGER NOT NULL, words TEXT NOT NULL
    )""")
    for key, raw in db.execute("SELECT key, snapshot FROM pdf_cases"):
        case = model.model_validate_json(raw)
        if key != case.key:
            raise ValueError("Invalid document key")
        index_case(db, case)
    db.execute("CREATE INDEX queue_order ON queue_v1(rank, priority, key)")
    db.execute("""CREATE TRIGGER queue_remove AFTER DELETE ON pdf_cases
                  BEGIN DELETE FROM queue_v1 WHERE key=OLD.key; END""")


def queue_page(db: sqlite3.Connection, model, *, state, q, page, size):
    exists = db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='pdf_cases'").fetchone()
    counts = dict.fromkeys(("all", "urgent", *STATES), 0)
    cases = []
    if exists:
        if not indexed(db):
            with db:
                db.execute("BEGIN IMMEDIATE")
                build_index(db, model)
        # Read counters, keys and source records from one consistent snapshot.
        db.execute("BEGIN")
        term = normalize(q)
        where = "1"
        params = ()
        if term:
            where = "(instr(substr(key,-64), ?) = 1 OR instr(words, ?) > 0)"
            params = (term, term)
        for rank, priority, n in db.execute(
                f"SELECT rank,priority,count(*) FROM queue_v1 WHERE {where} GROUP BY rank,priority", params):
            counts[STATES[rank]] += n
            counts["all"] += n
            if rank == 0 and priority == 1:
                counts["urgent"] += n
        if state == "urgent":
            where += " AND rank=0 AND priority=1"
        elif state != "all":
            where += " AND rank=?"
            params += (STATES.index(state),)
    total = counts[state]
    pages = max(1, (total + size - 1) // size)
    page = min(page, pages)
    if total:
        query = f"""SELECT key, (SELECT snapshot FROM pdf_cases WHERE key=q.key)
                    FROM queue_v1 AS q WHERE {where}
                    ORDER BY rank, priority, key LIMIT ? OFFSET ?"""
        for key, raw in db.execute(query, (*params, size, (page-1)*size)):
            if not raw:
                raise ValueError("Missing PDF")
            case = model.model_validate_json(raw)
            if key != case.key:
                raise ValueError("Invalid document key")
            cases.append(dict(reader=case.reader, sha256=case.source.sha256, pages=case.source.pages,
                              priority=case.priority, needsReview=case.needsReview,
                              state=case.review.action if case.review else "pending",
                              cents=case.review.cents if case.review else case.cents))
    return dict(cases=cases, counts=counts, total=total, pages=pages, page=page, size=size)
