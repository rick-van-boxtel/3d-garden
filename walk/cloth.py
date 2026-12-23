"""Seamless maps for upholstery and sawn ends. Optional offline step with NumPy and Pillow."""
from pathlib import Path
import numpy as np
from PIL import Image

out=Path(__file__).parent/'maps'
rng=np.random.default_rng(5127)
n=1024
y,x=np.mgrid[:n,:n]/n

def noise(ny,nx):
    """Periodic noise, about ny by nx blobs per tile, unit variance."""
    fy,fx=np.fft.fftfreq(n)*n,np.fft.rfftfreq(n)*n
    keep=np.exp(-(fy[:,None]/ny)**2-(fx/nx)**2)
    z=np.fft.irfft2(np.fft.rfft2(rng.normal(size=(n,n)))*keep,s=(n,n))
    return (z-z.mean())/z.std()
def save(name,c,quality=90):
    Image.fromarray(np.uint8(np.clip(c,0,255))).save(out/(name+'.webp'),quality=quality,method=6)
def relief(name,z,strength):
    # Same orientation as generate.py: use a negative normalScale.y.
    dx=(np.roll(z,1,1)-np.roll(z,-1,1))*strength
    dy=(np.roll(z,-1,0)-np.roll(z,1,0))*strength
    norm=np.stack([dx,dy,np.ones_like(z)],axis=-1)
    save(name,127.5+127.5*norm/np.linalg.norm(norm,axis=2,keepdims=True))
def grey(name,z):
    save(name,np.repeat(z[...,None],3,axis=-1))

# Plain weave: 128 threads per 20.5 cm, with slubs and a melange yarn.
k=128
wobble=.16
X=x*k+wobble*noise(40,14)
Y=y*k+wobble*noise(14,40)
i,j=np.floor(X).astype(int)%k,np.floor(Y).astype(int)%k
def bow(v):
    return np.sqrt(np.clip(1-(2*(v%1)-1)**2,0,1))
warp=bow(X)+.55*(-1.)**i*np.cos(np.pi*(Y-.5))+.10*rng.normal(size=k)[i]
weft=bow(Y)-.55*(-1.)**j*np.cos(np.pi*(X-.5))+.10*rng.normal(size=k)[j]
upper=np.maximum(warp,weft)
fibre=noise(420,420)
relief('weef',upper+.10*fibre,.60)
yarn=np.where(warp>weft,9*rng.normal(size=k)[i]+13*noise(18,130),9*rng.normal(size=k)[j]+13*noise(130,18))
grey('weef-tint',222+yarn*.62+22*(upper-1.1)+4*fibre)

# Boucle: small irregular loops, packed like pebbles, around 6 mm across.
size=6500
centres=rng.random((size,2))
near=np.full((n,n),9.)
owner=np.zeros((n,n),int)
reach=26
for c,(v,u) in enumerate(centres):
    r=np.arange(-reach,reach+1)
    rows,cols=(int(v*n)+r)%n,(int(u*n)+r)%n
    a=rng.uniform(0,np.pi)
    dy,dx=np.meshgrid(r+int(v*n)-v*n,r+int(u*n)-u*n,indexing='ij')
    p,q=dx*np.cos(a)+dy*np.sin(a),dy*np.cos(a)-dx*np.sin(a)
    dist=np.hypot(p/15,q/10)
    grid=np.ix_(rows,cols)
    closer=dist<near[grid]
    near[grid]=np.where(closer,dist,near[grid])
    owner[grid]=np.where(closer,c,owner[grid])
loop=np.sqrt(np.clip(1-near**2,0,1))+.32*rng.random(size)[owner]
relief('boucle',loop+.16*noise(260,260),1.5)
grey('boucle-tint',196+34*np.clip(loop,0,1.2)+9*rng.normal(size=size)[owner]+5*fibre)

# Sawn end of a board: growth rings around a heart below the tile, with rays.
v,u=np.mgrid[:512,:512]/512
angle=np.arctan2(u-.42,v+.55)
r=np.hypot(u-.42,v+.55)+.004*np.sin(9*angle+1)+.002*np.sin(31*angle)
ring=(r*30+.35*np.sin(r*23))%1
wood=203-46*ring**2*(1-np.clip((ring-.93)/.07,0,1))+5*rng.normal(size=r.shape)
wood-=9*(np.sin(angle*420+3*np.sin(r*40))>.93)
save('kops',wood[...,None]*[.93,.70,.47])
print({p.name:p.stat().st_size for p in out.glob('*.webp')})
