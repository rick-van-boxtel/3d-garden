"""Radiance point study of the rear living room. Run in an empty scratch directory.
RAYPATH and PATH must include the Radiance library and binaries.
"""
import json
from pathlib import Path
import subprocess
import numpy as np

here = Path(__file__).resolve().parent
script = """import {design} from './design.mjs'
import {covers,stage,vines} from './vines.mjs'
import {readFileSync} from 'node:fs'
const L=JSON.parse(readFileSync('layout.json')),p=design(L,0,true,true)
const dates=JSON.parse(readFileSync('model/interior/dates.json')).map(d=>stage('2026-'+d.date))
console.log(JSON.stringify([p,vines(p.pergola),dates,covers]))"""
plan, vine, stages, covers = json.loads(subprocess.check_output(
    ['node','--input-type=module','-e',script],cwd=here.parents[1]))
dates = json.loads((here/'dates.json').read_text())
# Horizontal sensors, metres in the garden frame. Inside finished floor at 0.10.
zones = [(6.04,-1.62,.90),(5.37,-2.75,.90),(6.77,-3.87,.90),(5.03,-5.90,.90)]
samples = [(x+dx,y+dy,h) for x,y,h in zones for dx in [-.11,.11] for dy in [-.10,.10]]
def measure(octree, points, count=8192, bounces=5, map_mode=False):
    query=''.join('%.4f %.4f %.4f 0 0 1\n'%xyz for xyz in points)
    cmd=['rtrace','-h','-I+','-u-','-ab',str(bounces),'-ad',str(count),'-as',str(count//4),
         '-aa','0','-lw','0.00014' if map_mode else '0.00001','-lr','12',octree]
    rows = subprocess.check_output(cmd,input=query,text=True)
    rgb=np.fromstring(rows,sep=' ').reshape(-1,3)
    return 179 * (rgb @ [.265,.67,.065])

# The horizontal integral of 1+2 sin(altitude) is 7*pi/3.
Path('sky.cal').write_text('skyLum=if(Dz,10000*3/(7*PI*179)*(1+2*Dz),0);\n')
sky='''void brightfunc skyfn
2 skyLum sky.cal
0
0
skyfn glow sky
0
0
4 1 1 1 0
sky source dome
0
0
4 0 0 1 180
'''
def compile_scene(source):
    Path('model.rad').write_text(source)
    with open('room.oct','wb') as f:
        subprocess.run(['oconv','-f','model.rad'],stdout=f,check=True)
    return 'room.oct'
reference=float(measure(compile_scene(sky),[(0,0,0)])[0])
assert abs(reference-10000)<60, reference
print('Outdoor check',reference,flush=True)
materials={'ceil':.80,'paint':.55,'paper':.43,'floor':.32,'frame':.78,'drape':.39,
           'sofa':.58,'wool':.51,'chair':.24,'dark':.055,'wood':.23,'paving':.49,
           'grass':.18,'soil':.12,'fence':.27,'brick':.21,'steel':.05,'oak':.36,'stems':.095}
base=[sky]
for name,value in materials.items():
    base.append(f'void plastic {name} 0 0 5 {value} {value} {value} 0 0\n')
# Radiance glass expects transmissivity, not measured normal transmittance.
base.append('void glass window 0 0 3 .817 .817 .817\n')
base.append('void trans leaf 0 0 7 .26 .26 .26 0 0 .30 0\n')
def shape(mat,kind,coords):
    base.append(f'{mat} {kind} s{len(base)} 0 0 {len(coords)} '+ ' '.join('%.6g'%v for v in coords)+'\n')
def polygon(mat,*vertices):
    shape(mat,'polygon',[n for xyz in vertices for n in xyz])
def box(m,a,b,c,d,e,f):
    verts=[(x,y,z) for z in [e,f] for x,y in [(a,c),(b,c),(b,d),(a,d)]]
    for face in [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]:
        polygon(m,*(verts[k] for k in face))
def pane(x1,x2,z,y1,y2):
    polygon('window',(x1,z,y1),(x2,z,y1),(x2,z,y2),(x1,z,y2))
# Closed room shell, stair cupboard and entrance hall.
box('floor',3.935,9.335,-11.65,-.13,.06,.10)
box('ceil',3.935,9.335,-11.65,-.13,2.72,2.79)
box('paint',9.335,9.52,-11.65,0,.1,2.72)
box('paper',3.76,3.935,-11.65,0,.1,2.72)
box('paint',8.30,9.335,-7.77,-5.75,.1,2.72)
box('paint',6.82,9.335,-11.65,-7.76,.1,2.72)
box('wood',3.935,4.53,-11.65,-8,.1,1.01)
for a,b in [(3.935,4.62),(6.02,6.82)]:box('paint',a,b,-12,-11.65,.1,2.72)
for a,b in [(.1,1.1),(2.5,2.72)]:box('paint',4.62,6.02,-12,-11.65,a,b)
pane(4.62,6.02,-11.84,1.1,2.5)
for a,b in [(0,4.81),(8.515,9.485)]:box('paint',a,b,-.35,0,0,3.31)
box('paint',4.81,8.515,-.35,0,2.55,3.31)
box('brick',3.55,9.485,-12,-2.4,2.79,5.8)
box('frame',4.81,8.515,-.14,0,0,.15)
box('frame',4.81,8.515,-.14,0,2.46,2.55)
last=4.81
for a,b in [(4.902,5.6855),(5.7495,6.593),(6.698,7.497),(7.602,8.423)]:
    lo,hi=(.193,2.417) if a==6.698 else (.15,2.46)
    box('frame',last,a,-.14,0,.15,2.46)
    if lo>.15:
        box('frame',a,b,-.14,0,.15,lo)
        box('frame',a,b,-.14,0,hi,2.46)
    pane(a,b,-.08,lo,hi)
    last=b
box('frame',last,8.515,-.14,0,.15,2.46)
for a,b in [(4,4.67),(8.65,9.3)]:box('drape',a,b,-.61,-.47,.12,2.70)
# Furniture is simplified to its main obstructions and diffuse reflectances.
box('wool',4.86,7.19,-4.16,-1.60,.101,.139)
box('sofa',4.56,6.58,-1.945,-.955,.23,.61)
box('sofa',4.56,5.62,-3.75,-1.945,.23,.61)
box('sofa',4.56,6.50,-1.32,-.94,.61,1.13)
box('sofa',4.56,5.06,-3.57,-1.32,.61,1.14)
box('sofa',4.56,5.62,-3.8,-3.54,.61,.85)
box('dark',8.865,9.33,-3.87,-1.29,.17,.57)
box('dark',9.08,9.18,-3.43,-1.85,.64,1.57)
box('dark',3.94,4.37,-4.47,-1.68,.17,1.07)
box('chair',6.50,7.22,-4.315,-3.65,.47,.65)
box('chair',6.61,7.33,-4.34,-4.16,.65,1.14)
box('wood',4.41,5.47,-7,-4.82,.8,.87)
box('dark',5.81,6.56,-3.03,-2.25,.515,.566)
# Outdoor surfaces and simplified silhouettes from horizon.py.
box('soil',-90,90,-90,90,-.2,-.01)
box('paving',1.915,9.115,0,3.08,.015,.05)
box('grass',3.385,9.465,3.19,8.35,.025,.05)
box('paving',2.135,3.335,3.08,8.35,.015,.05)
box('fence',9.515,9.595,0,8.44,0,1.95)
box('fence',-.23,9.515,8.39,8.47,0,1.95)
box('grass',-.25,-.16,0,8.39,0,1.15)
around=json.loads((here.parents[1]/'surroundings.json').read_text())
eave,top=around['eave'],around['ridge']
x0,x1,z0,z1,h=around['gardenHouse'];box('steel',x0,x1,z0,z1,0,h)
x0,x1,z0,z1,h=around['canopy'];box('paving',x0,x1,z0,z1,0,h)
for x0,x1,z0,z1,h in around['sheds']+around['outbuildings']:box('fence',x0,x1,z0,z1,0,h)
for x0,x1,z0,z1,h in around['extensions']:box('brick',x0,x1,z0,z1,0,h)
for house in around['houses']:
    box('brick',*house['walls'],0,eave)
    a0,a1,c0,c1=house['roof']
    x,z=(a0+a1)/2,(c0+c1)/2
    if house['ridge']=='z':
        for c in (c0,c1):polygon('brick',(a0,c,eave),(a1,c,eave),(x,c,top))
        for a in (a0,a1):polygon('steel',(a,c0,eave),(x,c0,top),(x,c1,top),(a,c1,eave))
    else:
        for a in (a0,a1):polygon('brick',(a,c0,eave),(a,c1,eave),(a,z,top))
        for c in (c0,c1):polygon('steel',(a0,c,eave),(a0,z,top),(a1,z,top),(a1,c,eave))
# Map the same horizontal plane every 30 cm, omitting occupied cells.
occupied=[(8.30,9.34,5.75,8),(3.935,4.37,1.68,4.47),(9.08,9.18,1.85,3.43),
          (4.56,6.50,.94,1.32),(4.56,5.06,1.32,3.57),(6.61,7.33,4.16,4.34),
          (4,4.67,.47,.61),(8.65,9.3,.47,.61)]
grid=[]
for row in range(25):
    for col in range(18):
        x,d=9.185-col*.30,.50+row*.296
        if not any(a<=x<=b and c<=d<=f for a,b,c,f in occupied):
            grid.append((row*18+col,(x,-d,.90)))
grids=[]
def sensor_values(src):
    model=compile_scene(''.join(src))
    values=measure(model,samples).reshape(-1,4)
    print('lux',np.round(values.mean(axis=1)),flush=True)
    field=np.full(18*25,-1,dtype=int)
    indices,points=zip(*grid)
    field[list(indices)]=measure(model,points,count=512,map_mode=True).round().astype(int)
    grids.append(field.tolist())
    return {'lux':np.round(values.mean(axis=1)).astype(int).tolist(),'grid':len(grids)-1}

stats={'nu':sensor_values(base)}
for structure in ['pergola','shelter']:
    for m,*bounds in plan[structure]['parts']:
        box('oak' if m.startswith('Eik') else 'steel',*bounds)
box('paving',6.465,9.465,5.34,8.34,.051,.056)
structure=len(base)
def canopy(coverage, canes):
    key=(round(coverage,5),canes)
    if key not in cache:
        del base[structure:]
        for a,b,radius,annual in vine['stems']:
            if canes or not annual:shape('stems','cylinder',a+b+[radius])
        for _,rank,v in vine['leaves']:
            if rank>=coverage:continue
            for i in range(1,len(v)):polygon('leaf',v[0],v[i],v[i%(len(v)-1)+1])
        print('coverage',key,flush=True)
        cache[key]=sensor_values(base)
    return cache[key]
cache={}
# The expected plant, a dense one that is hardly pruned and one in its first years.
for s,state in zip(dates,stages):
    stats[s['id']]={name:canopy(state['growth']*covers[cover],state['canes'])
                    for name,cover in [('design','verwacht'),('full','vol'),('young','jong')]}
stats['fields']=grids
(here/'lux.json').write_text(json.dumps(stats,separators=(',',':'))+'\n')
