import test from 'node:test'
import assert from 'node:assert/strict'
import base from './layout.json' with {type:'json'}
import {design} from './design.mjs'
import {placement} from './furniture.mjs'
import {vegetablePlot} from './vegetable-plan.mjs'
import {defaults,floors,looks,renderedWalls,screenPlan,screens} from './style-plan.mjs'
import {route} from './walk/navigation.mjs'
import {conditions} from './walk/conditions.mjs'

const plan=design(base,0,true,true),sets=placement(base,plan)
const walk=screen=>route(base,plan,sets,{pergola:true,shelter:true,vegetables:true,screen})

test('het scherm staat vrij van tafel, afvoergoot, deur en moestuin',()=>{
  assert.equal(screenPlan(base,plan,sets,'open').valid,false)
  for(const kind of ['muur','latten']){
    const s=screenPlan(base,plan,sets,kind)
    assert.ok(s.valid)
    assert.ok(sets.dining.x-sets.dining.length/2-s.x1>=.1,'te dicht op de tafel')
    assert.ok(s.z1<base.tz1&&s.z0>=1.2,'geen doorloop langs de gevel')
    assert.ok(s.x0-vegetablePlot(base).beds[0].x1>=1.9,'te smal terras voor de grijze deur')
  }
})
test('met elk scherm blijft alles te bereiken',()=>{
  for(const kind of Object.keys(screens)){
    const r=walk(kind),from=r.pose('pui')
    for(const spot of ['moestuin','gazon','lounge','tafel']){
      const {x,z}=r.pose(spot),path=r.path([from.x,from.z],[x,z])
      assert.ok(path,`${spot} bij ${kind}`)
    }
    assert.ok(r.path([from.x,from.z],[2.7,.6]),'grijze deur')
  }
  assert.equal(walk('muur').free(3.78,2),false)
  assert.equal(walk('open').free(3.6,2),true)
})
test('het muurtje verbergt vanaf de tafel ongeveer twee derde van de bakken',()=>{
  const s=screenPlan(base,plan,sets,'muur')
  let hidden=0,all=0
  for(const chair of sets.dining.chairs)for(const b of vegetablePlot(base).beds)
    for(let i=0;i<6;i++)for(let j=0;j<6;j++)for(const y of [.1,.3,.5]){
      const x=b.x0+(b.x1-b.x0)*(i+.5)/6,z=b.z0+(b.z1-b.z0)*(j+.5)/6
      const t=(s.x1-chair.x)/(x-chair.x),h=1.22+(y-1.22)*t,w=chair.z+(z-chair.z)*t
      all++
      if(w>s.z0&&w<s.z1&&h<s.height+.05)hidden++
    }
  assert.ok(hidden/all>.6&&hidden/all<.76,`${hidden/all}`)
})
test('het stucwerk blijft tussen de palen en voor de planken',()=>{
  const s=plan.shelter,boards=s.parts.filter(p=>p[0].startsWith('Eik')&&p[6]-p[5]>1)
  const [rear,side]=renderedWalls(s)
  assert.ok(boards.every(([,x,x1,z])=>x1-x>.05?z>=rear[3]-1e-6:x>=side[1]-1e-6))
  for(const [x,x1,z,z1,y,y1] of [rear,side])
    assert.ok(x>=s.x&&x1<=s.x+s.width&&z>=s.z&&z1<=s.z+s.depth&&y>=.05&&y1<=s.clear+.0501)
})
test('stijl, vloer en scherm uit de link',()=>{
  const read=q=>conditions(new URLSearchParams(q),'2027-06-21'),pick=({look,floor,screen})=>({look,floor,screen})
  assert.deepEqual(pick(read('')),defaults)
  assert.deepEqual(pick(read('stijl=zwart&vloer=tegels&zicht=open')),{look:'zwart',floor:'tegels',screen:'open'})
  assert.deepEqual(pick(read('stijl=constructor&vloer=x')),defaults)
  assert.ok(defaults.look in looks&&defaults.floor in floors&&defaults.screen in screens)
})
