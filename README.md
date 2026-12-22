# LegalFlow AI

[Open demo](https://mbpaschoal.github.io/legal-workflow-automation/) · [Português](README.pt-BR.md) · [Walkthrough](docs/demo.webm) · [Mobile](docs/mobile.png) · [Case study](docs/discovery.md)

Review synthetic banking petitions in English or Portuguese. Compare the original Portuguese excerpts, inspect urgency, correct an amount or refer a case. Export JSON before reloading to keep a record. Reset starts a new session.

![Petition review workspace](docs/desktop.png)

## Verify source evidence

Select **Try sample PDF** or open a synthetic Portuguese text PDF (up to 10 MB and 50 pages). Use the page filters to narrow the evidence. Select an excerpt’s page button to see the original. Page 1 cites a precedent and states BRL 8,000. Page 2 contains the actual request. Page 3 states BRL 9,000. The amount remains unresolved while priority is preserved.

![Page review](docs/pdf-review.png)

PDF.js reads the document in the browser. Export includes filename, SHA-256, pages, quotes, amounts and review. Identical bytes reopen the same case during a session. Portuguese phrase matching can miss alternative wording or complex layouts. Pages without text require manual review. OCR is outside this version.

## Try a disputed amount

Open **Queue** and select LF-003. Two pages give different amounts. Approval requires a value. Use 9000 as a simulated correction or refer the case for verification. Export JSON to inspect the original evidence alongside the decision. Referrals are simulated.

The public site uses precomputed output from Python rules applied to three labelled examples. Decisions stay in the browser. The PDF workflow below runs separately in your browser.

## Run the local API and UI

Use Python 3.12, Node 24 and pnpm 11 from the repository root on macOS or Linux.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m unittest discover -s tests -v
node --test ui/evidence.test.mjs
cd ui
pnpm install --frozen-lockfile --ignore-scripts
pnpm build
cd ..
python -m uvicorn src.api:app --host 127.0.0.1 --port 8726
```

Open [the local app](http://127.0.0.1:8726/) or [API documentation](http://127.0.0.1:8726/docs). GET /api/cases.json runs the rules on each request. POST /api/triage accepts an array in the [sample format](examples/cases.json). Each request uses an isolated SQLite database. For persistent CLI ingestion run `python src/legalflow.py`.

After building the UI, run `python -m src.api` to generate the static fixture in ui/dist. The gh-pages branch serves the contents of that directory. See [architecture](docs/discovery.md).

## Contract

A case has a positive integer id and ordered evidence. Each item needs a positive page, nonempty quote and kind (request, precedent, decision or amount). Amounts require nonnegative integer cents. A request triggers priority 1. Missing or conflicting amounts require review with a null value. These get priority 2 unless urgent. Ties use ascending case ID.

Each ID represents one immutable submission. A repeated ID with changed evidence rejects the whole batch. The CLI trusts the supplied labels and amounts. It cannot verify the text against an original document or detect the same document under different IDs.
