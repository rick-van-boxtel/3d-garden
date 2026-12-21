"""Encode minutes of sunshine in the shared floor-plan colour scale."""
import base64
import io
import numpy as np
from PIL import Image

palette = np.array([list(bytes.fromhex(c)) for c in
                    ('243951', '396982', '9bbdc0', 'f6df92', 'ffb142', 'd76b29')])
def heatmap(grid):
    levels = np.minimum(grid / 60, 5)
    pixels = np.stack([np.interp(levels, np.arange(6), channel)
                       for channel in palette.T], axis=-1)
    stream = io.BytesIO()
    Image.fromarray(pixels.astype('uint8')).save(stream, format='PNG', optimize=True)
    return 'data:image/png;base64,' + base64.b64encode(stream.getvalue()).decode()
