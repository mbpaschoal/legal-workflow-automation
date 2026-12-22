# LegalFlow AI

[Português](README.pt-BR.md) · [Design](docs/discovery.md)

Local prototype for a bank's petition review queue. It accepts **pre-labelled synthetic evidence**. PDF parsing and model evaluation are future work.

## Run from the repository root

Use Python 3.9+ with SQLite 3.24+ and the standard library.

```sh
python3 -B src/legalflow.py
python3 -B -m unittest discover -s tests -v
```

The first command imports [three examples](examples/cases.json) into legalflow.sqlite3 and prints all pending rows as [case ID, priority, reason in Portuguese, amount in cents]. Expect IDs 1 and 3 in that order. Run again to verify replay. Use --db :memory: for an isolated run or --input PATH for another JSON array using the example format.

## Contract

A case has a positive integer id and ordered evidence. Each item needs a positive page, nonempty quote and kind (request, precedent, decision or amount). Amounts require nonnegative integer cents. A request triggers priority 1. Missing or conflicting amounts require review with a null value. These get priority 2 unless urgent. Ties use ascending case ID.

Each ID represents one immutable submission. A repeated ID with changed evidence rejects the whole batch. The CLI trusts the supplied labels and amounts. It cannot verify the text against an original document or detect the same document under different IDs.
