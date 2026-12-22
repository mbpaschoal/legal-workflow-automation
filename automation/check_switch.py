"""Exercise Node-RED → n8n → Node-RED with synthetic PDFs and one temporary database."""

import hashlib
import json
import os
import shutil
import signal
import socket
import sqlite3
import subprocess
import sys
import tempfile
import time
import unittest
from contextlib import closing, contextmanager
from pathlib import Path

import httpx

from src.pdf_intake import CURRENT_READER


ROOT = Path(__file__).resolve().parents[1]
API = "http://127.0.0.1:18726"
N8N_BROKER_PORT = 15681
HEADERS = {"X-LegalFlow": "pdf:v3"}
READER = CURRENT_READER
COMMAND = [sys.executable, "-B", "-m", "automation.monitor"]


class SwitchTest(unittest.TestCase):
    def assert_broker(self, expected):
        with socket.socket() as probe:
            probe.settimeout(1)
            listening = probe.connect_ex(("127.0.0.1", N8N_BROKER_PORT)) == 0
        self.assertEqual(listening, expected, "Only n8n should start the task broker")

    @contextmanager
    def monitor(self, env, log_path):
        with log_path.open("wb") as log:
            process = subprocess.Popen(
                COMMAND, cwd=ROOT, env=env, stdout=log, stderr=subprocess.STDOUT,
                start_new_session=True,
            )
            try:
                yield process
            finally:
                if process.poll() is None:
                    process.send_signal(signal.SIGTERM)
                try:
                    process.wait(timeout=45)
                except subprocess.TimeoutExpired:
                    os.killpg(process.pid, signal.SIGKILL)
                    process.wait()
                    self.fail(f"Monitor did not exit after SIGTERM:\n{log_path.read_text(errors='replace')}")

    def wait_for_scan(self, client, process, log_path, counts):
        deadline = time.monotonic() + 150
        last_queue = None
        while time.monotonic() < deadline:
            if process.poll() is not None:
                break
            try:
                response = client.get("/api/pdf-queue", headers=HEADERS)
            except httpx.TransportError:
                pass
            else:
                if response.status_code != 503:
                    response.raise_for_status()
                    last_queue = response.json()
                    folder = last_queue.get("folder", {})
                    report = folder.get("report")
                    if report and not folder["running"] and all(
                        report.get(key) == value for key, value in counts.items()
                    ):
                        return last_queue
            time.sleep(0.5)
        self.fail(f"Expected scan {counts}, got {last_queue!r}.\n{log_path.read_text(errors='replace')}")

    def assert_queue(self, client, queue, expected, digests, broken=False):
        self.assertEqual(queue["total"], len(digests))
        self.assertEqual({row["sha256"] for row in queue["cases"]}, set(digests))
        self.assertTrue(all(row["reader"] == READER for row in queue["cases"]))
        report = queue["folder"]["report"]
        expected_issues = [{"name": "00-broken.pdf", "reason": "invalid"}] if broken else []
        self.assertGreater(report["at"], 0)
        self.assertEqual(report["issues"], expected_issues)
        response = client.get("/api/pdf-queue", headers=HEADERS, params={
            "sha256": expected["source"]["sha256"], "reader": READER,
        })
        response.raise_for_status()
        # Full snapshot comparison covers the source pages and each ordered excerpt.
        self.assertEqual(response.json(), expected)
        response = client.post("/api/send-pdf", headers=HEADERS, json=expected)
        self.assertEqual(response.status_code, 200, response.text)
        self.assertEqual(response.json(), {
            "key": f"{READER}:{digests[0]}",
            "status": "replayed",
            "needsReview": True,
            "evidenceCount": len(expected["evidence"]),
            "historyCount": len(expected["history"]),
        })

    def assert_database(self, database, expected, digests):
        with closing(sqlite3.connect(f"{database.as_uri()}?mode=ro", uri=True)) as db:
            snapshots = dict(db.execute("SELECT key, snapshot FROM pdf_cases"))
        self.assertEqual(set(snapshots), {f"{READER}:{digest}" for digest in digests})
        self.assertEqual(json.loads(snapshots[f"{READER}:{digests[0]}"]), expected)

    def test_engine_switch(self):
        base = Path(self.enterContext(tempfile.TemporaryDirectory())).resolve()
        inbox = base / "inbox"
        inbox.mkdir()
        database = base / "queue.sqlite3"
        env = dict(os.environ, LEGALFLOW_INBOX=str(inbox), LEGALFLOW_DB=str(database), TMPDIR=str(base))
        client = self.enterContext(httpx.Client(base_url=API, trust_env=False, timeout=5))
        self.assert_broker(False)

        demo = ROOT / "ui/public/peticao-demo.pdf"
        expected = json.loads((ROOT / "examples/pdf-v3.json").read_text(encoding="utf-8"))
        expected["reader"] = READER
        self.assertIs(expected["needsReview"], True)
        digests = [hashlib.sha256(demo.read_bytes()).hexdigest()]
        self.assertEqual(digests[0], expected["source"]["sha256"])
        shutil.copyfile(demo, inbox / "sample.pdf")

        engine = dict(env, LEGALFLOW_ENGINE="node-red")
        log_path = base / "node-red-initial.log"
        with self.monitor(engine, log_path) as process:
            queue = self.wait_for_scan(client, process, log_path, {
                "created": 1, "duplicates": 0, "failed": 0, "pending": 0,
            })
            self.assert_broker(False)
            self.assert_queue(client, queue, expected, digests)
            # Record a human referral before switching. A stale replay must not erase it.
            review = {"action": "forwarded", "cents": expected["cents"]}
            event = dict(review, original=expected["cents"], key=f"{READER}:{digests[0]}",
                         at="2026-12-22T12:00:00.000Z")
            original = expected
            expected = dict(original, review=review, history=[event])
            response = client.post("/api/send-pdf", headers=HEADERS, json=expected)
            self.assertEqual(response.status_code, 200, response.text)
            self.assertEqual(response.json()["status"], "updated")
            shutil.copyfile(demo, inbox / "replay.PDF")
            queue = self.wait_for_scan(client, process, log_path, {
                "created": 1, "duplicates": 1, "failed": 0, "pending": 0,
            })
            self.assert_queue(client, queue, expected, digests)
            duplicate_log = base / "second-monitor.log"
            with self.monitor(engine, duplicate_log) as duplicate:
                self.assertNotEqual(duplicate.wait(timeout=25), 0)
                self.assertIsNone(process.poll())
            self.assertRegex(duplicate_log.read_text(encoding="utf-8"), r"(?i)ocupad|already|instância")
        self.assertEqual(process.returncode, 0, log_path.read_text(encoding="utf-8"))
        self.assert_database(database, expected, digests)

        (inbox / "00-broken.pdf").write_bytes(b"%PDF-invalid")
        for stage, (choice, filename) in enumerate((
            ("n8n", "LF-E01.pdf"),
            ("node-red", "LF-E02.pdf"),
        ), start=2):
            path = ROOT / "evaluation/pdfs" / filename
            digests.append(hashlib.sha256(path.read_bytes()).hexdigest())
            shutil.copyfile(path, inbox / filename)
            log_path = base / f"{stage}-{choice}.log"
            with self.monitor(dict(env, LEGALFLOW_ENGINE=choice), log_path) as process:
                queue = self.wait_for_scan(client, process, log_path, {
                    "created": 1, "duplicates": stage, "failed": 1, "pending": 0,
                })
                self.assert_broker(choice == "n8n")
                stale = client.post("/api/send-pdf", headers=HEADERS, json=original)
                self.assertEqual(stale.status_code, 409, stale.text)
                self.assert_queue(client, queue, expected, digests, broken=True)
            self.assertEqual(process.returncode, 0, log_path.read_text(encoding="utf-8"))
            self.assert_broker(False)
            self.assert_database(database, expected, digests)


if __name__ == "__main__":
    unittest.main(verbosity=2)
