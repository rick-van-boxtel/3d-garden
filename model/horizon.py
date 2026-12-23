"""Indicative scenery for perspective renders only. Excluded from model and measurements."""

layer='Omgeving'
rng.seed(1764)
material('Weide','72844a')
material('Bast','665444')
material('Padbuiten','837f77')
canopy=[material('Kruin'+str(i),c) for i,c in enumerate(['465343','535f47','62704d','707c54','78805a'])]
box('Weide',-100,100,-95,95,-.85,-.35)
box('Padbuiten',-7,-.3,-20,15,-.35,-.33)
# Low, irregular crowns on the horizon. Each cluster has a ruffled silhouette.
def crown(x,z,h,size,m):
    v=[point(x,z,h+size)]
    for j in range(1,6):
        for i in range(10):
            a=2*pi*(i+.5*(j%2))/10
            t=j*pi/6
            d=size*r(.8,1.15)
            v.append(point(x+cos(a)*d*sin(t),z+sin(a)*d*sin(t),h+d*cos(t)))
    v.append(point(x,z,h-size))
    f=[]
    for i in range(10):
        a,b=i+1,(i+1)%10+1
        f.extend([(0,b,a),(51,40+a,40+b)])
        for k in range(0,40,10):
            f.append((k+a,k+b,k+b+10,k+a+10))
    geo(m,v,f,uv=False)
    for vertex in v:
        a,b,c=vertex
        for _ in range(3):
            t=size*r(.11,.34)
            geo(pick(canopy),[(a+r(-t,t),b+r(-t,t),c+r(-t,t)) for _ in range(3)],[(0,1,2)],uv=False)
for i in range(130):
    a=r(-pi,pi)
    d=r(60,92)
    x,z=d*cos(a),d*sin(a)
    h=r(1.6,5.6)
    rod('Bast',(x,z,-.4),(x,z,h*.83),h*.021,6)
    for k in range(13):
        t=r(0,pi*2)
        d=r(0,.27)*h
        y=h*r(.63,1.08)-d*.73
        crown(x+cos(t)*d,z+sin(t)*d,y,r(.09,.18)*h,pick(canopy[1:] if y>.8*h else canopy[:3]))
flush()
# Add a thin broken cloud layer to the sky shader.
coords=nodes.new('ShaderNodeTexCoord')
clouds=nodes.new('ShaderNodeTexNoise')
clouds.inputs['Scale'].default_value=6
clouds.inputs['Detail'].default_value=7
clouds.inputs['Roughness'].default_value=.65
link(coords.outputs['Generated'],clouds.inputs['Vector'])
ramp=nodes.new('ShaderNodeValToRGB')
ramp.color_ramp.elements[0].position=.49
ramp.color_ramp.elements[1].position=.68
ramp.color_ramp.elements[1].color=(.68,.68,.68,1)
link(clouds.outputs['Fac'],ramp.inputs[0])
mix=nodes.new('ShaderNodeMixRGB')
mix.inputs[2].default_value=(2.6,2.52,2.35,1)
link(sky.outputs[0],mix.inputs[1])
link(ramp.outputs[0],mix.inputs[0])
link(mix.outputs[0],nodes['Background'].inputs[0])

# Buildings around the garden. Footprints, heights and sources: surroundings.json.
around=json.loads((root/'surroundings.json').read_text())
eave,top=around['eave'],around['ridge']
x0,x1,z0,z1,h=around['gardenHouse']
box('Staal',x0+.08,x1-.33,z0+.05,z1-.05,0,h-.36)
box('Staal',x0,x1,z0,z1,h-.36,h)
rod('Metaal',(3.1,z0+1.2,h-.03),(3.1,z0+1.2,h+.2),.054)
rod('Metaal',(3.1,z0+1.2,h+.17),(3.1,z0+1.2,h+.23),.09)
x0,x1,z0,z1,h=around['canopy']
box('Kader',x0,x1,z0,z1,h-.37,h)
for x in (x0,x1-.16):box('Kader',x,x+.16,z0+.02,z0+.18,0,h-.37)
for x0,x1,z0,z1,h in around['sheds']+around['outbuildings']:
    box('Hout0',x0,x1,z0,z1,0,h-.1)
    box('Kader',x0-.04,x1+.04,z0-.04,z1+.04,h-.1,h)
for x0,x1,z0,z1,h in around['extensions']:
    box('Rood',x0,x1,z0,z1,0,h-.05)
    box('Metaal',x0-.02,x1+.02,z0-.02,z1+.02,h-.05,h)

def bricks(a,b,z,low,high,edge=lambda h:0):
    """Courses on a wall that faces the garden, narrowing with the gable."""
    for j in range(int(low/.062),int(high/.062)):
        h=.062*j
        x,end=a+edge(h)+.11*(j%2),b-edge(h+.055)
        while x<end-.1:
            box(pick(red),x,min(end,x+.212),z-.024,z+.023,h,h+.055)
            x+=.22
def sidebricks(x,z0,z1,low,high,edge=lambda h:0):
    """The same courses on a gable facing the left side of the plot."""
    for j in range(int(low/.062),int(high/.062)):
        h=.062*j
        z,end=z0+edge(h)+.11*(j%2),z1-edge(h+.055)
        while z<end-.1:
            box(pick(red),x-.024,x+.023,z,min(end,z+.212),h,h+.055)
            z+=.22
def upstairs(x,z):
    box('Kader',x-.80,x+.80,z-.08,z,3.80,5.42)
    box('Glas',x-.74,x-.04,z-.10,z-.08,3.87,5.35)
    box('Glas',x+.04,x+.74,z-.10,z-.08,3.87,5.35)
def tiles(outer,ridge,low,high,along):
    """Overlapping courses with a small step, from the eaves up to the ridge."""
    n=22
    for k in range(n):
        t,u=k/n,(k+1)/n+.012
        a,b=outer+(ridge-outer)*t,outer+(ridge-outer)*min(1,u)
        h0,h1=eave+(top-eave)*t+.035,eave+(top-eave)*min(1,u)
        corners=[(p,q,h) for p in along for q,h in ((a,h0),(b,h1))]
        geo('Pan',[point(*((q,p,h) if low else (p,q,h))) for p,q,h in corners],[(0,1,3,2)],uv=False)
for house in around['houses']:
    x0,x1,z0,z1=house['walls']
    a0,a1,c0,c1=house['roof']
    box('Rood',x0,x1,z0+.02,z1,0,eave)
    if house['ridge']=='z':
        x=(a0+a1)/2
        slope=(top-eave)/((a1-a0)/2)
        edge=lambda h:max(0,(h-eave)/slope-(x0-a0)+.1)
        geo('Rood',[point(a,z,h) for z in (z0+.02,z1) for a,h in [(a0+.1,eave),(a1-.1,eave),(x,top-.1)]],[(0,2,1),(3,4,5)],uv=False)
        bricks(x0,x1,z0,2.9,top-.35,edge)
        for side in (a0,a1):
            tiles(side,x,True,top,(c0,c1))
            rod('Kader',(x,c0,top-.09),(side,c0,eave-.09),.085)
            rod('Metaal',(side,c0,eave-.03),(side,c1,eave-.03),.06)
        for dx in (-1.35,1.35):upstairs(x+dx,z0)
        box('Kader',x-.36,x+.36,z0-.07,z0,6.3,8.4)
        box('Glas',x-.30,x+.30,z0-.08,z0-.07,6.36,8.34)
    else:
        z=(c0+c1)/2
        slope=(top-eave)/((c1-c0)/2)
        edge=lambda h:max(0,(h-eave)/slope-(z0-c0)+.1)
        geo('Rood',[point(x,b,h) for x in (x0,a1-.35) for b,h in [(c0+.1,eave),(c1-.1,eave),(z,top-.1)]],[(0,2,1),(3,4,5)],uv=False)
        bricks(x0,x1,z0,2.9,eave)
        for side in (c0,c1):tiles(side,z,False,top,(a0,a1))
        rod('Metaal',(max(a0,x0),c0,eave-.03),(a1,c0,eave-.03),.06)
        # The free gable of a pair shows from the left side of the garden.
        if a0<x0 and x0-a0<1:
            sidebricks(x0,z0,z1,2.9,top-.35,edge)
            for side in (c0,c1):rod('Kader',(a0,z,top-.09),(a0,side,eave-.09),.085)
        for i in range(max(1,round((x1-x0)/5.8))):
            for dx in (1.55,4.2):upstairs(x0+5.9*i+dx,z0)
flush()
# Continuation of the row to the right of the property.
masonry(W,W+12,0,5.75,rear,red)
for i in range(2):
    a=W+6*i
    for start in [a+.72,a+2.9,a+4.4]:
        window(start,start+1.07,3.8,5.35,rear+.085)
    box('Kader',a,a+6,rear,rear+.23,5.67,5.82)
    box('Rood',a,a+6,front,rear-.16,0,5.75)
    for k in range(20):
        z=rear+.33-.26*k
        h=5.8+k*.21
        geo('Pan',[point(t,u,y) for t in (a,a+6) for u,y in [(z,h),(z-.28,h+.24)]],[(0,2,3,1)],uv=False)
    rod('Kader',(a+.05,rear+.06,.1),(a+.05,rear+.06,5.78),.04)
flush()
