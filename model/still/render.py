"""render.py out width height samples x,y,z tx,ty,tz lens [k=v...]"""
import bpy,os,sys,time
from mathutils import Vector
a=sys.argv[1:];o=dict(x.split('=') for x in a[7:])
bpy.ops.wm.open_mainfile(filepath=os.environ.get('STILL','/tmp/still')+'/tuin.blend')
s=bpy.context.scene;c=s.camera;v=lambda t:Vector((lambda x,y,z:(x,-z,y))(*map(float,t.split(','))))
e,t=v(a[4]),v(a[5]);c.location=e;c.rotation_euler=(t-e).to_track_quat('-Z','Y').to_euler()
c.data.sensor_fit='HORIZONTAL';c.data.sensor_width=36;c.data.lens=float(a[6]);c.data.clip_start=.02
c.data.dof.use_dof=True;c.data.dof.focus_distance=float(o.get('focus',2.2));c.data.dof.aperture_fstop=float(o.get('f',5.6))
if 'shift' in o:c.data.shift_y=float(o['shift'])
r=s.render;r.engine='CYCLES';r.resolution_x=int(a[1]);r.resolution_y=int(a[2]);r.resolution_percentage=100
y=s.cycles;y.device='CPU';y.samples=int(a[3]);y.use_adaptive_sampling=True;y.adaptive_threshold=float(o.get('noise',.02));y.use_denoising=True;y.denoiser='OPENIMAGEDENOISE'
y.max_bounces=10;y.diffuse_bounces=4;y.glossy_bounces=4;y.transmission_bounces=10;y.transparent_max_bounces=12;y.sample_clamp_indirect=6;y.caustics_reflective=False;y.caustics_refractive=False;y.light_sampling_threshold=.01
y.time_limit=float(o.get('limit',0))
s.view_settings.view_transform='AgX';s.view_settings.look=o.get('look','AgX - Medium High Contrast');s.view_settings.exposure=float(o.get('ev',0))
if 'sky' in o:s.world.node_tree.nodes['Background'].inputs[1].default_value=float(o['sky'])
if 'sun' in o:bpy.data.lights['Zon'].energy=float(o['sun'])
r.use_persistent_data=False;r.threads_mode='AUTO'
if 'exr' in o:r.image_settings.file_format='OPEN_EXR';r.image_settings.color_depth='16'
else:r.image_settings.file_format='PNG'
r.filepath=a[0];q=time.time();bpy.ops.render.render(write_still=True);print('render',round(time.time()-q),'s')
