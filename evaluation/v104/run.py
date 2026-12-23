"""Run against a trusted, local production build, with no real document inputs."""
import json
from pathlib import Path
import subprocess
import sys
from tempfile import TemporaryDirectory

from fixtures import generate
from score import summarize


def main(port):
    if not port.isdecimal() or not 1024 <= int(port) <= 65535:
        raise ValueError("expected localhost port")
    with TemporaryDirectory() as tmp:
        folder = Path(tmp)
        refs = generate(folder)
        controls = [{k: r[k] for k in ("id", "box")} for r in refs]
        result = subprocess.run(["node", str(Path(__file__).with_name("browser.cjs")), port, tmp],
                                input=json.dumps(controls), text=True, capture_output=True, timeout=240)
        if result.returncode:
            raise RuntimeError("synthetic verification failed: " + result.stderr[:200])
        rows = json.loads(result.stdout)
        if set(rows) != {"chromium", "webkit"}:
            raise ValueError("incomplete run")
        report = {}
        for name, data in rows.items():
            if len(data) != len(refs):
                raise ValueError("unpaired controls")
            report[name] = {"first_set": summarize(refs[:14], data[:14]),
                            "second_set": summarize(refs[14:28], data[14:28]),
                            "third_set": summarize(refs[28:], data[28:])}
        print(json.dumps(report, indent=2))


if __name__ == "__main__":
    main(sys.argv[1])
