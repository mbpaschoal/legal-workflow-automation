"""Local reader -> automation. Never forward browser filenames or sample IDs."""

import argparse
import json
from pathlib import Path

import httpx

from .pdf_intake import PdfSubmission

HOOK = "http://127.0.0.1:15679/webhook/legalflow-intake"


def deliver(data):
    case = PdfSubmission.model_validate(data)
    with httpx.Client(trust_env=False, timeout=20) as client:
        response = client.post(HOOK, json=case.model_dump(exclude_unset=True))
    if response.status_code in (409, 422):
        return response.status_code, {}
    if response.status_code not in (200, 201):
        return 503, {}
    receipt = response.json()
    if (not isinstance(receipt, dict) or receipt.get("key") != case.key
            or receipt.get("status") not in ("created", "updated", "replayed")
            or receipt.get("historyCount") != len(case.history)
            or receipt.get("evidenceCount") != len(case.evidence)
            or receipt.get("needsReview") is not case.needsReview):
        return 503, {}
    return response.status_code, receipt


def from_export(rows, case_id):
    matches = [r for r in rows if r.get("id") == case_id and "source" in r]
    if len(matches) != 1:
        raise ValueError("Select a single PDF case")
    data = dict(matches[0])
    del data["id"]
    data["source"] = {k: v for k, v in data["source"].items() if k != "name"}
    data.setdefault("reader", "pdf:v3")
    return data


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("export", type=Path)
    parser.add_argument("--id", required=True, type=int)
    args = parser.parse_args()
    try:
        status, result = deliver(from_export(json.loads(args.export.read_text(encoding="utf-8")), args.id))
    except (KeyError, TypeError, ValueError, AttributeError, OSError, httpx.HTTPError):
        raise SystemExit("Check the reader export, selected PDF ID and local automation service.") from None
    print(status, json.dumps(result))
    raise SystemExit(int(status >= 400))
