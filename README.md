# LegalFlow AI

[Português](README.pt-BR.md)

## v16.3 · Which request needs the defense lawyer’s attention first?

[Try the simulation in English](https://mbpaschoal.github.io/legal-workflow-automation/v16.3/#pilot-en) · [Videos and walkthrough](docs/walkthrough-v16.md) · [Case study](docs/case-v16.md#english)

[Requests without headings](evaluation/v16.3/README.md) · The new rule surfaces excerpts for human review. Queue priorities are unchanged. [v16.2](https://mbpaschoal.github.io/legal-workflow-automation/v16.2/)

You’re preparing a bank’s defense. A customer asks the court to halt a charge immediately. After an interrupted transfer, all three records are back in the queue, but the request has lost its urgency flag. How would you catch what the count missed?

1. Start as the **Analyst**. Send the batch with the default settings. Check which record is missing, then retry. Each document should appear once.
2. Switch to **Lawyer**. On page 2 of U-01, the customer asks for relief. Page 3 of P-02 cites an injunction granted in a different case. Check the source and restore U-01’s priority. A request alone is no evidence that the court granted it.
3. Change the monthly caseload from 300 to 150. Under the bank’s other assumptions, estimated annual net benefit drops from BRL 560 to −BRL 2,140. See why expansion is blocked. As the lawyer, choose how to proceed and export the summary.

The defense workflow starts with a distinction that matters in Brazilian banking disputes. Before filing an answer, counsel needs to separate what the claimant wants from what the court has decided. [How the workflow transfers to other fields](#why-legal-operations).

**In the browser**, excerpts and costs are fictional. The pilot cannot monitor folders, authenticate users or contact a court. **With a local installation**, Node-RED can watch a configured folder. The Python and SQLite integration exercise runs separately. Use fictional examples only.

[Setup and architecture](pilot/README.md) · [Verify the results](evaluation/v16/README.md) · [Privacy](docs/data-privacy.md) · [Credits](CREDITS.md) · [Changes](CHANGELOG.md)

![Pilot before the analyst sends three fictional records, shown in Portuguese](docs/pilot-1280.png)
[View at 390 px](docs/pilot-390.png) · [v16.1](https://mbpaschoal.github.io/legal-workflow-automation/v16.1/#pilot-en) · [Original v16 pilot](https://mbpaschoal.github.io/legal-workflow-automation/v16/#pilot-en) · [Legacy index](https://mbpaschoal.github.io/legal-workflow-automation/portfolio/)

## Earlier versions

[New series · Operating assumptions and accessibility](docs/operations.md#english) · [Checks](evaluation/v11/README.md)

**[Open LegalFlow AI v10.5](https://mbpaschoal.github.io/legal-workflow-automation/)** · Document review for Brazilian civil litigation. Switch to **EN**, choose **Review the complaint** and select the defendant’s perspective. Verify allegations, damages and source pages before preparing an answer.

[44-second walkthrough](docs/v10.5-en.webm) · [Text description](docs/walkthrough-v10.5.md#english) · [Portuguese video](docs/v10.5-pt.webm)

[Checking numeric codes](evaluation/v105/README.md#english) · On 24 reserved synthetic codes, an exact option appeared for all 24 in both browsers, up from 23 in WebKit and unchanged in Chromium. The first reading was exact for 18 and 20 respectively. Check the image, especially for letters mixed with digits.

[Exact numeric OCR audit](evaluation/v104/README.md#english) · Synthetic fields only. First reading 30/36, at least one exact alternative 35/36. Individual banking complaints remain unverified.

[Check dates and clipped text](evaluation/v103/README.md#english) · On four unseen scanned pages, assisted crop coverage went from 15/16 to 16/16 targets. Verify each alternative against the image.

[Check stamps and text with a crop](evaluation/v102/README.md#english) · An optional crop recovered one date on four unseen pages, raising coverage from 4/8 to 5/8. Compare the month with the source.

[Banking filings and defenses](evaluation/v101/README.md#english) · Optional smoothing increased holdout coverage from 20 to 21 of 24 targets in both browsers. Check the original page.

v10.0 · [Real scan audit](evaluation/v100/README.md#english) · OCR became available on seven scanner-marked pages. The latest independent sample stayed at 36/45 targets in Chromium and 35/45 in WebKit.

v9.9 · [OCR audit and source review](evaluation/v99/README.md#english) · The WebKit clause regression was fixed. On 48 new synthetic scans, exact amounts stayed at 29/36 in Chromium and 31/36 in WebKit. Both reached 44/48 dates. Verify the source image.

v9.8 · [OCR and source review](evaluation/v98/README.md#english) · Independent synthetic audit, 24/28 amounts in Chromium and 25/28 in WebKit. Both engines repeated one incorrect amount. Verify the original.

v9.7 · [OCR recovery](evaluation/v97/README.md#english) · On 36 new synthetic PDFs, 27/28 amounts and 35/36 dates in Chromium and WebKit. Check both readings against the page.

v9.6 · [Damaged separators](evaluation/v96/README.md#english) · Second reading on 36 new synthetic PDFs, 14 → 25/28 amounts per engine. No overall gain on dates or shadow amounts. Verify the page.

v9.5 · [Shadow and scale tests](evaluation/v95/README.md#english) · WebKit regression fixed. Both browsers retained 18/20 on new synthetic shadows. Verify amounts against the page.

v9.4 · [Currency OCR](evaluation/v94/README.md#english) · Second pass on 40 new synthetic amounts, 40/40 Chromium and 39/40 WebKit. Human verification required.

[Scans with selectable page labels](evaluation/v93/README.md#english) · 14 synthetic complaints, 56 PDF variants. OCR remains separate from queue decisions.

[Individual banking complaints](evaluation/v92/README.md#english) · 4/4 workflows on the first reserve and 1/2 on a further batch before corrections. Editorial texts, no court authentication.

[Real filing evaluation](evaluation/v91/README.md#english) · 31/32 correct workflows after tuning, including 5/5 banking complaints. First-pass results on the reserved and additional batches were 7/9 and 3/7 respectively.

[Three workflows and four PDFs from one case](evaluation/v9/README.md) · [Ten synthetic examples](docs/first-use.md) · [Reader v8.2 tests](evaluation/v82/README.md) · [Português](README.pt-BR.md)

## Why legal operations?

I chose law because of my education and professional experience. Knowing how legal teams work helps me spot where a rushed reading could mistake a request for a court order and where human judgment matters.

This project shows how to turn documents into verifiable information. PDF processing, OCR, page references, duplicate checks and human review are reusable patterns. A financial operations team could adapt them to check amounts and due dates in capital calls. That would require new fields, rules, priorities and validation on a separate document sample. The current implementation targets Brazilian civil litigation.

[Run the local demo with Docker Compose](docs/docker.md)

[Compare OCR readings](evaluation/ocr67/README.md) · Try the [tilted synthetic PDF](evaluation/ocr67/inclinada.pdf). Open it in the app and select **Check with OCR → Read image with OCR**. Both readings can be wrong. Check the original.

[v6.6 OCR stress test](evaluation/ocr66/README.md) · 21 of 60 degraded synthetic pages preserved all three critical lines. Check dates, amounts and negatives against the original.

**v6.3** · [Try the 244-page synthetic PDF](ui/public/blocos-demo.pdf) · [Full-document test and limits](evaluation/defenses/V63.md). Select **Open PDF** to import it.

[Open demo](https://mbpaschoal.github.io/legal-workflow-automation/) · [Português](README.pt-BR.md) · [v10.5 walkthrough](docs/v10.5-en.webm) · [Mobile](docs/mobile.png) · [Case study](docs/discovery.md) · [Credits and licenses](CREDITS.md) · [Security](SECURITY.md)

**Reader v6.2** identifies who requests relief and separates reported claims from the defense’s own motions. [Try a synthetic defense](ui/public/contestacao-demo.pdf) · [Results and limitations](evaluation/defenses/V62.md). Review all defenses manually.

## How a legal team would use it

[Como funciona na prática — explicação em português](README.pt-BR.md#como-funciona-na-prática)

After the bank is served, authorized staff retrieve the complaint, exhibits and any rulings from the court record. LegalFlow helps identify what to verify and which records to request from the client. Plaintiff’s counsel can examine the defense before a reply. Counsel for the appellee can compare a civil appeal against the judgment before responding. The team checks notices and deadlines through official channels.

**Will ten PDFs placed in a company folder enter the queue?** Yes, when using the [configured local inbox](automation/README.md#automatic-inbox). Use synthetic PDFs only. With folder monitoring enabled, Node-RED requests a scan every 15 seconds. LegalFlow reads up to ten PDFs per batch, saves cases and flags urgent requests. The browser can stay closed. Original files remain in place.

**Office example.** An assistant copies 25 PDFs to the inbox. Processing takes at least three batches. A damaged file appears in the failure report while others continue. Identical copies, even under different names, do not create duplicate cases. Open **Queue → Local database → Refresh** to inspect records. Choose **Reopen original** to check the source and **Send to local workflow** to save a decision. The team remains responsible for review.

### Try the manual browser workflow

1. **Choose a document.** In the [public demo](https://mbpaschoal.github.io/legal-workflow-automation/), open **Overview** and select **Try sample PDF**. Use synthetic documents only.
2. **Check the urgency flag.** Page 1 cites a ruling in another case. The actual request for urgent relief appears on page 2. LegalFlow prioritizes the request for review. The team still needs to check whether a court granted it.
3. **Resolve conflicting amounts.** Page 1 says BRL 8,000 and page 3 says BRL 9,000. LegalFlow shows both excerpts and leaves the amount open. Check the original, correct and approve the record, or flag it for review. Flagging it does not message a lawyer.
4. **Choose when to save the case locally.** Select **Send to local workflow** before or after review. The local flow passes excerpts, page references, warnings and saved decisions to the service that records the case, then returns confirmation. The PDF and filename stay in the browser. Check **Queue → Local database** for received cases. Send again after a decision changes to update the same record.

The public demo supports reading and review in the browser. The persistent queue requires the [local setup](automation/README.md). The reader uses Portuguese phrase matching and can miss requests. Image-only pages require human review.

**Reader v6.1** · An appeal may contain both a prior denial and a new request. The update distinguishes the current request from procedural history and cited rulings while preserving page references. [Evaluation on 13 public documents and limitations](evaluation/HOLDOUT.md). Reopening a PDF starts a separate review for the new version. Earlier decisions remain available in history.

**Review every original.** The v6 reader matched both fields on 64 of 65 [known public filings](evaluation/HOLDOUT.md), including two urgent requests missed by v5. This is a regression check. Review the [synthetic stress test](evaluation/stress/README.md) for remaining limitations.

![Litigation review workspace](docs/desktop.png)

## Verify source evidence

In **Overview**, select **Try sample PDF** or open a synthetic Portuguese text PDF (up to 10 MiB and 250 pages). Use the page filters to narrow the evidence. Select an excerpt’s page button to see the original. Page 1 cites a precedent and states BRL 8,000. Page 2 contains the actual request. Page 3 states BRL 9,000. The amount remains unresolved while priority is preserved.

![Page review](docs/pdf-review.png)

PDF.js reads the document in the browser. Export includes filename, SHA-256, pages, quotes, amounts and review. Identical bytes reopen the same case during a session. Portuguese phrase matching can miss alternative wording or complex layouts. Pages without text require manual review. Optional Portuguese OCR assists human review only. The folder monitor runs without OCR.

## Try a disputed amount

Open **Queue** and select LF-003. Two pages give different amounts. Approval requires a value. Use 9000 as a simulated correction or refer the case for verification. Export JSON to inspect the original evidence alongside the decision. Referrals are simulated.

The public site uses precomputed output from Python rules applied to three labelled examples. Decisions stay in the browser. The PDF workflow below runs separately in your browser.

### PDF checks

The reader distinguishes a declared claim amount from percentage-based fee references. If the digits disagree with the parenthetical amount in words, the amount remains unconfirmed and requires review. The comparison covers common Portuguese wording and may miss alternative spelling, text across pages or amounts without the R$ symbol.

![Review warning in a synthetic PDF](docs/amount-check.png)

The reader checks headings and body text for requests and joins lines on the same page to recover amounts separated by legal references. **Limited confidence** means the amount is unresolved or no request was detected. This is a qualitative flag. Check the source and confirm before approving in these cases or after editing an amount. Refer unreadable pages for review. Legacy PDF decisions remain visible in History and require a fresh review with the updated reader.

## Recover and delete decisions

Approve a correction, undo it, then refer the case. Reload and open **History**. Each action records the time and original amount. Undo reopens the review and retains earlier events. **Delete history** removes one case’s decisions. **Reset** clears all local LegalFlow history and closes PDFs after confirmation.

![Decision history](docs/history.png)

Browser localStorage holds identifiers, actions, timestamps and amounts in cents. PDF records use a SHA-256 content identifier. The log omits file bytes, filenames and excerpts. Reopen the same bytes in **Queue** to reconnect the review. Each JSON case retains the initial extraction, current `review` and chronological `history`. Open the PDF in the current session to include it in the export.

Use synthetic data only. Anyone with access to the same profile or code running on the same origin can read or modify this log. It is not tamper-proof. Browser settings can block or clear storage. Avoid simultaneous edits across tabs. Deletion does not affect previous downloads.

## PDF extraction evaluation

[Dataset and method](evaluation/README.md) · [Per-file results](evaluation/RESULTS.md) · [Answer key](evaluation/gold.json)

The first run matched 16/20 synthetic documents. All 39 excerpts were located on the right page, but four labels were wrong. The reader missed three urgent requests and raised one false alert. After tuning the rules, the same 20 cases passed as a regression suite. No claim about real petitions is implied.

## Run the local API and UI

Use Python 3.12, Node 24 and pnpm 11 from the repository root on macOS or Linux.

```sh
python3.12 -m venv .venv
source .venv/bin/activate
python -m pip install -r requirements.txt
python -m unittest discover -s tests -v
node --test ui/*.test.mjs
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

## Local automation

[Run the Node-RED workflow](automation/README.md) with one synthetic JSON case. FastAPI validates the evidence and stores the result in SQLite. The integration test simulates a lost receipt after commit and verifies that retrying creates no duplicate. This local service is separate from the public demo.

With the [local PDF integration](automation/README.md#pdf-reader--leitor-de-pdfs) enabled, **Send to local workflow** saves the selected PDF’s page references, excerpts, review flags and decision history. The file and filename stay in the browser. This button sends one review manually. Folder intake runs separately.

**Queue → Local database** shows PDFs received through the local workflow, with pending, urgent, referred and approved filters. Inspect saved evidence or reopen the original PDF to resume a review. [Local setup and workflow](automation/README.md#stored-pdfs--fila-persistente).

**Why I switched from n8n to Node-RED**

In n8n, a *Webhook* receives manual submissions and a *Schedule Trigger* requests an inbox scan every 15 seconds. I chose Node-RED because *HTTP In* and *Inject* preserve both visual workflows under Apache-2.0. The [n8n license](CREDITS.md) restricts some uses. I kept validation and history in FastAPI and SQLite. If an acknowledgement is lost, I can resend the same case and check its receipt without duplicating the record.

You can verify my architecture decision in the [workflow comparison and rollback guide](automation/README.md#engine-migration--migração-do-motor). Codex implemented the migration and ran the [engine switch tests](automation/check_switch.py).

Search confirmed PDFs by ID prefix or evidence excerpt. Page size defaults to 25. [Results with 10,000 synthetic records](docs/queue-performance.md).
