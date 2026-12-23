"""Incidence-weighted potential direct sunlight at rear glass. No weather weighting."""
from pathlib import Path
import numpy as np
import json

root = Path(__file__).parent
rows = np.loadtxt('sun.csv', delimiter=',').reshape((-1,12,9))
dates = json.loads(Path('dates.json').read_text())
day = rows[:,0,1].astype(int)
assert len(dates)==214 and len(np.unique(day))==214
month = np.array([int(d[:2]) for d in dates])[day]

def comparison(mask):
    total = (rows[mask,:,4]*rows[mask,:,6]).sum(axis=0)
    assert total[0]>0
    assert total[6]<=total[2]<=total[7]<=total[0] and total[2]<=total[1]
    return {key:round(100*total[i]/total[0]) for i,key in [(2,'design'),(6,'full'),(7,'young'),(1,'pergola')]}

report = {entry['id']: comparison(day==dates.index(entry['date'])) for entry in json.loads((root/'dates.json').read_text())}
report['months'] = [comparison(month==m) for m in range(6,13)]
report['summer'] = comparison(month<=8)
report['autumn'] = comparison((month>=9)&(month<=11))
(root/'beam.json').write_text(json.dumps(report,indent=2)+'\n')
