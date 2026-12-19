"""Blender 4.3 exports a bump texture as a normal map and omits MixRGB factors.
Keep the height maps in the Blender source and store the base colour multipliers in the GLB."""
import struct
path=root/'garden.glb'
data=path.read_bytes()
size=struct.unpack_from('<I',data,12)[0]
model=json.loads(data[20:20+size])
for mat in model['materials']:
    mat.pop('normalTexture',None)
    nodes=mats[mat['name']][0].node_tree.nodes
    mix=next((n for n in nodes if n.type=='MIX_RGB'),None)
    if mix:
        factor=list(mix.inputs[2].default_value)
        mat['pbrMetallicRoughness']['baseColorFactor']=[min(1,x) for x in factor]
encoded=json.dumps(model,separators=(',',':')).encode()
encoded+=b' '*(-len(encoded)%4)
tail=data[20+size:]
path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,20+len(encoded)+len(tail),len(encoded),b'JSON')+encoded+tail)
