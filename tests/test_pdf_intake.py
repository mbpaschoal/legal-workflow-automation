import json
import os
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from httpx import ASGITransport, AsyncClient

from automation.verify_export import verify
from src.api import app as reader
from src.delivery import from_export
from src.intake import app


class PDFTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        folder = self.enterContext(tempfile.TemporaryDirectory())
        self.path = Path(folder) / "intake.sqlite3"
        self.enterContext(patch.dict(os.environ, LEGALFLOW_DB=str(self.path)))
        self.client = await self.enterAsyncContext(
            AsyncClient(transport=ASGITransport(app=app), base_url="http://127.0.0.1"))
        self.fact = dict(page=2, kind="uncertain", quote="Valor da causa R$ 10 (cem reais).", check="wording")
        self.data = dict(reader="pdf:v3", source=dict(pages=2, sha256="a"*64),
                         evidence=[dict(page=1, kind="mention", quote="Tutela"), self.fact],
                         unreadable=[], conflict=False, confidence="limited", needsReview=True,
                         priority=2, reason="Conferência de PDF / Quantia ambígua / Valor não identificado",
                         cents=None, review=None, history=[])
        self.event = dict(key="pdf:v3:"+"a"*64, at="2026-12-22T12:00:00.000Z",
                          original=None, action="approved", cents=1000)
        self.approved = dict(self.data, history=[self.event], review=dict(action="approved", cents=1000))

    async def send(self, data, expected):
        response = await self.client.post("/submissions", json=data)
        self.assertEqual(response.status_code, expected, response.text)
        return response.json()

    async def test_alert_and_history(self):
        await self.send(self.data, 201)
        result = await self.send(self.approved, 200)
        self.assertEqual(result["status"], "updated")
        self.assertTrue(result["needsReview"])
        self.assertEqual((await self.send(self.approved, 200))["status"], "replayed")
        await self.send(self.data, 409)
        await self.send(dict(self.approved, history=[dict(self.event, at="2026-12-23T12:00:00.000Z")]), 409)
        await self.send(dict(self.approved, evidence=[dict(self.fact, quote="Changed")]), 409)
        with closing(sqlite3.connect(self.path)) as db:
            rows = db.execute("SELECT snapshot FROM pdf_cases").fetchall()
            self.assertEqual([json.loads(s) for s, in rows], [self.approved])

    async def test_invalid_reader_fields(self):
        for change in (dict(needsReview=False), dict(conflict=True), dict(priority=1),
                       dict(unreadable=[2]), dict(unreadable=[3]), dict(confidence="direct"),
                       dict(cents=1000), dict(reason=""), dict(evidence=[dict(self.fact, page=3)]),
                       dict(review=self.approved["review"]), dict(history=[self.event]),
                       dict(source=dict(pages=2, sha256="b"*64, name="private.pdf"))):
            await self.send(dict(self.data, **change), 422)

    async def test_unreadable_requires_referral(self):
        blank = dict(self.data, evidence=[], unreadable=[1, 2],
                     reason="Conferência de PDF / Leitura incompleta / Valor não identificado")
        await self.send(blank, 201)
        await self.send(dict(blank, history=[self.event], review=self.approved["review"]), 422)
        referral = dict(action="forwarded", cents=None)
        await self.send(dict(blank, history=[dict(self.event, **referral)], review=referral), 200)

    async def test_export_round_trip(self):
        pdf = dict(self.data, id=4, source=dict(self.data["source"], name="example.pdf"))
        del pdf["reader"]
        rows = [{"id": 1}, pdf]
        with self.assertRaises(ValueError):
            from_export(rows, 1)
        self.assertEqual(from_export(rows, 4), self.data)
        await self.send(self.data, 201)
        export = self.path.with_suffix(".json")
        export.write_text(json.dumps(rows))
        self.assertEqual(verify(export, self.path)["evidence"], 2)

    async def test_automation_flag_and_legacy_fallback(self):
        async with AsyncClient(transport=ASGITransport(app=reader), base_url="http://127.0.0.1") as client:
            for engine in ("node-red", "n8n"):
                with patch.dict(os.environ, LEGALFLOW_AUTOMATION="1", LEGALFLOW_ENGINE=engine):
                    data = (await client.get("/api/cases.json")).json()
                    self.assertIs(data["automation"], True)
                    self.assertEqual("n8n" in data, engine == "n8n")
            with patch.dict(os.environ, LEGALFLOW_AUTOMATION="0", LEGALFLOW_N8N="1"):
                data = (await client.get("/api/cases.json")).json()
                self.assertNotIn("automation", data)
                self.assertNotIn("n8n", data)
                response = await client.get("/api/pdf-queue", headers={"X-LegalFlow": "pdf:v3"})
                self.assertEqual(response.status_code, 403)

    async def test_opt_in(self):
        async with AsyncClient(transport=ASGITransport(app=reader), base_url="http://127.0.0.1") as client:
            with patch.dict(os.environ, LEGALFLOW_N8N="0"):
                self.assertNotIn("n8n", (await client.get("/api/cases.json")).json())
                self.assertEqual((await client.post("/api/send-pdf", json=self.data)).status_code, 403)
            with patch.dict(os.environ, LEGALFLOW_N8N="1"):
                self.assertEqual((await client.post("/api/send-pdf", json=self.data)).status_code, 403)
                response = await client.post("/api/send-pdf", json={"id": 1}, headers={"X-LegalFlow": "pdf:v3"})
                self.assertEqual(response.status_code, 422)

    async def test_queue_filtering_detail_and_order(self):
        async def queue(**params):
            return await self.client.get("/pdf-queue", headers={"X-LegalFlow": "pdf:v3"}, params=params)
        self.assertEqual((await self.client.get("/pdf-queue")).status_code, 403)
        self.assertEqual((await queue()).json()["cases"], [])
        self.assertEqual((await queue(sha256="bad")).status_code, 422)
        self.assertEqual((await queue(sha256="a"*64)).status_code, 404)
        await self.send(self.approved, 201)
        await self.send(dict(self.data, source=dict(pages=2, sha256="b"*64)), 201)
        demo = json.loads(Path("examples/pdf-v3.json").read_text())
        await self.send(demo, 201)
        result = await queue()
        self.assertEqual(result.headers["cache-control"], "no-store")
        self.assertNotIn("quote", result.text)
        rows = result.json()["cases"]
        self.assertEqual([r["state"] for r in rows], ["pending", "pending", "approved"])
        self.assertEqual([r["priority"] for r in rows], [1, 2, 2])
        self.assertTrue(rows[-1]["needsReview"])
        self.assertEqual(rows[-1]["cents"], 1000)
        self.assertEqual((await queue(sha256="a"*64)).json(), self.approved)
        undo = dict(self.event, action="undone", cents=None)
        reopened = dict(self.data, history=[self.event, undo])
        await self.send(reopened, 200)
        self.assertEqual((await queue()).json()["cases"][1]["state"], "pending")
        referred = dict(action="forwarded", cents=None)
        await self.send(dict(reopened, history=[self.event, undo, dict(self.event, **referred)],
                             review=referred), 200)
        self.assertEqual((await queue()).json()["cases"][-1]["state"], "forwarded")

    async def test_queue_failure_is_not_zero(self):
        with closing(sqlite3.connect(self.path)) as db:
            db.execute("CREATE TABLE pdf_cases (key TEXT, snapshot TEXT)")
            with db:
                db.execute("INSERT INTO pdf_cases VALUES ('wrong','{}')")
        result = await self.client.get("/pdf-queue", headers={"X-LegalFlow": "pdf:v3"})
        self.assertEqual(result.status_code, 503)
        async with AsyncClient(transport=ASGITransport(app=reader), base_url="http://127.0.0.1") as client:
            with patch.dict(os.environ, LEGALFLOW_N8N="0"):
                self.assertEqual((await client.get("/api/pdf-queue", headers={"X-LegalFlow": "pdf:v3"})).status_code, 403)

    async def test_readers_do_not_inherit_approval(self):
        await self.send(self.approved, 201)
        previous = dict(self.data, reader="pdf:v4")
        await self.send(previous, 201)
        v5 = dict(self.data, reader="pdf:v5")
        await self.send(v5, 201)
        v6_event = dict(self.event, key="pdf:v6:" + "a"*64)
        v6 = dict(self.approved, reader="pdf:v6", history=[v6_event])
        await self.send(v6, 201)
        current = dict(self.data, reader="pdf:v6.1")
        await self.send(dict(current, review=v6["review"], history=[v6_event]), 422)
        created = await self.send(current, 201)
        self.assertEqual(created["key"], "pdf:v6.1:" + "a"*64)
        await self.send(current, 200)
        for expected in (self.approved, previous, v5, v6, current):
            result = await self.client.get("/pdf-queue", headers={"X-LegalFlow":"pdf:v3"},
                                           params={"sha256":"a"*64,"reader":expected["reader"]})
            self.assertEqual(result.json(), expected)
        latest = await self.client.get("/pdf-queue", headers={"X-LegalFlow":"pdf:v3"},
                                       params={"sha256":"a"*64})
        self.assertEqual(latest.json(), current)

    async def test_queue_proxy_accepts_same_versions_as_intake(self):
        async with AsyncClient(transport=ASGITransport(app=reader), base_url="http://127.0.0.1") as client:
            with patch.dict(os.environ, LEGALFLOW_N8N="0"):
                for version in ("pdf:v3", "pdf:v4", "pdf:v5", "pdf:v6", "pdf:v6.1", "unknown"):
                    response = await client.get("/api/pdf-queue", params={"reader":version, "sha256":"a"*64})
                    self.assertEqual(response.status_code, 422 if version == "unknown" else 403)
