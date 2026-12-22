import hashlib
import os
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from httpx import ASGITransport, AsyncClient

from automation.benchmark_queue import seed
from src.intake import app


class ScaleTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        path = Path(self.enterContext(tempfile.TemporaryDirectory())) / "queue.sqlite3"
        self.enterContext(patch.dict(os.environ, LEGALFLOW_DB=str(path)))
        self.path = path
        self.client = await self.enterAsyncContext(
            AsyncClient(transport=ASGITransport(app=app), base_url="http://127.0.0.1",
                        headers={"X-LegalFlow": "pdf:v3"}))

    async def read(self, **params):
        result = await self.client.get("/pdf-queue", params=params)
        self.assertEqual(result.status_code, 200)
        return result.json()

    async def test_every_page_in_order(self):
        import asyncio
        await asyncio.to_thread(seed, self.path, 10000)
        expected = sorted((max(0, i % 5 - 2), i % 2 + 1,
                           hashlib.sha256(f"synthetic-{i}".encode()).hexdigest()) for i in range(10000))
        seen = []
        for page in range(1, 401):
            data = await self.read(page=page)
            self.assertEqual((data["page"], data["pages"], len(data["cases"])), (page, 400, 25))
            seen.extend(r["sha256"] for r in data["cases"])
        self.assertEqual(seen, [item[2] for item in expected])
        self.assertEqual(data["counts"], dict(all=10000, pending=6000, urgent=3000,
                                              forwarded=2000, approved=2000))
        self.assertEqual((await self.read(page=999)), data)
        with closing(sqlite3.connect(self.path)) as db:
            self.assertEqual(db.execute("SELECT count(*) FROM pdf_cases").fetchone()[0], 10000)

    async def test_search_and_state(self):
        seed(self.path, 103)
        rows = await self.read(state="urgent", q="   CARTAO   consignado ", size=10, page=2)
        self.assertEqual((rows["total"], len(rows["cases"])), (11, 1))
        key = rows["cases"][0]["sha256"]
        self.assertEqual((await self.read(q=key[:15].upper()))["cases"], rows["cases"])
        self.assertEqual((await self.read(q=key))["cases"], rows["cases"])
        self.assertEqual((await self.read(q="cartão", state="approved"))["total"], 0)
        self.assertEqual((await self.read(q="%_"))["cases"], [])
        self.assertEqual((await self.read(q="referencia ficticia 000001"))["total"], 1)
        self.assertEqual((await self.read(state="approved"))["total"], 20)

    async def test_bounds(self):
        for params in (dict(size=0), dict(size=101), dict(page=0), dict(q="a"*121), dict(state="other")):
            result = await self.client.get("/pdf-queue", params=params)
            self.assertEqual(result.status_code, 422)

    async def test_migration_rolls_back_if_corrupt(self):
        seed(self.path, 2)
        with closing(sqlite3.connect(self.path)) as db:
            with db:
                db.execute("INSERT INTO pdf_cases VALUES ('invalid', '{}')")
            result = await self.client.get("/pdf-queue")
            self.assertEqual(result.status_code, 503)
            self.assertFalse(db.execute("SELECT 1 FROM sqlite_master WHERE name='queue_v1'").fetchone())
            with db:
                db.execute("DELETE FROM pdf_cases WHERE key='invalid'")
        self.assertEqual((await self.read())["total"], 2)
