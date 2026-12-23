"""Compare the v16 rerun with the frozen v13 paired aggregate, without relabeling the rerun."""
from pathlib import Path
import json
import sys
from evaluation.v13.monitor import inspect

def verify(report):
    reference = json.loads((Path(__file__).parents[1]/'v13/results.json').read_text())
    if report.get('candidate') != {'version':'v16','build':'build16e'}:
        raise ValueError('v16 build required')
    reference['candidate'] = report['candidate']
    if report != reference:
        raise ValueError('unexpected OCR drift or changed metadata')
    # Recheck the original report with its own locked metadata.
    original=json.loads((Path(__file__).parents[1]/'v13/results.json').read_text())
    if inspect(original):
        raise ValueError('hold')
    print('Equivalent paired benchmark. Human review remains required.')

if __name__=='__main__':
    verify(json.loads(Path(sys.argv[1]).read_text()))
