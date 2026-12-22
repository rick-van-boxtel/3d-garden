"""Bake the same edge-glued hardwood texture for the browser and Cycles."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter

rng=np.random.default_rng(33)
h,w=768,1536
y,x=np.mgrid[:h,:w]
def grain(a,b):
    v=gaussian_filter(rng.standard_normal((h,w)),(a,b),mode='wrap')
    return v/v.std()
# A continuous 2.5 × 1.25 m board. Irregular earlywood and latewood rings,
# occasional eyes and fine pores. The two edges meet when wrapped.
phase=2*np.pi*(y*127/h+.75*grain(54,130)+.046*grain(6,35))
for _ in range(10):
    xx=(x-rng.integers(w)+w/2)%w-w/2
    yy=(y-rng.integers(h)+h/2)%h-h/2
    phase+=yy*np.exp(-((xx/86)**2+(yy/24)**2))*1.42
rings=(.5+.5*np.cos(phase))**4
levels=197+7*grain(16,95)+5*grain(2,34)-17*rings+6*grain(.55,7)+4*grain(.32,.64)
tex=np.clip(levels[:,:,None]*[1,.756,.523],0,255)
Image.fromarray(tex.astype('uint8')).save(Path(__file__).parent/'maps/meubelhout.jpg',quality=92,optimize=True)
