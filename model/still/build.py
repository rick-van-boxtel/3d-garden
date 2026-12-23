"""Build the garden of the walk in Blender for a path traced still."""
import bpy,json,math,os
from pathlib import Path
import numpy as np
from mathutils import Vector
from scipy.spatial import Delaunay
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
W=os.environ.get('STILL','/tmp/still')+'/'
here=Path(__file__).parent
S=json.load(open(W+'dump/scene.json'));shapes=json.load(open(W+'shapes.json'));cut=json.load(open(W+'cut.json'))
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
rng=np.random.default_rng(33)
def rd(i,k,n=3,t='f4'):return np.fromfile(f'{W}dump/{i}.{k}',t).reshape(-1,n) if n>1 else np.fromfile(f'{W}dump/{i}.{k}',t)
def bl(p):return np.column_stack((p[:,0],-p[:,2],p[:,1]))   # Y up to Z up

# ---------- meshes
def mesh(name,P,F,mat,uv=None,N=None,col=None,smooth=True,attrs={}):
    """P points, F triangles, uv/N/col per point."""
    m=bpy.data.meshes.new(name);n=len(P);F=np.asarray(F,'i4')
    m.vertices.add(n);m.vertices.foreach_set('co',np.asarray(P,'f4').ravel())
    m.loops.add(F.size);m.loops.foreach_set('vertex_index',F.ravel())
    m.polygons.add(len(F));m.polygons.foreach_set('loop_start',np.arange(0,F.size,3,dtype='i4'))
    m.polygons.foreach_set('use_smooth',np.full(len(F),smooth))
    m.update()
    if uv is not None:m.uv_layers.new(name='UVMap').data.foreach_set('uv',np.asarray(uv,'f4')[F.ravel()].ravel())
    if col is not None:
        a=m.color_attributes.new('Col','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.column_stack((col,np.ones(n))).astype('f4').ravel())
    for k,v in attrs.items():m.attributes.new(k,'FLOAT','POINT').data.foreach_set('value',np.asarray(v,'f4'))
    if N is not None:m.normals_split_custom_set_from_vertices(N.tolist())
    if mat:m.materials.append(mat)
    o=bpy.data.objects.new(name,m);scene.collection.objects.link(o);return o

# ---------- materials
images={}
def image(id,data=False):
    k=(id,data)
    if k not in images:
        im=bpy.data.images.load(f'{W}dump/{id}.png',check_existing=False);im.colorspace_settings.name='Non-Color' if data else 'sRGB';images[k]=im
    return images[k]
class Mat:
    def __init__(s,name):
        s.m=bpy.data.materials.new(name);s.m.use_nodes=True;s.t=s.m.node_tree;s.b=s.t.nodes['Principled BSDF']
    def n(s,kind,inputs={},**props):
        x=s.t.nodes.new(kind)
        for k,v in props.items():setattr(x,k,v)
        for k,v in inputs.items():s.set(x.inputs[k],v)
        return x
    def set(s,socket,v):
        if isinstance(v,bpy.types.NodeSocket):s.t.links.new(v,socket)
        else:socket.default_value=v if not isinstance(v,(tuple,list)) or len(v)!=3 or socket.type!='RGBA' else (*v,1)
    def pos(s):return s.n('ShaderNodeNewGeometry').outputs['Position']
    def noise(s,scale,detail=3,vec=None,rough=.5,dist=0):
        return s.n('ShaderNodeTexNoise',{'Vector':vec or s.pos(),'Scale':scale,'Detail':detail,'Roughness':rough,'Distortion':dist}).outputs[0]
    def ramp(s,v,a,b,c=0.,d=1.):return s.n('ShaderNodeMapRange',{0:v,1:a,2:b,3:c,4:d}).outputs[0]
    def math(s,op,a,b=0.):return s.n('ShaderNodeMath',{0:a,1:b},operation=op).outputs[0]
    def mix(s,f,a,b,mode='MIX'):
        x=s.n('ShaderNodeMix',data_type='RGBA',blend_type=mode);s.set(x.inputs[0],f);s.set(x.inputs[6],a);s.set(x.inputs[7],b);return x.outputs[2]
    def scale(s,v,x,y,z):return s.n('ShaderNodeVectorMath',{0:v,1:(x,y,z)},operation='MULTIPLY').outputs[0]
    def tex(s,t,data=False):
        uv=s.n('ShaderNodeUVMap').outputs[0]
        # The viewer counts v from the top unless the picture is flipped.
        r,o=t['rep'],t['off']
        k=1 if t['flipY'] else -1
        v=s.n('ShaderNodeMapping',{'Vector':uv,'Location':(o[0],o[1] if k>0 else 1-o[1],0),'Scale':(r[0],r[1]*k,1)}).outputs[0]
        return s.n('ShaderNodeTexImage',{'Vector':v},image=image(t['id'],data)).outputs[0]
    def bump(s,h,dist,strength=1.,normal=None):
        i={'Height':h,'Distance':dist,'Strength':strength}
        if normal:i['Normal']=normal
        return s.n('ShaderNodeBump',i).outputs[0]
    def out(s,**k):
        names={'color':'Base Color','rough':'Roughness','metal':'Metallic','normal':'Normal','coat':'Coat Weight','coatr':'Coat Roughness','sheen':'Sheen Weight','spec':'Specular IOR Level','trans':'Transmission Weight','ior':'IOR'}
        for a,v in k.items():s.set(s.b.inputs[names[a]],v)
        return s.m
cache={}
def convert(o,i,vc):
    d=o['mats'][0];name=d['name'] or '';key=json.dumps(d)+str(vc)
    kind=group(i,o,name)
    key+=kind
    if key in cache:return cache[key]
    s=Mat(f'{kind}_{i}');c=[min(1.4,x) for x in d.get('color') or [.5]*3]
    base=(*c,1)
    if d.get('map'):base=s.mix(1.,s.tex(d['map']),base,'MULTIPLY')
    if vc:base=s.mix(1.,base,s.n('ShaderNodeVertexColor',layer_name='Col').outputs[0],'MULTIPLY')
    rough=d.get('rough');rough=.6 if rough is None else rough
    if d.get('rmap'):rough=s.math('MULTIPLY',s.n('ShaderNodeSeparateColor',{0:s.tex(d['rmap'],True)}).outputs[1],rough)
    normal=None
    if d.get('nmap'):
        k=abs(d['ns'][0]);normal=s.n('ShaderNodeNormalMap',{'Color':s.tex(d['nmap'],True),'Strength':k}).outputs[0]
    P=s.pos()
    if kind=='tile':
        big=s.noise(1.7,5,P,.6);mid=s.noise(14,6,P,.65);fine=s.noise(420,2,P);cell=s.noise(95,4,P,.7)
        base=s.mix(s.ramp(big,.35,.7,0.,.55),base,s.mix(1.,base,(.70,.67,.63,1),'MULTIPLY'))
        base=s.mix(s.ramp(mid,.45,.75,0.,.40),base,s.mix(1.,base,(.74,.71,.66,1),'MULTIPLY'))
        base=s.mix(s.ramp(cell,.58,.70,0.,.35),base,(.23,.20,.165,1))
        base=s.mix(s.ramp(fine,.4,.6,0.,.12),base,(.75,.70,.62,1))
        base=s.mix(1.,base,(.80,.79,.78,1),'MULTIPLY')
        return keep(key,s.out(color=base,rough=s.ramp(mid,.3,.7,.46,.72),spec=.45,normal=s.bump(s.math('ADD',cell,s.math('MULTIPLY',fine,.4)),.0009,.6)))
    if kind=='weathered':
        # Pressure treated planks: silver on the weather side, streaks along the grain, dark at the foot.
        streak=s.noise(9,5,s.scale(P,1,1,.05),.65);patch=s.noise(1.1,3,P);grain=s.noise(60,6,s.scale(P,1,1,.03),.7,.4)
        grey=s.mix(1.,s.n('ShaderNodeHueSaturation',{'Saturation':.35,'Value':1.12,'Color':base}).outputs[0],(.96,.95,.93,1),'MULTIPLY')
        base=s.mix(s.ramp(s.math('ADD',streak,s.math('MULTIPLY',patch,.6)),.62,1.02,.12,.72),base,grey)
        base=s.mix(s.ramp(grain,.52,.70,0.,.55),base,s.mix(1.,base,(.45,.40,.36,1),'MULTIPLY'))
        z=s.n('ShaderNodeSeparateXYZ',{0:P}).outputs[2]
        foot=s.math('MULTIPLY',s.ramp(s.math('ADD',z,s.math('MULTIPLY',streak,.35)),.18,.62,1.,0.),.55)
        base=s.mix(foot,base,s.mix(1.,base,(.42,.46,.36,1),'MULTIPLY'))
        return keep(key,s.out(color=base,rough=.86,spec=.25,normal=s.bump(grain,.0016,.7,normal)))
    if kind=='oak':
        grain=s.noise(70,6,s.scale(P,1,1,.035) if i>120 and i>=127 else s.scale(P,1,.035,1),.7,.3)
        base=s.mix(s.ramp(grain,.45,.72,0.,.45),base,s.mix(1.,base,(.50,.40,.33,1),'MULTIPLY'))
        base=s.n('ShaderNodeHueSaturation',{'Saturation':1.0,'Value':.82,'Color':base}).outputs[0]
        return keep(key,s.out(color=base,rough=.62,spec=.35,normal=s.bump(grain,.0008,.6,normal)))
    if kind=='black':
        grain=s.noise(55,6,P,.7,.6);dust=s.noise(6,5,P,.65)
        base=s.mix(s.ramp(dust,.45,.8,0.,.35),base,(.10,.095,.085,1))
        return keep(key,s.out(color=base,rough=s.ramp(dust,.3,.7,.46,.7),spec=.45,normal=s.bump(grain,.0007,.6,normal)))
    if kind=='table':
        grain=s.noise(85,7,s.scale(P,.04,1,1),.72,.5);wear=s.noise(3.2,5,P,.6);pore=s.noise(420,3,s.scale(P,.03,1,1),.6)
        base=s.n('ShaderNodeHueSaturation',{'Saturation':1.02,'Value':.74,'Color':base}).outputs[0]
        base=s.mix(s.ramp(grain,.48,.74,0.,.42),base,s.mix(1.,base,(.52,.40,.30,1),'MULTIPLY'))
        base=s.mix(s.ramp(wear,.45,.75,0.,.30),base,s.mix(1.,base,(.86,.86,.88,1),'MULTIPLY'))
        base=s.mix(s.ramp(pore,.60,.70,0.,.5),base,s.mix(1.,base,(.45,.36,.28,1),'MULTIPLY'))
        # Eight glued boards along the length, each from another tree.
        yy=s.math('DIVIDE',s.math('ADD',s.n('ShaderNodeSeparateXYZ',{0:P}).outputs[1],2.055),.1182)
        board=s.n('ShaderNodeTexWhiteNoise',{'W':s.math('FLOOR',yy)},noise_dimensions='1D').outputs[0]
        seam=s.ramp(s.math('ABSOLUTE',s.math('SUBTRACT',s.math('FRACT',yy),.5)),.484,.494)
        if i!=158:
            base=s.mix(1.,base,s.mix(board,(.74,.70,.66,1),(1.16,1.12,1.05,1)),'MULTIPLY')
            base=s.mix(s.math('MULTIPLY',seam,.7),base,(.05,.03,.018,1))
        h=s.math('SUBTRACT',s.math('MULTIPLY',grain,.6),s.math('MULTIPLY',s.ramp(pore,.58,.72),.5))
        return keep(key,s.out(color=base,rough=s.ramp(wear,.3,.7,.46,.66),spec=.38,normal=s.bump(h,.0006,.7)))
    if kind=='fabric':
        soft=s.noise(7,4,P,.55,.9);base=s.n('ShaderNodeHueSaturation',{'Saturation':.75,'Value':.92,'Color':base}).outputs[0];w=s.noise(900,1,P)
        return keep(key,s.out(color=base,rough=.95,sheen=.25,spec=.2,normal=s.bump(soft,.030,.6,s.bump(w,.0005,.5,normal))))
    if kind=='brick':
        a=s.noise(38,6,P,.7);b2=s.noise(5,4,P)
        base=s.mix(s.ramp(a,.42,.75,0.,.5),base,s.mix(1.,base,(.55,.50,.48,1),'MULTIPLY'))
        base=s.mix(s.ramp(b2,.55,.8,0.,.18),base,(.42,.38,.34,1))
        return keep(key,s.out(color=base,rough=.92,spec=.2,normal=s.bump(a,.004,.8)))
    if kind=='soil':
        a=s.noise(45,8,P,.72);b2=s.noise(7,4,P)
        base=s.mix(s.ramp(a,.35,.7),(.018,.012,.008,1),(.095,.068,.046,1))
        base=s.mix(s.ramp(b2,.4,.7,0.,.4),base,(.055,.04,.028,1))
        return keep(key,s.out(color=base,rough=1.,spec=.1,normal=s.bump(a,.03,1.)))
    a=s.noise(24,5,P,.65)
    if kind=='rope':
        return keep(key,s.out(color=s.mix(s.ramp(s.noise(260,2,P),.3,.7,0.,.6),base,s.mix(1.,base,(.55,.52,.45,1),'MULTIPLY')),rough=.88,spec=.25))
    base=s.mix(s.ramp(a,.4,.8,0.,.28),base,s.mix(1.,base,(.70,.68,.64,1),'MULTIPLY'))
    k=dict(color=base,rough=rough,spec=.4)
    if (d.get('metal') or 0)>.3:k['metal']=d['metal']
    if d.get('nmap'):k['normal']=normal
    return keep(key,s.out(**k))
def keep(k,m):cache[k]=m;return m
def group(i,o,name):
    n=o['name']
    if name.startswith('Keramiek') or n in('Terras_Licht','Pad_Licht'):return 'tile'
    if name.startswith('Klinker') or 'Baksteen' in name or name.startswith('Beton') or name.startswith('Paal'):return 'brick'
    if name.startswith('Hout') or i in(242,244):return 'weathered'
    if name=='Aarde' :return 'soil'
    if i in(105,107,108,109,110,121,122,123,124,125,127,128,129,130,131):return 'oak'
    if i in(103,104,117,118):return 'black'
    if i in(147,148,158):return 'table'
    if i in(154,155,159,160):return 'fabric'
    if i in(152,153):return 'rope'
    return 'plain'

# ---------- the scene as the walk draws it
for i,o in enumerate(S['list']):
    d=o['mats'][0];a=o['attrs']
    if i==255 or 'leafAt' in a or 'place' in a or o['name']=='Schuttingbeslag' and not o.get('im') or d['type']!='MeshStandardMaterial':
        if d['type']!='MeshStandardMaterial' and i!=255 and 'place' not in a:print('left out',i,o['name'],d['type'])
        if not o.get('im'):continue
    P=rd(i,'position').astype('f8');M=np.array(o['matrix']).reshape(4,4).T
    if 'ring' in a:P=P+rd(i,'ring',4)[:,:3]
    F=rd(i,'index',1,'u4').reshape(-1,3) if o['index'] else np.arange(len(P)).reshape(-1,3)
    lo,n=o['range']
    if n is not None:F=F[lo//3:(lo+n)//3]
    if not len(F):continue
    if i==144:
        # The walk draws a grape with eight points. Keep the stalks here, props.py makes round fruit.
        u,inv=np.unique(P.round(5),axis=0,return_inverse=True);G=inv.ravel()[F];pairs=np.concatenate((G[:,:2],G[:,1:]))
        n,label=connected_components(coo_matrix((np.ones(len(pairs)),pairs.T),(len(u),len(u))))
        big=np.bincount(label);bunches=[(u[label==k].mean(0),np.ptp(u[label==k],0).mean()/2) for k in np.flatnonzero(big==8)]
        F=F[big[label[G[:,0]]]!=8]
    N=rd(i,'normal').astype('f8') if 'normal' in a else None
    uv=rd(i,'uv',2) if 'uv' in a else None
    c=rd(i,'color',a['color'][0])[:,:3] if 'color' in a else None
    if o.get('im'):
        I=rd(i,'instance',16).reshape(-1,4,4).transpose(0,2,1)[:o['count']];k=len(I);n0=len(P)
        P=np.concatenate([P@m[:3,:3].T+m[:3,3] for m in I]);N=np.concatenate([N@m[:3,:3].T for m in I]) if N is not None else None
        F=np.concatenate([F+n0*j for j in range(k)]);uv=np.tile(uv,(k,1)) if uv is not None else None;c=None
    P=P@M[:3,:3].T+M[:3,3]
    if N is not None:N=N@np.linalg.inv(M[:3,:3]);N/=np.maximum(1e-9,np.linalg.norm(N,axis=1))[:,None]
    mesh(f'{i}_{o["name"]}',bl(P),F,convert(o,i,c is not None),uv,bl(N) if N is not None else None,c)

# ---------- leaves
def leafmat(name,tex,ivy):
    s=Mat(name);t=s.t
    uv=s.n('ShaderNodeUVMap').outputs[0]
    pic=s.n('ShaderNodeTexImage',{'Vector':uv},image=image(tex)).outputs[0]
    tone=s.n('ShaderNodeVertexColor',layer_name='Col').outputs[0]
    rnd=s.n('ShaderNodeAttribute',attribute_name='seed').outputs[2];edge=s.n('ShaderNodeAttribute',attribute_name='edge').outputs[2]
    back=s.n('ShaderNodeNewGeometry').outputs['Backfacing']
    P=s.pos()
    base=s.mix(1.,pic,tone,'MULTIPLY')
    base=s.mix(s.ramp(s.noise(60,4,P),.35,.7,0.,.35),base,s.mix(1.,base,(1.35,1.18,.75,1),'MULTIPLY'))
    if not ivy:
        # Late summer: some dry rims and a few specks.
        dry=s.math('MULTIPLY',s.ramp(s.math('ADD',edge,s.math('MULTIPLY',s.noise(45,3,P),.55)),.36,.22),s.ramp(rnd,.62,.95))
        base=s.mix(dry,base,(.16,.085,.03,1))
        spot=s.math('MULTIPLY',s.ramp(s.noise(170,2,P),.68,.74),s.ramp(rnd,.3,.8,0.,.8))
        base=s.mix(spot,base,(.12,.07,.025,1))
    pale=s.mix(.45,base,(.17,.22,.10,1))
    front=s.mix(back,base,pale)
    relief=s.bump(s.n('ShaderNodeTexImage',{'Vector':uv},image=image(tex,True)).outputs[0],.0011,.55 if not ivy else .3,s.bump(s.noise(110,3,P),.0012,.5))
    s.out(color=front,rough=s.mix(back,(.42,)*3 if not ivy else (.30,)*3,(.8,)*3),spec=.42,normal=relief)
    through=s.mix(1.,s.mix(1.,front,(1.55,1.75,.55,1),'MULTIPLY'),s.mix(1.,pic,(1.35,1.35,1.35,1),'MULTIPLY'),'MULTIPLY')
    tr=s.n('ShaderNodeBsdfTranslucent',{'Color':through,'Normal':relief})
    add=s.n('ShaderNodeMixShader',{0:.42 if not ivy else .22,1:s.b.outputs[0],2:tr.outputs[0]})
    t.links.new(add.outputs[0],t.nodes['Material Output'].inputs['Surface'])
    return s.m
def inside(P,poly):
    r=np.zeros(len(P),bool);x,y=P.T
    for (a,b),(c,d) in zip(poly,np.roll(poly,1,0)):r^=((b>y)!=(d>y))&(x<(c-a)*(y-b)/(d-b+1e-12)+a)
    return r
def dist(P,poly):
    best=np.full(len(P),9.)
    for A,B in zip(poly,np.roll(poly,1,0)):
        e=B-A;t=np.clip(((P-A)@e)/(e@e+1e-12),0,1);best=np.minimum(best,np.linalg.norm(P-A-t[:,None]*e,axis=1))
    return best
def blade(shape,kind,step,var):
    """One leaf cut along its real outline, with its own waves."""
    r=np.random.default_rng(100+var);poly=np.array(shape['outlines'][kind]);rim=[]
    for A,B in zip(poly,np.roll(poly,-1,0)):
        k=max(1,int(np.linalg.norm(B-A)/step));rim+=[A+(B-A)*j/k for j in range(k)]
    rim=np.array(rim);lo,hi=poly.min(0),poly.max(0)
    g=np.stack(np.meshgrid(np.arange(lo[0],hi[0],step),np.arange(lo[1],hi[1],step*.87)),-1);g[1::2,:,0]+=step/2;g=g.reshape(-1,2)
    g=g[inside(g,poly)];g=g[dist(g,poly)>step*.45]
    P=np.concatenate((rim,g));T=Delaunay(P).simplices;T=T[inside(P[T].mean(1),poly)]
    a,b,c=P[T].transpose(1,0,2);ccw=((b-a)[:,0]*(c-a)[:,1]-(b-a)[:,1]*(c-a)[:,0])>0
    T[ccw]=T[ccw][:,::-1]     # upper side is the front
    u,v=P.T;E=dist(P,poly);ang=np.arctan2(v,u-shape['root'][0]);R=np.hypot(v,u-shape['root'][0])
    z=-r.uniform(.12,.34)*(np.sqrt(v*v+.012)-.11)-r.uniform(.0,.16)*np.maximum(0,u-.9)**2+.055*R*np.cos(ang*5.2+r.uniform(-.4,.4))
    z+=.05*np.sin(u*r.uniform(2,4)+r.uniform(0,6))*np.cos(v*r.uniform(2,4)+r.uniform(0,6))
    z+=r.uniform(-.10,.05)*np.exp(-E/.12)*(1+.8*np.sin(ang*r.integers(5,9)+r.uniform(0,6)))
    # stalk
    n=len(P);x0,x1=shape['stalk'],shape['root'][0]+.05
    P=np.concatenate((P,[[x0,-.018],[x0,.018],[x1,.014],[x1,-.014]]));z=np.concatenate((z,[.06,.06,.004,.004]));T=np.concatenate((T,[[n,n+2,n+1],[n,n+3,n+2]]));E=np.concatenate((E,[1]*4))
    x,y,size=shape['box'];uv=np.column_stack(((((P[:,0]-x)/size)+kind)/2,1-(P[:,1]-y)/size))
    return P,z,T,uv,E
def leaves(idx,shape,step,mat,ivy):
    A,L,C,T=[np.concatenate([rd(i,k,4)[:(S['list'][i]['count'])] for i in idx]).astype('f8') for k in('leafAt','leafAlong','leafAcross','leafTone')]
    seed=A[:,3];along,across,bend=L[:,:3],C[:,:3],C[:,3]
    lv=np.linalg.norm(across,axis=1);up=np.cross(across,along);up/=np.linalg.norm(up,axis=1)[:,None]
    sort=(seed*17.3)%1-.5;warm=(seed*29.7)%1-.5
    tone=T[:,:3]*(1+.34*sort)[:,None]*np.column_stack((1+.26*warm,np.ones(len(warm)),1-.3*warm))*[1.02,1.12,1.05]
    print(mat.name,len(A),'tone',tone.mean(0))
    which=rng.integers(0,14,len(A))
    for k in range(14):
        sel=np.flatnonzero(which==k);P,z,F,uv,E=blade(shape,k%2,step,k);n=len(P);m=len(sel)
        curl=(.6+(seed[sel]*7.13)%1)
        Q=A[sel,None,:3]+along[sel,None]*P[None,:,0,None]+across[sel,None]*P[None,:,1,None]+(up[sel]*lv[sel,None])[:,None]*(z[None]*curl[:,None]-bend[sel,None]*P[None,:,0]**2)[...,None]
        FF=(F[None]+n*np.arange(m)[:,None,None]).reshape(-1,3)
        mesh(f'{mat.name}{k}',bl(Q.reshape(-1,3)),FF,mat,np.tile(uv,(m,1)),None,np.repeat(tone[sel],n,0),attrs={'seed':np.repeat(rng.random(m),n),'edge':np.tile(E,m)})
vine=143;texid=S['list'][vine]['mats'][0]['map']['id']
grape=leafmat('Druif',texid,False);ivym=leafmat('Klimop',S['list'][256]['mats'][0]['map']['id'],True)
leaves([vine],shapes['grape'],.13,grape,False)
leaves([256,257,258,259],shapes['ivy'],.34,ivym,True)
# Leaves that came down: terrace, lawn and one on the table.
def fallen(n):
    P0=[];F0=[];U=[];C=[];s=[];E0=[];off=0
    spots=[(rng.uniform(3.6,9),rng.uniform(.3,3.0),.053) for _ in range(n)]+[(rng.uniform(3.6,6.3),rng.uniform(3.4,5.6),.085) for _ in range(n//3)]+[(5.06,1.47,.8105)]
    for x,z,y in spots:
        P,h,F,uv,E=blade(shapes['grape'],int(rng.integers(2)),.13,int(rng.integers(14)));k=rng.uniform(.036,.055);a=rng.uniform(0,6.28)
        q=np.column_stack((P[:,0]-.9,P[:,1]))*k;h=h*k*1.6;h-=h.min()
        P0.append(np.column_stack((x+q[:,0]*np.cos(a)-q[:,1]*np.sin(a),-(z+q[:,0]*np.sin(a)+q[:,1]*np.cos(a)),y+h)))
        F0.append(F+off);off+=len(P);U.append(uv);E0.append(E)
        t=rng.random();c=np.array([.42,.27,.06])*(1-t)+np.array([.20,.095,.035])*t if rng.random()<.8 else np.array([.30,.34,.06]);C.append(np.tile(c,(len(P),1)));s.append(np.full(len(P),rng.random()))
    mesh('Gevallen',np.concatenate(P0),np.concatenate(F0),grape,np.concatenate(U),None,np.concatenate(C),attrs={'seed':np.concatenate(s),'edge':np.concatenate(E0)})
fallen(16)

# ---------- lawn: real blades, thirty thousand turned tufts
def grassmat():
    s=Mat('Spriet');t=s.n('ShaderNodeAttribute',attribute_name='t').outputs[2];tone=s.n('ShaderNodeAttribute',attribute_name='tone').outputs[2]
    r=s.n('ShaderNodeObjectInfo').outputs['Random'];P=s.pos();patch=s.noise(1.6,3,P)
    green=s.mix(s.ramp(patch,.35,.68),(.070,.125,.020,1),(.130,.180,.034,1))
    green=s.mix(s.ramp(tone,.0,1.,0.,.6),green,(.185,.225,.055,1))
    c=s.mix(s.ramp(t,.0,.55),(.075,.080,.030,1),green)
    c=s.mix(s.math('MULTIPLY',s.ramp(tone,.90,.93),.85),c,(.30,.235,.105,1))
    c=s.mix(s.math('MULTIPLY',s.ramp(t,.90,1.),.5),c,(.26,.22,.10,1))
    s.out(color=c,rough=.42,spec=.4)
    tr=s.n('ShaderNodeBsdfTranslucent',{'Color':s.mix(1.,c,(1.5,1.7,.7,1),'MULTIPLY')})
    x=s.n('ShaderNodeMixShader',{0:.38,1:s.b.outputs[0],2:tr.outputs[0]});s.t.links.new(x.outputs[0],s.t.nodes['Material Output'].inputs['Surface']);return s.m
gm=grassmat();col=bpy.data.collections.new('Pollen')
for v in range(8):
    r=np.random.default_rng(v);P=[];F=[];T=[];C=[]
    for j in range(46):
        a,rad=r.uniform(0,6.28),.052*math.sqrt(r.random());x,y=rad*math.cos(a),rad*math.sin(a);turn=r.uniform(0,6.28);out=r.uniform(0,6.28)
        h=r.uniform(.022,.060);far=h*r.uniform(.15,1.05);w=r.uniform(.0010,.0019);tone=r.random();k=len(P)
        for q,(t,ww) in enumerate([(0,.8),(.35,1),(.7,.75),(1,0)]):
            cx,cy,cz=x+math.cos(out)*far*t*t,y+math.sin(out)*far*t*t,h*(t-.30*(far/h)*t*t)
            for sgn in((-1,1) if ww else (0,)):P.append((cx+math.cos(turn)*w*ww*sgn,cy+math.sin(turn)*w*ww*sgn,cz));T.append(t);C.append(tone)
        F+=[(k,k+1,k+2),(k+1,k+3,k+2),(k+2,k+3,k+4),(k+3,k+5,k+4),(k+4,k+5,k+6)]
    o=mesh(f'pol{v}',np.array(P),F,gm,attrs={'t':T,'tone':C});scene.collection.objects.unlink(o);col.objects.link(o)
def scatter(name,pts,rot,scale,coll):
    m=bpy.data.meshes.new(name);m.vertices.add(len(pts));m.vertices.foreach_set('co',np.asarray(pts,'f4').ravel())
    m.attributes.new('rot','FLOAT_VECTOR','POINT').data.foreach_set('vector',np.asarray(rot,'f4').ravel())
    m.attributes.new('size','FLOAT','POINT').data.foreach_set('value',np.asarray(scale,'f4'))
    o=bpy.data.objects.new(name,m);scene.collection.objects.link(o)
    g=bpy.data.node_groups.new(name,'GeometryNodeTree');g.interface.new_socket('Geometry',in_out='INPUT',socket_type='NodeSocketGeometry');g.interface.new_socket('Geometry',in_out='OUTPUT',socket_type='NodeSocketGeometry')
    N=g.nodes.new;L=g.links.new;a=N('NodeGroupInput');b=N('NodeGroupOutput');ip=N('GeometryNodeInstanceOnPoints');ci=N('GeometryNodeCollectionInfo')
    ci.inputs['Collection'].default_value=coll;ci.inputs['Separate Children'].default_value=True;ci.inputs['Reset Children'].default_value=True
    ra=N('GeometryNodeInputNamedAttribute');ra.data_type='FLOAT_VECTOR';ra.inputs['Name'].default_value='rot';sa=N('GeometryNodeInputNamedAttribute');sa.data_type='FLOAT';sa.inputs['Name'].default_value='size'
    e=N('FunctionNodeEulerToRotation');L(ra.outputs[0],e.inputs[0]);ri=N('FunctionNodeRandomValue');ri.data_type='INT';ii=[x for x in ri.inputs if x.type=='INT'];ii[0].default_value=0;ii[1].default_value=len(coll.objects)-1
    L(a.outputs[0],ip.inputs['Points']);L(ci.outputs[0],ip.inputs['Instance']);ip.inputs['Pick Instance'].default_value=True;L([x for x in ri.outputs if x.type=='INT'][0],ip.inputs['Instance Index']);L(e.outputs[0],ip.inputs['Rotation']);L(sa.outputs[0],ip.inputs['Scale']);L(ip.outputs[0],b.inputs[0])
    o.modifiers.new('g','NODES').node_group=g;return o
gx,gx1,gz,gz1=3.385,9.465,3.19,8.35
step=.030;X,Z=np.meshgrid(np.arange(gx+.02,gx1-.01,step),np.arange(gz+.02,gz1-.01,step));p=np.column_stack((X.ravel(),Z.ravel()))+rng.uniform(-.014,.014,(X.size,2))
ok=np.ones(len(p),bool)
for a,b,c,d in cut:ok&=~((p[:,0]>a-.022)&(p[:,0]<b+.022)&(p[:,1]>c-.022)&(p[:,1]<d+.022))
p=p[ok];n=len(p);patchy=.5+.28*np.sin(p[:,0]*2.1+.6*p[:,1])*np.cos(1.7*p[:,1]-.4*p[:,0])+.22*np.sin(p[:,1]*5.3+p[:,0]*3.7)
print('tufts',n)
scatter('Gazon',np.column_stack((p[:,0],-p[:,1],np.full(n,.040))),np.column_stack((rng.normal(0,.10,n),rng.normal(0,.10,n),rng.uniform(0,6.28,n))),(.78+.30*patchy)*rng.uniform(.85,1.2,n),col)
s=Mat('Grond');a=s.noise(55,6,None,.7)
soil=s.out(color=s.mix(s.ramp(a,.3,.7),(.020,.016,.009,1),(.075,.065,.035,1)),rough=1.,spec=.1,normal=s.bump(a,.01,1.))
P=rd(20,'position');F=rd(20,'index',1,'u4').reshape(-1,3) if S['list'][20]['index'] else np.arange(len(P)).reshape(-1,3);P[:,1]-=.004;mesh('Grond',bl(P),F,soil)
exec((here/'props.py').read_text())
exec((here/'light.py').read_text())
bpy.ops.wm.save_as_mainfile(filepath=W+'tuin.blend')
