"""Concept renders use the same metre coordinates as the interactive sketch."""
import subprocess
script="""import {design} from './design.mjs'
import {readFileSync} from 'node:fs'
console.log(JSON.stringify(design(JSON.parse(readFileSync('layout.json')))))"""
concept=json.loads(subprocess.check_output(['node','--input-type=module','-e',script],cwd=root))
material('Frame','303433',rough=.38,metal=.38)
material('Voet','1c2122',rough=.42,metal=.48)
material('Dakvlak',[.105,.12,.125],'steen',scale=1.6,bump=.012)
variants('Eik','hout',[1.1,.81,.52],[.82,.92,1,1.07,1.16],1.7,.008)
for layer,item in concept.items():
    for m,x,x1,z,z1,y,y1 in item['parts']:
        box(m,x,x1,z,z1,y,y1,.002)
    flush()
