import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {BufferAttribute,BufferGeometry,Mesh,Group,MeshStandardMaterial} from 'three'
import {conditions,skies} from './walk/conditions.mjs'
import {gardenColors,leafAttributes,seasonalTint} from './walk/foliage.mjs'
import {boards} from './walk/fence.mjs'
import {grapeOutline,stage} from './vines.mjs'
import {skylight} from './walk/house-plan.mjs'
import {fitModel,layout} from './measurements.mjs'

test('Een gedeelde wandeling opent alleen met geldige scenario’s en kalenderdagen',()=>{
  const read=q=>conditions(new URLSearchParams(q),'2026-06-21')
  assert.deepEqual(read('datum=2028-02-29&weer=bewolkt&blad=vol'),{date:'2028-02-29',weather:'bewolkt',cover:'vol',shade:null,position:'dicht',spot:null,size:'heel',year:null})
  for(const date of ['2026-02-29','2050-06-01','gisteren','']){
    assert.deepEqual(read('datum='+date+'&weer=constructor&blad=__proto__'),read(''))
  }
  assert.ok(skies.zon.direct>skies.sluier.direct&&skies.sluier.direct>skies.bewolkt.direct)
  assert.equal(skies.bewolkt.direct,0)
})
test('Een dichtere druif dempt meer hemellicht in de zomer, na de snoei zijn de drie gelijk',()=>{
  const shares=d=>['jong','verwacht','vol'].map(c=>skylight(2,stage(d,'druif',c)))
  const [a,b,c]=shares('2026-06-21')
  assert.ok(a>b&&b>c)
  assert.deepEqual(shares('2026-12-21'),[.76,.76,.76])
  assert.ok(seasonalTint('2026-05-10').fresh>.7)
  assert.ok(seasonalTint('2026-10-24').gold>seasonalTint('2026-09-24').gold)
})
test('De bladnerf loopt naar de punt en de bladkleur blijft per blad gelijk bij seizoenswissels',()=>{
  const n=grapeOutline.length+1,g=new BufferGeometry()
  g.setAttribute('position',new BufferAttribute(new Float32Array(n*6),3))
  g.setDrawRange(0,12)
  leafAttributes(g)
  const {uv,ripeness}=g.attributes
  assert.ok(uv.getX(7)>.98&&uv.getY(7)===.5)
  assert.equal(uv.getX(7),uv.getX(n+7))
  assert.equal(ripeness.getX(0),ripeness.getX(n-1))
  assert.notEqual(ripeness.getX(0),ripeness.getX(n))
  assert.equal(g.drawRange.count,12)
  const m=new MeshStandardMaterial(),original=m.color.clone()
  const color=gardenColors(new Group(),m)
  color('2026-01-21')
  assert.ok(!m.color.equals(original))
  color('2026-07-21')
  assert.ok(m.color.equals(original))
})
test('Alle 83 zichtbare planken houden hun beslag bij gewijzigde tuinmaten, de poort blijft vrij',()=>{
  const base=JSON.parse(readFileSync('layout.json')),bytes=readFileSync('garden.glb')
  const original=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length)
  for(const changes of [{},{depth:8.9,width:10,gate:1.3}]){
    const L=layout(base,changes),out=fitModel(original,base,L)
    const size=new DataView(out).getUint32(12,true)
    const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(out,20,size)))
    const panels=[]
    for(const node of doc.nodes.filter(n=>/^(Buren|Achter)_Hout/.test(n.name))){
      const g=new BufferGeometry(),attrs=doc.meshes[node.mesh].primitives[0].attributes
      for(const key of ['POSITION','NORMAL']){
        const a=doc.accessors[attrs[key]],view=doc.bufferViews[a.bufferView]
        g.setAttribute(key.toLowerCase(),new BufferAttribute(new Float32Array(out,28+size+view.byteOffset,a.count*3),3))
      }
      panels.push(...boards({geometry:g},node.name.startsWith('Buren')))
    }
    assert.equal(panels.length,83)
    for(const {a,w,face,side} of panels){
      if(side)assert.ok(a+w<L.D&&Math.abs(face-L.X+.0345)<.001)
      else assert.ok((a+w<L.gateX||a>L.gateX+L.gate)&&Math.abs(face-L.D+.0345*L.D/base.D)<.001)
    }
  }
})

test('De jaarsimulatie houdt de zon op koers bij beide tijdwissels, ook in een schrikkeljaar',async()=>{
  const {shiftedClock,summer,dateOf}=await import('./walk/calendar.mjs')
  const {daylight,direction,facadeBearing}=await import('./solar.mjs')
  for(let year=2026;year<=2045;year++){
    const [spring,autumn]=summer(year)
    for(const [day,change] of [[spring-1,60],[autumn,-60]]){
      const a=daylight(dateOf(year,day)),b=daylight(dateOf(year,day+1))
      const next=shiftedClock(780,a.offset,b.offset)
      assert.equal(next,780+change)
      assert.equal(shiftedClock(next,b.offset,a.offset),780)
      assert.equal(shiftedClock(780,a.offset,b.offset,true),780)
      const before=direction(a.position(780),facadeBearing),after=direction(b.position(next),facadeBearing)
      const cos=before.reduce((sum,x,i)=>sum+x*after[i],0)
      assert.ok(Math.acos(cos)*180/Math.PI<.5)
    }
  }
})
