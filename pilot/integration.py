"""Offline synthetic ERP and tenant-scoped recovery for Python 3.12."""

from contextlib import closing, contextmanager
import json
import os
from pathlib import Path
import re
import sqlite3
from time import perf_counter_ns
from uuid import uuid4

from pilot.ledger import ACTORS


_SCHEMA = """
CREATE TABLE IF NOT EXISTS erp_meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS erp_record (
    org TEXT NOT NULL,
    id TEXT NOT NULL,
    status TEXT NOT NULL CHECK (status IN ('accepted', 'revoked', 'purged')),
    payload TEXT,
    CHECK ((payload IS NOT NULL) = (status = 'accepted')),
    PRIMARY KEY (org, id)
);
CREATE TABLE IF NOT EXISTS erp_event (
    seq INTEGER PRIMARY KEY,
    org TEXT NOT NULL,
    operation TEXT NOT NULL,
    result TEXT NOT NULL,
    elapsed_us INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS erp_priority (
    org TEXT NOT NULL,
    id TEXT NOT NULL,
    reason TEXT NOT NULL CHECK (reason = 'source'),
    PRIMARY KEY (org, id),
    FOREIGN KEY (org, id) REFERENCES erp_record (org, id)
);
"""
_ID = re.compile(r"[A-Za-z0-9][A-Za-z0-9_.:-]{0,63}")


class IntegrationError(ValueError):
    """An integration failure with a content-free code."""

    def __init__(self, code):
        super().__init__(code)
        self.code = code


def _role(actor, org, roles):
    member = ACTORS.get(actor) if type(actor) is str else None
    if type(org) is not str or not member or member[0] != org or member[1] not in roles:
        raise IntegrationError("forbidden")


def _identifier(value):
    return type(value) is str and _ID.fullmatch(value) is not None


def _normalize(envelope):
    common = {"schema", "id", "outcome", "priority"}
    if type(envelope) is not dict or type(envelope.get("schema")) is not int:
        raise IntegrationError("invalid_format")
    schema = envelope["schema"]
    if schema == 1 and envelope.keys() == common | {"page", "excerpt"}:
        source = {field: envelope[field] for field in ("page", "excerpt")}
    elif schema == 2 and envelope.keys() == common | {"source"}:
        source = envelope["source"]
        if type(source) is not dict or source.keys() != {"page", "excerpt"}:
            raise IntegrationError("invalid_format")
    else:
        raise IntegrationError("invalid_format")

    excerpt = source["excerpt"]
    if (not _identifier(envelope["id"])
            or envelope["outcome"] not in ("requested", "precedent", "merit")
            or envelope["priority"] not in ("normal", "urgent")
            or (envelope["priority"] == "urgent" and envelope["outcome"] != "requested")
            or type(source["page"]) is not int or not 1 <= source["page"] <= 10_000
            or type(excerpt) is not str or not excerpt.strip() or len(excerpt) > 1_000
            or "\x00" in excerpt):
        raise IntegrationError("invalid_content")
    try:
        excerpt.encode("utf-8")
    except UnicodeEncodeError:
        raise IntegrationError("invalid_content") from None

    payload = {"outcome": envelope["outcome"], "priority": envelope["priority"], "source": source}
    return envelope["id"], json.dumps(payload, sort_keys=True, ensure_ascii=False)


def _read_only(path):
    return sqlite3.connect(Path(path).resolve().as_uri() + "?mode=ro", uri=True, autocommit=True)


def _check(conn):
    if conn.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
        raise IntegrationError("integrity_failure")
    if conn.execute("PRAGMA foreign_key_check").fetchone() is not None:
        raise IntegrationError("integrity_failure")


def _meta(conn):
    return dict(conn.execute("SELECT key, value FROM erp_meta"))


def _scope(meta, org, state="ready"):
    if meta.get("org", org) != org:
        raise IntegrationError("forbidden")
    if meta.get("state") != state:
        raise IntegrationError("recovery_required")


def _copy_new(source, destination):
    path = Path(destination)
    try:
        fd = os.open(path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
    except FileExistsError:
        raise IntegrationError("destination_exists") from None
    os.close(fd)
    try:
        with closing(sqlite3.connect(path, autocommit=True)) as copy:
            source.backup(copy)
            _check(copy)
    except BaseException:
        path.unlink(missing_ok=True)
        raise


def _record_map(conn, org):
    return {
        ident: (status, payload, reason)
        for ident, status, payload, reason in conn.execute(
            """SELECT r.id, r.status, r.payload, p.reason FROM erp_record r
            LEFT JOIN erp_priority p ON r.org = p.org AND r.id = p.id WHERE r.org = ?""", (org,)
        )
    }


def _public_records(records):
    result = []
    for ident, (status, payload, reason) in sorted(records.items()):
        item = {"id": ident, "status": status, **(json.loads(payload) if payload else {})}
        if reason is not None and status == "accepted":
            item.update(original_priority=item["priority"], priority="urgent", priority_reason=reason)
        result.append(item)
    return result


def _differences(current, expected):
    return {
        "missing": sorted(expected.keys() - current.keys()),
        "extra": sorted(current.keys() - expected.keys()),
        "divergent": sorted(ident for ident in current.keys() & expected.keys()
                            if current[ident] != expected[ident]),
    }


def _event(conn, org, operation, result, elapsed_us=0):
    conn.execute(
        "INSERT INTO erp_event (org, operation, result, elapsed_us) VALUES (?, ?, ?, ?)",
        (org, operation, result, elapsed_us),
    )


class ERP:
    """Use a dedicated file and a caller-controlled actor in the synthetic sandbox."""

    def __init__(self, path):
        if os.fsdecode(path) in ("", ":memory:"):
            raise IntegrationError("invalid_database")
        self._path = Path(os.fsdecode(path)).absolute()
        try:
            fd = os.open(self._path, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600)
        except FileExistsError:
            pass
        else:
            os.close(fd)
        with closing(self._connect()) as conn:
            tables = {name for (name,) in conn.execute("SELECT name FROM sqlite_schema WHERE type = 'table'")}
            if not tables <= {"erp_meta", "erp_record", "erp_event", "erp_priority"}:
                raise IntegrationError("invalid_database")
            conn.executescript(_SCHEMA)
        with self._transaction(write=True) as conn:
            conn.executemany("INSERT OR IGNORE INTO erp_meta (key, value) VALUES (?, ?)", [
                ("id", uuid4().hex), ("state", "ready"), ("format", "1")
            ])

    def _connect(self):
        conn = sqlite3.connect(self._path, autocommit=True, timeout=2)
        conn.execute("PRAGMA secure_delete = ON")
        conn.execute("PRAGMA foreign_keys = ON")
        return conn

    @contextmanager
    def _transaction(self, *, write=False):
        with closing(self._connect()) as conn:
            conn.execute("BEGIN IMMEDIATE" if write else "BEGIN")
            yield conn
            conn.execute("COMMIT")

    def receive(self, actor, org, envelope, *, fault=None):
        _role(actor, org, {"analyst"})
        started = perf_counter_ns()

        def elapsed():
            return (perf_counter_ns() - started) // 1_000

        if fault not in (None, "unavailable", "before_commit", "after_commit"):
            raise IntegrationError("invalid_fault")
        try:
            with self._transaction(write=True) as conn:
                _scope(_meta(conn), org)
                if fault == "unavailable":
                    raise IntegrationError(fault)
                ident, payload = _normalize(envelope)
                existing = conn.execute(
                    "SELECT status, payload FROM erp_record WHERE org = ? AND id = ?", (org, ident)
                ).fetchone()
                if existing and existing[0] != "accepted":
                    raise IntegrationError("retired_id")
                if existing and existing[1] != payload:
                    raise IntegrationError("content_conflict")
                if existing is None:
                    conn.execute(
                        "INSERT INTO erp_record (org, id, status, payload) VALUES (?, ?, 'accepted', ?)",
                        (org, ident, payload),
                    )
                result = "duplicate" if existing else "accepted"
                if fault == "before_commit":
                    raise IntegrationError(fault)
                _event(conn, org, "receive", fault or result, elapsed())
        except IntegrationError as error:
            if error.code not in {"forbidden", "recovery_required"}:
                with self._transaction(write=True) as conn:
                    _event(conn, org, "receive", error.code, elapsed())
            raise
        if fault == "after_commit":
            raise IntegrationError(fault)
        return {"id": ident, "status": result}

    def retire(self, actor, org, ident, *, purge=False):
        _role(actor, org, {"reviewer"})
        if not _identifier(ident) or type(purge) is not bool:
            raise IntegrationError("invalid_content")
        with self._transaction(write=True) as conn:
            _scope(_meta(conn), org)
            row = conn.execute(
                "SELECT status FROM erp_record WHERE org = ? AND id = ?", (org, ident)
            ).fetchone()
            if row is None:
                raise IntegrationError("record_not_found")
            status = "purged" if purge else "revoked"
            if row[0] in (status, "purged"):
                return {"id": ident, "status": row[0]}
            conn.execute("DELETE FROM erp_priority WHERE org = ? AND id = ?", (org, ident))
            conn.execute("UPDATE erp_record SET status = ?, payload = NULL WHERE org = ? AND id = ?",
                         (status, org, ident))
            _event(conn, org, "retire", status)
            return {"id": ident, "status": status}

    def confirm_urgent(self, actor, org, ident, *, reason):
        """Apply a human priority correction without changing the original envelope."""
        _role(actor, org, {"reviewer"})
        if not _identifier(ident) or reason != "source":
            raise IntegrationError("invalid_content")
        with self._transaction(write=True) as conn:
            _scope(_meta(conn), org)
            row = conn.execute(
                "SELECT status, payload FROM erp_record WHERE org = ? AND id = ?", (org, ident)
            ).fetchone()
            if row is None:
                raise IntegrationError("record_not_found")
            if row[0] != "accepted":
                raise IntegrationError("retired_id")
            payload = json.loads(row[1])
            if payload["outcome"] != "requested":
                raise IntegrationError("incompatible_outcome")
            if payload["priority"] == "normal":
                changed = conn.execute(
                    "INSERT OR IGNORE INTO erp_priority (org, id, reason) VALUES (?, ?, ?)",
                    (org, ident, reason),
                )
                if changed.rowcount:
                    _event(conn, org, "confirm_urgent", "confirmed")
            return {"id": ident, "priority": "urgent"}

    def records(self, actor, org):
        _role(actor, org, {"analyst", "reviewer", "auditor"})
        with self._transaction() as conn:
            _scope(_meta(conn), org)
            return _public_records(_record_map(conn, org))

    def events(self, actor, org):
        _role(actor, org, {"reviewer", "auditor"})
        with self._transaction() as conn:
            _scope(_meta(conn), org)
            return [
                dict(zip(("operation", "result", "elapsed_us"), row))
                for row in conn.execute(
                    "SELECT operation, result, elapsed_us FROM erp_event WHERE org = ? ORDER BY seq", (org,)
                )
            ]

    def metrics(self, actor, org, *, required_urgent=("U-01",)):
        _role(actor, org, {"analyst", "reviewer", "auditor"})
        if type(required_urgent) not in {tuple, list} or not all(map(_identifier, required_urgent)):
            raise IntegrationError("invalid_content")
        with self._transaction() as conn:
            _scope(_meta(conn), org)
            records = _public_records(_record_map(conn, org))
            counts = dict(conn.execute(
                """SELECT result, COUNT(*) FROM erp_event
                WHERE org = ? AND operation = 'receive' GROUP BY result""", (org,)
            ))
        accepted = [item for item in records if item["status"] == "accepted"]
        urgents = {item["id"] for item in accepted if item["priority"] == "urgent" and item["outcome"] == "requested"}
        invalid_priority = any(item["priority"] == "urgent" and item["outcome"] != "requested" for item in accepted)
        required = set(required_urgent)
        missing = sorted(required - urgents)
        interruptions = [code for code in ("before_commit", "after_commit", "unavailable") if counts.get(code)]
        errors = sum(count for code, count in counts.items() if code not in {"accepted", "duplicate"})
        return {
            "attempts": sum(counts.values()), "accepted": len(accepted), "duplicate": counts.get("duplicate", 0),
            "revoked": sum(item["status"] == "revoked" for item in records),
            "purged": sum(item["status"] == "purged" for item in records),
            "errors": errors, "outcomes": counts, "missing_urgent": missing,
            "urgent_expected": len(required), "urgent_received": len(required & urgents),
            "urgent_threshold_pct": 100,
            "alerts": (["urgent_integrity"] if missing or invalid_priority else []) + interruptions,
            "decision": "interrupt" if missing or invalid_priority else "continue",
        }

    def backup(self, actor, org, destination):
        """Create a sealed backup of one organization without touching the live file."""
        _role(actor, org, {"reviewer"})
        with closing(self._connect()) as live, closing(sqlite3.connect(":memory:", autocommit=True)) as staged:
            _scope(_meta(live), org)
            live.backup(staged)
            staged.execute("PRAGMA secure_delete = ON")
            staged.execute("DELETE FROM erp_priority WHERE org != ?", (org,))
            staged.execute("DELETE FROM erp_record WHERE org != ?", (org,))
            staged.execute("DELETE FROM erp_event WHERE org != ?", (org,))
            staged.execute("INSERT OR REPLACE INTO erp_meta VALUES ('org', ?)", (org,))
            staged.execute("UPDATE erp_meta SET value = 'sealed' WHERE key = 'state'")
            staged.execute("VACUUM")
            _copy_new(staged, destination)

    @classmethod
    def restore(cls, actor, org, backup, destination):
        """Copy and validate the sealed backup. Keep it quarantined until replay."""
        _role(actor, org, {"reviewer"})
        try:
            with closing(_read_only(backup)) as saved, closing(sqlite3.connect(":memory:", autocommit=True)) as staged:
                _check(saved)
                saved.backup(staged)
                meta = _meta(staged)
                if meta.get("org") != org:
                    raise IntegrationError("forbidden")
                _scope(meta, org, "sealed")
                if meta.get("format") != "1" or not meta.get("id"):
                    raise IntegrationError("invalid_backup")
                staged.execute("UPDATE erp_meta SET value = 'quarantined' WHERE key = 'state'")
                _copy_new(staged, destination)
        except sqlite3.DatabaseError:
            raise IntegrationError("invalid_backup") from None
        return cls(destination)

    def reconcile(self, actor, org, authoritative_erp, *, replay=False):
        """Compare all IDs to the original ERP, optionally publish its current state."""
        _role(actor, org, {"reviewer"})
        if type(replay) is not bool:
            raise IntegrationError("invalid_content")
        if self._path.resolve() == authoritative_erp._path.resolve():
            raise IntegrationError("invalid_authority")
        with authoritative_erp._transaction(write=True) as source, self._transaction(write=True) as target:
            authority = _meta(source)
            recovered = _meta(target)
            _scope(recovered, org, "quarantined")
            if recovered.get("org") != org or "org" in authority or authority.get("id") != recovered.get("id"):
                raise IntegrationError("invalid_authority")
            _scope(authority, org)
            _check(source)
            _check(target)
            expected = _record_map(source, org)
            before = _differences(_record_map(target, org), expected)
            remaining = before
            if replay:
                target.execute("DELETE FROM erp_priority WHERE org = ?", (org,))
                target.execute("DELETE FROM erp_record WHERE org = ?", (org,))
                target.executemany(
                    "INSERT INTO erp_record (org, id, status, payload) VALUES (?, ?, ?, ?)",
                    [(org, ident, status, payload) for ident, (status, payload, _) in expected.items()],
                )
                target.executemany(
                    "INSERT INTO erp_priority (org, id, reason) VALUES (?, ?, ?)",
                    [(org, ident, reason) for ident, (_, _, reason) in expected.items() if reason is not None],
                )
                target.execute("DELETE FROM erp_event WHERE org = ?", (org,))
                target.executemany(
                    "INSERT INTO erp_event (org, operation, result, elapsed_us) VALUES (?, ?, ?, ?)",
                    source.execute(
                        "SELECT org, operation, result, elapsed_us FROM erp_event WHERE org = ? ORDER BY seq", (org,)
                    ),
                )
                remaining = _differences(_record_map(target, org), expected)
                if any(remaining.values()):
                    raise IntegrationError("integrity_failure")
                _check(target)
                target.execute("UPDATE erp_meta SET value = 'ready' WHERE key = 'state'")
                _event(target, org, "reconcile", "replayed")
            return {**before, "remaining": remaining, "replayed": replay}
