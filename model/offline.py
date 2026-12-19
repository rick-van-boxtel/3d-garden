"""Pack the viewer, model, font and camera renders into a single local HTML file."""
import base64,gzip,json
from pathlib import Path
root=Path(__file__).resolve().parents[1]
def encode(data):return base64.b64encode(data).decode('ascii')
images={f.stem:'data:image/webp;base64,'+encode(f.read_bytes()) for f in (root/'renders').glob('*.webp')}
font='data:font/woff2;base64,'+encode((root/'manrope.woff2').read_bytes())
css=(root/'viewer.css').read_text().replace('manrope.woff2',font)
js=(root/'viewer.min.js').read_text().replace('</script','<\\/script')
html=(root/'index.html').read_text().replace('<link rel="stylesheet" href="viewer.css">','<style>'+css+'</style>')
html=html.replace('src="renders/overzicht.webp"','src="'+images['overzicht']+'"')
model=encode(gzip.compress((root/'garden.glb').read_bytes(),compresslevel=3,mtime=0))
script='<script>window.gardenImages='+json.dumps(images)+';window.gardenGLB="'+model+'";</script><script>'+js+'</script>'
html=html.replace('<script src="viewer.min.js"></script>',script)
licenses=(root/'LICENSES.txt').read_text()
(root.parent/'Tuin-33.html').write_text(html+'\n<!--\n'+licenses+'\n-->')
