"""Exercise the Node reader against real synthetic PDF bytes, outside the live inbox."""
import json
import os
import shutil
import sqlite3
import tempfile
import unittest
from contextlib import closing
from pathlib import Path

from src.inbox import Inbox
from src.pdf_intake import CURRENT_READER


def expected_demo():
    payload = json.loads((Path(__file__).resolve().parents[1] / "examples/pdf-v3.json").read_text(encoding="utf-8"))
    payload["reader"] = CURRENT_READER
    payload["evidence"][0].update(speaker="court", stance="reported")
    return payload


class ReaderTests(unittest.TestCase):
    def test_local_reader(self):
        base = Path(self.enterContext(tempfile.TemporaryDirectory()))
        folder = base / "inbox"
        folder.mkdir()
        db = base / "queue.sqlite3"
        for name in ("sample.pdf", "renamed.PDF"):
            shutil.copyfile("ui/public/peticao-demo.pdf", folder/name)
        (folder/"00-broken.pdf").write_bytes(b"%PDF-invalid")
        for item in folder.iterdir():
            os.utime(item, (100,100))
        inbox = Inbox()
        result = inbox.scan(folder, db)
        self.assertEqual((result["created"],result["failed"],result["duplicates"]), (1,1,1))
        self.assertEqual(inbox.scan(folder,db)["processed"],0)
        with closing(sqlite3.connect(db)) as connection:
            cases = connection.execute("SELECT snapshot FROM pdf_cases").fetchall()
        self.assertEqual([json.loads(row[0]) for row in cases], [expected_demo()])


if __name__ == "__main__":
    unittest.main()
