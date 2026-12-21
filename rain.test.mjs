import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {design} from './design.mjs'
import {styledParts} from './furniture.mjs'
import {rainSet} from './rain.mjs'
import {rainBalance,tankLitres} from './rain-layout.mjs'

const L=JSON.parse(readFileSync('layout.json'))
const s=design(L,0,true,false,true).shelter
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

test('Twee tegels naast de lounge, vrij van poort, staptegels en schutting',()=>{
  const base=design(L).shelter
  assert.equal(base.rain,undefined)
  assert.deepEqual(s.steps,base.steps)
  assert.deepEqual(s.posts,base.posts)
  assert.equal(s.paving.length,base.paving.length+2)
  assert.deepEqual(s.cutouts.at(-1),r.pad)
  const [a,b,c,d]=r.pad
  near(b-a,.60)
  near(d-c,1.20)
  assert.ok(a>L.gateX+L.gate&&b<s.x&&c>s.z&&d<L.gz1)
  assert.ok(r.scupperZ+.1<c)
  assert.equal(design({...L,gx:a+.05},0,true,false,true).shelter.rain,undefined)
  for(const piece of rainSet(s)){
    const g=piece.geometry
    assert.ok(g.attributes.position.array.every(Number.isFinite))
    g.computeBoundingBox()
    assert.ok(g.boundingBox.min.y>=0&&g.boundingBox.max.y<=s.height+.05)
    g.dispose()
  }
})

test('Afgeschuind dak met open zijuitlopen op verschillende hoogten in alle stijlen',()=>{
  for(const style of ['hout','zwart','zand']){
    const roof=styledParts(s,'shelter',style).filter(p=>p[0]==='Dakvlak')
    assert.equal(roof.length,2)
    for(const piece of roof){
      const top=piece[7].vertices.slice(4)
      for(const [x,z,y] of top)near(y,r.low+.016*(x-s.x-.038)+.007*Math.abs(z-r.pipeZ))
      near(Math.min(...top.map(v=>v[2])),r.low)
    }
  }
  assert.ok(r.emergency>r.low&&r.high<s.height+.05)
  for(const [centre,h] of [[r.pipeZ,r.low],[r.scupperZ,r.emergency]]){
    const edge=s.parts.filter(([,a,,c,d])=>a===s.x&&c<centre&&centre<d)
    assert.ok(edge.some(p=>p[6]===h))
    assert.ok(!edge.some(p=>p[5]<h+.03&&p[6]>h+.03))
  }
})
