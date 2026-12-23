"""Pack the viewer, model, font and camera renders into a single local HTML file."""
import base64,gzip,json,subprocess
from pathlib import Path
root=Path(__file__).resolve().parents[1]
def encode(data):return base64.b64encode(data).decode('ascii')
images={f.stem:'data:image/webp;base64,'+encode(f.read_bytes()) for f in (root/'renders').glob('*.webp') if not f.stem.startswith(('kamer-', 'bank-', 'salon-'))}
font='data:font/woff2;base64,'+encode((root/'manrope.woff2').read_bytes())
css=(root/'viewer.css').read_text().replace('manrope.woff2',font)
# Bundle the light study alongside the viewer so its links also work offline.
study=subprocess.check_output(['node','--input-type=module','-e',
    "import {lightPage} from './model/light/page.mjs'; process.stdout.write(await lightPage(true))"],cwd=root)
(root.parent/'Tuin-33-bladerdak.html').write_bytes(study)
room=subprocess.check_output(['node','--input-type=module','-e',
    "import {roomPage} from './model/light/room-page.mjs'; process.stdout.write(await roomPage(true))"],cwd=root)
(root.parent/'Tuin-33-woonkamer.html').write_bytes(room)
interior=subprocess.check_output(['node','--input-type=module','-e',
    "import {interiorPage} from './model/interior/page.mjs'; process.stdout.write(await interiorPage(true))"],cwd=root)
(root.parent/'Tuin-33-daglicht.html').write_bytes(interior)
js=(root/'viewer.min.js').read_text().replace('daglicht.html','Tuin-33-daglicht.html').replace('woonkamer.html','Tuin-33-woonkamer.html').replace('licht.html','Tuin-33-bladerdak.html').replace('</script','<\\/script')
html=(root/'index.html').read_text().replace('<link rel="stylesheet" href="viewer.css">','<style>'+css+'</style>')
# The separate walk requires a web server for its model, material maps and XR.
html='\n'.join(line for line in html.splitlines() if '<a id="walk"' not in line)
html=html.replace('src="renders/overzicht.webp"','src="'+images['overzicht']+'"')
model=encode(gzip.compress((root/'garden.glb').read_bytes(),compresslevel=3,mtime=0))
script='<script>window.timberMap="data:image/jpeg;base64,'+encode((root/'model/maps/meubelhout.jpg').read_bytes())+'";window.gardenImages='+json.dumps(images)+';window.gardenGLB="'+model+'";</script><script>'+js+'</script>'
html=html.replace('<script src="viewer.min.js"></script>',script)
licenses=(root/'LICENSES.txt').read_text()
(root.parent/'Tuin-33.html').write_text(html+'\n<!--\n'+licenses+'\n-->')
