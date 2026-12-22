"""Cross-check independently rendered text and page references with pypdf==6.21.4."""
from pathlib import Path
import json
from collections import Counter
from pypdf import PdfReader

ROOT = Path(__file__).resolve().parent


def norm(text):
    return " ".join(text.split())


def verify():
    cases = json.loads((ROOT / "gold.json").read_text(encoding="utf-8"))
    assert len(cases) == len(set(c["id"] for c in cases)) == 20
    assert sorted(Counter(c["category"] for c in cases).values()) == [3,3,3,3,4,4]
    pages = 0
    for case in cases:
        path = ROOT / "pdfs" / (case["id"] + ".pdf")
        texts = [norm(page.extract_text()) for page in PdfReader(path).pages]
        pages += len(texts)
        assert len(texts) == case["pages"]
        assert case["unreadable"] == [i for i,t in enumerate(texts,1) if not t]
        for fact in case["evidence"]:
            assert 1 <= fact["page"] <= len(texts)
            assert norm(fact["quote"]) in texts[fact["page"]-1], (path.name, fact)
        amounts = {e["cents"] for e in case["evidence"] if e["kind"] == "amount"}
        assert case["conflict"] == (len(amounts) > 1)
        assert case["priority"] == (1 if any(e["kind"] == "request" for e in case["evidence"]) else 2)
        if case["cents"] is not None:
            assert amounts == {case["cents"]}
    print(len(cases), "cases,", pages, "pages, all labelled quotes verified")


if __name__ == "__main__":
    verify()
