"""Exercise the local HTTP policy without any listeners or persistent data."""

import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from httpx import ASGITransport, AsyncClient

from src.api import app as reader
from src.intake import app as intake


class LocalPolicyTest(unittest.IsolatedAsyncioTestCase):
    def setUp(self):
        folder = Path(self.enterContext(tempfile.TemporaryDirectory()))
        self.database = folder / "queue.sqlite3"
        self.enterContext(patch.dict(os.environ, {
            "LEGALFLOW_DB": str(self.database),
            "LEGALFLOW_INBOX": "",
            "LEGALFLOW_AUTOMATION": "0",
        }))

    def assert_policy(self, response, status):
        self.assertEqual(response.status_code, status)
        self.assertEqual(response.headers.get("cache-control"), "no-store")
        self.assertEqual(response.headers.get("x-content-type-options"), "nosniff")

    async def test_local_hosts(self):
        for app, path in ((reader, "/api/cases.json"), (intake, "/pdf-queue")):
            async with AsyncClient(
                transport=ASGITransport(app=app), base_url="http://127.0.0.1:8000",
                follow_redirects=False,
            ) as client:
                for host in ("127.0.0.1:8000", "localhost:8000"):
                    with self.subTest(path=path, host=host):
                        response = await client.get(path, headers={
                            "Host": host, "X-LegalFlow": "pdf:v3",
                        })
                        self.assert_policy(response, 200)
                for host in ("example.invalid:8000", "localhost.example.invalid:8000"):
                    with self.subTest(path=path, host=host):
                        response = await client.get(path, headers={"Host": host})
                        self.assertNotIn("location", response.headers)
                        self.assert_policy(response, 400)
                with self.subTest(path=path, host="missing"):
                    request = client.build_request("GET", path, headers={"X-LegalFlow": "pdf:v3"})
                    del request.headers["Host"]
                    response = await client.send(request)
                    self.assertNotIn("location", response.headers)
                    self.assert_policy(response, 400)
                for host, forwarded, status in (
                    ("127.0.0.1:8000", "example.invalid:8000", 200),
                    ("example.invalid:8000", "localhost:8000", 400),
                ):
                    with self.subTest(path=path, host=host, forwarded=forwarded):
                        response = await client.get(path, headers={
                            "Host": host, "X-Forwarded-Host": forwarded, "X-LegalFlow": "pdf:v3",
                        })
                        self.assertNotIn("location", response.headers)
                        self.assert_policy(response, status)

    async def test_invalid_host_cannot_submit(self):
        case = {"id": 42, "evidence": [{
            "page": 1, "kind": "request", "quote": "Requer tutela de urgência.",
        }]}
        async with AsyncClient(
            transport=ASGITransport(app=intake), base_url="http://127.0.0.1:8000",
        ) as client:
            response = await client.post(
                "/submissions", headers={"Host": "example.invalid:8000"}, json=case,
            )
            self.assert_policy(response, 400)
            self.assertFalse(self.database.exists())
            response = await client.post("/submissions", json=case)
            self.assert_policy(response, 201)
            self.assertTrue(response.json()["created"])

    async def test_rejections_and_validation(self):
        for app, queue, submission in (
            (reader, "/api/pdf-queue", "/api/triage"),
            (intake, "/pdf-queue", "/submissions"),
        ):
            async with AsyncClient(
                transport=ASGITransport(app=app), base_url="http://127.0.0.1:8000",
            ) as client:
                with self.subTest(path=queue):
                    self.assert_policy(await client.get(queue), 403)
                with self.subTest(path=submission):
                    self.assert_policy(await client.post(submission, json="invalid"), 422)

    async def test_not_found_and_internal_error(self):
        for app, path, missing, target in (
            (reader, "/api/cases.json", "/api/unknown-local-route", "src.api.triage"),
            (intake, "/pdf-queue", "/unknown-local-route", "src.intake.queue_page"),
        ):
            async with AsyncClient(
                transport=ASGITransport(app=app, raise_app_exceptions=False),
                base_url="http://127.0.0.1:8000",
            ) as client:
                with self.subTest(path=missing):
                    self.assert_policy(await client.get(missing), 404)
                with self.subTest(path=path):
                    marker = "synthetic internal exception detail"
                    with patch(target, side_effect=RuntimeError(marker)) as failure:
                        response = await client.get(path, headers={"X-LegalFlow": "pdf:v3"})
                    failure.assert_called_once()
                    self.assert_policy(response, 500)
                    self.assertNotIn(marker, response.text)
                    self.assertNotIn("Traceback", response.text)


if __name__ == "__main__":
    unittest.main()
