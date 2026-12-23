import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3} from 'three'
import {layout} from './measurements.mjs'
import {design} from './design.mjs'
import {placement} from './furniture.mjs'
import {route} from './walk/navigation.mjs'
import {conditions} from './walk/conditions.mjs'
import {covers,opening,present,sag,shadeSet,sizes,stand,stands,umbrella} from './shade.mjs'

const base=JSON.parse(readFileSync('layout.json')),study=JSON.parse(readFileSync('model/light/shade.json'))
const bounds=parts=>{
  const box=new Box3()
  for(const {geometry} of parts){
    assert.ok(geometry.attributes.position.array.every(Number.isFinite))
    geometry.computeBoundingBox()
    box.union(geometry.boundingBox)
  }
  return box
}
test('Tijdelijke schaduw blijft binnen de pergola en boven hoofdhoogte',()=>{
  for(const edits of [{},{depth:7.6,gate:1.55},{length:3.75,depth:9.5,width:10.1}]){
    const L=layout(base,edits),plan=design(L,0,true,true),o=opening(plan),sets=placement(L,plan)
    for(const size of Object.keys(sizes))for(const [kind,share] of [['harmonica',1],['harmonica',stands.half],['harmonica',stands.open],['spandoek'],['mat']]){
      const {min,max}=bounds(shadeSet(kind,L,plan,sets,share,size))
      assert.ok(min.x>=plan.pergola.x&&max.x<=plan.pergola.x+plan.pergola.width,kind)
      assert.ok(min.z>=0&&max.z<=plan.pergola.depth,kind)
      assert.ok(min.y>2.05,kind+min.y)
      // Hung covers stay below the battens, where the vine does not grow.
      if(kind!=='mat')assert.ok(max.y<=o.batten+.001,kind)
    }
  }
})
test('Een ingeschoven harmonicadoek hangt voor het metselwerk en niet voor het glas',()=>{
  const plan=design(base,0,true,true)
  for(const size of Object.keys(sizes)){
    const parts=shadeSet('harmonica',base,plan,placement(base,plan),stands.open,size).filter(p=>p.material!=='Kabel')
    assert.ok(bounds(parts).max.x<base.glass-.3)
  }
  assert.ok(Math.abs(sag(1,1.0001))<.02&&sag(.05,.5)>.2)
})
test('Het grote harmonicadoek vult de opening tot aan de gevelbalk',()=>{
  const plan=design(base,0,true,true),o=opening(plan)
  const {min,max}=bounds(shadeSet('harmonica',base,plan,placement(base,plan),1,'heel').filter(p=>p.material==='Doek'))
  for(const gap of [min.x-o.x,o.x1-max.x,min.z-o.z,o.z1-max.z])assert.ok(gap>=0&&gap<.06,String(gap))
})
test('De parasol past onder de balken en laat elke plek bereikbaar',()=>{
  const plan=design(base,0,true,true),sets=placement(base,plan),{x,z}=stand(base,plan,sets),r=umbrella.base
  assert.ok(bounds(shadeSet('parasol',base,plan,sets)).max.y<plan.pergola.clear+.05)
  assert.ok(z-r>=sets.dining.back)
  for(const active of [{pergola:true,shelter:false},{pergola:true,shelter:true}]){
    const walk=route(base,plan,sets,active,[[x-r,x+r,z-r,z+r]]),start=walk.pose('uitzicht')
    assert.ok(!walk.free(x,z))
    for(const key of walk.spots){
      const pose=walk.pose(key)
      assert.ok(walk.path([start.x,start.z],walk.nearest(pose.x,pose.z)),key)
    }
  }
})
test('Doeken zijn in de winter opgeborgen en de mat blijft liggen',()=>{
  assert.ok(!present('harmonica','2027-03-31')&&present('harmonica','2027-04-01')&&!present('parasol','2027-11-01'))
  assert.ok(present('mat','2027-12-21')&&!present(null,'2027-06-21'))
})
test('De lichtstudie bevat elke keuze en een link kiest ze',()=>{
  for(const day of Object.values(study)){
    for(const key of [...Object.keys(covers).filter(k=>k!=='harmonica'),...Object.keys(stands),'heelDicht','heelHalf','heelOpen','heelSpandoek','heelMat']){
      assert.ok(day[key].sky<=day.kaal.sky&&day[key].shade>=day.kaal.shade-1,key)
    }
    // Leaving the strip along the house open is what keeps the room light.
    assert.ok(day.heelOpen.sky>=day.kaal.sky-3)
    assert.ok(day.dicht.sky>day.breed.sky+15)
  }
  const pick=query=>conditions(new URLSearchParams(query),'2027-06-21')
  assert.deepEqual([pick('schaduw=mat&jaar=3').shade,pick('jaar=3').year,pick('schaduw=x&stand=y&jaar=99').shade],['mat',3,null])
  assert.deepEqual([pick('stand=y').position,pick('jaar=99').year],['dicht',null])
})
