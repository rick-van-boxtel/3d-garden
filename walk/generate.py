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

# Seamless structural timber. V runs along a beam. Keep the same random
# sequence for the stone and sky below, with a second seed for the fine detail.
grain=noise(9,340)
weather=noise(4,24)
phase=x*157+noise(4,9)*1.32+noise(12,46)*.125+.04*grain
knots=[]
for _ in range(19):
    u,v=rng.random(2)
    knots.append((u,v,rng.uniform(.004,.012),rng.uniform(.0028,.0068)))
fibres=noise(90,572)
grit=noise(830,977)
stone_rng=rng
rng=np.random.default_rng(3533)
# Uneven spacing and cathedrals on a near-tangential cut. The integer
# frequencies keep both the displacement and its derivatives periodic.
axis=2*np.pi*(x*5+.065*noise(4,6))
phase+=4.4*np.sin(axis)+.65*noise(6,23)
eyes=np.zeros_like(x)
checks=np.zeros_like(x)
bark=np.zeros_like(x)
for u,v,rx,ry in knots:
    a=((x-u+.5)%1-.5)/rx
    b=((y-v+.5)%1-.5)/ry
    a+=b*rng.uniform(-.45,.45)
    d=np.hypot(a,b)+fibres*.043
    phase-=a*1.75*np.exp(-.18*a*a-.032*b*b)
    core=np.clip((1.12-d)*5,0,1)
    eyes+=core*(.65+.15*np.sin(d*14)+.13*fibres)+.18*np.exp(-d*d*.4)
    bark+=np.exp(-((d-1.04)/.125)**2)
    checks+=np.exp(-((a+.09*grain+.04*fibres)*9)**2-.05*b*b)
late=(.5+.5*np.cos(phase*2*np.pi))**4
sap=noise(5,35)
streak=noise(19,178)
splits=np.clip((streak+.45*grain-2.0)*1.5,0,1)
wood=190+7*weather+5*grain+6*sap-32*late-77*eyes-37*bark-50*checks+5*fibres+4*grit-27*splits
save('douglas',wood[...,None]*[1,.817,.648]+weather[...,None]*[0,2,4]+sap[...,None]*[0,1.8,3])
relief('nerf',.33*late-.09*eyes-.31*bark-.45*checks-.27*splits+.073*grain+.05*fibres,.74)
rng=stone_rng
# The relief and roughness of fired stone are independent of its colour.
pores=noise(580,620)
z=.3*noise(32,32)+.16*noise(149,149)+.095*pores-.53*(pores<-2)
relief('korrel',z,.57)
save('mat',np.repeat((201+20*z+10*noise(17,18))[...,None],3,axis=-1))
# Brightness field for thin clouds on a hemisphere, no baked sun direction.
cloud=sum(noise(k,4*k)*(.55**i) for i,k in enumerate([5,10,20,40,80,160,320]))
save('lucht',np.repeat((cloud*65+84)[...,None],3,axis=-1))
