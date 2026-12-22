import asyncio
import json
import os
import sqlite3
import tempfile
import unittest
from contextlib import closing
from unittest.mock import patch

from httpx import ASGITransport, AsyncClient

from src.intake import app
from src.legalflow import EXAMPLE


class IntakeTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        folder = tempfile.TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.path = folder.name + "/test.sqlite3"
        config = patch.dict(os.environ, LEGALFLOW_DB=self.path)
        config.start()
        self.addCleanup(config.stop)
        self.case = json.loads(EXAMPLE.read_text())[0]
        self.client = AsyncClient(transport=ASGITransport(app=app), base_url="http://127.0.0.1")
        self.addAsyncCleanup(self.client.aclose)

    def send(self, case):
        return self.client.post("/submissions", json=case)

    async def test_persistent_replay(self):
        first = await self.send(self.case)
        self.assertEqual(first.status_code, 201)
        self.assertTrue(first.json()["created"])
        retry = await self.send(self.case)
        self.assertEqual(retry.status_code, 200)
        self.assertEqual(retry.json(), dict(first.json(), created=False))
        self.assertEqual(retry.json()["cents"], 2500000)
        self.assertNotIn("quote", retry.text)

    async def test_conflict_preserves_original(self):
        await self.send(self.case)
        changed = dict(self.case, evidence=self.case["evidence"][:1])
        self.assertEqual((await self.send(changed)).status_code, 409)
        self.assertEqual((await self.send(self.case)).status_code, 200)

    async def test_simultaneous_attempts(self):
        results = await asyncio.gather(*(self.send(self.case) for _ in range(8)))
        self.assertEqual(sorted(r.status_code for r in results), [200]*7 + [201])
        with closing(sqlite3.connect(self.path)) as db:
            self.assertEqual(db.execute("SELECT COUNT(*) FROM cases").fetchone()[0], 1)

    async def test_invalid_payloads(self):
        amount = self.case["evidence"][1]
        for changes in ({"id": True}, {"id": 2**53}, {"extra": 1}, {"evidence": []},
                        *({"evidence": [dict(amount, **bad)]} for bad in
                          ({"page": 51}, {"quote": " "}, {"cents": -1},
                           {"cents": 2**53}, {"kind": "decision"}))):
            result = await self.send(dict(self.case, **changes))
            self.assertEqual(result.status_code, 422)
            self.assertNotIn("quote", result.text)
        self.assertEqual((await self.send(self.case)).status_code, 201)

    async def test_storage_recovery(self):
        for path in ("", ":memory:", self.path + "/missing.sqlite3"):
            with patch.dict(os.environ, LEGALFLOW_DB=path):
                self.assertEqual((await self.send(self.case)).status_code, 503)
        self.assertEqual((await self.send(self.case)).status_code, 201)
