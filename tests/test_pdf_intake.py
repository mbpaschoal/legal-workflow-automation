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

    async def test_attribution_contract(self):
        ref = dict(page=1, kind="mention", quote="O autor requer tutela.")
        data = dict(self.data, reader="pdf:v6.2")
        for fields in (dict(speaker="author"), dict(stance="reported"),
                       dict(speaker=None, stance=None), dict(speaker="other", stance="reported"),
                       dict(speaker="author", stance="invalid")):
            await self.send(dict(data, evidence=[dict(ref, **fields), self.fact]), 422)
        labels = dict(speaker="author", stance="reported")
        await self.send(dict(data, evidence=[ref, dict(self.fact, **labels)]), 422)
        labeled = dict(data, evidence=[dict(ref, **labels), self.fact])
        await self.send(dict(labeled, reader="pdf:v6.1"), 422)
        await self.send(labeled, 201)
        await self.send(labeled, 200)
        detail = await self.client.get("/pdf-queue", headers={"X-LegalFlow": "pdf:v3"},
                                       params={"sha256": "a"*64, "reader": "pdf:v6.2"})
        self.assertEqual(detail.json(), labeled)
        await self.send(dict(labeled, evidence=[dict(ref, speaker="defense", stance="opposition"), self.fact]), 409)

    async def test_any_defense_or_unclear_voice_requires_review_even_with_amount(self):
        amount = dict(page=1, kind="amount", quote="Valor da causa R$ 10,00.", cents=1000)
        request = dict(page=1, kind="request", quote="O autor pede liminar.", speaker="author", stance="own")
        data = dict(self.data, reader="pdf:v6.2", cents=1000, priority=1,
                    reason="Conferência de PDF / Pedido de tutela", confidence="direct",
                    needsReview=False, evidence=[request, amount])
        await self.send(dict(data, evidence=[request, dict(amount, speaker="author", stance="own")]), 422)
        for invalid in (dict(request, stance="reported"), dict(request, speaker="court")):
            await self.send(dict(data, evidence=[invalid, amount]), 422)
        await self.send(data, 201)
        for i, (speaker, stance) in enumerate((("defense", "opposition"), ("unknown", "reported"),
                                               ("author", "unclear")), 1):
            ref = dict(page=2, kind="mention", quote="Contesta a tutela.", speaker=speaker, stance=stance)
            case = dict(data, evidence=[request, amount, ref], source=dict(pages=2, sha256=str(i)*64))
            await self.send(case, 422)
            await self.send(dict(case, needsReview=True, confidence="limited"), 201)

    async def test_unreadable_requires_referral(self):
        blank = dict(self.data, evidence=[], unreadable=[1, 2],
                     reason="Conferência de PDF / Leitura incompleta / Valor não identificado")
        await self.send(blank, 201)
        await self.send(dict(blank, history=[self.event], review=self.approved["review"]), 422)
        referral = dict(action="forwarded", cents=None)
        await self.send(dict(blank, history=[dict(self.event, **referral)], review=referral), 200)

    async def test_v63_long_pdf_and_unreadable_pages_in_queue(self):
        data = dict(self.data, reader="pdf:v6.3", source=dict(pages=250, sha256="a"*64),
                    evidence=[
                        dict(page=248, kind="mention", quote="Contesta a tutela.",
                             speaker="defense", stance="opposition"),
                        dict(page=249, kind="amount", quote="Valor da causa R$ 10,00.", cents=1000),
                        dict(self.fact, page=250),
                    ],
                    unreadable=list(range(1, 248)),
                    reason="Conferência de PDF / Leitura incompleta / Quantia ambígua")
        receipt = await self.send(data, 201)
        self.assertEqual(receipt["evidenceCount"], 3)
        self.assertEqual((await self.send(data, 200))["status"], "replayed")

        blank = dict(data, source=dict(pages=250, sha256="b"*64), evidence=[],
                     unreadable=list(range(1, 251)),
                     reason="Conferência de PDF / Leitura incompleta / Valor não identificado")
        await self.send(blank, 201)
        headers = {"X-LegalFlow": "pdf:v3"}
        response = await self.client.get("/pdf-queue", headers=headers)
        self.assertEqual([row["pages"] for row in response.json()["cases"]], [250, 250])
        for expected in (data, blank):
            params = {"sha256": expected["source"]["sha256"], "reader": "pdf:v6.3"}
            response = await self.client.get("/pdf-queue", headers=headers, params=params)
            self.assertEqual(response.json(), expected)

    async def test_page_limits_are_specific_to_the_pdf_reader(self):
        def with_pages(reader, pages):
            return dict(self.data, reader=reader, source=dict(pages=pages, sha256="a"*64))

        for version in ("pdf:v3", "pdf:v4", "pdf:v5", "pdf:v6", "pdf:v6.1", "pdf:v6.2"):
            await self.send(with_pages(version, 50), 201)
            await self.send(with_pages(version, 51), 422)
        for version in ("pdf:v8.1", "pdf:v8.2"):
            await self.send(with_pages(version, 250), 201)
        current = with_pages("pdf:v8.2", 250)
        for version in ("pdf:v6.3", "pdf:v8.1", "pdf:v8.2"):
            await self.send(with_pages(version, 251), 422)
        for change in (dict(unreadable=[251]), dict(unreadable=[50, 50]),
                       dict(evidence=[dict(self.fact, page=251)]),
                       dict(evidence=[dict(self.fact, page=250)], unreadable=[250])):
            await self.send(dict(current, **change), 422)
        for kind, extra in (("amount", {"cents": 1000}), ("request", {})):
            evidence = [dict(page=51, kind=kind, quote="Exemplo sintético", **extra)]
            await self.send(dict(id=500, evidence=evidence), 422)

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
        prior = dict(self.data, reader="pdf:v6.1")
        await self.send(prior, 201)
        attributed = dict(self.data, reader="pdf:v6.2")
        await self.send(attributed, 201)
        current = dict(self.data, reader="pdf:v6.3")
        await self.send(dict(current, review=v6["review"], history=[v6_event]), 422)
        created = await self.send(current, 201)
        self.assertEqual(created["key"], "pdf:v6.3:" + "a"*64)
        await self.send(current, 200)
        for expected in (self.approved, previous, v5, v6, prior, attributed, current):
            result = await self.client.get("/pdf-queue", headers={"X-LegalFlow":"pdf:v3"},
                                           params={"sha256":"a"*64,"reader":expected["reader"]})
            self.assertEqual(result.json(), expected)
        latest = await self.client.get("/pdf-queue", headers={"X-LegalFlow":"pdf:v3"},
                                       params={"sha256":"a"*64})
        self.assertEqual(latest.json(), current)

    async def test_queue_proxy_accepts_same_versions_as_intake(self):
        async with AsyncClient(transport=ASGITransport(app=reader), base_url="http://127.0.0.1") as client:
            with patch.dict(os.environ, LEGALFLOW_N8N="0"):
                for version in ("pdf:v3", "pdf:v4", "pdf:v5", "pdf:v6", "pdf:v6.1",
                                "pdf:v6.2", "pdf:v6.3", "pdf:v8.1", "pdf:v8.2", "unknown"):
                    response = await client.get("/api/pdf-queue", params={"reader":version, "sha256":"a"*64})
                    self.assertEqual(response.status_code, 422 if version == "unknown" else 403)

    async def test_v81_reopens_v63_storage_without_reusing_its_approval(self):
        sha256 = "abcd" * 16
        old_key = "pdf:v6.3:" + sha256
        current_key = "pdf:v8.1:" + sha256
        source = dict(pages=250, sha256=sha256)
        amount = dict(page=250, kind="amount", quote="Valor da causa R$ 10,00.", cents=1000)
        reference = dict(page=249, quote="A sentença relata que o autor pede tutela.")
        event = dict(self.event, key=old_key, original=1000, cents=1100)
        approved = dict(action="approved", cents=1100)
        legacy = dict(self.data, reader="pdf:v6.3", source=source, cents=1000, priority=1,
                      reason="Conferência de PDF / Pedido de tutela", confidence="direct",
                      needsReview=False, review=approved, history=[event],
                      evidence=[dict(reference, kind="request", speaker="author", stance="own"), amount])
        with closing(sqlite3.connect(self.path)) as db, db:
            db.execute("CREATE TABLE pdf_cases (key TEXT PRIMARY KEY, snapshot TEXT NOT NULL)")
            db.execute("INSERT INTO pdf_cases VALUES (?, ?)", (old_key, json.dumps(legacy)))

        async def queue(**params):
            response = await self.client.get("/pdf-queue", params=params,
                                             headers={"X-LegalFlow": "pdf:v3"})
            self.assertEqual(response.status_code, 200, response.text)
            return response.json()

        self.assertEqual(await queue(sha256=sha256), legacy)
        current = dict(self.data, reader="pdf:v8.1", source=source, cents=1000, reason="Conferência de PDF",
                       evidence=[dict(reference, kind="mention", speaker="court", stance="reported"), amount])
        await self.send(dict(current, review=approved, history=[event]), 422)
        receipt = await self.send(current, 201)
        self.assertEqual((receipt["key"], receipt["status"], receipt["historyCount"]),
                         (current_key, "created", 0))
        self.assertEqual((await self.send(current, 200))["status"], "replayed")
        self.assertEqual((await self.send(legacy, 200))["status"], "replayed")
        self.assertEqual(await queue(sha256=sha256, reader="pdf:v6.3"), legacy)
        self.assertEqual(await queue(sha256=sha256, reader="pdf:v8.1"), current)
        self.assertEqual(await queue(sha256=sha256), current)

        filtered = await queue(q=sha256[:7].upper())
        self.assertEqual([(row["reader"], row["state"]) for row in filtered["cases"]],
                         [("pdf:v8.1", "pending"), ("pdf:v6.3", "approved")])
        self.assertEqual((await queue(q="bcda"))["total"], 0)
        with closing(sqlite3.connect(self.path)) as db:
            rows = db.execute("SELECT key, snapshot FROM pdf_cases").fetchall()
        self.assertEqual({key: json.loads(raw) for key, raw in rows}, {old_key: legacy, current_key: current})

    def v82_with_amount(self, *facts, cents):
        request = dict(page=1, kind="request", quote="O autor pede tutela.", speaker="author", stance="own")
        return dict(self.data, reader="pdf:v8.2", priority=1, cents=cents,
                    reason="Conferência de PDF / Pedido de tutela", evidence=[request, *facts])

    async def test_written_amount_requires_review_and_is_versioned(self):
        amount = dict(page=1, kind="amount", quote="Valor da causa de oito mil reais.",
                      cents=800000, check="written")
        pending = self.v82_with_amount(amount, cents=800000)
        self.assertTrue((await self.send(pending, 201))["needsReview"])
        await self.send(dict(pending, confidence="direct", needsReview=False), 422)
        for check in (None, "wording", "invalid"):
            changed = [pending["evidence"][0], dict(amount, check=check)]
            await self.send(dict(pending, evidence=changed), 422)
        # A legacy request lacking check still reads as direct and round-trips without the field.
        legacy = dict(pending, reader="pdf:v8.1", confidence="direct", needsReview=False)
        await self.send(dict(pending, reader="pdf:v8.1"), 422)
        unstamped = {k: v for k, v in amount.items() if k != "check"}
        legacy["evidence"] = [pending["evidence"][0], unstamped]
        await self.send(legacy, 201)
        response = await self.client.get("/pdf-queue", params={"sha256": "a"*64, "reader": "pdf:v8.1"},
                                         headers={"X-LegalFlow": "pdf:v3"})
        self.assertEqual(response.json(), legacy)

    async def test_correction_persists_both_versions_and_starts_a_separate_history(self):
        original = dict(page=2, kind="superseded", cents=800023, quote="Valor da causa: R$ 8.000,23.")
        correct = dict(page=2, kind="amount", cents=1800025, check="correction",
                       quote="RETIFICAÇÃO:\tonde se lê R$8000,23,  o valor correto\nda causa é R$ 18000,25")
        pending = self.v82_with_amount(original, correct, cents=1800025)
        previous_key = "pdf:v8.1:" + "a"*64
        approval = dict(action="approved", cents=800023)
        previous_event = dict(self.event, key=previous_key, original=800023, **approval)
        legacy = dict(pending, reader="pdf:v8.1", cents=800023, confidence="direct", needsReview=False,
                      evidence=[pending["evidence"][0], dict(original, kind="amount")],
                      history=[previous_event], review=approval)
        await self.send(legacy, 201)
        await self.send(dict(pending, review=approval, history=[previous_event]), 422)
        receipt = await self.send(pending, 201)
        self.assertEqual(receipt["key"], "pdf:v8.2:" + "a"*64)
        self.assertEqual(receipt["historyCount"], 0)
        self.assertTrue(receipt["needsReview"])
        current_event = dict(previous_event, key=receipt["key"], original=1800025, cents=1800025)
        approved = dict(pending, history=[current_event], review=dict(approval, cents=1800025))
        self.assertEqual((await self.send(approved, 200))["status"], "updated")
        self.assertEqual((await self.send(approved, 200))["status"], "replayed")
        await self.send(pending, 409)
        await self.send(dict(pending, evidence=[pending["evidence"][0], dict(original, page=1), correct]), 409)
        for reader_version, expected in ((None, approved), ("pdf:v8.1", legacy)):
            params = {"sha256": "a"*64}
            if reader_version:
                params["reader"] = reader_version
            response = await self.client.get("/pdf-queue", params=params, headers={"X-LegalFlow": "pdf:v3"})
            self.assertEqual(response.json(), expected)

    async def test_inconsistent_corrections_are_rejected(self):
        original = dict(page=1, kind="superseded", cents=800000, quote="Valor da causa: R$ 8.000,00.")
        correct = dict(page=2, kind="amount", cents=1800000, check="correction",
                       quote="Retificação: onde consta R$ 8.000,00, o valor correto da causa é R$ 18.000,00.")
        pending = self.v82_with_amount(original, correct, cents=1800000)
        await self.send(dict(pending, reader="pdf:v8.1"), 422)
        await self.send(dict(pending, confidence="direct", needsReview=False), 422)
        await self.send(dict(pending, cents=800000), 422)
        await self.send(dict(pending, source=dict(pages=3, sha256="a"*64), unreadable=[3]), 422)
        for invalid_facts in (
            [correct], [original], [original, original, correct], [original, correct, correct],
            [original, correct, dict(self.fact, page=1)],
            [original, dict(correct, check="written")],
            [correct, original],
            [dict(correct, page=1), original],
            [original, dict(correct, page=1), dict(original, page=2)],
            [dict(original, page=2), dict(correct, page=1)],
            [dict(original, quote="Valor da causa: R$ 7.000,00."), correct],
            [original, dict(correct, quote=correct["quote"].replace("8.000,00", "7.000,00", 1))],
            [original, dict(correct, quote=correct["quote"].replace("18.000,00", "19.000,00"))],
            [original, dict(correct, cents=800000, quote=correct["quote"].replace("18.000,00", "8.000,00"))],
            [original, dict(correct, quote=correct["quote"].replace("18.000,00", "18.000,0"))],
            [original, dict(correct, quote=correct["quote"].replace("18.000,00", "18.00,00"))],
            [original, dict(correct, quote="O réu transcreve: " + correct["quote"])],
            [original, dict(correct, quote=correct["quote"] + " Ou R$ 19.000,00.")],
        ):
            await self.send(dict(pending, evidence=[pending["evidence"][0], *invalid_facts]), 422)
        await self.send(pending, 201)
