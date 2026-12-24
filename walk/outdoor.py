"""Pictures for the fence, the brickwork, the concrete and the terrace tiles, made to look
like the real ones. Colours and sizes were read from photos, the pictures are synthetic.
Optional offline step with NumPy, SciPy and Pillow."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt, gaussian_filter, map_coordinates

out=Path(__file__).parent/'maps'
rng=np.random.default_rng(3304)

def noise(shape,ny,nx):
    """Smooth random field that repeats, with ny by nx cells."""
    y=np.arange(shape[0],dtype=np.float32)*ny/shape[0]
    x=np.arange(shape[1],dtype=np.float32)*nx/shape[1]
    grid=rng.normal(size=(ny,nx)).astype(np.float32)
    return map_coordinates(grid,np.meshgrid(y,x,indexing='ij'),mode='grid-wrap',order=1 if ny*nx>40000 else 3)
def save(name,c,quality=90):
    Image.fromarray(np.uint8(np.clip(c,0,255))).save(out/(name+'.webp'),quality=quality,method=5)
def slopes(z,strength):
    # As in generate.py: positive y in the file goes towards negative texture v.
    dx=(np.roll(z,1,1)-np.roll(z,-1,1))*strength
    dy=(np.roll(z,-1,0)-np.roll(z,1,0))*strength
    n=np.stack([dx,dy,np.ones_like(z)],-1)
    return 127.5+127.5*n/np.linalg.norm(n,axis=-1,keepdims=True)
def mix(a,b,t):
    t=np.clip(t,0,1)[...,None]
    return np.asarray(a,np.float32)*(1-t)+np.asarray(b,np.float32)*t
def step(a,b,x):
    t=np.clip((x-a)/(b-a),0,1)
    return t*t*(3-2*t)

# --- Ten planks of 145 mm by 1.8 m, side by side. The grain runs down the picture. ---
h,w,count=2048,204,10
wood=np.zeros((h,2048,3),np.float32)
height=np.zeros((h,2048),np.float32)
for plank in range(count):
    size=(h,w)
    y,x=np.mgrid[:h,:w].astype(np.float32)
    y*=1800/h
    x*=145/w
    # A plank is a flat cut through a cone of year rings. Where the cut comes close to the
    # heart of the tree the rings open into arches.
    heart=rng.uniform(25,120)
    along=np.linspace(0,1,h)
    depth=rng.uniform(10,46)+rng.uniform(-34,34)*(along-.5)+11*np.sin(2*np.pi*(along*rng.uniform(.6,1.5)+rng.random()))
    depth=depth[:,None]+2.2*noise(size,14,3)
    side=x-heart-7*noise(size,4,1)
    field=np.hypot(side,depth)+.45*noise(size,50,9)
    knots=[]
    for _ in range(rng.integers(2,7)):
        knots.append((rng.uniform(8,137),rng.uniform(30,1770),rng.uniform(3.5,8.5),rng.uniform(1.0,1.6)))
    for a,b,r,long in knots:
        d=np.hypot(x-a,(y-b)/long)
        # The rings bend around the knot, further along the plank than across it.
        field+=np.sign(a-heart)*-r*1.5*np.exp(-((x-a)/(r*1.7))**2-((y-b)/(r*5))**2)*np.sign((x-a)*(a-heart)+1e-3)
        field+=r*.9*np.exp(-(d/(r*1.5))**2)
    ring=(field/rng.uniform(4.2,6.6))%1
    late=step(.42,.86,ring)*(1-step(.94,1,ring))
    fibre=noise(size,60,130)*.5+noise(size,150,100)*.35
    grey=np.clip(rng.uniform(.15,.85)+.20*noise(size,7,3)+.10*noise(size,40,26),0,1)
    early=mix([176,138,100],[166,150,133],grey)
    dark=mix([122,76,43],[128,103,80],grey*.8)
    c=early+(dark-early)*(late*.72)[...,None]
    c*=(1+.055*fibre+.035*noise(size,900,60))[...,None]
    # Thin black streaks where the rain runs down.
    streak=step(1.45,2.5,noise(size,16,64))*.38
    c=c*(1-streak[...,None])+np.array([62,54,46])*streak[...,None]
    z=late*.55+.10*fibre
    for a,b,r,long in knots:
        d=np.hypot(x-a,(y-b)/long)+.35*noise(size,240,28)
        halo=np.exp(-np.clip(d-r,0,None)/(r*.55))*.65
        c=c*(1-halo[...,None])+np.array([133,72,38])*halo[...,None]
        inside=1-step(r*.86,r*1.05,d)
        core=mix([98,54,32],[52,31,21],.5+.5*np.cos(d*4.2)*.55-.3*(d/r-.5))
        c=c*(1-inside[...,None])+core*inside[...,None]
        rim=np.exp(-((d-r)/.6)**2)*.6
        c*=(1-rim)[...,None]
        # A dry crack across the heart.
        t=rng.uniform(0,3.1)
        crack=np.exp(-(((x-a)*np.cos(t)+(y-b)*np.sin(t))/.35)**2)*(d<r*.8)
        c*=(1-.55*crack)[...,None]
        z=z*(1-inside)+inside*(.45-.5*crack)-rim*.4
    left=round(plank*2048/count)
    wood[:,left:left+w]=c
    height[:,left:left+w]=z
wood[:,2040:]=wood[:,2036:2037]
save('planken',wood,88)
save('planken-nerf',slopes(height,1.15),86)

# --- Bricks. 24 stretchers of 220 x 62.5 mm and 16 headers, each with half a joint. ---
# Slopes in red and green, brick (white) or mortar (black) in blue.
H,W=1024,2048
colour=np.zeros((H,W,3),np.float32)
z=np.zeros((H,W),np.float32)
mask=np.zeros((H,W),np.float32)
sand=noise((H,W),700,1400)+.6*noise((H,W),260,520)
grit=.5*noise((H,W),240,480)+.35*sand
for row in range(8):
    header=row>5
    for col in range(8 if header else 4):
        cw=256 if header else 512
        size=(128,cw)
        mm=110/256
        y,x=np.mgrid[:128,:cw].astype(np.float32)
        x=x*mm+mm/2
        y=(y+.5)*62.5/128
        full=cw*mm
        # Hand-formed: every edge wavers, the corners are worn.
        waver=1.0*noise(size,3,9 if header else 18)+.45*noise(size,14,60)
        jx,jy=rng.uniform(5.2,7.6),rng.uniform(5.8,7.6)
        lean=rng.uniform(-.006,.006)*(x-full/2)
        dx=np.minimum(x-jx-rng.uniform(0,2),full-jx-x)
        dy=np.minimum(y-jy-lean,62.5-jy-y+lean)
        r=3.2
        inner=np.minimum(np.minimum(dx,dy),r-np.hypot(np.clip(r-dx,0,None),np.clip(r-dy,0,None)))-waver*.75
        on=step(-.45,.45,inner)
        tone=1+.045*noise(size,2,5)+.04*noise(size,9,40)+.055*noise(size,60,240)
        c=np.repeat((tone*128)[...,None],3,-1)
        # Kiss marks of the kiln: a warmer or paler band across the brick.
        if rng.random()<.45:
            at,wide=rng.uniform(.2,.85)*full,rng.uniform(5,16)
            band=np.exp(-np.abs((x-at+1.2*noise(size,6,3))/wide)**4)*rng.uniform(.35,.9)
            c*=1+band[...,None]*np.array([.15,.05,-.06])
        if rng.random()<.35:
            c*=1-.20*step(.3,1.6,noise(size,2,4))[...,None]
        # Small open pores, longer than high.
        many=rng.choice([.4,1,1.8])
        pores=step(2.05-.25*many,2.9-.25*many,noise(size,46,130 if header else 260))
        c*=(1-.62*pores)[...,None]
        # Lime along the rim and a burr of clay at the bottom.
        rim=np.exp(-((inner-.7)/.75)**2)*(.35+.4*np.clip(noise(size,5,20),0,2))
        c+=rim[...,None]*np.array([34,35,34])
        lime=step(1.7,2.8,noise(size,5,14))*.35
        c+=lime[...,None]*(np.array([190,188,182])-c)
        t,l=row*128,col*cw
        s=(slice(t,t+128),slice(l,l+cw))
        mortar=np.repeat((128*(1+.10*sand[s]))[...,None],3,-1)
        # The joint lies deeper. It is darkest right below a brick.
        shade=1-.42*np.exp(-np.clip(-inner,0,None)/2.2)*np.where(y>31,1,.45)
        mortar*=shade[...,None]
        colour[s]=c*on[...,None]+mortar*(1-on[...,None])
        z[s]=on*(3.0+.55*np.clip(inner/3,0,1)-.9*pores)+.30*grit[s]
        mask[s]=on
n=slopes(z,.85)
n[...,2]=mask*255
save('steen',colour,90)
save('steen-vorm',n,92)

# --- Black concrete with lime bloom, for posts and bottom boards. Repeats every metre. ---
size=(1024,1024)
bloom=noise(size,5,14)*.6+noise(size,16,40)*.5+noise(size,60,130)*.32+noise(size,8,170)*.30
fine=noise(size,300,420)
c=mix([49,51,55],[128,133,139],step(-.15,2.1,bloom+.30*fine)*.85)
c*=(1+.05*fine-.20*step(1.9,2.6,noise(size,210,300)))[...,None]
save('beton',c)

# --- Ceramic tiles: cloudy warm grey, pale veins and fine specks. Repeats every 1.7 m. ---
size=(2048,2048)
cloud=noise(size,5,4)*.5+noise(size,13,10)*.45+noise(size,34,27)*.35+noise(size,95,80)*.25
warm=noise(size,6,7)*.6+noise(size,21,18)*.5+.3*noise(size,60,60)
c=mix([203,197,187],[216,211,203],.5+.42*cloud)
c+=step(-.3,1.9,warm)[...,None]*np.array([-6,-9,-15])
bend=noise(size,7,5)*.42+noise(size,26,22)*.10
yy,xx=np.mgrid[:2048,:2048].astype(np.float32)/2048
for tilt,many,power in [(1,2,.5),(2,3,.35)]:
    line=np.abs(((xx*many+yy*tilt+bend)%1)-.5)
    c+=(np.exp(-(line/.006)**2)*power*step(.1,1.1,noise(size,9,9)))[...,None]*np.array([17,17,18])
c-=step(2.75,3.5,noise(size,520,520))[...,None]*np.array([72,74,76])
c+=(1.5*noise(size,1100,1100)+1.6*noise(size,330,330))[...,None]
save('tegel',c)
