"""Summarise the ray study and encode small false-colour floor plans."""
import base64
import io
import json
from pathlib import Path
import numpy as np
from PIL import Image

dates = ['21 december', '15 februari', '21 maart', '15 april', '15 mei',
         '21 juni', '21 juli', '15 augustus', '15 september']
variants = 12
sun = np.loadtxt('sun.csv', delimiter=',').reshape((-1, variants, 9))
sky = np.loadtxt('sky.csv', delimiter=',')[:, 3].reshape((len(dates), 5, variants))
floor = np.fromfile('maps', dtype=np.int32).reshape((len(dates), variants, 106, 108))
palette = np.array([list(bytes.fromhex(c)) for c in
                    ('243951', '396982', '9bbdc0', 'f6df92', 'ffb142', 'd76b29')])
def heatmap(grid):
    levels = np.minimum(grid / 60, 5)
    pixels = np.stack([np.interp(levels, np.arange(6), channel)
                       for channel in palette.T], axis=-1)
    stream = io.BytesIO()
    Image.fromarray(pixels.astype('uint8')).save(stream, format='PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(stream.getvalue()).decode()

def percent(values):
    assert values[0] > 0
    return (100 * values / values[0]).round().astype(int).tolist()

days = []
for i, date in enumerate(dates):
    day = sun[sun[:, 0, 1] == i]
    def direct(bearing):
        rays = day[day[:, 0, 0] == bearing]
        return percent((rays[:, :, 6] * rays[:, :, 4]).sum(axis=0))
    central = day[day[:, 0, 0] == 185]
    midday = central[(central[:, 0, 2] >= 720) & (central[:, 0, 2] < 960)]
    assert len(midday) == 24
    # Compare independently accumulated sunlit areas with the map integrals.
    assert np.allclose(floor[i].sum(axis=(1, 2)) * .05**2,
                       central[:, :, 8].sum(axis=0) * 10, atol=.02)
    assert (central[:, 6, 6] <= central[:, 2, 6] + .00001).all()
    days.append(dict(date=date, direct=direct(185), east=direct(170), west=direct(200),
                     sky=percent(sky[i, 2]), diffuse=percent(sky[i, 0]),
                     shade=((1 - midday[:, :, 7].mean(axis=0)) * 100).round().astype(int).tolist(),
                     maps=[heatmap(floor[i, k]) for k in (0, 6)],
                     minutes=[round(floor[i, k].mean()) for k in (0, 6)]))
Path(__file__).with_name('days.json').write_text(json.dumps(days, indent=2)+'\n')
