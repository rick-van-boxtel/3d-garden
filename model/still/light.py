ray=S['light']['ray'];d=Vector((ray[0],-ray[2],ray[1]));alt=math.asin(d.z);az=math.atan2(d.x,d.y)
print('sun',math.degrees(alt),math.degrees(az))
w=bpy.data.worlds.new('Lucht');scene.world=w;w.use_nodes=True;t=w.node_tree;N=t.nodes.new;L=t.links.new
sky=N('ShaderNodeTexSky');
sky.sky_type='MULTIPLE_SCATTERING';sky.sun_disc=False;sky.sun_elevation=alt;sky.sun_rotation=az;sky.air_density=1.;sky.aerosol_density=1.2;sky.ozone_density=1.5
co=N('ShaderNodeTexCoord');sep=N('ShaderNodeSeparateXYZ');L(co.outputs['Generated'],sep.inputs[0])
# Thin high cloud on a flat layer, so it gets finer towards the horizon.
def M(op,a,b=0.):
    x=N('ShaderNodeMath');x.operation=op
    for k,v in((0,a),(1,b)):
        if isinstance(v,bpy.types.NodeSocket):L(v,x.inputs[k])
        else:x.inputs[k].default_value=v
    return x.outputs[0]
zc=M('MAXIMUM',sep.outputs[2],.03);cmb=N('ShaderNodeCombineXYZ');k=M('ADD',zc,.12);L(M('DIVIDE',sep.outputs[0],k),cmb.inputs[0]);L(M('DIVIDE',sep.outputs[1],k),cmb.inputs[1])
def noise(scale,sx,sy,detail,rough,dist,off):
    mp=N('ShaderNodeMapping');mp.inputs['Scale'].default_value=(sx,sy,1);mp.inputs['Location'].default_value=(off,off*.7,off);mp.inputs['Rotation'].default_value=(0,0,.5);L(cmb.outputs[0],mp.inputs[0])
    x=N('ShaderNodeTexNoise');L(mp.outputs[0],x.inputs[0]);x.inputs['Scale'].default_value=scale;x.inputs['Detail'].default_value=detail;x.inputs['Roughness'].default_value=rough;x.inputs['Distortion'].default_value=dist;return x.outputs[0]
def rng_(v,a,b,c,e):
    x=N('ShaderNodeMapRange');x.interpolation_type='SMOOTHSTEP';L(v,x.inputs[0])
    for i,q in enumerate((a,b,c,e)):x.inputs[i+1].default_value=q
    return x.outputs[0]
wisps=M('MULTIPLY',rng_(noise(1.5,.45,1.6,12,.62,.7,3.1),.42,.74,0,1),rng_(noise(.55,1,1,3,.5,0,7.7),.38,.62,.05,1))
cloud=M('MULTIPLY',wisps,rng_(sep.outputs[2],.02,.16,0,.85))
mx=N('ShaderNodeMix');mx.data_type='RGBA';L(cloud,mx.inputs[0]);L(sky.outputs[0],mx.inputs[6])
br=N('ShaderNodeMix');br.data_type='RGBA';br.blend_type='ADD';br.inputs[0].default_value=1;L(sky.outputs[0],br.inputs[6]);br.inputs[7].default_value=(2.6,2.25,1.9,1);L(br.outputs[2],mx.inputs[7])
bg=t.nodes['Background'];L(mx.outputs[2],bg.inputs[0]);bg.inputs[1].default_value=.16
sun=bpy.data.lights.new('Zon','SUN');sun.angle=math.radians(.6);sun.energy=9.5;sun.color=(1,.80,.53);so=bpy.data.objects.new('Zon',sun);scene.collection.objects.link(so);so.rotation_euler=d.to_track_quat('Z','Y').to_euler()
cam=bpy.data.cameras.new('Camera');co_=bpy.data.objects.new('Camera',cam);scene.collection.objects.link(co_);scene.camera=co_
