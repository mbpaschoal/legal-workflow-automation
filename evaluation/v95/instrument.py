"""Create two test-only UI copies. Use installed UI dependencies, never the live dist."""
from pathlib import Path
from argparse import ArgumentParser
import shutil
import subprocess

ROOT = Path(__file__).resolve().parents[2]


def replace_once(file, needle, value):
    code = file.read_text()
    if code.count(needle) != 1:
        raise ValueError("Check instrumentation against current source")
    file.write_text(code.replace(needle, value))


def build(folder, modules, snapshot, reduce):
    folder.mkdir()
    for rule in (ROOT / ".dockerignore").read_text().splitlines():
        if rule.startswith("!ui/"):
            source = ROOT / rule[1:]
            target = folder / source.relative_to(ROOT / "ui")
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(source, target)
    (folder / "node_modules").symlink_to(modules.resolve(), target_is_directory=True)
    if not reduce:
        replace_once(folder / "alternate.ts", "const resample = Math.min", "const resample = false && Math.min")
    # Add only dimensions to the worker result. Do not change the input or OCR text.
    replace_once(folder / "ocr.worker.ts", "self.postMessage({text,second,angle,color})",
                 "self.postMessage({text,second,angle,color,qaDimensions:[original.width,original.height,image.width,image.height]})")
    subprocess.run(["node","node_modules/typescript/bin/tsc","--noEmit"], cwd=folder, check=True)
    subprocess.run(["node","node_modules/vite/bin/vite.js","build"], cwd=folder, check=True)
    api = folder / "dist/api"
    api.mkdir(exist_ok=True)
    shutil.copyfile(snapshot, api / "cases.json")


if __name__ == "__main__":
    parser = ArgumentParser(description=__doc__)
    for arg in ("destination","modules","snapshot"):
        parser.add_argument(arg,type=Path)
    args = parser.parse_args()
    args.destination.mkdir(mode=0o700)
    for enabled in (False,True):
        build(args.destination / ("on" if enabled else "off"), args.modules, args.snapshot, enabled)
