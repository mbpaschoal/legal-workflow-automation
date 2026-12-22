"""End-to-end test. Start the isolated n8n workflow first, without the intake API."""

import json
import os
import socket
import sqlite3
import tempfile
import threading
import time
import unittest
from contextlib import closing
from unittest.mock import patch

import httpx
import uvicorn
from fastapi import FastAPI
from fastapi.responses import JSONResponse

from src.intake import app
from src.legalflow import EXAMPLE

HOOK = "http://127.0.0.1:15679/webhook/legalflow-intake"


class WebhookTest(unittest.TestCase):
    def test_delivery(self):
        case, second, _ = json.loads(EXAMPLE.read_text(encoding="utf-8"))
        client = self.enterContext(httpx.Client(timeout=20, trust_env=False))
        temp = self.enterContext(tempfile.TemporaryDirectory())
        path = temp + "/intake.sqlite3"
        self.enterContext(patch.dict(os.environ, LEGALFLOW_DB=path))
        sock = self.enterContext(socket.socket())
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        sock.bind(("127.0.0.1", 18727))

        def send(data, expected):
            response = client.post(HOOK, json=data)
            self.assertEqual(response.status_code, expected, response.text)
            print(expected, response.text)
            return response.json()

        # Port reserved but not listening yet.
        send(case, 503)
        proxy = FastAPI()
        proxy.mount("/", app)
        lost = False

        @proxy.middleware("http")
        async def lose_first_receipt(request, call_next):
            nonlocal lost
            response = await call_next(request)
            if response.status_code == 201 and not lost:
                lost = True
                return JSONResponse({"detail": "Simulated lost receipt"}, status_code=503)
            return response

        server = uvicorn.Server(uvicorn.Config(proxy, log_level="warning"))
        worker = threading.Thread(target=server.run, kwargs={"sockets": [sock]}, daemon=True)
        worker.start()
        try:
            for _ in range(100):
                if server.started:
                    break
                time.sleep(0.05)
            self.assertTrue(server.started)
            self.assertEqual(send(case, 503)["detail"], "Simulated lost receipt")
            with closing(sqlite3.connect(path)) as db:
                self.assertEqual(db.execute("SELECT COUNT(*) FROM cases").fetchone()[0], 1)
                receipt = send(case, 200)
                self.assertFalse(receipt["created"])
                self.assertEqual((receipt["priority"], receipt["cents"]), (1, 2500000))
                send(dict(case, evidence=case["evidence"][:1]), 409)
                send({"id": 3}, 422)
                self.assertTrue(send(second, 201)["created"])
                self.assertFalse(send(second, 200)["created"])
                self.assertEqual(db.execute("SELECT id, cents FROM cases ORDER BY id").fetchall(),
                                 [(1, 2500000), (2, 1200000)])
        finally:
            server.should_exit = True
            worker.join(5)


if __name__ == "__main__":
    unittest.main()
