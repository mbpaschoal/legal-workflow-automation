"""Local, synthetic-only inbox. Automation supplies a clock tick, never a path."""
import hashlib
import json
import os
import sqlite3
import stat
import subprocess
import threading
import time
from contextlib import closing
from pathlib import Path

from .pdf_intake import CURRENT_READER, PdfSubmission, save_pdf

READER = Path(__file__).resolve().parents[1] / "ui" / "batch.mjs"
BATCH = 10
MAX_BYTES = 10 * 1024 * 1024
QUIET_SECONDS = 3


def fingerprint(s):
    return (s.st_dev, s.st_ino, s.st_size, s.st_mtime_ns, s.st_ctime_ns)


def extract_pdf(data, digest):
    try:
        run = subprocess.run(
            ["node", "--max-old-space-size=384", str(READER)],
            input=data, stdout=subprocess.PIPE, stderr=subprocess.DEVNULL,
            timeout=12, check=False,
        )
    except OSError as error:
        raise RuntimeError("Reader unavailable") from error
    except subprocess.TimeoutExpired:
        return "timeout"
    if not run.stdout:
        raise RuntimeError("Reader unavailable")
    try:
        result = json.loads(run.stdout)
    except ValueError as error:
        raise RuntimeError("Reader unavailable") from error
    if run.returncode:
        return result["error"]
    source = dict(sha256=digest, pages=result.pop("pages"))
    return PdfSubmission.model_validate(dict(result, source=source, reader=CURRENT_READER,
                                              review=None, history=[]))


def ingest_file(db, directory, name, stamp):
    if stamp[2] > MAX_BYTES:
        return "size"
    fd = os.open(name, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK, dir_fd=directory)
    with os.fdopen(fd, "rb") as stream:
        info = os.fstat(fd)
        if not stat.S_ISREG(info.st_mode) or fingerprint(info) != stamp:
            return "pending"
        data = stream.read(MAX_BYTES + 1)
        if len(data) != info.st_size or fingerprint(os.fstat(fd)) != stamp:
            return "pending"
    digest = hashlib.sha256(data).hexdigest()
    key = CURRENT_READER + ":" + digest

    def known():
        table = db.execute("SELECT 1 FROM sqlite_master WHERE type='table' AND name='pdf_cases'")
        return table.fetchone() and db.execute("SELECT 1 FROM pdf_cases WHERE key=?", (key,)).fetchone()

    if known():
        return "duplicate"
    case = extract_pdf(data, digest)
    if isinstance(case, str):
        return case
    if fingerprint(os.stat(name, dir_fd=directory, follow_symlinks=False)) != stamp:
        return "pending"
    try:
        receipt = save_pdf(db, case)
    except ValueError:
        # A reviewer may have submitted the same PDF while it was being read.
        if known():
            return "duplicate"
        raise
    return "created" if receipt["status"] == "created" else "duplicate"


class Inbox:
    """Single local intake worker. SQLite remains authoritative across restarts."""

    def __init__(self):
        self.lock = threading.Lock()
        self.cache = {}
        self.target = None
        self.report = None

    def status(self):
        return dict(running=self.lock.locked(), report=self.report)

    def scan(self, path, database):
        if not self.lock.acquire(blocking=False):
            return {"running": True}
        try:
            if not Path(path).is_absolute() or Path(path).resolve() in (Path.home(), Path("/")):
                raise ValueError("Dedicated absolute directory required")
            directory = os.open(path, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
            try:
                with closing(sqlite3.connect(database)) as db:
                    target = (path, database, os.stat(database).st_ino)
                    if target != self.target:
                        self.cache = {}
                        self.target = target
                    self.report = self._scan(directory, db)
            finally:
                os.close(directory)
        except (OSError, sqlite3.Error, RuntimeError, ValueError):
            self.report = dict(at=int(time.time()), error=True)
            raise
        else:
            # Keep filenames out of automation.
            return {k: v for k, v in self.report.items() if k != "issues"}
        finally:
            self.lock.release()

    def _scan(self, directory, db):
        current = {}
        issues = []
        pending = processed = created = duplicates = 0
        for name in sorted(os.listdir(directory)):
            if name.startswith(".") or not name.lower().endswith(".pdf"):
                continue
            try:
                info = os.stat(name, dir_fd=directory, follow_symlinks=False)
                if not stat.S_ISREG(info.st_mode) or info.st_nlink != 1:
                    continue
                stamp = fingerprint(info)
                if self.cache.get(name, (None,))[0] == stamp:
                    result = self.cache[name][1]
                elif processed >= BATCH or time.time() - info.st_mtime < QUIET_SECONDS:
                    pending += 1
                    continue
                else:
                    processed += 1
                    result = ingest_file(db, directory, name, stamp)
            except FileNotFoundError:
                continue
            except OSError:
                issues.append(dict(name=name, reason="access"))
                continue
            except ValueError:
                result = "invalid"
            if result == "pending":
                pending += 1
                continue
            current[name] = (stamp, result)
            if result == "created":
                created += 1
            elif result == "duplicate":
                duplicates += 1
            else:
                issues.append(dict(name=name, reason=result))
        self.cache = current
        return dict(at=int(time.time()), processed=processed, pending=pending, created=created,
                    duplicates=duplicates, failed=len(issues), issues=issues[:20])


inbox = Inbox()
