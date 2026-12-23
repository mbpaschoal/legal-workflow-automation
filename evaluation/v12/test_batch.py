"""Exercise the local inbox with fixture PDFs, a real Node reader and temporary SQLite.

Generate fixtures with fixtures.py and supply LEGALFLOW_V12_FIXTURES. Set
LEGALFLOW_V12_NODE_MODULES to an existing UI dependency installation.
"""

import hashlib
import json
import os
from pathlib import Path
import shutil
import sqlite3
import tempfile
import unittest
from contextlib import closing
from unittest.mock import patch

from httpx import ASGITransport, AsyncClient

from src.inbox import Inbox
from src.intake import app


class BatchRecoveryTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.fixtures = Path(os.environ["LEGALFLOW_V12_FIXTURES"]).resolve(strict=True)
        node_modules = Path(os.environ["LEGALFLOW_V12_NODE_MODULES"]).resolve(strict=True)
        root = Path(self.enterContext(tempfile.TemporaryDirectory(prefix="lf-v12-batch-")))
        self.folder = root / "inbox"
        self.folder.mkdir()
        self.database = root / "queue.sqlite3"
        workspace_ui = Path(__file__).resolve().parents[2] / "ui"
        reader_dir = root / "reader"
        reader_dir.mkdir()
        for pattern in ("batch.mjs", "*.ts"):
            for file in workspace_ui.glob(pattern):
                shutil.copyfile(file, reader_dir / file.name)
        (reader_dir / "node_modules").symlink_to(node_modules, target_is_directory=True)
        self.enterContext(patch("src.inbox.READER", reader_dir / "batch.mjs"))
        self.enterContext(patch("src.intake.inbox", Inbox()))
        self.enterContext(patch.dict(os.environ, LEGALFLOW_INBOX=str(self.folder),
                                     LEGALFLOW_DB=str(self.database)))
        self.client = await self.enterAsyncContext(
            AsyncClient(transport=ASGITransport(app=app), base_url="http://127.0.0.1")
        )

    def send_file(self, source, name):
        data = (self.fixtures / source).read_bytes()
        path = self.folder / name
        path.write_bytes(data)
        os.utime(path, (100, 100))
        return hashlib.sha256(data).hexdigest()

    async def scan(self):
        response = await self.client.post("/folder/scan", headers={"X-LegalFlow": "folder:v1"})
        self.assertEqual(response.status_code, 200, response.text)
        report = response.json()
        self.assertNotIn("issues", report)
        return report

    def records(self):
        with closing(sqlite3.connect(self.database)) as connection:
            return dict(connection.execute("SELECT key, snapshot FROM pdf_cases"))

    async def test_recovers_only_failed_file_and_keeps_review(self):
        abrigo = self.send_file("reserve/abrigo.pdf", "01-abrigo.pdf")
        invalid = self.send_file("failure/estufa.pdf", "02-estufa.pdf")
        atelie = self.send_file("reserve/atelie.pdf", "03-atelie.pdf")

        first = await self.scan()
        self.assertEqual((first["processed"], first["created"], first["failed"]), (3, 2, 1))
        initial = self.records()
        self.assertEqual({key.rsplit(":", 1)[1] for key in initial}, {abrigo, atelie})
        for raw in initial.values():
            record = json.loads(raw)
            self.assertEqual(record["source"]["pages"], 6)
            self.assertIn(5, record["unreadable"])
            self.assertFalse(any(item["page"] == 5 for item in record["evidence"]))
            self.assertTrue(record["needsReview"])
            self.assertIsNone(record["review"])
            self.assertEqual(record["history"], [])
        queue = await self.client.get("/pdf-queue", headers={"X-LegalFlow": "pdf:v3"})
        self.assertEqual(queue.status_code, 200, queue.text)
        self.assertEqual(queue.json()["folder"]["report"]["issues"],
                         [{"name": "02-estufa.pdf", "reason": "invalid"}])

        key = next(key for key in initial if key.endswith(abrigo))
        reviewed = json.loads(initial[key])
        # A document with unreadable pages may be forwarded, but not approved.
        approval = dict(action="approved", cents=2184000)
        submitted = dict(reviewed, review=approval, history=[
            dict(approval, key=key, original=reviewed["cents"], at="2026-12-23T11:59:00.000Z")
        ])
        denied = await self.client.post("/submissions", json=submitted)
        self.assertEqual(denied.status_code, 422, denied.text)
        self.assertEqual(self.records(), initial)

        review = dict(action="forwarded", cents=reviewed["cents"])
        reviewed.update(review=review, history=[
            dict(review, key=key, original=reviewed["cents"], at="2026-12-23T12:00:00.000Z")
        ])
        receipt = await self.client.post("/submissions", json=reviewed)
        self.assertEqual(receipt.status_code, 200, receipt.text)
        self.assertEqual(receipt.json()["historyCount"], 1)
        preserved = self.records()
        self.assertEqual(json.loads(preserved[key]), reviewed)

        unchanged = await self.scan()
        self.assertEqual((unchanged["processed"], unchanged["failed"]), (0, 1))
        self.assertEqual(self.records(), preserved)

        recovered = self.send_file("development/estufa.pdf", "02-estufa.pdf")
        self.assertNotEqual(recovered, invalid)
        retry = await self.scan()
        self.assertEqual((retry["processed"], retry["pending"], retry["failed"]), (1, 0, 0))
        final = self.records()
        self.assertEqual({identity.rsplit(":", 1)[1] for identity in final},
                         {abrigo, atelie, recovered})
        recovery_key = next(key for key in final if key.endswith(recovered))
        recovered_case = json.loads(final[recovery_key])
        self.assertEqual(recovered_case["source"], {"sha256": recovered, "pages": 6})
        self.assertIsNone(recovered_case["review"])
        self.assertEqual(recovered_case["history"], [])
        self.assertEqual({identity: final[identity] for identity in preserved}, preserved)

        self.assertEqual(self.send_file("reserve/abrigo.pdf", "01-abrigo.pdf"), abrigo)
        self.assertEqual(self.send_file("controls/abrigo-renomeado.pdf", "04-reenvio.pdf"), abrigo)
        with patch("src.intake.inbox", Inbox()):
            duplicate = await self.scan()
        self.assertEqual((duplicate["processed"], duplicate["created"], duplicate["duplicates"],
                          duplicate["failed"]), (4, 0, 4, 0))
        self.assertEqual(self.records(), final)


if __name__ == "__main__":
    unittest.main()
