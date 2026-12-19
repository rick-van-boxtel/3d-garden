"""Generate seamless material maps for the garden (Python, Pillow, numpy, scipy)."""
from pathlib import Path
import numpy as np
from PIL import Image
from scipy.ndimage import map_coordinates
root = Path(__file__).parent / 'maps'
root.mkdir(exist_ok=True)
rng = np.random.default_rng(33)
n = 1024
y,x = np.mgrid[:n,:n]/n
def noise(w,h=None):
    h = h or w
    return map_coordinates(rng.normal(size=(h,w)), [y*h,x*w], mode='grid-wrap',order=1)
def save(name,base,detail,tint=(1,1,1)):
    rgb = np.array(base)+detail[...,None]*np.array(tint)
    Image.fromarray(rgb.clip(0,255).astype('uint8')).save(root/(name+'.jpg'),quality=92)
fine = noise(n)
stone = noise(9)*3+noise(24)*3+noise(60)*3+noise(140)*3+noise(360)*4+fine*6
save('steen',[186,175,161],stone)
save('klei',[105,74,63],stone+noise(500)*10+noise(90)*5,(1.2,1,.85))
save('grond',[76,59,45],noise(35)*7+noise(116)*11+noise(210)*15+fine*17,(1.1,1,.8))
save('gras',[96,137,49],noise(7)*6+noise(17)*5+noise(52)*6+noise(120)*6+noise(320,149)*12+fine*16,(1.05,1,.57))
u = x + noise(14,3)*.004+noise(34,8)*.001
for a,b in rng.uniform(.03,.97,(45,2)):
    r = ((x-a)**2+((y-b)*.47)**2)**.5
    u += (x-a)*np.exp(-2200*r*r)*1.8
    stone -= 122*np.exp(-11000*r*r) + 35*np.cos(1030*r)*np.exp(-2100*r*r)
grain = np.sin(u*1150+noise(32,5)*2)+.4*np.sin(u*2300)
save('hout',[173,147,117],stone*.83+grain*9+noise(250,6)*9+noise(520,25)*7+noise(25,4)*9+fine*4,(1,.98,.89))

# Rounded roof ballast, with a mix of warm sandstone, cream quartz and grey pebbles.
from scipy.spatial import cKDTree
centres=rng.random((2800,2))
d,idx=cKDTree(centres,boxsize=1).query(np.stack((x,y),axis=-1),k=2)
palette=np.array([[153,134,106],[199,162,100],[113,108,100],[181,166,146],
                  [219,213,196],[85,78,73],[146,127,99],[132,128,121]])
base=palette[rng.integers(len(palette),size=len(centres))[idx[:,:,0]]]
dist=d[:,:,0]/(d[:,:,1]+1e-8)
relief=np.sqrt(np.clip(1-dist**2,0,1))
shade=(np.roll(relief,1,1)-np.roll(relief,-1,1))*53
save('dakgrind',base*(.38+.71*relief[...,None]),shade+fine*10+noise(170)*8)
