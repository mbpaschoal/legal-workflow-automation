"""Compare synthetic PDF rows in a browser export against the local intake DB."""

import json
import sqlite3
import sys
from contextlib import closing
from pathlib import Path

from src.delivery import from_export
from src.pdf_intake import PdfSubmission


def verify(export, database):
    rows = json.loads(export.read_text(encoding="utf-8"))
    keys = set()
    facts = flagged = pages = 0
    with closing(sqlite3.connect(database.resolve().as_uri() + "?mode=ro", uri=True)) as db:
        for row in rows:
            if "source" not in row:
                continue
            expected = from_export(rows, row["id"])
            case = PdfSubmission.model_validate(expected)
            saved = db.execute("SELECT snapshot FROM pdf_cases WHERE key=?", (case.key,)).fetchone()
            if case.key in keys or not saved or json.loads(saved[0]) != expected:
                raise ValueError(f"Duplicate, missing or different PDF case {row['id']}")
            keys.add(case.key)
            facts += len(case.evidence)
            flagged += case.needsReview
            pages += case.source.pages
    if not keys:
        raise ValueError("No PDF cases")
    return dict(documents=len(keys), pages=pages, evidence=facts, limited=flagged)


if __name__ == "__main__":
    print(verify(Path(sys.argv[1]), Path(sys.argv[2])))
