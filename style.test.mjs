import test from 'node:test'
import assert from 'node:assert/strict'
import base from './layout.json' with {type:'json'}
import {design} from './design.mjs'
import {placement} from './furniture.mjs'
import {defaults,floors,looks,olivePlan} from './style-plan.mjs'
import {route} from './walk/navigation.mjs'
import {conditions} from './walk/conditions.mjs'
import {flagstones} from './walk/paving.mjs'

const plan=design(base,0,true,true),sets=placement(base,plan)

test('langs de gevel loop je vrij naar de grijze deur en de poort',()=>{
  const r=route(base,plan,sets,true),pulled=placement(base,plan,true).dining
  assert.ok(sets.dining.wallGap>=1&&pulled.wallGap>=.7&&pulled.back<=base.gz+1e-6)
  // A straight line behind the chairs, and on to the path without a detour.
  for(let x=2.7;x<=6.6;x+=.05)assert.ok(r.free(x,.6),`gevel bij ${x.toFixed(2)}`)
  for(let z=.6;z<=base.D-.33;z+=.05)assert.ok(r.free(2.7,z),`pad bij ${z.toFixed(2)}`)
  for(const spot of ['moestuin','gazon','lounge','tafel']){
    const from=r.pose('pui'),{x,z}=r.pose(spot)
    assert.ok(r.path([from.x,from.z],[x,z]),spot)
  }
})
test('de olijfboom staat op het terras, naast het pad en vrij van tafel en paal',()=>{
  const t=olivePlan(base,plan,sets),[x,z]=plan.pergola.posts[0]
  assert.ok(t.valid&&t.x-t.radius>base.px1&&t.z+t.radius<base.tz1)
  assert.ok(Math.hypot(t.x-x,t.z-z)>t.radius+.2)
  assert.equal(route(base,plan,sets,true).free(t.x,t.z),false)
  assert.equal(route(base,plan,sets,false).free(t.x,t.z),true)
})
test('natuursteen vult de vloer zonder dat stenen elkaar raken',()=>{
  const area=s=>Math.abs(s.reduce((sum,[x,y],i)=>{const [u,v]=s[(i+1)%s.length];return sum+x*v-u*y},0))/2
  const inside=([x,y],s)=>s.reduce((on,[a,b],i)=>{const [c,d]=s[(i+1)%s.length];return b>y!==d>y&&x<a+(c-a)*(y-b)/(d-b)?!on:on},false)
  const stones=flagstones(3,93)
  assert.ok(stones.length>40&&stones.every(s=>area(s)<.4))
  let covered=0
  for(let i=0;i<60;i++)for(let j=0;j<60;j++){
    const hits=stones.flatMap(s=>[-3,0,3].flatMap(u=>[-3,0,3].map(v=>inside([(i+.5)/20+u,(j+.5)/20+v],s)))).filter(Boolean).length
    assert.ok(hits<2)
    covered+=hits
  }
  assert.ok(covered/3600>.75&&covered/3600<.95,String(covered/3600))
})
test('stijl en vloer uit de link',()=>{
  const read=q=>conditions(new URLSearchParams(q),'2027-06-21'),pick=({look,floor})=>({look,floor})
  assert.deepEqual(pick(read('')),defaults)
  assert.deepEqual(pick(read('stijl=zwart&vloer=travertijn')),{look:'zwart',floor:'travertijn'})
  assert.deepEqual(pick(read('stijl=constructor&vloer=tegels')),defaults)
  assert.ok(defaults.look in looks&&defaults.floor in floors)
})
