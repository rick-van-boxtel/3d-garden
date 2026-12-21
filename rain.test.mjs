import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {design} from './design.mjs'
import {styledParts} from './furniture.mjs'
import {Raycaster,Mesh,Group,Vector3} from 'three'
import {rainSet} from './rain.mjs'
import {designLayer} from './design-layer.mjs'
import {rainBalance,tankLitres} from './rain-layout.mjs'

const L=JSON.parse(readFileSync('layout.json'))
const s=design(L,0,true,false,'front').shelter
const r=s.rain
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-6)

test('Opbrengst, voorraad en afvoer bij een lege, halfvolle en volle ton',()=>{
  assert.deepEqual(rainBalance(10),{gross:90,inflow:72,captured:72,level:72,bypass:0})
  assert.deepEqual(rainBalance(10,50),{gross:90,inflow:72,captured:50,level:100,bypass:22})
  assert.equal(rainBalance(30,100).bypass,216)
  for(let mm=0;mm<=60;mm++)for(const start of [0,50,100]){
    const {inflow,captured,level,bypass}=rainBalance(mm,start)
    near(inflow,captured+bypass)
    near(level,start+captured)
    assert.ok(bypass>=0&&level<=tankLitres)
  }
})

test('Ombouw en border bij de voorpaal, vrije staptegels en geen extra bestrating',()=>{
  const base=design(L).shelter
  assert.equal(base.rain,undefined)
  assert.deepEqual(s.steps,base.steps)
  assert.deepEqual(s.posts,base.posts)
  assert.deepEqual(s.paving,base.paving)
  assert.deepEqual(s.cutouts.slice(-2),[r.cabinet,r.bed])
  const [a,b,c,d]=r.cabinet
  near(b-a,.72)
  near(d-c,.78)
  near(s.z-d,.02)
  assert.ok(b<L.X-L.post/2&&a-.48>s.pathX+.30)
  assert.ok(r.bed[2]>L.gz+.50&&Math.abs(r.bed[3]-c)<1e-6)
  assert.ok(r.pipeX>a&&r.pipeX<b&&r.pipeZ>c&&r.pipeZ<d)
  assert.ok(r.scupper.z-.10>s.z&&s.x-.29>L.gx)
  near(r.reach,Math.hypot(.24,2.05))
  const shorter=design({...L,gz1:7.8},0,true,false,true).shelter
  assert.ok(shorter.valid&&!shorter.rain)
  for(const piece of rainSet(s)){
    const g=piece.geometry
    assert.ok(g.attributes.position.array.every(Number.isFinite))
    g.computeBoundingBox()
    assert.ok(g.boundingBox.min.y>=0&&g.boundingBox.max.y<=s.height+.05)
    g.dispose()
  }
})

test('Afgeschuind dak met vrije uitlopen aan de voor- en zijkant op verschillende hoogten in alle stijlen',()=>{
  for(const style of ['hout','zwart','zand']){
    const roof=styledParts(s,'shelter',style).filter(p=>p[0]==='Dakvlak')
    assert.equal(roof.length,2)
    for(const piece of roof){
      const top=piece[7].vertices.slice(4)
      for(const [x,z,y] of top)near(y,r.low+.016*(z-s.z-.038)+.007*Math.abs(x-r.pipeX))
      near(Math.min(...top.map(v=>v[2])),r.low)
    }
  }
  assert.ok(r.emergency>r.low&&r.high<s.height+.05)
  for(const [h,select] of [
    [r.low,([,a,b,c])=>c===s.z&&a<r.pipeX&&r.pipeX<b],
    [r.emergency,([,a,,c,d])=>a===s.x&&c<r.scupper.z&&r.scupper.z<d]
  ]){
    const edge=s.parts.filter(select)
    assert.ok(edge.some(p=>p[6]===h))
    assert.ok(!edge.some(p=>p[5]<h+.03&&p[6]>h+.03))
  }
})

test('Achterste ton staat bij de poortzijde, uit de doorgang. De bloemen blijven staan',()=>{
  const back=design(L,0,true,false,true).shelter
  const p=back.rain
  assert.ok(p.rear)
  const [a,b,c,d]=p.cabinet
  near(b-a,.78)
  near(d-c,.72)
  near(back.x-b,.02)
  assert.ok(a>L.gateX+L.gate&&d<L.gz1&&c-.48>back.z)
  assert.ok(p.pipeX>a&&p.pipeX<b&&p.pipeZ>c&&p.pipeZ<d)
  near(p.reach,5.09)
  assert.deepEqual(back.paving,s.paving)
  assert.deepEqual(back.steps,s.steps)
  assert.deepEqual(p.bed,r.bed)
  assert.deepEqual(back.cutouts.slice(-3),[p.cabinet,p.bed,p.stones])
  const [left,right,front,rear]=p.stones
  near(front,p.bed[3])
  assert.ok(p.scupper.x-.11>left&&p.scupper.x+.11<right&&p.scupper.z>front&&p.scupper.z<rear)
  assert.ok(!design({...L,gateX:a-L.gate},0,true,false,true).shelter.rain)
})

test('Afloop naar de achterschutting met open nooduitloop boven de border',()=>{
  const back=design(L,0,true,false,'rear').shelter
  const p=back.rain
  for(const part of back.parts.filter(p=>p[0]==='Dakvlak')){
    const top=part[7].vertices.slice(4)
    for(const [x,z,y] of top)near(y,p.low+.016*(x-back.x-.038)+.007*Math.abs(z-p.pipeZ))
    near(Math.min(...top.map(v=>v[2])),p.low)
  }
  for(const [h,select] of [
    [p.low,([,a,,c,d])=>a===back.x&&c<p.pipeZ&&p.pipeZ<d],
    [p.emergency,([,a,b,c])=>c===back.z&&a<p.scupper.x&&p.scupper.x<b]
  ]){
    const edge=back.parts.filter(select)
    assert.ok(edge.some(part=>part[6]===h))
    assert.ok(!edge.some(part=>part[5]<h+.03&&part[6]>h+.03))
  }
  assert.ok(p.emergency>p.low+.016*(p.scupper.x-back.x-.038)+.007*(p.pipeZ-back.z-.038))
})

for(const position of ['front','rear'])test('Vanaf beide delen van de hoekbank valt de ton achter het schot · '+position,()=>{
  const s=design(L,0,true,false,position).shelter
  const r=s.rain
  const parts=rainSet(s)
  const screens=parts.filter(p=>p.cover).map(p=>new Mesh(p.geometry))
  for(const [x,z] of [[7.35,7.77],[8.65,7.77],[8.9,6.18]]){
    const eye=new Vector3(x,1.19,z)
    for(const height of [.33,.75,1.15])for(let i=0;i<12;i++){
      const target=new Vector3(r.x+.223*Math.cos(i*.524),height,r.z+.223*Math.sin(i*.524))
      const ray=new Raycaster(eye,target.clone().sub(eye).normalize(),0,eye.distanceTo(target))
      assert.ok(ray.intersectObjects(screens).length)
    }
  }
  for(const part of parts)part.geometry.dispose()
})

test('Ombouw en border kunnen apart uit zonder de ton te verbergen',()=>{
  const layer=designLayer(new Group())
  layer.rebuild(design(L,0,true,false,true),'druif')
  const visible=key=>layer.root.children.some(m=>m.visible&&m.userData[key])
  for(const cover of [false,true])for(const border of [false,true]){
    layer.display(false,true,0,false,false,0,0,{},{cover,border})
    assert.equal(visible('cover'),cover)
    assert.equal(visible('border'),border)
    assert.ok(layer.root.children.some(m=>m.visible&&m.material.color.getHex()===0xd7c8b0))
  }
  layer.display(false,false,0)
  assert.ok(layer.root.children.every(m=>!m.visible))
})
