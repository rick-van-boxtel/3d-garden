import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {layout} from './measurements.mjs'
import {design} from './design.mjs'
import {placement} from './furniture.mjs'
import {route,eye} from './walk/navigation.mjs'

const base=JSON.parse(readFileSync('layout.json'))
function garden(edits,phase){
  const L=layout(base,edits),plan=design(L,0,true,true),sets=placement(L,plan)
  return {L,plan,sets,walk:route(L,plan,sets,{pergola:phase>0,shelter:phase>1,vegetables:phase>1})}
}
const count=walk=>walk.seats.reduce((n,{label})=>({...n,[label]:(n[label]??0)+1}),{})

test('Elke stoel en elk zitkussen is een plek, passend bij de fase',()=>{
  const inside={'Op de bank':4,Eettafel:2,Fauteuil:1}
  assert.deepEqual(count(garden({},0).walk),inside)
  assert.deepEqual(count(garden({},1).walk),{...inside,'Aan tafel':8})
  assert.deepEqual(count(garden({},2).walk),{...inside,'Aan tafel':8,Lounge:5})
})
test('Een tik van boven op een zitting kiest precies die zitting',()=>{
  for(const edits of [{},{depth:9.5,width:10.1}]){
    const {walk}=garden(edits,2)
    for(const seat of walk.seats){
      const {x,z}=seat.pose
      assert.equal(walk.seat([x,1.9,z],[0,-1,0]),seat)
      // You sit on the seat itself, with the eyes at sitting height.
      const [a,b,,,c,d]=seat.boxes[0],{pose}=seat
      assert.ok(pose.x>a&&pose.x<b&&pose.z>c&&pose.z<d&&pose.sit>1.1&&pose.sit<1.3,seat.label)
      assert.ok([pose.yaw,pose.pitch].every(Number.isFinite))
    }
  }
})
test('Naar elke zitplaats loop je vanuit de woonkamer en je kunt er weer uit opstaan',()=>{
  for(const edits of [{},{depth:7.6,gate:1.55},{depth:9.5,width:10.1}])for(const phase of [0,1,2]){
    const {walk,plan:{shelter:s}}=garden(edits,phase),start=walk.pose('uitzicht')
    for(const {label,pose} of walk.seats){
      const stand=pose.out,points=walk.path([start.x,start.z],stand)
      assert.ok(points&&walk.free(...stand),label)
      assert.deepEqual(points.at(-1),stand)
      assert.equal(walk.indoors(stand[1]),walk.indoors(pose.z))
      assert.ok(Math.hypot(stand[0]-pose.x,stand[1]-pose.z)<2,label+' '+JSON.stringify([edits,pose]))
      // Never step out through the walls behind the lounge.
      if(label==='Lounge')assert.ok(stand[0]<s.x+2.88&&stand[1]<s.z+2.88,label+' '+JSON.stringify([edits,pose]))
    }
  }
})
test('Muren, tafelbladen en de vloer ertussen houden een tik tegen',()=>{
  const {L,sets:{dining:d},walk}=garden({},2),towards=(o,[x,y,z])=>walk.seat(o,[x-o[0],y-o[1],z-o[2]])
  const seat=walk.seats.find(s=>s.label==='Aan tafel'),{x,z}=seat.pose
  // From the living room the chair shows through the glazing, not through the wall.
  assert.equal(towards([x,1.7,-3],[x,.7,z]),x>L.glass?seat:null)
  assert.equal(towards([4.3,1.7,-.8],[x,.7,z]),null)
  assert.equal(walk.seat([d.x,1.66,d.z],[0,-1,0]),null)
  // A chair across the table, seen low over the top, and the free floor.
  assert.equal(walk.seat([7.1,1.66,1],[0,-1,.05]),null)
  assert.equal(walk.seat([7.1,1.66,1],[0,1,0]),null)
})
test('Aan de huiskant kijk je de tuin in, aan de andere kant naar het huis',()=>{
  const {walk,sets:{dining:d}}=garden({},2)
  for(const {pose} of walk.seats.filter(s=>s.label==='Aan tafel'))
    assert.ok(pose.z<d.z?Math.cos(pose.yaw)<-.7:Math.cos(pose.yaw)>.7)
  assert.ok(walk.seats.every(({pose})=>pose.sit<eye))
})
