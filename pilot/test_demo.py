import json
from pathlib import Path
from tempfile import TemporaryDirectory
import subprocess
import unittest
from .demo import DOCUMENTS, Ledger, seed


class Handoff(unittest.TestCase):
    def test_browser_and_local_sources_match_across_replay(self):
        command = "import {dossierSources as docs} from './ui/dossier.ts';console.log(JSON.stringify(docs))"
        rows=json.loads(subprocess.check_output(["node","--input-type=module","-e",command],
                    cwd=Path(__file__).resolve().parents[1]))
        self.assertEqual([(x["id"], x["page"], x["quote"]) for x in rows],
                         [(x[0], x[3], x[4]) for x in DOCUMENTS])
        with TemporaryDirectory() as folder:
            path=Path(folder)/"test.sqlite"
            seed(Ledger(path))
            original=Ledger(path).export("bank-auditor","bank","DEMO-15")
            seed(Ledger(path))
            replay=Ledger(path).export("bank-auditor","bank","DEMO-15")
            self.assertEqual(replay,original)
            self.assertEqual(len(replay["events"]),17)
            self.assertEqual(len(replay["case"]["linked_evidence"]["initial"]),6)
            self.assertEqual(replay["case"]["missing"],[])
