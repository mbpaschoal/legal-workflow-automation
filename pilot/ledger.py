"""Persist the synthetic case dossier in a caller-owned local SQLite file.

Actor IDs select fixed simulation roles. The caller owns the local trust boundary,
including the database file and the choice of actor. This module needs no server.
"""

from contextlib import closing, contextmanager
from datetime import datetime, timezone
import json
import os
import re
import sqlite3
from types import MappingProxyType


KINDS = ("initial", "receipt", "injunction", "defense", "reply", "judgment", "appeal")
OUTCOMES = frozenset({"requested", "granted", "denied", "challenged", "precedent"})
PRIORITIES = frozenset({"normal", "high", "urgent"})
ACTORS = MappingProxyType({
    f"{org}-{role}": (org, role)
    for org in ("bank", "firm")
    for role in ("analyst", "reviewer", "auditor")
})

_ACTION_ROLES = MappingProxyType({
    "create": "analyst",
    "submit": "analyst",
    "review": "reviewer",
    "revoke": "analyst",
    "resend": "analyst",
    "reopen": "analyst",
    "detach": "analyst",
    "attach": "analyst",
    "link": "analyst",
    "unlink": "analyst",
    "relink": "analyst",
})
_DOCUMENT_CHANGE = {
    "review": ({"pending"}, None),
    "revoke": ({"pending", "approved", "rejected"}, "revoked"),
    "resend": ({"revoked"}, "pending"),
    "reopen": ({"approved", "rejected"}, "pending"),
}
_IDENTIFIER = re.compile(r"[A-Za-z0-9][A-Za-z0-9_.:-]{0,95}")
_MAX_INT = 2**53 - 1
_SCHEMA = """
CREATE TABLE IF NOT EXISTS dossier (
    org TEXT NOT NULL,
    case_id TEXT NOT NULL,
    revision INTEGER NOT NULL,
    state TEXT NOT NULL,
    PRIMARY KEY (org, case_id)
);
CREATE TABLE IF NOT EXISTS dossier_event (
    org TEXT NOT NULL,
    case_id TEXT NOT NULL,
    revision INTEGER NOT NULL,
    actor TEXT NOT NULL,
    operation_key TEXT NOT NULL,
    expected_revision INTEGER NOT NULL,
    event TEXT NOT NULL,
    PRIMARY KEY (org, case_id, revision),
    UNIQUE (org, case_id, actor, operation_key),
    FOREIGN KEY (org, case_id) REFERENCES dossier (org, case_id)
);
"""


class LedgerError(ValueError):
    """Stable machine-readable failure without case or document data."""

    def __init__(self, code):
        super().__init__(code)
        self.code = code


def _actor_role(actor, org):
    identity = ACTORS.get(actor) if type(actor) is str else None
    if not identity or type(org) is not str or identity[0] != org:
        raise LedgerError("forbidden")
    return identity[1]


def _object(value, required, optional=()):
    if type(value) is not dict or not set(required) <= value.keys() <= set(required).union(optional):
        raise LedgerError("invalid_payload")


def _identifier(value):
    if type(value) is not str or _IDENTIFIER.fullmatch(value) is None:
        raise LedgerError("invalid_identifier")


def _integer(value, minimum):
    if type(value) is not int or not minimum <= value <= _MAX_INT:
        raise LedgerError("invalid_payload")


def _text(value, maximum):
    if type(value) is not str or not value.strip() or len(value) > maximum or "\x00" in value:
        raise LedgerError("invalid_payload")
    try:
        value.encode("utf-8")
    except UnicodeEncodeError:
        raise LedgerError("invalid_payload") from None


def _choice(value, choices):
    if type(value) is not str or value not in choices:
        raise LedgerError("invalid_payload")


def _source(value):
    _object(value, {"page", "excerpt"})
    _integer(value["page"], 1)
    _text(value["excerpt"], 1000)


def _validate(action, payload):
    if action == "create":
        _object(payload, ())
    elif action == "submit":
        _object(payload, {"doc_id", "version", "kind", "source", "priority", "findings"})
        _identifier(payload["doc_id"])
        _integer(payload["version"], 1)
        _choice(payload["kind"], KINDS)
        _choice(payload["priority"], PRIORITIES)
        _source(payload["source"])
        findings = payload["findings"]
        if type(findings) is not list or len(findings) > 100:
            raise LedgerError("invalid_payload")
        for finding in findings:
            _object(finding, {"request_id", "outcome", "source"}, {"amount_cents"})
            _identifier(finding["request_id"])
            _choice(finding["outcome"], OUTCOMES)
            _source(finding["source"])
            if "amount_cents" in finding:
                _integer(finding["amount_cents"], 0)
            if finding["outcome"] in {"granted", "denied"} and payload["kind"] not in {"injunction", "judgment"}:
                raise LedgerError("incompatible_outcome")
    elif action in _DOCUMENT_CHANGE or action in {"detach", "attach"}:
        required = {"doc_id", "version", "reason"}
        if action == "review":
            required.add("decision")
        _object(payload, required)
        _identifier(payload["doc_id"])
        _integer(payload["version"], 1)
        _text(payload["reason"], 500)
        if action == "review":
            _choice(payload["decision"], {"approved", "rejected"})
    elif action == "link":
        _object(payload, {"link_id", "from_doc", "from_version", "to_doc", "to_version"})
        for field in ("link_id", "from_doc", "to_doc"):
            _identifier(payload[field])
        for field in ("from_version", "to_version"):
            _integer(payload[field], 1)
    else:
        _object(payload, {"link_id", "reason"})
        _identifier(payload["link_id"])
        _text(payload["reason"], 500)


def _current(state, doc_id, version):
    document = state["documents"].get(doc_id)
    if document is None:
        raise LedgerError("document_not_found")
    if version != document["current_version"]:
        raise LedgerError("stale_version")
    return document["versions"][str(version)]


def _check_endpoints(state, link):
    if link["from_doc"] == link["to_doc"]:
        raise LedgerError("invalid_link")
    for endpoint in ("from", "to"):
        doc_id = link[f"{endpoint}_doc"]
        version = _current(state, doc_id, link[f"{endpoint}_version"])
        association = state["documents"][doc_id]["association"]["status"]
        if version["status"] in {"revoked", "rejected"} or association != "attached":
            raise LedgerError("invalid_link")


def _end_links(state, doc_id, event, reason):
    for link in state["links"].values():
        if link["status"] == "linked" and doc_id in (link["from_doc"], link["to_doc"]):
            link.update(status="unlinked", changed_revision=event["revision"], reason=reason)


def _submit(state, data, event):
    doc_id = data["doc_id"]
    document = state["documents"].get(doc_id)
    if document is None:
        document = {
            "kind": data["kind"],
            "current_version": 0,
            "versions": {},
            "association": {"status": "attached", "changed_revision": event["revision"], "reason": None},
        }
    if data["version"] != document["current_version"] + 1:
        raise LedgerError("stale_version")
    if data["kind"] != document["kind"]:
        raise LedgerError("kind_mismatch")
    _end_links(state, doc_id, event, "superseded_version")
    document["current_version"] = data["version"]
    document["versions"][str(data["version"])] = {
        **data,
        "status": "pending",
        "review": None,
        "submitted_revision": event["revision"],
    }
    state["documents"][doc_id] = document


def _change_document(state, action, data, event):
    doc_id = data["doc_id"]
    version = _current(state, doc_id, data["version"])
    allowed, status = _DOCUMENT_CHANGE[action]
    if version["status"] not in allowed:
        raise LedgerError("invalid_transition")
    if action == "review" and state["documents"][doc_id]["association"]["status"] != "attached":
        raise LedgerError("invalid_transition")
    version["status"] = status or data["decision"]
    version["review"] = None
    if action == "review":
        version["review"] = {
            "actor": event["actor"],
            "decision": data["decision"],
            "reason": data["reason"],
            "revision": event["revision"],
            "at": event["at"],
        }
    if action == "revoke":
        _end_links(state, doc_id, event, "revoked_document")
    elif version["status"] == "rejected":
        _end_links(state, doc_id, event, "rejected_document")


def _change_association(state, action, data, event):
    doc_id = data["doc_id"]
    version = _current(state, doc_id, data["version"])
    association = state["documents"][doc_id]["association"]
    if action == "detach":
        status, opposite = "detached", "attached"
    else:
        status, opposite = "attached", "detached"
    if association["status"] != opposite:
        raise LedgerError("invalid_transition")
    association.update(status=status, changed_revision=event["revision"], reason=data["reason"])
    if action == "detach":
        _end_links(state, doc_id, event, "detached_document")
    elif version["status"] in {"approved", "rejected"}:
        version.update(status="pending", review=None)


def _change_link(state, action, data, event):
    link = state["links"].get(data["link_id"])
    if action == "link":
        if link is not None:
            raise LedgerError("link_exists")
        _check_endpoints(state, data)
        state["links"][data["link_id"]] = {
            **data, "status": "linked", "changed_revision": event["revision"], "reason": None
        }
        return

    if link is None:
        raise LedgerError("link_not_found")
    if action == "unlink":
        if link["status"] != "linked":
            raise LedgerError("invalid_transition")
        status = "unlinked"
    else:
        if link["status"] != "unlinked":
            raise LedgerError("invalid_transition")
        _check_endpoints(state, link)
        status = "linked"
    link.update(status=status, changed_revision=event["revision"], reason=data["reason"])


def _consolidate(state):
    kinds = set()
    findings = []
    current = {}
    rejected_reviews = []
    for doc_id, document in state["documents"].items():
        version = document["versions"][str(document["current_version"])]
        rejected_reviews.extend(
            {"doc_id": doc_id, "version": item["version"], **item["review"]}
            for item in document["versions"].values()
            if item["status"] == "rejected"
        )
        if version["status"] in {"revoked", "rejected"} or document["association"]["status"] != "attached":
            continue
        current[doc_id] = version
        kinds.add(version["kind"])
        findings.extend({
            **item,
            "doc_id": version["doc_id"],
            "version": version["version"],
            "kind": version["kind"],
            "priority": version["priority"],
            "submitted_revision": version["submitted_revision"],
            "status": version["status"],
        } for item in version["findings"])
    findings.sort(key=lambda item: item["submitted_revision"])
    rejected_reviews.sort(key=lambda item: item["revision"])

    inactive_links = {}
    linked_evidence = {doc_id: [] for doc_id, version in current.items() if version["kind"] == "initial"}
    for link_id, link in state["links"].items():
        if link["status"] == "unlinked":
            inactive_links[link_id] = link
            continue
        left, right = link["from_doc"], link["to_doc"]
        for initial, evidence in ((left, right), (right, left)):
            if initial in linked_evidence and evidence in current:
                version = current[evidence]
                linked_evidence[initial].append({
                    "link_id": link_id,
                    **{field: version[field] for field in ("doc_id", "version", "kind", "source", "status")},
                })

    requests = {}
    for item in findings:
        if item["outcome"] != "precedent":
            requests.setdefault(item["request_id"], []).append(item)

    conflicts = []
    missing_requests = []
    for request_id, items in requests.items():
        outcomes = {item["outcome"] for item in items}
        if "requested" not in outcomes:
            missing_requests.append(request_id)
        rulings = [item for item in items if item["outcome"] in {"granted", "denied"}]
        if {"granted", "denied"} <= outcomes:
            conflicts.append({"request_id": request_id, "type": "ruling_disagreement", "evidence": rulings})
        for outcome in ("requested", "granted", "denied", "challenged"):
            amounts = [item for item in items if item["outcome"] == outcome and "amount_cents" in item]
            if len({item["amount_cents"] for item in amounts}) > 1:
                conflicts.append({
                    "request_id": request_id,
                    "type": "amount_disagreement",
                    "outcome": outcome,
                    "evidence": amounts,
                })

    return {
        **state,
        "findings": findings,
        "inactive_links": inactive_links,
        "linked_evidence": linked_evidence,
        "rejected_reviews": rejected_reviews,
        "missing": [kind for kind in KINDS if kind not in kinds],
        "missing_requests": missing_requests,
        "conflicts": conflicts,
    }


def _json(value):
    return json.dumps(value, ensure_ascii=False, sort_keys=True, separators=(",", ":"))


class Ledger:
    """A dossier store for Python 3.12+ with local transaction and role controls."""

    def __init__(self, path):
        database = os.fsdecode(path)
        if database in {"", ":memory:"}:
            raise LedgerError("invalid_database")
        self._path = os.path.abspath(database)
        with closing(self._connect()) as conn:
            conn.executescript(_SCHEMA)

    def _connect(self):
        conn = sqlite3.connect(self._path, timeout=2, autocommit=True)
        conn.execute("PRAGMA foreign_keys = ON")
        return conn

    @contextmanager
    def _transaction(self, *, write=False):
        try:
            with closing(self._connect()) as conn:
                conn.execute("BEGIN IMMEDIATE" if write else "BEGIN")
                yield conn
                conn.execute("COMMIT")
        except sqlite3.OperationalError as error:
            code = getattr(error, "sqlite_errorcode", 0) & 0xFF
            if code in (sqlite3.SQLITE_BUSY, sqlite3.SQLITE_LOCKED):
                raise LedgerError("storage_busy") from None
            raise

    @staticmethod
    def _load(conn, org, case_id):
        return conn.execute(
            "SELECT revision, state FROM dossier WHERE org = ? AND case_id = ?",
            (org, case_id),
        ).fetchone()

    def apply(self, actor, org, case_id, action, payload, *, key, expected_revision):
        """Append one event and apply its projection, or return a matching prior event."""
        role = _actor_role(actor, org)
        if type(action) is not str or _ACTION_ROLES.get(action) != role:
            raise LedgerError("forbidden")
        _identifier(case_id)
        _identifier(key)
        _integer(expected_revision, 0)
        _validate(action, payload)

        with self._transaction(write=True) as conn:
            previous = conn.execute(
                """SELECT expected_revision, event FROM dossier_event
                WHERE org = ? AND case_id = ? AND actor = ? AND operation_key = ?""",
                (org, case_id, actor, key),
            ).fetchone()
            if previous is not None:
                prior = json.loads(previous[1])
                if (previous[0], prior["action"], prior["payload"]) != (expected_revision, action, payload):
                    raise LedgerError("idempotency_conflict")
                return prior

            row = self._load(conn, org, case_id)
            if row is None and action != "create":
                raise LedgerError("case_not_found")
            revision = row[0] if row else 0
            if revision != expected_revision:
                raise LedgerError("stale_revision")
            if row and action == "create":
                raise LedgerError("case_exists")

            event = {
                "revision": revision + 1,
                "action": action,
                "actor": actor,
                "payload": payload,
                "at": datetime.now(timezone.utc).isoformat(),
            }
            if row is None:
                state = {"org": org, "case_id": case_id, "documents": {}, "links": {}}
            else:
                state = json.loads(row[1])
                if action == "submit":
                    _submit(state, payload, event)
                elif action in _DOCUMENT_CHANGE:
                    _change_document(state, action, payload, event)
                elif action in {"detach", "attach"}:
                    _change_association(state, action, payload, event)
                else:
                    _change_link(state, action, payload, event)
            state["revision"] = event["revision"]
            conn.execute(
                """INSERT INTO dossier (org, case_id, revision, state) VALUES (?, ?, ?, ?)
                ON CONFLICT (org, case_id) DO UPDATE SET revision = excluded.revision, state = excluded.state""",
                (org, case_id, event["revision"], _json(state)),
            )
            conn.execute(
                """INSERT INTO dossier_event (org, case_id, revision, actor, operation_key, expected_revision, event)
                VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (org, case_id, event["revision"], actor, key, expected_revision, _json(event)),
            )
            return event

    def read(self, actor, org, case_id):
        """Return a dossier projection to any of its organization's roles."""
        _actor_role(actor, org)
        _identifier(case_id)
        with closing(self._connect()) as conn:
            row = self._load(conn, org, case_id)
            if row is None:
                raise LedgerError("case_not_found")
            return _consolidate(json.loads(row[1]))

    def export(self, actor, org, case_id):
        """Export one organization's dossier and corresponding event history."""
        if _actor_role(actor, org) not in {"reviewer", "auditor"}:
            raise LedgerError("forbidden")
        _identifier(case_id)
        with self._transaction() as conn:
            row = self._load(conn, org, case_id)
            if row is None:
                raise LedgerError("case_not_found")
            events = conn.execute(
                "SELECT event FROM dossier_event WHERE org = ? AND case_id = ? ORDER BY revision",
                (org, case_id),
            )
            return {
                "case": _consolidate(json.loads(row[1])),
                "events": [json.loads(event) for (event,) in events],
            }
