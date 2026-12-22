"""Load the same Y-up furniture meshes and finishes as in the browser."""
import numpy as np
from base64 import b64decode
def data(batch,key):
    return np.frombuffer(b64decode(batch[key]),dtype='<f4')
def vectors(batch,key):
    x,h,z=data(batch,key).reshape(-1,3).T
    return np.column_stack((x,-z,h))
for key,tone in furnished['finishes'].items():
    if key in ['Zitting','Kussen','Rug']:
        nt=mats[key][0].node_tree
        bs=nt.nodes.get('Principled BSDF')
        bs.inputs['Sheen Weight'].default_value=.24
        noise=nt.nodes.new('ShaderNodeTexNoise')
        nt.links.new(nt.nodes.new('ShaderNodeTexCoord').outputs['Object'],noise.inputs[0])
        noise.inputs['Scale'].default_value=225
        weave=nt.nodes.new('ShaderNodeMixRGB')
        color=bs.inputs['Base Color'].default_value[:3]
        for i,k in enumerate([.48,1.52]):
            weave.inputs[i+1].default_value=tuple(v*k for v in color)+(1,)
        nt.links.new(noise.outputs[0],weave.inputs[0])
        nt.links.new(weave.outputs[0],bs.inputs['Base Color'])
        bump=nt.nodes.new('ShaderNodeBump')
        bump.inputs['Strength'].default_value=.30
        bump.inputs['Distance'].default_value=.002
        nt.links.new(noise.outputs['Fac'],bump.inputs['Height'])
        nt.links.new(bump.outputs[0],bs.inputs['Normal'])
for data_block in furnished['batches']:
    key=data_block['key']
    name=data_block['material']
    m=bpy.data.meshes.new(name)
    vertices=vectors(data_block,'position')
    n=len(vertices)
    m.vertices.add(n)
    m.vertices.foreach_set('co',vertices.ravel())
    m.loops.add(n)
    m.loops.foreach_set('vertex_index',np.arange(n,dtype='i'))
    m.polygons.add(n//3)
    m.polygons.foreach_set('loop_start',np.arange(0,n,3,dtype='i'))
    m.update()
    m.polygons.foreach_set('use_smooth',np.ones(n//3,dtype='?'))
    m.normals_split_custom_set_from_vertices(vectors(data_block,'normal').tolist())
    m.uv_layers.new().data.foreach_set('uv',data(data_block,'uv'))
    m.materials.append(mats[name][0])
    obj=bpy.data.objects.new(key+'_Meubel_'+name,m)
    bpy.data.collections[key].objects.link(obj)
del furnished
