"""Shade on the table and light through the glazing for each temporary cover.

The rays treat cloth as opaque. The assumed share of light that passes the cloth
is added here. The mat and the vine are open geometry and need no correction."""
import json
from pathlib import Path
import numpy as np

names = json.loads(Path('cases.json').read_text())
cases, dates = names['cases'], names['dates']
through = .10  # estimate for knitted shade cloth
sun = np.loadtxt('sun.csv', delimiter=',').reshape((-1, len(cases), 9))
sky = np.loadtxt('sky.csv', delimiter=',')[:, 3].reshape((len(dates), 5, len(cases)))
cloth = {'dicht': 'kaal', 'half': 'kaal', 'open': 'kaal', 'spandoek': 'kaal',
         'parasol': 'kaal', 'jongDicht': 'jong', 'breed': 'kaal',
         'heelDicht': 'kaal', 'heelHalf': 'kaal', 'heelOpen': 'kaal', 'heelSpandoek': 'kaal'}
def blend(row):
    row = row.copy()
    for name, base in cloth.items():
        i, j = cases.index(name), cases.index(base)
        row[i] = (1 - through) * row[i] + through * row[j]
    return row
out = {}
for i, date in enumerate(dates):
    day = sun[sun[:, 0, 1] == i]
    noon = day[(day[:, 0, 2] >= 720) & (day[:, 0, 2] < 960)]
    light = blend(sky[i, 0])
    beam = blend((day[:, :, 6] * day[:, :, 4]).sum(axis=0))
    table = blend(noon[:, :, 7].mean(axis=0))
    out[date] = {name: {'sky': round(100 * light[k] / light[0]), 'sun': round(100 * beam[k] / beam[0]),
                        'shade': round(100 * (1 - table[k]))} for k, name in enumerate(cases)}
Path(__file__).with_name('shade.json').write_text(json.dumps(out, indent=1) + '\n')
for date, rows in out.items():
    print(date)
    for name, row in rows.items():
        print(f'  {name:10}', row)
