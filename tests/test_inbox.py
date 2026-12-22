import json
import os
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path
from unittest.mock import patch

from httpx import ASGITransport, AsyncClient

from src.inbox import Inbox, MAX_BYTES
from src.intake import app
from src.pdf_intake import CURRENT_READER, PdfSubmission, save_pdf


class InboxTests(unittest.TestCase):
    def setUp(self):
        self.root = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.folder = self.root / "inbox"
        self.folder.mkdir()
        self.db = self.root / "db.sqlite3"
        self.worker = Inbox()
        self.read = self.enterContext(patch("src.inbox.extract_pdf", side_effect=self.reader))

    def put(self, name, data=b"synthetic"):
        path = self.folder/name
        path.write_bytes(data)
        os.utime(path, (100, 100))
        return path

    def reader(self, data, digest):
        if data == b"broken":
            return "invalid"
        example = json.loads(Path("examples/pdf-v3.json").read_text())
        example["reader"] = CURRENT_READER
        example["source"]["sha256"] = digest
        return PdfSubmission.model_validate(example)

    def scan(self):
        return self.worker.scan(self.folder, self.db)

    def test_batch_and_replacement(self):
        self.put("00.pdf", b"broken")
        for i in range(12):
            self.put(f"x{i}.PDF", str(i).encode())
        first = self.scan()
        self.assertEqual((first["created"], first["failed"], first["pending"]), (9,1,3))
        self.assertNotIn("issues", first)
        self.assertEqual(self.scan()["created"], 12)
        self.assertEqual(self.scan()["processed"], 0)
        self.put("00.pdf", b"fixed")
        self.assertEqual(self.scan()["created"], 13)
        self.assertEqual(self.scan()["failed"], 0)

    def test_scope_and_copy_in_progress(self):
        self.put("notes.txt")
        self.put(".ignored.pdf")
        (self.folder/"nested").mkdir()
        self.put("nested/ignored.pdf")
        (self.folder/"link.pdf").symlink_to(self.root/"inbox"/"notes.txt")
        os.link(self.folder/"notes.txt", self.folder/"hardlink.pdf")
        with (self.folder/"large.pdf").open("wb") as f:
            f.truncate(MAX_BYTES + 1)
        os.utime(self.folder/"large.pdf", (100,100))
        (self.folder/"writing.pdf").write_bytes(b"partial")
        with patch("src.inbox.QUIET_SECONDS", 3600):
            result = self.scan()
        self.assertEqual((result["failed"],result["pending"]), (1,1))
        self.read.assert_not_called()
        self.put("writing.pdf")
        self.assertEqual(self.scan()["created"], 1)

    def test_duplicate_after_review_and_restart(self):
        self.put("one.pdf")
        self.scan()
        with closing(sqlite3.connect(self.db)) as db:
            key, raw = db.execute("SELECT key,snapshot FROM pdf_cases").fetchone()
            case = json.loads(raw)
            case["review"] = dict(action="approved", cents=900000)
            case["history"] = [dict(case["review"],key=key,original=None,at="2026-12-22T12:00:00.000Z")]
            save_pdf(db, PdfSubmission.model_validate(case))
            self.put("copy.pdf")
            self.worker = Inbox()
            self.assertEqual(self.scan()["duplicates"], 2)
            records = db.execute("SELECT snapshot FROM pdf_cases").fetchall()
            self.assertEqual([json.loads(r[0]) for r in records], [case])
            self.read.assert_called_once()

    def test_busy_and_unavailable(self):
        with self.worker.lock:
            self.assertEqual(self.scan(), {"running":True})
        self.folder.rmdir()
        with self.assertRaises(FileNotFoundError):
            self.scan()
        self.assertTrue(self.worker.status()["report"]["error"])
        self.folder.mkdir()
        self.assertEqual(self.scan()["processed"], 0)

    def test_modified_during_read(self):
        path = self.put("changing.pdf")
        def changed(data, digest):
            path.write_bytes(b"new content")
            return self.reader(data, digest)
        self.read.side_effect = changed
        self.assertEqual(self.scan()["pending"],1)


class FolderApiTests(unittest.IsolatedAsyncioTestCase):
    async def test_disabled_or_missing_header(self):
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://127.0.0.1") as client:
            with patch.dict(os.environ, LEGALFLOW_INBOX=""):
                r = await client.post("/folder/scan", headers={"X-LegalFlow":"folder:v1"})
                self.assertEqual(r.status_code,403)
            with patch.dict(os.environ, LEGALFLOW_INBOX="/invalid"):
                self.assertEqual((await client.post("/folder/scan")).status_code,403)
