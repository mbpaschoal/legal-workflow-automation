"""Offline paired release check. Synthetic benchmark only. No automatic approval."""
import json
from pathlib import Path
import sys


METADATA = {'baseline': {'build': 'build12f', 'commit': 'c31fe80', 'version': 'v12'},
 'candidate': {'build': 'build13a', 'version': 'v13'},
 'method': {'candidate_mode': 'mixed field verification enabled for all controls',
            'literal': 'NFC, outer whitespace trimmed, case and internal whitespace retained',
            'phase': 'initial crop and widened reread when the initial crop has output',
            'privacy': 'loopback GET allowlist, no WebSocket, downloads or persistent state',
            'provenance': 'page 1, crop geometry and accessible reading-channel labels',
            'warning': 'dedicated code disagreement or explicit human-review abstention'},
 'sample': {'regression': 4,
            'reserve': 20,
            'sources': {'fixtures.py': 'b0de6a98254c1ad55f105675dd794970fedbf4ff5bd406e22c32e693da6e3f5f',
                        'reserve.py': 'e12c9ecb91a2dd3d6d2c18609d998b7dd2e6a1f6a3f314643c9cc949aeebe0d9'},
            'synthetic_only': True}}


def inspect(report):
    if {k:v for k,v in report.items() if k != "engines"} != METADATA:
        raise ValueError("version, sources or protocol changed")
    decisions = []
    expected = {"regression105-a": {"mixed": 2}, "regression105-b": {"mixed": 2},
                "reserve13-a": {"mixed": 6, "code": 3, "blank": 1},
                "reserve13-b": {"mixed": 6, "code": 3, "blank": 1}}
    if set(report["engines"]) != {"chromium", "webkit"}:
        raise ValueError("missing engine")
    for engine, batches in report["engines"].items():
        if set(batches) != set(expected):
            raise ValueError("changed benchmark")
        for batch, types in batches.items():
            if set(types) != set(expected[batch]):
                raise ValueError("missing stratum")
            for kind, item in types.items():
                size = expected[batch][kind]
                phases = {"initial", "fields"} if kind == "blank" else {"initial", "wide", "fields"}
                if set(item) != phases or item["fields"] != size:
                    raise ValueError("invalid denominator")
                for phase in ("initial", "wide"):
                    if phase not in item and phase == "wide" and kind == "blank":
                        continue
                    old, new = (item[phase][k] for k in ("before", "after"))
                    risk = ["false_fill"] if kind == "blank" else ["omission", "wrong", "exact_missing"]
                    quality = [] if kind == "blank" else ["exact_standard", "exact"]
                    for block in (old, new):
                        n = block["fields_read"]
                        if type(n) is not int or n != size:
                            raise ValueError("invalid field count")
                        if any(type(x) is not int or not 0 <= x <= n for x in block.values()):
                            raise ValueError("invalid count")
                        required = {"fields_read", "attributed", "legacy_disagreement", "warned", "abstained"}
                        if kind == "blank":
                            required.update(["false_fill", "false_fill_without_warning"])
                        else:
                            required.update("exact wrong exact_with_wrong wrong_without_warning omission exact_missing exact_standard exact_contrast exact_scale exact_native".split())
                        reasons = {"abstention_"+name for name in ("conflict","format","unverified","empty","ambiguous")}
                        if not required <= block.keys() <= required | reasons:
                            raise ValueError("missing or unknown metric")
                        if sum(block.get(key,0) for key in reasons) != block["abstained"]:
                            raise ValueError("inconsistent abstention")
                        if block is old and (block["abstained"] or block["warned"] != block["legacy_disagreement"]):
                            raise ValueError("inconsistent baseline")
                        if kind != "blank" and (block["exact"] + block["exact_missing"] != n or
                            block["exact"] + block["wrong"] - block["exact_with_wrong"] + block["omission"] != n or
                            any(block["exact_"+c] > block["exact"] for c in ("standard","contrast","scale","native"))):
                            raise ValueError("inconsistent accuracy")
                        filled = block["false_fill"] if kind=="blank" else n-block["omission"]
                        if block["attributed"] != filled:
                            raise ValueError("missing attribution")
                    if old["fields_read"] != new["fields_read"]:
                        raise ValueError("unpaired phase")
                    alarms = [key for key in risk if new[key] > old[key]]
                    alarms += [key for key in quality if new[key] < old[key]]
                    unflagged = "false_fill_without_warning" if kind == "blank" else "wrong_without_warning"
                    if new["warned"] != size or new[unflagged] or new["abstained"] != new["fields_read"]:
                        alarms.append("manual review")
                    if alarms:
                        decisions.append((engine, batch, kind, phase, alarms))
    return decisions


if __name__ == "__main__":
    failures = inspect(json.loads(Path(sys.argv[1]).read_text()))
    print("HOLD" if failures else "HUMAN REVIEW", failures)
    sys.exit(int(bool(failures)))
