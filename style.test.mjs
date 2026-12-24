import test from 'node:test'
import assert from 'node:assert/strict'
import base from './layout.json' with {type:'json'}
import {design} from './design.mjs'
import {placement} from './furniture.mjs'
import {defaults,floors,looks,olivePlan,stripPlan} from './style-plan.mjs'
import {lawn} from './walk/lawn.mjs'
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
test('achter de stoelen aan de graskant ligt 90 cm steen en goot, en het gras wijkt daarvoor',()=>{
  const s=stripPlan(base,plan),[x,x1,z,z1]=s.area,{dining:d}=sets
  assert.ok(s.valid&&x<=d.x-d.length/2&&x1>=d.x+d.length/2&&z<=base.gz+1e-9&&z1-d.back>=.9-1e-6)
  assert.equal(s.steps.length,2)
  assert.ok(s.steps[0][2]>z1+.2&&s.steps.at(-1)[3]<plan.shelter.z-.2)
  const grass=lawn(base,plan.shelter,s),under=({mesh},areas)=>{
    const p=mesh.geometry.attributes.place
    for(let i=0;i<p.count;i++)if(areas.some(([a,b,c,d])=>p.getX(i)>a&&p.getX(i)<b&&p.getY(i)>c&&p.getY(i)<d))return true
    return false
  }
  const visible=areas=>grass.tiles.some(o=>o.mesh.visible&&under(o,areas))
  grass.display(true,false,true)
  assert.ok(!visible([s.area,...s.steps])&&visible([[...s.steps[0].slice(0,2),z1+.03,s.steps[0][2]-.03]]))
  grass.display(false,false,true)
  assert.ok(!visible([s.area])&&visible(s.steps))
  grass.display(true,false,false)
  assert.ok(visible([s.area])&&!visible(plan.shelter.cutouts))
})
test('stijl, vloer en strook uit de link',()=>{
  const read=q=>conditions(new URLSearchParams(q),'2027-06-21'),pick=({look,floor,strip})=>({look,floor,strip})
  assert.deepEqual(pick(read('')),defaults)
  assert.deepEqual(pick(read('stijl=zwart&vloer=travertijn&strook=zonder')),{look:'zwart',floor:'travertijn',strip:'zonder'})
  assert.deepEqual(pick(read('stijl=constructor&vloer=tegels&strook=x')),defaults)
  assert.ok(defaults.look in looks&&defaults.floor in floors)
})
