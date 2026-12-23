"""Run identical synthetic controls against the v12 and v13 loopback builds."""

import argparse
import hashlib
import json
from pathlib import Path
import subprocess
from tempfile import TemporaryDirectory

from evaluation.v105 import fixtures
from evaluation.v13 import reserve
from evaluation.v13.score import compare


def run(port, build, mode, folder, refs):
    # Keep the field truth out of the browser, including each control's kind.
    controls = [{"id": ref["id"], "box": ref["box"]} for ref in refs]
    run_result = subprocess.run(
        ["node", str(Path(__file__).with_name("browser.cjs")), str(port), folder, build, mode],
        input=json.dumps(controls),
        text=True,
        capture_output=True,
        timeout=900,
    )
    if run_result.returncode:
        raise RuntimeError(f"{mode} failed: {run_result.stderr[:500]}")
    return json.loads(run_result.stdout)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("port", type=int)
    parser.add_argument("baseline")
    parser.add_argument("candidate")
    options = parser.parse_args()
    if not 1024 <= options.port <= 65535 or options.baseline == options.candidate:
        parser.error("distinct local builds on a nonprivileged port required")

    with TemporaryDirectory(prefix="legalflow-v13-") as folder:
        regression = [
            {**ref, "group": "regression105-" + ref["group"]}
            for ref in fixtures.generate(folder) if ref["kind"] == "mixed"
        ]
        refs = regression + reserve.generate(folder)
        if len(regression) != 4 or len(refs) != 24:
            raise ValueError("unexpected size of frozen control sets")

        before = run(options.port, options.baseline, "before", folder, refs)
        after = run(options.port, options.candidate, "after", folder, refs)

    report = {
        "baseline": {"version": "v12", "commit": "c31fe80", "build": options.baseline},
        "candidate": {"version": "v"+options.candidate[5:7], "build": options.candidate},
        "sample": {"regression": 4, "reserve": 20, "synthetic_only": True,
                   "sources": {Path(m.__file__).name: hashlib.sha256(Path(m.__file__).read_bytes()).hexdigest()
                               for m in (fixtures, reserve)}},
        "method": {
            "literal": "NFC, outer whitespace trimmed, case and internal whitespace retained",
            "candidate_mode": "mixed field verification enabled for all controls",
            "phase": "initial crop and widened reread when the initial crop has output",
            "warning": "dedicated code disagreement or explicit human-review abstention",
            "provenance": "page 1, crop geometry and accessible reading-channel labels",
            "privacy": "loopback GET allowlist, no WebSocket, downloads or persistent state",
        },
        "engines": compare(refs, before, after),
    }
    print(json.dumps(report, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
