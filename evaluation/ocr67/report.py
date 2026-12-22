"""Emit the report table from paired raw outputs, without manual sums."""
import json
import sys
from pathlib import Path
from compare import compare


def table(run):
    yield "| Condição / Condition | Neg. | Afirm. / Pos. | Data / Date | Valor / Amount | Conjunto / Joint | + | − | ≠ |"
    yield "|---|---:|---:|---:|---:|---:|---:|---:|---:|"
    for key, row in compare(run).items():
        paired = [f"{a} → {b}" for a,b in zip(row[:5],row[5:10])]
        yield "| " + " | ".join([key, *paired, *map(str,row[10:13])]) + " |"


if __name__ == "__main__":
    for filename in sys.argv[1:]:
        print(*table(json.loads(Path(filename).read_text())), sep="\n")
