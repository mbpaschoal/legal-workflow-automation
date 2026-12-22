"""Run from the repository root. Only synthetic snapshots in a new temporary DB."""
import argparse
import asyncio
import hashlib
import json
import math
import os
import sqlite3
import statistics
import tempfile
import time
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

import httpx

from src.intake import app
from src.pdf_intake import PdfSubmission


def seed(path, count):
    template = json.loads(Path("examples/pdf-v3.json").read_text(encoding="utf-8"))
    with closing(sqlite3.connect(path)) as db, db:
        db.execute("CREATE TABLE pdf_cases(key TEXT PRIMARY KEY, snapshot TEXT NOT NULL)")
        for i in range(count):
            sha = hashlib.sha256(f"synthetic-{i}".encode()).hexdigest()
            key = "pdf:v3:" + sha
            case = dict(template, source=dict(pages=3, sha256=sha))
            facts = [dict(f) for f in template["evidence"]]
            facts[0]["quote"] += f" Referência fictícia {i:06d}."
            if i % 10 == 0:
                facts[0]["quote"] += " Cartão consignado."
            if i % 2:
                facts.pop(2)
                case.update(priority=2, reason="Conferência de PDF / Valores divergentes")
            case["evidence"] = facts
            if i % 5 >= 3:
                review = dict(action="forwarded", cents=None) if i % 5 == 3 else dict(action="approved", cents=900000)
                event = dict(review, key=key, original=None, at="2026-12-22T12:00:00.000Z")
                case.update(review=review, history=[event])
            PdfSubmission.model_validate(case)
            db.execute("INSERT INTO pdf_cases VALUES (?,?)", (key, json.dumps(case, ensure_ascii=False)))


async def measure(path, count, runs):
    seed(path, count)
    with patch.dict(os.environ, LEGALFLOW_DB=str(path)):
        async with httpx.AsyncClient(transport=httpx.ASGITransport(app=app), base_url="http://127.0.0.1",
                                     headers={"X-LegalFlow": "pdf:v3"}) as client:
            async def request(params):
                start = time.perf_counter()
                response = await client.get("/pdf-queue", params=params)
                ms = (time.perf_counter() - start) * 1000
                response.raise_for_status()
                return ms, response

            cold, first = await request({})
            print(json.dumps(dict(n=count, first_ms=round(cold, 2))))
            tests = [("first", {}, count)]
            if "total" in first.json():
                tests += [("last", {"page": math.ceil(count/25)}, count),
                          ("urgent", {"state": "urgent"}, sum(i%5 < 3 and i%2 == 0 for i in range(count))),
                          ("text", {"q": "cartao"}, math.ceil(count/10)),
                          ("id", {"q": hashlib.sha256(b"synthetic-0").hexdigest()}, 1)]
            for name, params, total in tests:
                times = []
                for _ in range(runs):
                    ms, response = await request(params)
                    data = response.json()
                    if data.get("total", len(data["cases"])) != total:
                        raise RuntimeError("Incorrect result count")
                    times.append(ms)
                print(json.dumps(dict(n=count, query=name, runs=runs, rows=len(data["cases"]),
                                      bytes=len(response.content), median_ms=round(statistics.median(times), 2),
                                      p95_ms=round(sorted(times)[math.ceil(.95*runs)-1], 2))), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sizes", nargs="+", type=int, default=[1000, 10000])
    parser.add_argument("--runs", type=int, default=30)
    args = parser.parse_args()
    for size in args.sizes:
        with tempfile.TemporaryDirectory() as folder:
            asyncio.run(measure(Path(folder)/"bench.sqlite3", size, args.runs))
