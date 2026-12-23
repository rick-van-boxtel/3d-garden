"""Normalise each unfurnished layout against the empty garden on the same day.

Pass the scratch directories of an early spring, a late spring and a wisteria
run, in that order. The main run is the current directory."""
import json
import sys
from pathlib import Path
import numpy as np
from heatmap import heatmap

root = Path(__file__).parent
seasons = json.loads((root / 'seasons.json').read_text())
def load(folder):
    folder = Path(folder)
    sun = np.loadtxt(folder / 'sun.csv', delimiter=',').reshape((-1, 12, 9))
    sky = np.loadtxt(folder / 'sky.csv', delimiter=',')[:, 3].reshape((len(seasons), 5, 12))
    return sun, sky

sun, sky = load('.')
floor = np.fromfile('maps', dtype=np.int32).reshape((len(seasons), 12, 106, 108))
cases = ['nu', 'pergola', 'beide', 'zonderRanken', 'kabels', 'volPergola', 'volBeide',
         'jong', 'open60', 'half120', 'open120', 'overkapping']
keys = ['sky', 'm1', 'm2', 'm3', 'm4', 'sun', 'east', 'west']

def relative(values):
    assert values[0] > 0
    return np.rint(100 * values[:len(cases)] / values[0]).astype(int)

def direct(day, bearing):
    rays = day[day[:, 0, 0] == bearing]
    return relative((rays[:, :, 6] * rays[:, :, 4]).sum(axis=0))

out = {}
for i, season in enumerate(seasons):
    day = sun[sun[:, 0, 1] == i]
    metrics = np.stack([relative(row) for row in sky[i]] + [direct(day, b) for b in (182, 177, 187)])
    assert np.all(metrics[:, 0] == 100)
    assert np.all(metrics[:, 2] <= metrics[:, 1])
    assert np.all(metrics[:, 1] <= metrics[:, 3])
    # The dense canopy never passes more light, thinner variants never less.
    assert np.all(metrics[:, 5:7] <= metrics[:, 1:3])
    assert np.all(metrics[:, 2:3] <= metrics[:, 7:11])
    stats = {case: dict(zip(keys, row.tolist())) for case, row in zip(cases, metrics.T)}
    central = day[day[:, 0, 0] == 182]
    assert np.allclose(floor[i].sum(axis=(1, 2)) * .05**2,
                       central[:, :, 8].sum(axis=0) * 10, atol=.02)
    for case, grid in zip(cases[:3], floor[i]):
        stats[case]['minutes'] = round(grid.mean())
        stats[case]['map'] = heatmap(grid)
    out[season['id']] = stats
# Only the main layouts for the other springs and the other climber.
for name, folder in zip(['vroeg', 'laat', 'blauweregen'], sys.argv[1:4], strict=True):
    sun, sky = load(folder)
    for i, season in enumerate(seasons):
        day = sun[sun[:, 0, 1] == i]
        metrics = [relative(row) for row in sky[i]] + [direct(day, 182)]
        out[season['id']][name] = {
            case: dict(zip(keys, (int(row[k]) for row in metrics)))
            for k, case in [(1, 'pergola'), (2, 'beide'), (6, 'volBeide')]}
(root / 'room.json').write_text(json.dumps(out, indent=2) + '\n')
