"""Smaller copies of the images inside garden.glb, for the walk. Run after exporting the model."""
import io, json, struct
from pathlib import Path
from PIL import Image

root=Path(__file__).parents[1]
out=root/'walk/maps/model'
out.mkdir(exist_ok=True)
data=(root/'garden.glb').read_bytes()
size,=struct.unpack_from('<I',data,12)
doc=json.loads(data[20:20+size])
for image in doc['images']:
    if image['name']=='hout':
        continue  # The walk uses its own wood map.
    view=doc['bufferViews'][image['bufferView']]
    start=28+size+view.get('byteOffset',0)
    picture=Image.open(io.BytesIO(data[start:start+view['byteLength']])).convert('RGB')
    picture.save(out/(image['name']+'.webp'),quality=82,method=6)
# Background of the loading screen, shown for a few seconds only.
cover=Image.open(root/'renders/hoek.webp').convert('RGB')
cover.thumbnail((1100,1100))
cover.save(root/'walk/maps/laden.webp',quality=68,method=6)
