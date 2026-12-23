"""Use two trusted loopback builds and generated controls only."""
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from score import compare

sys.path.insert(0, str(Path(__file__).resolve().parents[2]))
from evaluation.v104 import fixtures as legacy
from evaluation.v105 import fixtures, holdout, challenge


def run(port, folder, refs):
    if not port.isdecimal() or not 1024 <= int(port) <= 65535:
        raise ValueError("expected local port")
    controls = [dict(id=r["id"], box=r["box"]) for r in refs]
    result = subprocess.run(["node", str(Path(__file__).resolve().parents[1] / "v104/browser.cjs"), port, folder],
                            input=json.dumps(controls), text=True, capture_output=True, check=True, timeout=420)
    return json.loads(result.stdout)


def main(before, after):
    if before == after:
        raise ValueError("use distinct builds")
    report = {}
    for batch in (legacy, fixtures, holdout, challenge):
        with TemporaryDirectory() as folder:
            refs = batch.generate(Path(folder))
            pairs = compare(refs, run(before, folder, refs), run(after, folder, refs))
            for engine, groups in pairs.items():
                report.setdefault(engine, {}).update(groups)
    print(json.dumps(report, indent=2, sort_keys=True))


if __name__ == "__main__":
    main(*sys.argv[1:])
