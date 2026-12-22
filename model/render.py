camera=bpy.data.cameras.new('Tuin 33')
cam=bpy.data.objects.new('Camera',camera)
scene.collection.objects.link(cam)
scene.camera=cam
scene.render.engine='CYCLES'
scene.cycles.samples=int(args[1])
scene.cycles.use_denoising=False
scene.cycles.max_bounces=4
scene.cycles.diffuse_bounces=2
scene.cycles.sample_clamp_indirect=4
scene.view_settings.view_transform='AgX'
scene.view_settings.look='AgX - Medium High Contrast'
scene.view_settings.exposure=.14
scene.world=bpy.data.worlds.new('Buiten')
scene.world.use_nodes=True
nodes=scene.world.node_tree.nodes
link=scene.world.node_tree.links.new
sky=nodes.new('ShaderNodeTexSky')
sky.sky_type='NISHITA'
sky.sun_disc=False
sky.sun_elevation=.57
sky.sun_rotation=2.2
sky.altitude=1500
sky.dust_density=.28
link(sky.outputs[0],nodes['Background'].inputs[0])
nodes['Background'].inputs[1].default_value=.235
sun=bpy.data.lights.new('Zon','SUN')
sun.energy=4.9
sun.color=(1,.83,.62)
sun.angle=.065
light=bpy.data.objects.new('Zon',sun)
scene.collection.objects.link(light)
exec((root/'model/horizon.py').read_text())
light.rotation_euler=Vector(point(5,-6,-7)).to_track_quat('-Z','Y').to_euler()
views={
 'overzicht':([-10,25,19],[4.66,3.78,1.4],14.7),
 'woning':([-6.5,31,18.3],[4.63,.65,4.04],20.1),
 'boven':([4.64,4,25],[4.64,4,0],10.75),
 'achterhek':([3.52,3,.99],[3.52,D,.99],5.2),
 'aanzicht':([W/2,16,H/2],[W/2,0,H/2],10.3),
 'gevel':([3.41,8.11,1.57],[4.62,0,1.96],25),
 'terras':([6.62,.52,1.64],[3.93,6.6,1.05],21),
 'hoek':([2.37,3.28,1.62],[8.65,6.20,1.13],24)
}
(root/'views.json').write_text(json.dumps(views,indent=2)+'\n')
if 'concept' in args:
    terrace=([4.5,9.5,5.9],[6.1,1.65,1.44],32)
    pipe_detail=([2.24,2.4,3.98],[3.77,.17,2.69],48)
    views.update(frame=terrace,smal=terrace,buisbreed=pipe_detail,buissmal=pipe_detail)
    views.update(paal=([5.96,4.87,.86],[6.58,5.44,.075],46), schets=views['overzicht'], winter=views['overzicht'], pergola=([2.35,8.05,1.63],[5.49,1.01,1.76],23),
                 overkapping=([2.28,3.54,1.54],[7.60,6.52,1.32],26))
if 'inrichting' in args:
    views.update(details)
    views['tafel-'+style]=([5.31,7.62,2.20],[6.24,1.80,1.39],29)
    views['lounge-'+style]=([6.97,1.32,1.87],[7.98,6.85,1.26],37)
if 'regenwater-voor' in args:
    views['regenton']=([4.90,1.57,1.60],[8.02,5.79,1.24],29)
    views['regendak']=([5.67,2.93,6.32],[7.98,6.37,1.94],31)
    views['vulpunt']=([6.76,3.54,1.19],[8.89,4.78,.69],34)
    views['vanafbank']=([7.83,7.77,1.19],[8.74,4.85,1.12],29)
if 'regenwater' in args:
    views['ton-achter']=([2.43,3.87,2.14],[6.96,6.37,1.20],24.5)
    views['ton-dak']=([4.62,2.77,6.6],[7.71,6.36,1.83],32)
    views['ton-bank']=([8.90,6.87,1.18],[6.06,7.61,1.05],30)
    views['ton-border']=([5.12,4.14,1.90],[8.98,4.88,1.35],29)
plant_views={}
if 'planten' in args:
    plant_views={species+month:str(i) for i,month in enumerate(['04','05','06','08'])}
    for key in plant_views:
        views[key]=([3.35,8.35,3.54],[6.06,1.68,1.72],29)
if 'lichtstudie' in args:
    plant_views={'blad-winter':'-', 'blad-april':'0', 'blad-mei':'1', 'blad-zomer':'2'}
    for key in plant_views:
        views[key]=([4.76,5.74,1.42],[6.02,1.55,1.63],22)
for name in args:
    if name not in views: continue
    eye,target,size=views[name]
    studio=name in ['schets','winter','overzicht','boven','woning','aanzicht','achterhek']
    bpy.data.collections['Omgeving'].hide_viewport=studio
    bpy.data.collections['Omgeving'].hide_render=studio
    for ob in scene.objects:
        if ob.type=='MESH':
            ob.hide_render=(True if name.startswith(('tafel-','lounge-')) and ob.name.startswith(('Ranken_','Loof_'))
                            else True if name.startswith('tafel-') and ob.name.startswith('shelter_')
                            else plant_views[name] not in ob.name.split('_')[0] if name in plant_views and ob.name.startswith('Loof')
                            else True if name in ('frame','smal','buisbreed','buissmal') and ob.name.startswith(('Ranken_','Loof_'))
                            else True if (name in ('frame','smal') or name in plant_views) and ob.name.startswith(('shelter_Frame','shelter_Dakvlak','shelter_Eik','shelter_Voet'))
                            else True if name=='winter' and ob.name.startswith('Loof_')
                            else not ob.name.startswith('Achter_') if name=='achterhek'
                            else not ob.name.startswith('Gevel_') if name=='aanzicht'
                            else (studio and ob.name.startswith('Omgeving_')) or (ob.name.startswith('Woning_') and name in ['schets','winter','overzicht','boven']))
    cam.location=point(*eye)
    cam.rotation_euler=(Vector(point(*target))-cam.location).to_track_quat('-Z','Y').to_euler()
    camera.type='ORTHO' if studio else 'PERSP'
    if studio: camera.ortho_scale=size
    else: camera.lens=size
    scene.render.film_transparent=studio
    # Studio key light for the axonometric view. Use distinct photo angles for each still.
    direction={'paal':(5,3,-8),'winter':(4.5,-4,-7),'schets':(4.5,-4,-7),'pergola':(4.4,-5.7,-6),'overkapping':(7,3,-4),'achterhek':(-2,6,-5),'overzicht':(5.3,-4,-7),'boven':(-1,-1,-10),'terras':(-5,3,-5),'hoek':(5,4,-6),'gevel':(5,-6,-5)}.get(name,(5,-6,-7))
    if name.startswith('lounge-'): direction=(3,5,-4.2)
    if name in ('regenton','regendak','vulpunt','vanafbank'): direction=(5,.88,-6.2)
    if name.startswith('ton-'): direction=(4.8,1.5,-6.0)
    if name.startswith('tafel-'): direction=(4,-6,-5)
    if name.startswith('blad-'):
        # Illustrative views around early afternoon. Numerical results use the separate ray study.
        direction={'blad-winter':(.17,-.95,-.26),'blad-april':(.13,-.66,-.74),
                   'blad-mei':(.15,-.54,-.84),'blad-zomer':(.16,-.45,-.88)}[name]
    light.rotation_euler=Vector(point(*direction)).to_track_quat('-Z','Y').to_euler()
    scene.render.resolution_x=int(args[0])
    scene.render.resolution_y=int(args[0]) if studio and name not in ('aanzicht','achterhek') else round(int(args[0])*(.36 if name=='aanzicht' else .625))
    scene.render.resolution_percentage=100
    if 'save' in args and name=='woning':
        scene.render.filepath='//woning.png'
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.file.pack_all()
        for area in bpy.context.screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.region_3d.view_perspective='CAMERA'
                area.spaces.active.overlay.show_overlays=False
                area.spaces.active.shading.color_type='TEXTURE'
        filename='Tuin-33-inrichting.blend' if 'inrichting' in args else 'Tuin-33-ontwerp.blend' if 'concept' in args else 'Tuin-33.blend'
        bpy.ops.wm.save_as_mainfile(filepath=str(root.parent/filename),compress=True)
    if 'saveonly' in args: continue
    scene.render.filepath=str(root/'renders'/(name+'.png'))
    bpy.ops.render.render(write_still=True)
