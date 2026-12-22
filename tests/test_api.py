import unittest

from httpx import ASGITransport, AsyncClient

from src.api import app


class ApiTests(unittest.IsolatedAsyncioTestCase):
    async def asyncSetUp(self):
        self.client = AsyncClient(transport=ASGITransport(app=app), base_url="http://127.0.0.1")
        self.addAsyncCleanup(self.client.aclose)

    async def test_examples(self):
        response = await self.client.get("/api/cases.json")
        result = response.json()
        self.assertEqual(result["mode"], "api")
        self.assertEqual([row["id"] for row in result["cases"]], [1, 3, 2])
        self.assertIsNone(result["cases"][1]["cents"])
        self.assertIsNone(result["cases"][2]["priority"])

    async def test_invalid(self):
        response = await self.client.post("/api/triage", json=[{"id": 1}])
        self.assertEqual(response.status_code, 422)

    async def test_replay_and_conflict(self):
        case = {"id": 1, "evidence": [{"kind": "request", "page": 1, "quote": "Tutela"}]}
        replay = await self.client.post("/api/triage", json=[case, case])
        self.assertEqual(len(replay.json()), 1)
        change = {"id": 1, "evidence": [{"kind": "decision", "page": 1, "quote": "Defiro"}]}
        conflict = await self.client.post("/api/triage", json=[case, change])
        self.assertEqual(conflict.status_code, 409)
