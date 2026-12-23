# A few things on the table: grapes from the pergola, a carafe with water and two glasses.
def lathe(name,prof,at,mat,seg=72,closed=False):
    prof=np.array(prof,'f8')/1000;k=len(prof);A=np.linspace(0,2*np.pi,seg,endpoint=False)
    P=np.stack([np.column_stack((at[0]+r*np.cos(A),-at[2]+r*np.sin(A),np.full(seg,at[1]+h))) for r,h in prof]).reshape(-1,3);F=[]
    for i in range(k if closed else k-1):
        for j in range(seg):
            a,b=i*seg+j,i*seg+(j+1)%seg;c,d=((i+1)%k)*seg+j,((i+1)%k)*seg+(j+1)%seg;F+=[(a,b,c),(b,d,c)]
    return mesh(name,P,F,mat)
def smoothp(p,n=6):
    p=np.array(p,'f8');out=[]
    q=np.vstack((2*p[0]-p[1],p,2*p[-1]-p[-2]))
    for i in range(len(p)-1):
        a,b,c,d=q[i:i+4]
        for t in np.arange(n)/n:out.append(.5*(2*b+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    out.append(p[-1]);out=np.array(out);out[:,0]=np.maximum(out[:,0],.01);return out
def clear(name,ior,tint=(1,1,1,1)):
    # Light passes for the shadow, or every glass would get a black one.
    s=Mat(name);g=s.n('ShaderNodeBsdfGlass',{'Color':tint,'IOR':ior,'Roughness':0.});t=s.n('ShaderNodeBsdfTransparent',{'Color':(.86,.89,.88,1)})
    lp=s.n('ShaderNodeLightPath');f=s.math('MAXIMUM',lp.outputs['Is Shadow Ray'],lp.outputs['Is Diffuse Ray'])
    x=s.n('ShaderNodeMixShader',{0:f,1:g.outputs[0],2:t.outputs[0]});s.t.links.new(x.outputs[0],s.t.nodes['Material Output'].inputs['Surface']);return s.m
glass=clear('Glaswerk',1.5,(.985,.995,.99,1));water=clear('Water',1.33)
T=.8102
def tumbler(x,z,fill):
    outer=[(0.01,0),(26,0),(30,2),(33,20),(36,60),(37.5,98)];inner=[(36.2,98.5),(34.6,60),(31.6,20),(27,9),(0.01,8)]
    lathe('glas',np.vstack((smoothp(outer),[[37.3,99.2],[36.7,99.2]],smoothp(inner))),(x,T,z),glass)
    if fill:
        r=np.interp(fill,[20,60,98],[31.75,34.75,36.3]);lathe('water',np.vstack(([[.01,7.8]],smoothp([(27.1,8.8),(31.75,20),(r,fill)]),[[r-1.5,fill-.9],[.01,fill-1]])),(x,T,z),water)
def carafe(x,z,fill=128):
    outer=[(.01,0),(44,0),(50,4),(54,30),(52,80),(40,130),(25,172),(21,205),(24,238),(29,252)];inner=[(27.6,252.4),(22.4,238),(19.3,205),(23.2,172),(38.2,130),(50.2,80),(52.2,30),(47,10),(.01,8)]
    lathe('karaf',np.vstack((smoothp(outer),smoothp(inner))),(x,T,z),glass)
    r=40.;lathe('water',np.vstack(([[.01,7.8]],smoothp([(47.1,9.8),(52.35,30),(50.35,80),(np.interp(fill,[80,130],[50.35,38.35]),fill)]),[[np.interp(fill,[80,130],[50.35,38.35])-2,fill-1.2],[.01,fill-1.3]])),(x,T,z),water)
carafe(5.98,1.80);tumbler(5.79,1.66,58);tumbler(6.14,1.60,42)
s=Mat('Keramiek schaal');sp=s.noise(330,2,None);P0=s.pos()
bowlm=s.out(color=s.mix(s.ramp(sp,.66,.72),(.62,.57,.49,1),(.17,.12,.08,1)),rough=.42,spec=.5,coat=.25,normal=s.bump(s.noise(30,3,s.scale(P0,1,1,3)),.0012,.5))
cx,cz=5.33,1.70
outer=[(.01,0),(48,0),(52,4),(56,8),(92,30),(122,62),(133,84)];inner=[(129,85),(117,63),(88,35),(50,15),(.01,12)]
lathe('schaal',np.vstack((smoothp(outer),smoothp(inner))),(cx,T,cz),bowlm)
# Let the grapes settle in the bowl.
r=np.random.default_rng(5);n=120;R=r.uniform(.0088,.0112,n);G=np.column_stack((r.normal(0,.045,n),r.normal(0,.045,n),r.uniform(.03,.22,n)))
prof=np.array([(0,.012),(.05,.015),(.088,.035),(.117,.063),(.129,.085)])
for it in range(900):
    G[:,2]-=.0011;G[:,:2]*=.9994
    d=G[:,None]-G[None];L_=np.linalg.norm(d,axis=2)+np.eye(n);o_=(R[:,None]+R[None])-L_;np.fill_diagonal(o_,0);o_=np.clip(o_,0,None)
    G+=(d/L_[...,None]*o_[...,None]*.45).sum(1)
    rad=np.linalg.norm(G[:,:2],axis=1);h=np.interp(rad,prof[:,0],prof[:,1]);sl=np.interp(rad,[0,.05,.09,.13],[0,.35,.75,1.05])
    pen=np.clip((h+R*1.05-G[:,2]),0,None);nz=1/np.sqrt(1+sl*sl)
    G[:,2]+=pen*nz*nz;G[:,:2]-=(G[:,:2]/np.maximum(rad,1e-6)[:,None])*(pen*nz*nz*sl)[:,None]
s=Mat('Druif vrucht');rr=s.n('ShaderNodeAttribute',attribute_name='seed').outputs[2]
skin=s.mix(rr,(.030,.008,.028,1),(.085,.014,.030,1));bloom=s.ramp(s.noise(75,4,None),.40,.68,0.,.55)
fruit=s.out(color=s.mix(bloom,skin,(.20,.19,.27,1)),rough=s.ramp(bloom,0,.5,.18,.55),spec=.5);s.b.inputs['Subsurface Weight'].default_value=.25;s.b.inputs['Subsurface Radius'].default_value=(.006,.002,.002)
bpy.ops.mesh.primitive_uv_sphere_add(segments=28,ring_count=18,radius=1);b=bpy.context.object;V=np.array([v.co[:] for v in b.data.vertices]);b.data.calc_loop_triangles();FT=np.array([t.vertices[:] for t in b.data.loop_triangles]);bpy.data.objects.remove(b)
P=[];F=[];sd=[]
for i in range(n):
    e=V.copy();e[:,2]*=r.uniform(1.04,1.22);A=np.linalg.qr(r.normal(size=(3,3)))[0];P.append(e@A.T*R[i]*.97+G[i]+[cx,-cz,T]);F.append(FT+len(V)*i);sd.append(np.full(len(V),r.random()))
mesh('druiven',np.concatenate(P),np.concatenate(F),fruit,attrs={'seed':np.concatenate(sd)})
stem=Mat('Steel').out(color=(.12,.10,.035),rough=.8)
P=[];F=[]
for i in np.argsort(-G[:,2])[:34]:
    a=G[i]+[0,0,R[i]*.8];q=r.normal(size=3);q[2]=abs(q[2])*.4+.2;e=a+q/np.linalg.norm(q)*r.uniform(.006,.016);w=np.array([.0007,0,0]);u=np.array([0,.0007,0]);k=len(P)
    P+=[a-w,a+w,a+u,e-w,e+w,e+u];F+=[(k,k+1,k+4),(k,k+4,k+3),(k+1,k+2,k+5),(k+1,k+5,k+4),(k+2,k,k+3),(k+2,k+3,k+5)]
mesh('steeltjes',np.array(P)+[cx,-cz,T],F,stem)

# The bunches on the pergola: two or three round grapes for every coarse one of the walk.
P=[];F=[];sd=[]
bpy.ops.mesh.primitive_uv_sphere_add(segments=16,ring_count=10,radius=1);b=bpy.context.object;V2=np.array([v.co[:] for v in b.data.vertices]);b.data.calc_loop_triangles();F2=np.array([t.vertices[:] for t in b.data.loop_triangles]);bpy.data.objects.remove(b)
for c,big in bunches:
    a=r.uniform(0,6.28)
    for k in range(3):
        q=r.uniform(.0082,.0104);w=a+k*2.094+r.uniform(-.3,.3);e=V2*[1,1,r.uniform(1.04,1.25)]
        o=np.array([c[0]+math.cos(w)*big*.62,-c[2]+math.sin(w)*big*.62,c[1]+r.uniform(-.55,.55)*big])
        P.append(e@np.linalg.qr(np.eye(3)+r.normal(0,.25,(3,3)))[0].T*q+o);F.append(F2+len(V2)*len(sd));sd.append(np.full(len(V2),r.random()))
mesh('trossen',np.concatenate(P),np.concatenate(F),fruit,attrs={'seed':np.concatenate(sd)})
