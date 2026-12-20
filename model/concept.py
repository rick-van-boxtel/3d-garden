"""Concept renders use the same metre coordinates as the interactive sketch."""
import subprocess
script="""import {design} from './design.mjs'
import {vines} from './vines.mjs'
import {readFileSync} from 'node:fs'
const plan=design(JSON.parse(readFileSync('layout.json')),0,process.argv.includes('compact'))
console.log(JSON.stringify([plan,vines(plan.pergola)]))"""
concept,climber=json.loads(subprocess.check_output(['node','--input-type=module','-e',script,'compact' if 'compact' in args else 'wide'],cwd=root))
material('Naad','514940',rough=.94)
material('Frame','303433',rough=.38,metal=.38)
material('Voet','1c2122',rough=.42,metal=.48)
material('Dakvlak',[.105,.12,.125],'steen',scale=1.6,bump=.012)
variants('Eik','hout',[1.1,.81,.52],[.82,.92,1,1.07,1.16],1.7,.008)
for layer,item in concept.items():
    for part in item['parts']+item.get('paving',[])+item.get('joints',[])+item.get('steps',[]):
        m,x,x1,z,z1,y,y1=part[:7]
        if len(part)>7:
            cut=part[7]
            geo(m,[point(*v) for v in cut['vertices']],cut['faces'],.0005 if m=='Naad' else .0015)
        else:
            box(m,x,x1,z,z1,y,y1,.0005 if m=='Voeg' else .002)
    flush()
layer='Ranken'
for a,b,radius in climber['stems']:
    rod('Tak',a,b,radius,6)
flush()
layer='Loof'
for tone,_,points in climber['leaves']:
    geo(greens[tone],[point(*v) for v in points],[(0,1+i,1+(i+1)%12) for i in range(12)],uv=False)
flush()
del climber
