"""Interior daylight comparison for plot 17. Called after the shared exterior model."""
import subprocess
from math import radians
from mathutils import Vector

# Room coordinates use the garden frame. All views share the same room and glazing.
centre=6.635
west,east=centre-2.70,centre+2.70
ceiling=P+2.62
layer='Kamer'
for ob in scene.objects:
    if ob.name.startswith(('Woning_', 'Gevel_Baksteen','Gevel_Verweerd','Gevel_Voeg','Loof_')):
        ob.hide_render=True
    if ob.name.startswith('Gevel_Glas'):
        pane=bpy.data.materials.new('Vensterglas')
        pane.use_nodes=True
        nt=pane.node_tree
        clear=nt.nodes.new('ShaderNodeBsdfTransparent')
        # Two faces of each pane, combined transmission about 75%.
        clear.inputs[0].default_value=(.866,.866,.866,1)
        nt.links.new(clear.outputs[0],nt.nodes['Material Output'].inputs[0])
        ob.data.materials[0]=pane
material('Plafond','f0efea')
material('Muur','c0b4a5')
material('Behang','a9998a')
material('Gordijn','b7a99a')
material('Naadje','c9c4bb')
material('Plint','ede9e0')
material('Vloervoeg','78583f')
planks=variants('Vloer','hout',[1.04,1.02,.92],[.91,1,1.03,1.11],2.7,.001)
# Reveal and inner leaf. The sides and depth of the room are estimated from the plan.
for a,b,h in [(west,glass,P),(glass,end,doorTop),(end,east,P)]:
    box('Muur',a,b,-.35,-.132,h,ceiling+.08)
box('Muur',east,east+.18,-8,0,P,ceiling+.08)
box('Behang',west-.18,west,-8,0,P,ceiling+.08)
box('Muur',west,east,-8.12,-8,P,ceiling+.08)
box('Plafond',west,east,-8,-.25,ceiling,ceiling+.18)
for z in [-1.22,-2.42,-3.62,-4.82,-6.02]:
    box('Naadje',west,east,z-.003,z+.003,ceiling-.002,ceiling)
for x in [4.93,8.35]:
    rod('Plint',(x,-1.70,ceiling-.035),(x,-1.70,ceiling),.103,48)
    rod('Naadje',(x,-1.70,ceiling-.038),(x,-1.70,ceiling-.035),.087,48)
for x in [west,east-.014]:
    box('Plint',x,x+.014,-8,-.33,P,P+.088,.002)
for a,b in [(west,glass),(end,east)]:
    box('Plint',a,b,-.366,-.35,P,P+.088,.002)
frame('Plint',glass-.026,end+.026,P,doorTop+.019,-.345,.025,.014)
for x in (glass,end-.021):
    box('Plint',x,x+.021,-.35,-.115,P,doorTop,.001)
box('Plint',glass,end,-.35,-.115,doorTop-.017,doorTop)
# The handle is on the right of the opening leaf when seen from inside.
x=fixed+.041
box('Metaal',x-.016,x+.016,-.13,-.108,1.038,1.19,.004)
rod('Metaal',(x,-.12,1.16),(x,-.184,1.16),.012,18)
rod('Metaal',(x,-.184,1.16),(x+.124,-.184,1.16),.011,18)
box('Vloervoeg',west,east,-8,-.11,P-.045,P-.005)
for i in range(27):
    x=west+.20*i
    z=-.12
    while z>-7.99:
        z0=max(-8,z-(r(.39,2.1) if z==-.12 else 2.24))
        box(pick(planks),x,x+.1996,z0+.0004,z,P-.011,P,.00065)
        z=z0
# Ceiling rails and gathered wave curtains with small variations in the folds.
box('Plint',west+.04,east-.04,-.55,-.49,ceiling-.024,ceiling)
for x0,x1 in [(west+.03,glass-.14),(end+.14,east-.03)]:
    vertices=[];quads=[]
    for j in range(17):
        f=j/16
        for i in range(181):
            t=i/180
            x=x0+(x1-x0)*t+(.5-t)*.044*f+.01*sin(4*f)
            phase=2*pi*7*t+.16*sin(13*t+f*3)
            z=-.54+(.061-.021*f)*sin(phase)+.013*sin(phase*2)+.012*sin(t*16+f*3)
            vertices.append(point(x,z,P+.016+(ceiling-P-.045)*f+.009*cos(t*40)*(1-f)))
            k=len(vertices)-1
            if i*j:quads.append((k-182,k-181,k,k-1))
    geo('Gordijn',vertices,quads,uv=False)
flush()
for ob in scene.objects:
    if ob.name.startswith('Kamer_Gordijn'):
        for face in ob.data.polygons:face.use_smooth=True

camera=bpy.data.cameras.new('Woonkamer')
cam=bpy.data.objects.new('Ooghoogte',camera)
scene.collection.objects.link(cam)
scene.camera=cam
scene.render.engine='CYCLES'
scene.cycles.samples=int(args[1])
scene.cycles.use_denoising=False
scene.cycles.max_bounces=5
scene.cycles.diffuse_bounces=4
scene.cycles.transparent_max_bounces=8
scene.cycles.sample_clamp_indirect=8
scene.cycles.seed=17
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium Low Contrast'
scene.view_settings.exposure=1.85
scene.world=bpy.data.worlds.new('Hemel')
scene.world.use_nodes=True
nodes=scene.world.node_tree.nodes
link=scene.world.node_tree.links.new
sky=nodes.new('ShaderNodeTexSky')
exec((root/'model/horizon.py').read_text())
# CIE overcast sky, luminance proportional to 1 + 2 sin(elevation).
xyz=nodes.new('ShaderNodeSeparateXYZ')
link(coords.outputs['Generated'],xyz.inputs[0])
gradient=nodes.new('ShaderNodeMapRange')
gradient.inputs[3].default_value=.95
gradient.inputs[4].default_value=2.85
link(xyz.outputs[2],gradient.inputs[0])
bg=nodes['Background']
link(gradient.outputs[0],bg.inputs[1])
for edge in list(bg.inputs[0].links): scene.world.node_tree.links.remove(edge)
bg.inputs[0].default_value=(.85,.92,1,1)
sun=bpy.data.lights.new('Winterzon','SUN')
sun.color=(1,.79,.53)
sun.angle=radians(.53)
light=bpy.data.objects.new('Winterzon',sun)
scene.collection.objects.link(light)
directionJS="""import {daylight,direction} from './solar.mjs'
let [x,y,z]=direction(daylight('2026-12-21').position(780),185)
console.log(JSON.stringify([-x,-z,-y]))"""
vec=json.loads(subprocess.check_output(['node','--input-type=module','-e',directionJS],cwd=root))
light.rotation_euler=Vector(point(*vec)).to_track_quat('-Z','Y').to_euler()
scene.render.resolution_x=int(args[0])
scene.render.resolution_y=round(int(args[0])*.52)
scene.render.resolution_percentage=100
views={'kamer':((6.635,-4.37,1.67),(6.635,.2,1.30),17.6),
       'bank':((5.06,-2.64,1.24),(6.55,.1,1.34),18.5)}
for name in args:
    if not name.startswith(('kamer-','bank-')):continue
    view,weather,variant=name.split('-')
    eye,aim,camera.lens=views[view]
    cam.location=point(*eye)
    cam.rotation_euler=(Vector(point(*aim))-cam.location).to_track_quat('-Z','Y').to_euler()
    sunny=weather=='zon'
    sun.energy=9 if sunny else 0
    gradient.inputs[3].default_value=1.25 if sunny else .95
    gradient.inputs[4].default_value=.85 if sunny else 2.85
    bg.inputs[0].default_value=(.63,.78,1,1) if sunny else (.85,.92,1,1)
    for ob in scene.objects:
        if ob.name.startswith(('pergola_','Ranken_')): ob.hide_render=variant=='nu'
        if ob.name.startswith('shelter_'): ob.hide_render=variant!='beide'
    scene.render.filepath=str(root/'renders'/(name+'.png'))
    bpy.ops.render.render(write_still=True)
