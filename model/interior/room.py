"""Furnished living area. Coordinates are x, distance into room, height above floor."""
from mathutils import Euler
from math import copysign
# Kitchen and hall follow the front of the floor plan. Approximate clear glazing.
layer='Keuken'
box('Plafond',west,east,-12,-8,ceiling,ceiling+.18)
box('Vloer1',west,east,-12,-8,P-.05,P)
box('Behang',west-.18,west,-12,-8,P,ceiling+.08)
box('Muur',8.3,east,-8.05,-5.75,P,ceiling+.08)
box('Muur',6.82,east,-12,-7.76,P,ceiling+.08)
for a,b in [(west,4.62),(6.02,6.82)]:box('Muur',a,b,-12,-11.65,P,ceiling+.08)
for a,b in [(P,1.10),(2.5,ceiling+.08)]:box('Muur',4.62,6.02,-12,-11.65,a,b)
mats['Keukenglas']=(pane,1)
box('Keukenglas',4.62,6.02,-11.85,-11.83,1.10,2.50)
box('Muur',west,4.53,-11.65,-8,P,1.01)
flush()
layer='Interieur'
rng.seed(3317)
for name,tone in [('Linnen','e3ded2'),('Bies','c5b9ab'),('Wol','e1d6c6'),('Mos','8b8568'),
 ('Tricot','a57e65'),('Taupe','998877'),('Boucle','968578'),('Vilt','574a43'),
 ('Ivoor','ede1cb'),('Klei','aa6450'),('Boek','8a968e'),('Inkt','273235'),('Oker','cb9d61'),
 ('Olijf','5b6b32'),('Bladgroen','355030'),('Donker','21382b'),('Rotan','bd9871')]:
    material(name,tone)
    if name in ['Linnen','Tricot','Wol','Taupe','Boucle','Mos','Vilt']:
        nt=mats[name][0].node_tree
        bs=nt.nodes.get('Principled BSDF')
        bs.inputs['Sheen Weight'].default_value=.24
        noise=nt.nodes.new('ShaderNodeTexNoise')
        nt.links.new(nt.nodes.new('ShaderNodeTexCoord').outputs['Object'],noise.inputs[0])
        noise.inputs['Scale'].default_value=135 if name=='Linnen' else 78
        noise.inputs['Detail'].default_value=3
        bump=nt.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.44
        bump.inputs['Distance'].default_value=.003
        nt.links.new(noise.outputs[0],bump.inputs['Height'])
        nt.links.new(bump.outputs[0],bs.inputs['Normal'])
material('Lak','252522',rough=.38)
material('Scherm','12161c',rough=.19,metal=.46)
material('Messing','987147',rough=.32,metal=.6)
material('Noten',[.37,.25,.16],'hout',scale=1.7,bump=.0007)
def xyz(x,d,h):return (x,d,h+P)
def block(m,x,d,h,w,l,t,b=.003):box(m,x-w/2,x+w/2,-d-l/2,-d+l/2,P+h-t/2,P+h+t/2,b)
def line(m,a,b,rad=.012,n=10):
    rod(m,(a[0],-a[1],a[2]+P),(b[0],-b[1],b[2]+P),rad,n)
def disc(m,x,d,h,rad,t):
    line(m,(x,d,h-t/2),(x,d,h+t/2),rad,56)
def padded(m,x,d,h,w,l,t,angles=(0,0,0),power=.30,ripple=.002,seam=False):
    rot=Euler(tuple(radians(v) for v in angles)).to_matrix()
    def f(u):return copysign(abs(u)**power,u)
    def pos(a,b):
        u,v,q=f(cos(a))*f(cos(b)),f(sin(a))*f(cos(b)),f(sin(b))
        crease=ripple*(sin(10*u+4*v+3*q)+.6*cos(24*u+6*q+11*v)+.45*sin(38*v+u*5-6*q))
        return Vector(xyz(x,d,h))+rot@Vector((w*.5*u+crease*u,l*.5*v+crease*v,t*.5*q+crease*q))
    vs=[];fs=[];n=64
    for j in range(25):
        b=(j-12)*pi/24
        for i in range(n):
            vs.append(pos(i*2*pi/n,b))
            k=j*n+i
            if j:fs.append((k-n,j*n+(i+1)%n-n,j*n+(i+1)%n,k))
    geo(m,vs,fs,uv=False)
    if seam:
        for i in range(n):
            a,b=[pos(k*2*pi/n,.58) for k in (i,i+1)]
            rod('Bies',(a.x,-a.y,a.z),(b.x,-b.y,b.z),.0025,6)
# Low modular sofa with a chaise across the right two panes.
for x in [4.67,5.53,6.42]:
    for d in [1.06,1.83,3.55] if x<6 else [1.06,1.83]:disc('Lak',x,d,.077,.022,.15)
for x,d,w,l in [(5.57,1.45,2.02,.99),(5.09,2.84,1.06,1.81)]:
    padded('Linnen',x,d,.23,w,l,.20,power=.18)
    padded('Linnen',x,d,.398,w,l,.213,power=.23,seam=True)
padded('Linnen',4.685,2.21,.61,.27,2.56,.60,power=.22)
padded('Linnen',5.09,3.66,.47,1.11,.26,.56,power=.32)
padded('Linnen',5.54,1.037,.645,1.95,.215,.53,power=.22)
for x in [5.26,6.065]:padded('Linnen',x,1.206,.77,.82,.22,.59,(12,r(-3,3),0),.37,.005)
for d in [1.67,2.42,3.16]:padded('Linnen',4.91,d,.777,.26,.75,.606,(r(-3,3),-13,1),.36,.005)
for m,x,d,h,w,l,t,angles in [
 ('Taupe',5.35,1.48,.72,.56,.236,.53,(22,8,14)),('Ivoor',5.47,1.62,.68,.51,.22,.41,(20,-5,9)),
 ('Tricot',5.19,2.12,.73,.24,.52,.52,(-11,-22,3)),('Ivoor',5.3,2.19,.686,.25,.5,.44,(-8,-28,6)),
 ('Mos',5.24,3.34,.66,.29,.49,.39,(12,-36,3))]:
    padded(m,x,d,h,w,l,t,angles,.58,.012)
# Knitted throw draped across the end of the chaise and down its front.
vs=[];fs=[]
for j in range(45):
    v=j/44
    for i in range(45):
        u=i/44
        x=6.01+.50*u+.024*sin(v*9+u*5)
        d=1.353+min(v,.625)*.95+.025*sin(4*u+v*7)
        h=.525+.06*(1-v)**6-.82*max(0,v-.608)
        folds=.018*sin(36*u+3*v)+.016*cos(18*u-v*8)+.004*sin(123*u)
        if v<.625:h+=folds
        else:d+=folds
        k=len(vs);vs.append(xyz(x,d,h))
        if j*i:fs.append((k-46,k-45,k,k-1))
        if j==44:line('Tricot',(x,d,h),(x+.013,d+.009,h-r(.046,.074)),.003)
geo('Tricot',vs,fs,uv=False)
# Wool rug, two nested coffee tables, magazines and a footed ceramic bowl.
block('Wol',6.024,2.882,.021,2.33,2.56,.032,.011)
for x in [4.93,7.12]:
    for i in range(111):
        d=1.64+i*.0225
        line('Bies',(x-.026,d,.038),(x+.026,d+.017,.038),.002,5)
for x,d,radius,height,mat in [(6.171,2.64,.397,.454,'Lak'),(6.6,3.008,.282,.367,'Noten')]:
    disc(mat,x,d,height,radius,.026)
    for i in range(3):
        a=i*2*pi/3
        xx,dd=x+.91*radius*cos(a),d+.91*radius*sin(a)
        disc('Lak',xx,dd,(height+.03)/2,.012,height-.03)
    for i in range(40):
        line('Lak',*[(x+radius*.97*cos(k*pi/20),d+radius*.97*sin(k*pi/20),height+.018) for k in [i,i+1]],.006)
block('Boek',6.21,2.554,.483,.255,.19,.031)
block('Ivoor',6.20,2.56,.505,.245,.178,.018)
disc('Klei',6.05,2.79,.494,.084,.057)
disc('Vilt',6.05,2.79,.523,.074,.002)
# Swivel chair.
cx,cd=6.86,3.985
disc('Lak',cx,cd,.237,.043,.375)
for i in range(5):
    a=1.257*i
    line('Lak',(cx,cd,.122),(cx+.41*cos(a),cd+.41*sin(a),.045),.021)
padded('Boucle',cx,cd,.459,.746,.698,.174,(2,0,-20),.44)
padded('Boucle',cx+.067,cd+.267,.715,.721,.18,.643,(-13,0,-20),.47,.004)
# TV and floating unit opposite the couch.
block('Lak',9.099,2.58,.271,.451,2.575,.392,.014)
for d in [1.73,2.58,3.43]:block('Inkt',8.862,d,.268,.024,.842,.363)
block('Lak',9.13,2.64,1.016,.052,1.58,.904,.01)
block('Scherm',9.1,2.64,1.016,.012,1.549,.871)
for d in [2.05,3.23]:line('Lak',(9.14,d,.59),(9.009,d,.47),.016)
# Low dark shelving and books.
block('Lak',4.027,3.075,.505,.136,2.82,.92)
for i in range(6):block('Lak',4.16,1.68+.56*i,.50,.391,.025,.92)
for h in [.08,.493,.947]:block('Lak',4.16,3.08,h,.40,2.82,.03)
for i in range(5):
    d=1.71+.56*i
    block('Inkt',4.359,d+.245,.284,.025,.544,.365)
    disc('Messing',4.375,d+.247,.394,.012,.02)
    for k in range(11):
        t=r(.012,.053);height=r(.21,.392)
        if d+t>2.212+.56*i:break
        tone=pick(['Boek','Klei','Inkt','Oker','Ivoor','Vilt','Taupe'])
        block(tone,4.193,d+t/2,.511+height/2,.263,t,height,.001)
        block('Ivoor',4.326,d+t/2,.54+height*.63,.003,t*.8,.012,0)
        d+=t+.005
# Cat tree and broad-leaved indoor plants.
disc('Wol',4.298,1.198,.061,.335,.12)
for x,d,h in [(4.16,1.11,1.61),(4.39,1.31,1.12),(4.14,1.4,.74)]:
    disc('Rotan',x,d,h/2,.054,h)
    disc('Taupe',x,d,h,.243,.075)
    for k in range(10):disc('Bies',x,d,h-.13-.02*k,.056,.005)
def plant(x,d,h,s,mat):
    disc(mat,x,d,h+s*.15,.151*s,.30*s)
    disc('Vilt',x,d,h+s*.303,.145*s,.01*s)
    for j in range(14):
        a=2.4*j;z=h+s*r(.51,1.19);l=s*r(.23,.44);w=l*r(.22,.38)
        xx=x+s*cos(a)*r(.08,.27);dd=d+s*sin(a)*r(.08,.27)
        line('Olijf',(x,d,h+.26*s),(xx,dd,z),s*.004,6)
        vs=[];fs=[]
        for i in range(11):
            v=i/10
            for b in [-1,0,1]:
                span=w*b*sin(pi*v)**.66
                vs.append(xyz(xx+l*cos(a)*v+span*sin(a),dd+l*sin(a)*v-span*cos(a),z+l*(.36*sin(3*v)-v*.37)-abs(span)*.29))
                k=len(vs)-1
                if i and b!=-1:fs.append((k-4,k-3,k,k-1))
        geo(pick(['Olijf','Bladgroen','Donker']),vs,fs,uv=False)
plant(8.831,.994,0,1.14,'Taupe')
plant(8.455,1.25,0,.68,'Ivoor')
plant(4.182,2.57,.96,.637,'Klei')
plant(4.152,3.245,.96,.39,'Ivoor')
plant(9.074,3.54,.47,.45,'Klei')
# Dining table, chair backs, low pendant and twin ceiling spots. No artificial light.
padded('Noten',4.937,5.91,.735,1.055,2.19,.062,power=.39,ripple=0)
for d in [5.369,6.23]:
    padded('Taupe',5.645,d,.74,.112,.515,.467,(0,9,0),.49)
    padded('Taupe',5.426,d,.461,.48,.501,.103,power=.38)
    for i in [-1,1]:
        for j in [-1,1]:
            line('Lak',(5.43+.164*i,d+.17*j,.44),(5.43+.20*i,d+.207*j,0),.016)
for x in [4.62,5.22]:
    for d in [5.18,6.57]:block('Noten',x,d,.363,.087,.11,.725)
disc('Lak',4.98,5.66,2.27,.006,.687)
for i in range(40):
    a=i*2*pi/40
    edge=[(4.98+l*cos(a),5.66+l*sin(a),h) for l,h in [(.102,2.06),(.325,1.75),(.326,1.63)]]
    for v,w in zip(edge,edge[1:]):line('Rotan',v,w,.006)
for h in [1.63,1.67,1.74]:
    for i in range(40):line('Rotan',*[(4.98+.326*cos(k*pi/20),5.66+.326*sin(k*pi/20),h) for k in [i,i+1]],.006)
block('Lak',6.635,3.45,2.589,.29,.105,.052)
for x in [6.54,6.73]:disc('Lak',x,3.45,2.49,.051,.154)
block('Vilt',7.054,.583,.005,.817,.456,.009)
flush()
for ob in scene.objects:
    if ob.name.startswith('Interieur_'):
        for poly in ob.data.polygons:poly.use_smooth=len(poly.vertices)<=4 and not ob.modifiers
