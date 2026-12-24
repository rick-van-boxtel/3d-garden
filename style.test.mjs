import test from 'node:test'
import assert from 'node:assert/strict'
import base from './layout.json' with {type:'json'}
import {design} from './design.mjs'
import {placement} from './furniture.mjs'
import {vegetablePlot} from './vegetable-plan.mjs'
import {defaults,floors,looks,screenPlan,screens} from './style-plan.mjs'
import {route} from './walk/navigation.mjs'
import {conditions} from './walk/conditions.mjs'

const plan=design(base,0,true,true),sets=placement(base,plan)
const walk=screen=>route(base,plan,sets,{pergola:true,shelter:true,vegetables:true,screen})

test('het scherm staat vrij van tafel, afvoergoot, deur en moestuin',()=>{
  assert.equal(screenPlan(base,plan,sets,'open').valid,false)
  for(const kind of ['potten','latten']){
    const s=screenPlan(base,plan,sets,kind)
    assert.ok(s.valid)
    assert.ok(sets.dining.x-sets.dining.length/2-s.x1>=.1,'te dicht op de tafel')
    assert.ok(s.z1<base.tz1&&s.z0>=1.2,'geen doorloop langs de gevel')
    assert.ok(s.x0-vegetablePlot(base).beds[0].x1>=1.7,'te smal terras voor de grijze deur')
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
  assert.equal(walk('potten').free(3.78,2),false)
  assert.equal(walk('open').free(3.55,2),true)
})
test('stijl, vloer en scherm uit de link',()=>{
  const read=q=>conditions(new URLSearchParams(q),'2027-06-21'),pick=({look,floor,screen})=>({look,floor,screen})
  assert.deepEqual(pick(read('')),defaults)
  assert.deepEqual(pick(read('stijl=zwart&vloer=patroon&zicht=potten')),{look:'zwart',floor:'patroon',screen:'potten'})
  assert.deepEqual(pick(read('stijl=constructor&vloer=terracotta&zicht=muur')),defaults)
  assert.ok(defaults.look in looks&&defaults.floor in floors&&defaults.screen in screens)
})
