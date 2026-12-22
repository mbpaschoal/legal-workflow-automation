# Local PDF queue · 2026-12-22

[Benchmark](../automation/benchmark_queue.py) · [Correctness checks](../tests/test_queue_scale.py) · [Raw API measurements](queue-measurements.jsonl)

## Method

Run `python -m automation.benchmark_queue` from the repository root after installing the Python requirements. Each temporary SQLite database starts with the previous schema. The generator writes validated synthetic JSON snapshots derived from the three-page sample. It assigns deterministic synthetic identifiers, short excerpts and a mix of 60% pending, 20% referred and 20% approved records. No PDF files are generated. This measures retrieval separately from ingestion, PDF extraction and n8n execution.

The baseline used commit d43a4bf with the same benchmark script copied into automation/. Python 3.12.16 and SQLite 3.55.0. HTTPX ASGITransport against GET /pdf-queue, 30 sequential requests per condition after the first list request. Timings include response serialization and exclude client JSON decoding. P95 uses the 29th sorted observation. The old response included every row. The new first page returns 25 rows and global counts.

| Cases | List | Median ms | P95 ms | JSON bytes | First request ms |
|---:|---|---:|---:|---:|---:|
| 1,000 | Previous | 8.04 | 8.41 | 152,011 | 12.38 |
| 1,000 | Page 1 | 0.57 | 0.68 | 3,909 | 17.05 |
| 10,000 | Previous | 79.92 | 81.11 | 1,520,011 | 80.33 |
| 10,000 | Page 1 | 0.82 | 0.89 | 3,916 | 121.91 |

The first request on an existing database includes a one-time transactional index build. A new database maintains the index from the first submission. The list reads only the requested snapshots. Counts and summaries use the same SQLite read transaction. Separate requests can see changes between pages.

| 10,000 cases | Intake median / P95 ms | Local HTTP through both APIs median / P95 ms |
|---|---:|---:|
| Page 1 | 0.82 / 0.89 | 3.29 / 4.64 |
| Page 400 | 0.89 / 0.92 | 3.26 / 4.33 |
| Search cartao, 1,000 matches | 5.04 / 5.11 | 7.51 / 8.80 |
| Pending urgent, 3,000 matches | 0.82 / 0.84 | — |
| Full synthetic ID | 7.80 / 7.93 | — |

The HTTP column used a persistent HTTPX client on loopback, one warm-up and 30 sequential GET requests per condition to /api/pdf-queue. Browser rendering was excluded. The Chrome check covered pages 1, 2 and 400, returning from detail, search, filters, changing page size and four viewport widths. The automated test compared all 10,000 ordered IDs across 400 pages against an independent expected list.

## Limits

These are local measurements for short synthetic evidence, without concurrent writers. Literal search scans normalized text. Large offsets, longer excerpts, more users and concurrent edits need separate measurements. No production throughput or response-time guarantee is implied.
