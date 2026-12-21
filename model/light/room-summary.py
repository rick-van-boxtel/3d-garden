"""Normalise the unfurnished winter cases against the same empty garden."""
import json
from pathlib import Path
import numpy as np
from heatmap import heatmap

sun = np.loadtxt('sun.csv', delimiter=',').reshape((-1, 12, 9))
sky = np.loadtxt('sky.csv', delimiter=',')[:, 3].reshape((5, 12))

def relative(values):
    assert values[0] > 0
    return np.rint(100 * values[:5] / values[0]).astype(int)

def direct(bearing):
    rays = sun[sun[:, 0, 0] == bearing]
    return relative((rays[:, :, 6] * rays[:, :, 4]).sum(axis=0))

metrics = np.stack([relative(row) for row in sky] + [direct(b) for b in (185, 170, 200)])
assert np.all(metrics[:, 0] == 100)
assert np.all(metrics[:, 2] <= metrics[:, 1])
assert np.all(metrics[:, 1] <= metrics[:, 3])
stats = {case: dict(zip(['sky', 'm1', 'm2', 'm3', 'm4', 'sun', 'east', 'west'], row.tolist()))
         for case, row in zip(['nu', 'pergola', 'beide', 'zonderRanken', 'kabels'], metrics.T)}
floor = np.fromfile('maps', dtype=np.int32).reshape((12, 106, 108))
central = sun[sun[:, 0, 0] == 185]
assert np.allclose(floor.sum(axis=(1, 2)) * .05**2,
                   central[:, :, 8].sum(axis=0) * 10, atol=.02)
for case, grid in zip(['nu', 'pergola', 'beide'], floor):
    stats[case]['minutes'] = round(grid.mean())
    stats[case]['map'] = heatmap(grid)
Path(__file__).with_name('room.json').write_text(json.dumps(stats, indent=2) + '\n')
