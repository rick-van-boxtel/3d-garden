"""Rebuild seamless synthetic materials. Optional offline step with NumPy, SciPy, Pillow."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates

out=Path(__file__).parent/'maps'
out.mkdir(exist_ok=True)
rng=np.random.default_rng(3303)
n=1024
y,x=np.mgrid[:n,:n]/n

def noise(ny,nx):
    return map_coordinates(rng.normal(size=(ny,nx)),[y*ny,x*nx],mode='grid-wrap',order=3)
def save(name,c):
    Image.fromarray(np.uint8(np.clip(c,0,255))).save(out/(name+'.webp'),quality=87)
def relief(name,z,strength):
    # Positive screen y in the file goes towards negative texture v.
    dx=(np.roll(z,1,1)-np.roll(z,-1,1))*strength
    dy=(np.roll(z,-1,0)-np.roll(z,1,0))*strength
    norm=np.stack([dx,dy,np.ones_like(z)],axis=-1)
    save(name,127.5+127.5*norm/np.linalg.norm(norm,axis=2,keepdims=True))

# Vertical softwood grain, sweeping around eyes with fibres at several scales.
grain=noise(9,340)
weather=noise(4,24)
phase=x*176+noise(4,9)*.84+noise(12,46)*.17+.045*grain
eyes=np.zeros_like(x)
for _ in range(19):
    u,v=rng.random(2)
    a=((x-u+.5)%1-.5)/rng.uniform(.004,.012)
    b=((y-v+.5)%1-.5)/rng.uniform(.005,.014)
    dist=np.hypot(a,b)
    phase+=a*2.7*np.exp(-.32*a*a-.04*b*b)
    eyes+=np.exp(-dist**2)*.92+np.exp(-dist*.95)*np.sin(dist*10)*.39
rings=(.5+.5*np.cos(phase*2*np.pi))**5
fibres=noise(90,572)
wood=179+8*weather+7*grain-24*rings-81*eyes+6*fibres+4*noise(830,977)
save('douglas',wood[...,None]*[1,.789,.591]+weather[...,None]*[0,2,4])
relief('nerf',.26*rings+.16*eyes+.08*grain+.055*fibres,.61)
# The relief and roughness of fired stone are independent of its colour.
pores=noise(580,620)
z=.3*noise(32,32)+.16*noise(149,149)+.095*pores-.53*(pores<-2)
relief('korrel',z,.57)
save('mat',np.repeat((201+20*z+10*noise(17,18))[...,None],3,axis=-1))
# Brightness field for thin clouds on a hemisphere, no baked sun direction.
cloud=sum(noise(k,4*k)*(.55**i) for i,k in enumerate([5,10,20,40,80,160,320]))
save('lucht',np.repeat((cloud*65+84)[...,None],3,axis=-1))
