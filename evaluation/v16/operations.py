"""Independent, offline QA for the synthetic ERP. Run from the repository root."""

import argparse
from contextlib import closing
from datetime import datetime, timezone
import hashlib
import json
import math
import os
from pathlib import Path
import platform
import resource
import sqlite3
import statistics
import subprocess
import sys
import tempfile
import time


ENTRY = "62f08e5"
PROFILES = ("bank", "firm")
VOLUMES = (30, 300, 900)
REPETITIONS = 3
BUDGET = {"run_seconds": 30, "peak_rss_mib": 128, "p95_commit_ms": 100,
          "typical_throughput_ratio_min": 0.5, "alert_seconds": 60,
          "recovery_seconds": 300, "lost_batches_before_replay": 1}
UPSTREAM_BATCH = ("U-01",)
GOLD = {
    "U-01": ("requested", 2, "Requer a suspensão imediata da cobrança.", "urgent"),
    "P-02": ("precedent", 3, "Em outro processo, foi deferida a liminar.", "normal"),
    "M-03": ("merit", 1, "Pede restituição de R$ 900,00.", "normal"),
}
SOURCES = {
    "NIST SP 800-34 Rev. 1, sections 3.2, 3.6, 4.3 and 4.4":
        ["https://csrc.nist.gov/pubs/sp/800/34/r1/upd1/final",
         "Reference for incident, restoration and verification. Timing limits are internal."],
    "SQLite Online Backup API":
        ["https://www.sqlite.org/backup.html",
         "Snapshot consistency tested with live writes after backup and isolated restore."],
    "SQLite integrity_check":
        ["https://www.sqlite.org/pragma.html#pragma_integrity_check",
         "Database check after restore, before the service can serve reconciled records."],
    "W3C PROV-DM, sections 2.1 and 5.1":
        ["https://www.w3.org/TR/2013/REC-prov-dm-20130430/",
         "Informative reference for validating evidence independently, without a PROV implementation."],
    "OWASP ASVS 5.0.0, V8":
        ["https://github.com/OWASP/ASVS/blob/v5.0.0/5.0/en/0x17-V8-Authorization.md",
         "Informative reference for org and role denials. No content or code redistributed."],
}


def require(condition, expectation):
    if not condition:
        raise AssertionError(expectation)


def actor(org, role):
    return f"{org}-{role}"


def payload(record_id, case, schema=2):
    outcome, page, excerpt, priority = GOLD[case]
    result = {"schema": schema, "id": record_id, "outcome": outcome, "priority": priority}
    if schema == 1:
        result.update(page=page, excerpt=excerpt)
    else:
        result["source"] = {"page": page, "excerpt": excerpt}
    return result


def receive(erp, org, record_id, case, schema=2, **kwargs):
    return erp.receive(actor(org, "analyst"), org, payload(record_id, case, schema), **kwargs)


def read(erp, org):
    return erp.records(actor(org, "reviewer"), org)


def compare(records, expected):
    observed = {}
    repeats = []
    for row in records:
        record_id = row["id"]
        if record_id in observed:
            repeats.append(record_id)
        source = row.get("source", {})
        observed[record_id] = (
            row.get("outcome"), source.get("page"), source.get("excerpt"), row.get("priority"),
        )
    return {
        "missing": sorted(expected.keys() - observed.keys()),
        "extra": sorted(observed.keys() - expected.keys()),
        "divergent": sorted(key for key in expected.keys() & observed.keys()
                            if expected[key] != observed[key]),
        "duplicate": sorted(repeats),
    }


def expect_error(operation, code=None):
    from pilot.integration import IntegrationError

    try:
        operation()
    except IntegrationError as error:
        require(code is None or error.code == code, f"Expected {code}, got {error.code}")
        return error.code
    raise AssertionError(f"Expected integration rejection ({code})")


def run_incident(root):
    from pilot.integration import ERP

    root.mkdir()
    live = ERP(root / "live.sqlite")
    incident_results = []
    for org in PROFILES:
        other = next(profile for profile in PROFILES if profile != org)
        reviewer = actor(org, "reviewer")
        backup = root / f"{org}-checkpoint.sqlite"
        copy = root / f"{org}-recovery.sqlite"
        pending = ("P-02", "M-03")
        start_state = {key: GOLD[key] for key in pending}

        for case in pending:
            require(receive(live, org, case, case, 1)["status"] == "accepted",
                    f"{org} accepted baseline")
        expect_clean(read(live, org), start_state)
        live.backup(reviewer, org, backup)

        start = time.perf_counter()
        expect_error(lambda: receive(live, org, "U-01", "U-01", fault="unavailable"),
                     "unavailable")
        expect_clean(read(live, org), start_state)
        expect_error(lambda: receive(live, org, "U-01", "U-01", fault="before_commit"),
                     "before_commit")
        expect_clean(read(live, org), start_state)
        metrics = live.metrics(reviewer, org)
        require(metrics["decision"] == "interrupt", "Missing urgent request blocks expansion")
        require(metrics["missing_urgent"] == ["U-01"] and "urgent_integrity" in metrics["alerts"],
                "Missing request is identifiable in the alert")
        alert_s = time.perf_counter() - start
        require(alert_s <= BUDGET["alert_seconds"], "Alert missed its deadline")

        expect_error(lambda: receive(live, org, "U-01", "U-01", fault="after_commit"),
                     "after_commit")
        live = ERP(root / "live.sqlite")
        expect_clean(read(live, org), GOLD)
        require(receive(live, org, "U-01", "U-01", 1)["status"] == "duplicate",
                "A retry with a lost ACK must not create a new row")
        expect_clean(read(live, org), GOLD)

        restored = ERP.restore(reviewer, org, backup, copy)
        with closing(sqlite3.connect(copy)) as connection:
            require(connection.execute("PRAGMA integrity_check").fetchall() == [("ok",)],
                    "Restored SQLite copy failed integrity_check")
        expect_error(lambda: read(restored, org), "recovery_required")
        reconciliation = restored.reconcile(reviewer, org, live)
        require(reconciliation["missing"] == list(UPSTREAM_BATCH), "Expected only current lot")
        require(not reconciliation["extra"] and not reconciliation["divergent"],
                "Checkpoint contains unexpected data")
        lost_batches = int(bool(reconciliation["missing"]))
        require(lost_batches <= BUDGET["lost_batches_before_replay"], "RPO exceeded")
        expect_error(lambda: restored.reconcile(actor(org, "analyst"), org, live, replay=True))
        replay = restored.reconcile(reviewer, org, live, replay=True)
        require(not any(replay["remaining"].values()), "ERP reports unexplained records after replay")
        restored = ERP(copy)
        final = compare(read(restored, org), GOLD)
        require(not any(final.values()), f"Restored copy diverges: {final}")
        expect_error(lambda: read(restored, other), "forbidden")
        require(receive(restored, org, "U-01", "U-01")["status"] == "duplicate",
                "Replay must preserve deduplication after reopening")
        expect_clean(read(live, org), GOLD)
        recovered_metrics = restored.metrics(reviewer, org)
        require(recovered_metrics["decision"] == "continue" and not recovered_metrics["missing_urgent"],
                "Operational hold still active after reconciliation")
        recovery_s = time.perf_counter() - start
        require(recovery_s <= BUDGET["recovery_seconds"], "Recovery missed its deadline")
        incident_results.append({
            "profile": org, "missing_before_replay": reconciliation["missing"],
            "lost_batches_before_replay": lost_batches, "after_replay": final,
            "checkpoint_integrity": "ok", "alert_seconds": alert_s, "recovery_seconds": recovery_s,
            "alert_while_missing": metrics["decision"], "accepted_after_lost_ack": 1,
            "decision_after_replay": recovered_metrics["decision"],
        })
    return incident_results


def expect_clean(records, expected):
    difference = compare(records, expected)
    require(not any(difference.values()), f"Independent comparison failed: {difference}")


def run_material_correction(root):
    from pilot.integration import ERP

    root.mkdir()
    path = root / "correction.sqlite"
    erp = ERP(path)
    outcomes = []
    for org in PROFILES:
        analyst, reviewer = actor(org, "analyst"), actor(org, "reviewer")
        original = payload("U-01", "U-01")
        original["priority"] = "normal"
        erp.receive(analyst, org, original)
        receive(erp, org, "P-02", "P-02")
        receive(erp, org, "M-03", "M-03")
        metrics = erp.metrics(reviewer, org)
        expected = compare(read(erp, org), GOLD)
        require(expected["divergent"] == ["U-01"] and metrics["decision"] == "interrupt",
                "A priority mismatch must stop the workflow")
        expect_error(lambda: receive(erp, org, "U-01", "U-01"), "content_conflict")

        backup = root / f"{org}-wrong-priority.sqlite"
        erp.backup(reviewer, org, backup)
        expect_error(lambda: erp.confirm_urgent(analyst, org, "U-01", reason="source"), "forbidden")
        expect_error(lambda: erp.confirm_urgent(reviewer, org, "P-02", reason="source"))
        expect_error(lambda: erp.confirm_urgent(reviewer, org, "U-01", reason=""))
        require(erp.metrics(reviewer, org)["decision"] == "interrupt", "Denials must not clear the hold")
        erp.confirm_urgent(reviewer, org, "U-01", reason="source")
        erp.confirm_urgent(reviewer, org, "U-01", reason="source")
        erp = ERP(path)
        expect_clean(read(erp, org), GOLD)
        require(erp.receive(analyst, org, original)["status"] == "duplicate",
                "Original envelope no longer deduplicates")
        expect_clean(read(erp, org), GOLD)

        copy = root / f"{org}-corrected.sqlite"
        restored = ERP.restore(reviewer, org, backup, copy)
        before = restored.reconcile(reviewer, org, erp)
        require(before["divergent"] == ["U-01"] and not before["missing"] and not before["extra"],
                "Recovery failed to detect the stale priority")
        after = restored.reconcile(reviewer, org, erp, replay=True)
        require(not any(after["remaining"].values()), "Recovery failed to replay the approved priority")
        final = compare(read(restored, org), GOLD)
        require(not any(final.values()), "Independent post-replay comparison failed")
        decision = restored.metrics(reviewer, org)["decision"]
        require(decision == "continue", "Material hold failed to clear after human review")
        confirmations = [
            event for event in restored.events(actor(org, "auditor"), org)
            if event["operation"] == "confirm_urgent"
        ]
        require(len(confirmations) == 1 and confirmations[0]["result"] == "confirmed",
                "Expected one retained audit event for the human decision")
        require(set(confirmations[0]) == {"operation", "result", "elapsed_us"},
                "Audit event contains unexpected fields")
        outcomes.append({"profile": org, "decision_before": metrics["decision"],
                         "decision_after": decision, "stale_priority": before["divergent"],
                         "after_replay": final, "confirmation_audit_events": len(confirmations)})
    return outcomes


def peak_rss_mib():
    rss = resource.getrusage(resource.RUSAGE_SELF).ru_maxrss
    return rss / (1024 * 1024 if platform.system() == "Darwin" else 1024)


def run_priority_guard(root):
    from pilot.integration import ERP

    root.mkdir()
    path = root / "priority-guard.sqlite"
    erp = ERP(path)
    results = []
    for org in PROFILES:
        analyst, reviewer = actor(org, "analyst"), actor(org, "reviewer")
        for case in GOLD:
            receive(erp, org, case, case)
        before = erp.metrics(reviewer, org)
        require(before["accepted"] == 3 and before["urgent_received"] == 1
                and before["decision"] == "continue", "Valid baseline must allow continuation")

        rejected = []
        for schema in (1, 2):
            for index, case in enumerate(("P-02", "M-03")):
                envelope = payload(f"X-{schema}-{index}", case, schema)
                envelope["priority"] = "urgent"
                expect_error(lambda: erp.receive(analyst, org, envelope), "invalid_content")
                rejected.append({"schema": schema, "outcome": envelope["outcome"]})
        expect_clean(read(erp, org), GOLD)
        after = erp.metrics(reviewer, org)
        for field in ("accepted", "duplicate", "urgent_expected", "urgent_received", "decision"):
            require(after[field] == before[field], f"Rejected inputs changed {field}")
        require(after["errors"] - before["errors"] == len(rejected), "Rejected inputs lack error telemetry")

        # Recreate a row accepted by the earlier contract in the disposable fixture.
        legacy = {**payload("P-02", "P-02"), "priority": "urgent"}
        legacy.pop("id")
        legacy.pop("schema")
        with closing(sqlite3.connect(path)) as connection, connection:
            connection.execute("UPDATE erp_record SET payload = ? WHERE org = ? AND id = 'P-02'",
                               (json.dumps(legacy), org))
        defensive = erp.metrics(reviewer, org)
        require(defensive["accepted"] == 3 and defensive["urgent_received"] == 1
                and not defensive["missing_urgent"], "Legacy row inflated qualified urgent count")
        require(defensive["decision"] == "interrupt" and "urgent_integrity" in defensive["alerts"],
                "Legacy row must block despite complete requested urgency")
        with closing(sqlite3.connect(path)) as connection, connection:
            connection.execute("UPDATE erp_record SET payload = ? WHERE org = ? AND id = 'U-01'",
                               (json.dumps(legacy), org))
        impostor = erp.metrics(reviewer, org)
        require(impostor["urgent_received"] == 0 and impostor["missing_urgent"] == ["U-01"],
                "A precedent with the expected ID must fail the urgent requirement")
        results.append({"profile": org, "rejections": rejected, "accepted_before": before["accepted"],
                        "accepted_after": after["accepted"], "qualified_urgent_before": 1,
                        "qualified_urgent_after": after["urgent_received"],
                        "legacy_decision": defensive["decision"], "legacy_alerts": defensive["alerts"],
                        "impostor_qualified_urgent": impostor["urgent_received"]})
    return results


def run_load(volume, root):
    from pilot.integration import ERP

    require(volume in VOLUMES, "Unsupported load")
    samples = {key: [] for key in ("receive", "retry", "read", "metrics", "backup")}
    expected = {org: {} for org in PROFILES}

    def timed(operation, call):
        start = time.perf_counter()
        result = call()
        samples[operation].append((time.perf_counter() - start) * 1000)
        return result

    start = time.perf_counter()
    cpu_start = time.process_time()
    erp = ERP(root / "load.sqlite")
    cases = tuple(GOLD)
    for index in range(volume):
        org = PROFILES[index % len(PROFILES)]
        case = cases[(index // len(PROFILES)) % len(cases)]
        record_id = f"L-{index:04d}"
        expected[org][record_id] = GOLD[case]
        if index % 30 == 0:
            require(peak_rss_mib() < BUDGET["peak_rss_mib"], "Peak RSS stop")
        require(timed("receive", lambda: receive(erp, org, record_id, case))["status"] == "accepted",
                "Unique synthetic ID rejected")
        require(timed("retry", lambda: receive(erp, org, record_id, case, 1))["status"] == "duplicate",
                "Equivalent older envelope did not deduplicate")

    for org in PROFILES:
        expect_clean(timed("read", lambda: read(erp, org)), expected[org])
        timed("metrics", lambda: erp.metrics(actor(org, "reviewer"), org, required_urgent=()))
        timed("backup", lambda: erp.backup(actor(org, "reviewer"), org, root / f"{org}.sqlite"))

    elapsed = time.perf_counter() - start
    cpu = time.process_time() - cpu_start
    rss = peak_rss_mib()
    require(rss < BUDGET["peak_rss_mib"], "Peak RSS stop")
    return {"wall_seconds": elapsed, "cpu_seconds": cpu, "cpu_percent_one_core": 100 * cpu / elapsed,
            "peak_rss_mib": rss, "records_per_second_end_to_end": volume / elapsed,
            "rows_by_profile": {org: len(rows) for org, rows in expected.items()},
            "operation_samples_ms": samples}


def summarize(runs):
    result = {}
    for name in runs[0]["operation_samples_ms"]:
        samples = sorted(value for run in runs for value in run["operation_samples_ms"][name])
        result[name] = {"n": len(samples), "median_ms": statistics.median(samples),
                        "p95_ms": samples[math.ceil(0.95 * len(samples)) - 1]}
    return result


def host_details():
    return {"system": platform.system(), "architecture": platform.machine(),
            "os_release": platform.release(), "logical_cpus": os.cpu_count(),
            "python": platform.python_version(), "sqlite": sqlite3.sqlite_version}


def report():
    from pilot import integration

    measures = []
    stopping_reason = None
    largest_safe_volume = None
    for volume in VOLUMES:
        runs = []
        try:
            for _ in range(REPETITIONS):
                with tempfile.TemporaryDirectory(prefix="erp-v16-load-") as run_path:
                    result = subprocess.run(
                        [sys.executable, "-m", __spec__.name, "--worker", str(volume), run_path],
                        check=True, capture_output=True, text=True, timeout=BUDGET["run_seconds"],
                    )
                    runs.append(json.loads(result.stdout))
        except subprocess.TimeoutExpired:
            stopping_reason = f"wall limit at volume {volume}"
            break
        except subprocess.CalledProcessError as error:
            if "Peak RSS stop" not in error.stderr:
                raise
            stopping_reason = f"RSS limit at volume {volume}"
            break
        statistics_by_op = summarize(runs)
        throughput = statistics.median(run["records_per_second_end_to_end"] for run in runs)
        for run in runs:
            del run["operation_samples_ms"]
        measures.append({"volume": volume, "runs": runs, "operation_latency": statistics_by_op,
                         "median_throughput_records_per_second": throughput})
        if statistics_by_op["receive"]["p95_ms"] > BUDGET["p95_commit_ms"]:
            stopping_reason = f"commit latency limit at volume {volume}"
            break
        if (len(measures) == 3 and throughput <
                BUDGET["typical_throughput_ratio_min"] *
                measures[1]["median_throughput_records_per_second"]):
            stopping_reason = f"throughput degradation at volume {volume}"
            break
        largest_safe_volume = volume

    with tempfile.TemporaryDirectory(prefix="erp-v16-incident-") as directory:
        incidents = run_incident(Path(directory) / "incident")
        corrections = run_material_correction(Path(directory) / "correction")
        priority_guard = run_priority_guard(Path(directory) / "priority-guard")
    return {
        "version": "16.0", "entry_commit": ENTRY, "tested_at_utc": datetime.now(timezone.utc).isoformat(),
        "integration_sha256": hashlib.sha256(Path(integration.__file__).read_bytes()).hexdigest(),
        "sample": "New synthetic QA scenarios and generated corpus, independent of the browser.",
        "host": host_details(),
        "limits": BUDGET, "planned_repetitions": REPETITIONS,
        "measured_load": measures, "saturation_signal": stopping_reason,
        "largest_safe_tested_volume": largest_safe_volume,
        "incident_recovery": incidents,
        "material_correction": corrections,
        "priority_guard": priority_guard,
        "notes": [
            "Volumes are distinct synthetic records evenly split across profiles, per fresh worker.",
            "Throughput includes intake, one equivalent retry per record, two reads, two metrics calls and two backups.",
            "P95 is nearest rank across the three repetitions; wall, CPU and RSS are per worker.",
            "Alert latency was measured at an immediate local metrics poll. No notification transport was exercised.",
            "Fault flags simulate a service interruption and lost acknowledgement, without a real power cut.",
            "An analyst retry cannot edit the original envelope. A simulated reviewer can approve urgency against the source.",
            "Saturation outside this sequential SQLite workload and single machine remains unmeasured.",
            "No carried user data, new dependencies, network or organizational adoption measurements.",
        ],
        "references": SOURCES,
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--worker", nargs=2, metavar=("VOLUME", "DIRECTORY"))
    args = parser.parse_args()
    result = run_load(int(args.worker[0]), Path(args.worker[1])) if args.worker else report()
    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
