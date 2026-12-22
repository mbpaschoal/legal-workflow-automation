"""Exercise the inbox in a disposable database without the n8n timer."""
import hashlib
import json
import os
import shutil
import sqlite3
import tempfile
from contextlib import closing
from pathlib import Path

from src.inbox import Inbox
from src.pdf_intake import CURRENT_READER

ROOT = Path(__file__).resolve().parent


def run():
    gold = json.loads((ROOT/"gold.json").read_text(encoding="utf-8"))
    inbox = Inbox()
    results = []
    with tempfile.TemporaryDirectory() as folder:
        db = Path(folder)/"stress.sqlite3"
        source = Path(folder)/"inbox"
        source.mkdir()
        for row in gold:
            name = row["id"]+".pdf"
            shutil.copy2(ROOT/"pdfs"/name, source/name)
        for pdf in source.iterdir():
            os.utime(pdf,(100,100))
        for _ in range(len(gold)):
            report = inbox.scan(source,db)
            if report["failed"]:
                raise RuntimeError(inbox.status())
            if not report["pending"]:
                break
        if report["created"] != len(gold) or inbox.scan(source,db)["processed"]:
            raise RuntimeError("Incomplete or repeated ingestion")
        with closing(sqlite3.connect(db)) as conn:
            for row in gold:
                digest = hashlib.sha256((source/(row["id"]+".pdf")).read_bytes()).hexdigest()
                raw = conn.execute("SELECT snapshot FROM pdf_cases WHERE key=?", (f"{CURRENT_READER}:{digest}",)).fetchone()
                case = json.loads(raw[0])
                if case["source"]["pages"] != row["pages"]:
                    raise RuntimeError(row["id"])
                priority = case["priority"] == row["priority"]
                amount = case["cents"] == row["cents"]
                results.append(dict(row, actualPriority=case["priority"], actualCents=case["cents"],
                                    needsReview=case["needsReview"], priorityOK=priority, amountOK=amount,
                                    both=priority and amount, evidence=case["evidence"]))
    return results


if __name__ == "__main__":
    print(json.dumps(run(),ensure_ascii=False,indent=2))
