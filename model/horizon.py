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

# Silhouettes beyond the rear fence, inferred from the sight lines in the photos.
box('Staal',1.8,8.6,10.4,13.4,0,2.40)
box('Metaal',1.73,8.67,10.35,13.45,2.40,2.48)
rod('Metaal',(3.1,10.9,2.45),(3.1,10.9,2.68),.054)
rod('Metaal',(3.1,10.9,2.65),(3.1,10.9,2.71),.09)
# Positions follow the building outlines in OpenStreetMap, as in sun-shadows.mjs.
for x0,x1,z1 in [(1.33,4.88,24.7),(4.88,17,20.6),(17,24.11,24.7),(29.93,39.45,20.6)]:
    box('Rood',x0,x1,18.2,z1,0,3.31)
for x0,x1 in [(4.88,10.64),(10.64,17),(24.11,29.93),(29.93,36.27)]:
    x,z,span=(x0+x1)/2,20.6,(x1-x0)/2
    # Street-facing bricks look towards the garden.
    for j in range(94):
        h=.062*j
        a=x-span+.11*(j%2)
        while a<x+span-.10:
            box(pick(red),a,a+.212,z-.024,z+.023,h,h+.055)
            a+=.22
    box('Rood',x-span,x+span,z+.02,z+10.8,0,5.8)
    geo('Rood',[point(a,z,h) for a,h in [(x-span,5.8),(x+span,5.8),(x,9.7)]],[(0,2,1)],uv=False)
    for dx in [-1,1]:
        a=x+dx*(span+.24)
        geo('Pan',[point(t,u,h) for t,h in [(x,9.87),(a,5.76)] for u in [z-.28,z+11]],[(0,1,3,2)],uv=False)
        rod('Kader',(x,z-.28,9.83),(a,z-.28,5.72),.081)
        box('Kader',x+dx*1.35-.62,x+dx*1.35+.62,z-.08,z,3.72,5.30)
        box('Glas',x+dx*1.35-.56,x+dx*1.35+.56,z-.10,z-.08,3.79,5.23)
    box('Kader',x-.32,x+.32,z-.07,z,6.49,8.10)
    box('Glas',x-.26,x+.26,z-.08,z-.07,6.55,8.04)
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
