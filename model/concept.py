"""Concept renders use the same metre coordinates as the interactive sketch."""
import subprocess
script="""import {design} from './design.mjs'
import {vines,stage,sampleDates,covers} from './vines.mjs'
import {readFileSync} from 'node:fs'
const plan=design(JSON.parse(readFileSync('layout.json')),0,process.argv.includes('compact'),process.argv.includes('woonkamer'))
const dates=process.argv.includes('woonkamer')?JSON.parse(readFileSync(process.argv.includes('interieur')?'model/interior/dates.json':'model/light/seasons.json')).map(s=>s.date):sampleDates
const kind=process.argv.at(-1)
console.log(JSON.stringify([plan,vines(plan.pergola,kind),dates.map(d=>stage('2026-'+d,kind)),covers.verwacht]))"""
species='blauweregen' if 'blauweregen' in args else 'druif'
concept,climber,stages,summer=json.loads(subprocess.check_output(['node','--input-type=module','-e',script,'compact' if 'compact' in args else 'wide','woonkamer' if 'woonkamer' in args else '','interieur' if 'interieur' in args else '',species],cwd=root))
material('Naad','514940',rough=.94)
material('Frame','303433',rough=.38,metal=.38)
material('Voet','1c2122',rough=.42,metal=.48)
material('Dakvlak',[.105,.12,.125],'steen',scale=1.6,bump=.012)
variants('Eik','hout',[1.1,.81,.52],[.82,.92,1,1.07,1.16],1.7,.008)
if 'inrichting' in args:
    style=next(k for k in ('zwart','hout','zand') if k in args)
    furnished=json.loads(subprocess.check_output(['node','model/furnished.mjs',style,'lichtstudie' if 'lichtstudie' in args else 'standaard',next((v for v in ('regenwater','regenwater-voor') if v in args),'')],cwd=root))
    concept=furnished['plan']
    details=furnished['details']
    for name,tone in furnished['finishes'].items():
        if name=='Meubelhout':material(name,'ffffff','meubelhout',rough=.43,bump=.0009)
        else:material(name,tone,rough=.72)
for layer,item in concept.items():
    for part in item['parts']+item.get('paving',[])+item.get('joints',[])+item.get('steps',[]):
        m,x,x1,z,z1,y,y1=part[:7]
        if len(part)>7:
            cut=part[7]
            geo(m,[point(*v) for v in cut['vertices']],cut['faces'],.0005 if m=='Naad' else .0015)
        else:
            box(m,x,x1,z,z1,y,y1,.0005 if m=='Voeg' else .002)
    flush()
if 'inrichting' in args:
    exec((root/'model/furnished.py').read_text())
layer='Ranken'
seasonal='planten' in args or 'woonkamer' in args
for cane in (False,True):
    # Canes grown this year are pruned in winter, so they appear with the leaves.
    if cane:layer='Loof'+(''.join(str(i) for i,s in enumerate(stages) if s['canes']) if seasonal else '')
    for a,b,radius,annual in climber['stems']:
        if annual==cane:rod('Tak',a,b,radius,6)
    flush()
# Group faces by the months in which they appear. The wood stays fixed.
palettes={'leaves':greens}
if 'planten' in args:
    palettes['buds']=palettes['clusters']=[material('Tros'+str(i),c) for i,c in enumerate(climber['colors'])]
for kind,tones in palettes.items():
    for tone,order,points in climber[kind]:
        if not seasonal and order>=summer:continue
        visible=''.join(str(i) for i,stage in enumerate(stages) if order<stage[kind])
        layer='Loof'+visible if seasonal else 'Loof'
        n=len(points)-1
        geo(tones[tone],[point(*v) for v in points],[(0,1+i,1+(i+1)%n) for i in range(n)],uv=False)
    flush()
del climber
