"""Run with Blender 4.3 in background. X along facade, Z (Blender -Y) out to gate."""
from pathlib import Path
from math import sin, cos, pi, atan2, hypot, ceil
from random import Random
import json, sys
import bpy
from mathutils import Vector

root=Path(__file__).resolve().parents[1]
rng=Random(33)
r=rng.uniform
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'

# Tape measurements in metres. Only the opening of the gate is provisional here.
wall=[2.16,1.04,1.61,1.815,.945,.945,.97]
grey,greyEnd,glass,fixed,middle,end,W=[sum(wall[:i]) for i in range(1,8)]
pipe=greyEnd+.39+.08/2
tile=.60
tx=end-11*tile
tz=.08
tx1=end+tile
tz1=tz+5*tile
X=tx1+.40+.05  # 40 cm clear to inside face of concrete post
left=-.23
px=tx+.22
px1=px+1.20
post=.10
board=.145
gap=.05
def panel(n): return n*board+(n-1)*gap
side=[12,10,10,10]
D=sum(post+panel(n) for n in side)+post/2
gate=1.40
last=X+post/2-left-6*post-sum(panel(n) for n in [11,12,10])-gate
back=[11,'gate',12,10,'rest']
# VK-07 section A-A, C1 mirrored, no. 17. Slabs are dimensioned from P.
# Patio is at Y=.05. Provisional threshold difference P - patio = .05 m.
P=.10
level1,level2=2.93,5.86
extension=2.40
# Scaled, not dimensioned: parapet 3.21, ridge 10.09, gutter 5.70 above P.
H=P+3.21
ridge=P+10.09
gutter=P+5.70
sideX=3.55
garage=6.47
rear=-extension
front=rear-9.60
peak=(front+rear)/2
run=5.23
pitch=(10.09-5.86)/run
doorTop=P+2.45

FH=1.95
drain=.06
edging=.05
gz=tz1+drain+edging
gx=px1+edging
gx1=X-.10
gz1=D-.09
cut=-.95
layout={k:round(v,5) for k,v in locals().copy().items() if k in
 'P level1 level2 ridge gutter extension sideX garage doorTop grey greyEnd glass fixed middle end W pipe tx tz tx1 tz1 X left px px1 D gate last H FH drain edging gx gz gx1 gz1 cut tile post'.split()}
layout['gateX']=round(left+2*post+panel(11),5)
assert last>0 and abs((tx1-tx)*(tz1-tz)-21.6)<1e-6
(root/'layout.json').write_text(json.dumps(layout,indent=2)+'\n')

# Batch meshes by layer and material. Physical scale UVs, independent jitter per component.
mats={}
def material(name,col,tex=None,rough=.8,metal=0,scale=1,bump=.0):
    m=bpy.data.materials.new(name)
    m.use_nodes=True
    nodes=m.node_tree.nodes
    link=m.node_tree.links.new
    shader=nodes.get('Principled BSDF')
    shader.inputs['Roughness'].default_value=rough
    shader.inputs['Metallic'].default_value=metal
    if isinstance(col,str): col=[(c/255)**2.2 for c in bytes.fromhex(col)]
    shader.inputs['Base Color'].default_value=(*col,1)
    if tex:
        t=nodes.new('ShaderNodeTexImage')
        t.image=bpy.data.images.load(str(root/'model/maps'/(tex+'.jpg')),check_existing=True)
        mix=nodes.new('ShaderNodeMixRGB')
        mix.blend_type='MULTIPLY'
        mix.inputs[0].default_value=1
        mix.inputs[2].default_value=(*col,1)
        link(t.outputs[0],mix.inputs[1])
        link(mix.outputs[0],shader.inputs[0])
        if bump:
            b=nodes.new('ShaderNodeBump')
            b.inputs['Strength'].default_value=.55
            b.inputs['Distance'].default_value=bump
            link(t.outputs[0],b.inputs['Height'])
            link(b.outputs[0],shader.inputs['Normal'])
    if name.startswith(('Spriet','Blad')):
        shader.inputs['Subsurface Weight'].default_value=.06
        shader.inputs['Subsurface Scale'].default_value=.003
        shader.inputs['Sheen Weight'].default_value=.14
    m.diffuse_color=(*[min(1,x) for x in col],1)
    mats[name]=(m,scale)
    return name

def variants(name,tex,base,tones,scale,bump):
    return [material(name+str(i),[k*v for k in base],tex,scale=scale,bump=bump) for i,v in enumerate(tones)]
brick=variants('Baksteen','klei',[.79,.98,1.05],[.61,.71,.85,.94,1.12,1.33],1,.018)
wood=variants('Hout','hout',[1.04,.89,.73],[.72,.86,.98,1.08,1.22],1.45,.013)
pavers=variants('Klinker','steen',[.18,.185,.21],[.74,.88,1,1.09],.65,.018)
tiles=variants('Keramiek','steen',[1.13,1.08,.97],[.91,1,1.07],1.35,.007)
material('Paal',[.12,.15,.19],'steen',scale=.28,bump=.024)
material('Verweerd',[.30,.285,.28],'steen',scale=.41,bump=.016)
material('Beton',[.48,.53,.58],'steen',scale=.82,bump=.012)
material('Licht',[1.6,1.77,1.96],'steen',bump=.004)
material('Aarde',[1,1,1],'grond',scale=1.15,bump=.045)
material('Gras',[.68,.76,.67],'gras',scale=2.15,bump=.05)
material('Dak',[1,1,1],'dakgrind',scale=1.28,bump=.039)
for name,c in [('Kader','edece3'),('Voeg','766e65'),('Deur','707c7e'),('Rand','514940'),('Kit','242626'),('Tak','534931'),('Pan','343638'),('Rood','884837')]:
    material(name,c,rough=.55)
material('Metaal','a7aeaf',rough=.33,metal=.6)
material('Staal','2a3031',rough=.36,metal=.5)
material('Glas','49586a',rough=.055,metal=.79)

greens=[material('Blad'+str(i),c) for i,c in enumerate(['36552a','507334','608239','759742','466c34','8dac46','314d28'])]
blades=[material('Spriet'+str(i),c) for i,c in enumerate(['547429','779938','63822e','405d21','91ad46'])]
pick=rng.choice
batch={}
def point(x,z,h): return (x,-z,h)
def geo(mat,verts,faces,bevel=0,uv=True):
    vs,fs,uvs=batch.setdefault((layer,mat,bevel,uv),([],[],[]))
    i=len(vs)
    vs.extend(verts)
    if uv:
        s=mats[mat][1]
        a,b=r(0,1),r(0,1)
    for f in faces:
        fs.append(tuple(i+k for k in f))
        if uv:
            p,q,t=(Vector(verts[k]) for k in f[:3])
            norm=(q-p).cross(t-p)
            ax=max(range(3),key=lambda j:abs(norm[j]))
            u,v=[j for j in range(3) if j!=ax]
            uvs.extend((verts[k][u]/s+a,verts[k][v]/s+b) for k in f)
faces=[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
def box(m,x,x1,z,z1,y,y1,b=0):
    assert x1>x and z1>z and y1>y,(m,x,x1,z,z1,y,y1)
    geo(m,[(i,-j,k) for k in (y,y1) for i,j in ((x,z1),(x1,z1),(x1,z),(x,z))],faces,b)
def rod(m,p,q,rad,n=10):
    a,d=Vector(point(*p)),Vector(point(*q))
    b=(d-a).normalized()
    u=b.orthogonal().normalized()*rad
    v=b.cross(u)
    geo(m,[c+u*cos(2*pi*i/n)+v*sin(2*pi*i/n) for c in (a,d) for i in range(n)],
        [tuple(reversed(range(n))),tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],uv=False)
def flush():
    for (group,mat,bev,_),(v,f,uv) in batch.items():
        mesh=bpy.data.meshes.new(mat)
        mesh.from_pydata(v,[],f)
        if uv:
            layerUV=mesh.uv_layers.new()
            layerUV.data.foreach_set('uv',[x for pair in uv for x in pair])
        mesh.materials.append(mats[mat][0])
        obj=bpy.data.objects.new(group+'_'+mat,mesh)
        group_collection=bpy.data.collections.get(group)
        if not group_collection:
            group_collection=bpy.data.collections.new(group)
            scene.collection.children.link(group_collection)
        group_collection.objects.link(obj)
        if bev:
            mod=obj.modifiers.new('Kant','BEVEL')
            mod.width=bev
            mod.segments=1
            mod.use_clamp_overlap=False
    batch.clear()

layer='Basis'
box('Rand',left-.055,X+.055,cut,D+.055,-.29,-.03,.024)
box('Aarde',left-.04,X+.04,0,D+.04,-.035,.023)
layer='Terras'
box('Voeg',tx,tx1,tz,tz1,.022,.042)
for i in range(12):
    for j in range(5):
        x,z=tx+i*tile,tz+j*tile
        box(pick(tiles),x+.003,x+tile-.003,z+.003,z+tile-.003,.027,.05,.0024)
for i in range(470):
    x,z=r(tx+.01,tx1-.01),r(.013,.066)
    rod(pick(['Licht','Licht','Beton']),(x,z,.026),(x+r(-.008,.008),z,r(.036,.045)),r(.008,.015),6)
box('Metaal',px1,tx1,tz1,tz1+drain,.022,.05)
box('Beton',px1,tx1,tz1+drain,gz,.022,.048,.002)
for i in range(int((tx1-px1)/.075)):
    x=px1+.075*i
    for j in range(4):
        z=tz1+.008+j*.013
        box('Kit',x+.006,x+.069,z,z+.006,.05,.051)
box('Metaal',tx1-.41,tx1-.26,.115,.265,.05,.053)
for i in range(5):
    for j in range(5):
        if hypot(i-2,j-2)>2.35: continue
        x,z=tx1-.335+(i-2)*.025,.19+(j-2)*.025
        rod('Kit',(x,z,.053),(x,z,.054),.007)
layer='Pad'
def paving(x0,x1,z0,z1):
    rows=round((z1-z0)/.066)
    step=(z1-z0)/rows
    box('Kit',x0,x1,z0,z1,.022,.035)
    for j in range(rows):
        z=z0+j*step
        x=x0-.1*(j%2)
        while x<x1-.006:
            box(pick(pavers),max(x0,x)+.002,min(x+.20,x1)-.002,z+.002,z+step-.002,.03,r(.044,.047),.0025)
            x+=.2
paving(px,px1,tz1,D-.05)
paving(px-1.88,px,D-.05-1.30,D-.73)
box('Beton',px-1.88,px,D-.73,D-.05,.022,.044)
for i in range(3):
    x=px-(i+1)*tile
    box('Licht',x+.002,x+.598,D-.648,D-.052,.04,.05,.002)
layer='Gazon'
box('Gras',gx,gx1,gz,gz1,.02,.046,.006)
# Fixed concrete edge, beside the pavers on the lawn side. Only the visible
# width was measured. Preserve the seed of the other garden materials.
edge_state=rng.getstate()
box('Beton',px1,gx,gz,D-post/2,.022,.048,.002)
rng.setstate(edge_state)
# Double boarded fences, with a single shared corner post.
def fence(axis,start,at,sections):
    def seg(m,a,b,h,t,w,off=0,bev=.002):
        c=at+off
        if axis=='x': box(m,a,b,c-w/2,c+w/2,h,t,bev)
        else: box(m,c-w/2,c+w/2,a,b,h,t,bev)
    u=start
    for part in sections+[None]:
        if part or axis=='x':
            seg('Paal',u,u+post,0,FH+.022,post,bev=.005)
            x,z=(u+.05,at) if axis=='x' else (at,u+.05)
            geo('Paal',[point(x+a,z+b,FH+.022) for a,b in [(-.05,.05),(.05,.05),(.05,-.05),(-.05,-.05)]]+
                [point(x,z,FH+.08)],[(i,(i+1)%4,4) for i in range(4)])
        u+=post
        if not part: break
        if part=='gate':
            e=u+gate
            for i in range(7):
                a=u+.022+i*(gate-.044)/7
                seg(pick(wood),a,a+board,.057,FH-.076,.022,-.021)
                seg(wood[0],a+.08,a+.19,.057,FH-.076,.022,.021)
            for x in (u+.012,e-.052): seg('Staal',x,x+.04,.066,FH,.06)
            for h in (.18,1.,FH-.21):
                seg('Metaal',u+.012,u+.092,h,h+.035,.08)
                seg('Metaal',e-.34,e-.04,h,h+.024,.082)
            seg('Metaal',u-.01,e+.01,FH,FH+.034,.07)
            rod('Metaal',(u+.07,at-.039,.18),(e-.08,at-.039,FH-.23),.013,6)
            rod('Metaal',(u+.07,at-.039,FH-.23),(e-.08,at-.039,.18),.013,6)
            seg('Staal',e-.14,e-.09,.97,1.17,.03,-.034)
            seg('Metaal',e-.25,e-.105,1.098,1.12,.035,-.061)
        else:
            length=last if part=='rest' else panel(part)
            count=round((length+gap)/(board+gap))
            pitch=(length-board)/(count-1)
            e=u+length
            seg('Paal',u,e,.0,.154,.054,bev=.005)
            for h in (.29,FH-.21): seg(wood[0],u,e,h,h+.078,.03)
            for sideIndex in range(2):
                for i in range(count-sideIndex):
                    a=u+pitch*(i+.5*sideIndex)
                    seg(pick(wood),a,a+board,.152,FH-.032,.019,.025*(2*sideIndex-1))
            seg('Metaal',u,e,FH-.03,FH,.088)
        u=e
layer='Buren'
fence('z',0,X,side)
layer='Achter'
fence('x',left,D,back)
layer='Gaas'
for i in range(5):
    z=.035+i*(D-.115)/4
    box('Staal',left-.026,left+.026,z-.026,z+.026,0,FH+.04,.003)
for i in range(169):
    rod('Staal',(left,.05*i,.03),(left,.05*i,FH),.003,5)
for i in range(10):
    rod('Staal',(left,0,.20*i+.07),(left,D,.20*i+.07),.004,5)
flush()
layer='Gevel'
def masonry(x0,x1,y0,y1,z,colors):
    box('Voeg',x0,x1,z-.135,z-.011,y0,y1)
    rows=round((y1-y0)/.0625)
    for j in range(rows):
        h=y0+j*(y1-y0)/rows
        x=x0-.11*(j%2)
        while x<x1-.012:
            box('Verweerd' if rng.random()<.048 and colors==brick else pick(colors),max(x0,x)+.004,min(x+.22,x1)-.004,z-.021,z+r(-.002,.002),h+.004,h+(y1-y0)/rows-.004,.002)
            x+=.22
for a,b,h in [(0,grey,0),(grey,greyEnd,doorTop),(greyEnd,glass,0),(glass,end,doorTop),(end,W,0)]:
    masonry(a,b,h,H-.065,0,brick)
box(brick[2],0,W,cut,-.136,-.29,H-.12)
box('Dak',0,W,cut,.015,H-.12,H-.05)
box('Kader',-.035,W+.035,-.028,.045,H-.074,H,.005)
box('Metaal',-.041,W+.041,-.045,.056,H-.018,H+.006,.003)
for a in (-.032,W-.032):
    box('Kader',a,a+.064,cut,-.028,H-.074,H,.003)
roofState=rng.getstate()
box('Staal',.03,W-.03,-.06,-.045,H-.05,H-.009)
for edge in (.031,W-.048):
    box('Staal',edge,edge+.014,cut,-.06,H-.05,H-.008)
rng.setstate(roofState)
def frame(m,a,b,base,top,z,width,depth):
    for x in (a,b-width): box(m,x,x+width,z-depth,z,base,top,.002)
    for y in (base,top-width): box(m,a+width,b-width,z-depth,z,y,y+width,.002)
def handle(x,z,y):
    box('Staal',x-.018,x+.018,z,z+.012,y-.12,y+.05,.004)
    rod('Metaal',(x,z,y),(x,z+.06,y),.012)
    rod('Metaal',(x,z+.06,y),(x+.125,z+.06,y),.011)
def window(a,b,base,h,z,sash='Kader'):
    frame(sash,a,b,base,h,z,.064,.073)
    frame('Kit',a+.063,b-.063,base+.063,h-.063,z-.013,.012,.02)
    box('Glas',a+.073,b-.073,z-.05,z-.022,base+.073,h-.073)
for a,b,h in [(grey,greyEnd,doorTop),(glass,end,doorTop)]:
    frame('Deur' if a==grey else 'Kader',a,b,.055,h,-.024,.059,.11)
    box('Beton',a-.02,b+.02,-.123,.042,.044,.085,.003)
    box('Staal',a,b,-.118,-.018,.085,.12)
box('Deur',grey+.059,greyEnd-.059,-.111,-.037,.12,1.08,.003)
window(grey+.059,greyEnd-.059,1.08,doorTop-.06,-.036,'Deur')
for j in range(1,9):
    h=.12+j*.104
    box('Rand',grey+.137,greyEnd-.137,-.038,-.037,h,h+.009)
    box('Deur',grey+.135,greyEnd-.135,-.044,-.038,h-.01,h,.002)
handle(greyEnd-.124,-.037,1.115)
# Door buffer fitted to the grey door. Only the tap beside the patio remains.
x=grey+.24
rod('Metaal',(x,-.037,.69),(x,.052,.69),.014)
rod('Staal',(x,-.037,.69),(x,-.02,.69),.029)
rod('Kit',(x,.05,.69),(x,.081,.69),.023)
x=end+.38
rod('Metaal',(x,0,.69),(x,.145,.69),.02)
rod('Metaal',(x,.145,.69),(x,.145,.633),.018)
rod('Metaal',(x,.075,.69),(x,.075,.76),.008)
rod('Metaal',(x-.035,.075,.76),(x+.035,.075,.76),.009)
for i,(a,b) in enumerate(zip([glass+.06,(glass+fixed)/2,fixed,middle],[(glass+fixed)/2,fixed,middle,end-.06])):
    if i==2:
        window(a,b,.12,doorTop-.06,-.036)
        handle(a+.039,-.036,1.06)
        for h in (.24,1.12,2.09):
            rod('Kader',(b-.008,-.034,h),(b-.008,-.034,h+.10),.011)
    else:
        frame('Kader',a,b,.12,doorTop-.06,-.042,.033,.062)
        box('Glas',a+.032,b-.032,-.10,-.064,.15,doorTop-.09)
for x in [pipe,W-.21]:
    rod('Kader',(x,.057,.02),(x,.057,H-.12),.04,18)
    for h in (.18,1.43,H-.29):
        rod('Metaal',(x,.057,h),(x,.057,h+.028),.045,18)
        box('Metaal',x-.011,x+.011,0,.033,h,h+.02)
x=end+.39
box('Staal',x-.068,x+.068,0,.125,1.96,2.09,.005)
x=greyEnd+.20
box('Staal',x-.05,x+.05,0,.035,1.92,2.15)
rod('Staal',(x,.105,1.947),(x,.105,2.13),.058)
rod('Licht',(x,.105,1.98),(x,.105,2.10),.059)
for j in range(5):
    rod('Staal',(x,.105,1.98+.024*j),(x,.105,1.988+.024*j),.063)
for a,b,h in [(grey,greyEnd,doorTop),(glass,end,doorTop)]:
    box('Staal',a-.025,b+.025,-.03,.024,h-.007,h+.025)
layer='Woning'
box(brick[2],0,W,rear,cut,-.29,H-.12)
box('Dak',0,W,rear,cut,H-.12,H-.05)
box(brick[2],0,sideX,-garage,rear,-.29,H-.12)
box('Dak',0,sideX,-garage,rear,H-.12,H-.05)
box('Kader',-.032,.032,-garage,cut,H-.074,H)
box('Kader',0,sideX,-garage,-garage+.064,H-.074,H)
box('Kader',W-.035,W+.035,rear,cut,H-.074,H)
roofState=rng.getstate()
# Dark lining and low silver vent on the garage roof. Position inferred from photos.
box('Staal',.03,.044,-garage+.064,cut,H-.05,H-.008)
box('Staal',.044,sideX,-garage+.079,-garage+.092,H-.05,H-.008)
box('Staal',sideX-.018,sideX,-garage+.064,rear,H-.05,H-.008)
box('Staal',W-.048,W-.034,rear,cut,H-.05,H-.008)
for bottom,top,radius in [(-.05,-.036,.18),(-.036,.18,.108),(.098,.117,.121),(.18,.206,.164)]:
    rod('Metaal',(.96,-5.17,H+bottom),(.96,-5.17,H+top),radius,32)
rng.setstate(roofState)
atWall=ridge-(rear-peak)*pitch-.135
box('Rood',sideX,W,front,rear-.14,-.29,atWall)
red=variants('Verdieping','klei',[1.7,.98,.79],[.82,1,1.2],1,.01)
masonry(sideX,W,H-.12,atWall,rear,red)
for a,b in [(4.81,6.58),(7.34,8.49)]:
    if b-a>1.3:
        window(a,(a+b)/2,P+3.70,P+5.38,rear+.09)
        window((a+b)/2,b,P+3.70,P+5.38,rear+.09)
    else: window(a,b,P+3.70,P+5.38,rear+.09)
    box('Staal',a-.02,b+.02,rear,rear+.14,P+3.65,P+3.70)
geo('Rood',[point(x,z,h) for x in (sideX,W) for z,h in ((rear,atWall),(front,atWall),(peak,ridge-.135))],
    [(2,1,0),(3,4,5),(0,1,4,3),(1,2,5,4),(2,0,3,5)])
# Tiles follow the roof outline scaled from the elevation.
for sign in (1,-1):
    for i in range(21):
        for j in range(26):
            x=sideX-.46+j*(W+.56-sideX)/26
            profile=[-.071,-.056,-.031,-.021,-.042,-.060,-.071,-.071,-.071]
            verts=[]
            for t,offset in [(i*run/21,0),((i+1)*run/21,.028),((i+1)*run/21,-.055)]:
                for k,relief in enumerate(profile):
                    verts.append(point(x+k*(W+.56-sideX)/208,peak+sign*t,ridge-pitch*t+relief+offset))
            tilesides=[(i,i+9,i+10,i+1) for i in [*range(8),*range(9,17)]]
            geo('Pan',verts,tilesides if sign==1 else [f[::-1] for f in tilesides],uv=False)
    geo('Pan',[point(x,peak+sign*t,ridge-pitch*t+off) for off in (-.20,-.08)
        for x,t in ((sideX-.46,run),(W+.1,run),(W+.1,0),(sideX-.46,0))],
        faces if sign==1 else [f[::-1] for f in faces])
    for x in [sideX-.45,W+.10]:
        rod('Pan',(x,peak,ridge-.04),(x,peak+sign*run,P+level2-.04),.065,10)
rod('Pan',(sideX-.5,peak,ridge-.067),(W+.13,peak,ridge-.067),.075,16)
rod('Kader',(sideX-.46,peak+run,gutter+.07),(W+.13,peak+run,gutter+.07),.085,16)
rod('Kader',(W-.04,rear+.065,H-.06),(W-.04,rear+.065,gutter-.14),.045,16)
rod('Kader',(W-.04,rear+.065,gutter-.14),(W-.04,peak+run,gutter+.07),.045,16)
def flank(x,z0,z1,base,limit,palette,roof=False):
    for j in range(round((limit-base)/.0625)):
        y=base+.0625*j
        inset=max(0,(y+.06-atWall)/pitch) if roof else 0
        z=z0-inset+.11*(j%2)
        while min(z,z0-inset)>z1+inset+.012:
            box(pick(palette),x-.011,x+.001,max(z1+inset,z-.22)+.004,min(z,z0-inset)-.004,y+.004,y+.059)
            z-=.22
flank(sideX,rear,front,0,ridge-.16,red,True)
flank(0,cut,-garage,0,H-.075,brick)
for z,y,height in [(-5.1,P+3.74,1.58),(-9.85,P+3.74,1.58),(peak,P+6.68,1.54)]:
    box('Kader',sideX-.08,sideX-.012,z-.32,z+.32,y,y+height)
    box('Glas',sideX-.084,sideX-.08,z-.25,z+.25,y+.07,y+height-.07)
    box('Staal',sideX-.115,sideX-.04,z-.35,z+.35,y-.043,y)
flush()

# Trained ivy with open patches of mesh, shoots and individual folded leaves.
layer='Haag'
for i in range(24):
    z0=.16+i*(D-.34)/23
    height=r(1.76,1.99) if z0<2.8 else r(1.06,1.92)
    for k in range(6 if z0<2.8 else 3):
        h0=0
        z=z0
        x=left+r(-.06,.08)
        for j in range(1,13):
            h=j/12*height*r(.92,1.04)
            x1=left+r(-.045,.14)
            z1=z0+r(-.195,.195)
            rod('Tak',(x,z,h0),(x1,z1,h),.006,5)
            for l in range(13 if z0<2.8 else 8):
                a=r(0,2*pi)
                f=r(0,1)
                o=Vector(point(x+(x1-x)*f+.045*cos(a),z+(z1-z)*f+.045*sin(a),h0+(h-h0)*f+.04))
                s=r(.021,.055)
                v=Vector((cos(a),sin(a),r(-1.25,.25)))*s
                w=Vector((-sin(a),cos(a),r(-.6,.6)))*s*.76
                c=o+v*.63+Vector((0,0,.016))
                m=pick(greens[:5] if h<height-.23 else greens[2:6])
                geo(m,[o,c-w-v*.26,c-w*.72+v*.32,o+v*1.52,c+w*.72+v*.32,c+w-v*.26,c],
                    [(0,1,6),(1,2,3,6),(3,4,5,6),(5,0,6)],uv=False)
            x,z,h0=x1,z1,h
flush()
args=sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else []
if 'concept' in args:
    exec((root/'model/concept.py').read_text())
def turf(count):
    for i in range(count):
        x,z=r(gx,gx1),r(gz,gz1)
        if 'concept' in args and any(a-.016<x<b+.016 and c-.016<z<d+.016 for a,b,c,d in concept['shelter']['cutouts']):
            continue
        a=r(0,pi*2)
        drift=sin(x*4+z*.8)+cos(z*2.7-x)
        h=r(.014,.036)+.003*drift
        t=r(.002,.006)
        geo(pick(blades),[point(x-t*cos(a),z-t*sin(a),.045),point(x+t*cos(a),z+t*sin(a),.045),
            point(x+.014*sin(a)+.008*drift,z-.014*cos(a),.045+h)],[(0,1,2)],uv=False)
    flush()
layer='Gazon'
turf(15500)
if 'export' in args:
    bpy.ops.export_scene.gltf(filepath=str(root/'garden.glb'),export_apply=True,export_yup=True,export_extras=True)
    exec((root/'model/materials.py').read_text())
if 'dense' in args: turf(270000)
if 'render' in args:
    exec((root/'model/render.py').read_text())
if 'woonkamer' in args:
    exec((root/'model/room.py').read_text())
