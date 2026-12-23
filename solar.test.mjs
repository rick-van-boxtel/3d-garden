import test from 'node:test'
import assert from 'node:assert/strict'
import {daylight,direction,timeText} from './solar.mjs'
import {readFileSync} from 'node:fs'
import {surroundings} from './sun-shadows.mjs'
import {neighborhood} from './neighbors.mjs'
import {Box3,OrthographicCamera,PerspectiveCamera,Raycaster,Vector3} from 'three'

test('Zonnewendes in Brabant, lokale tijd en daglengte',()=>{
  const june=daylight('2026-06-21'), dec=daylight('2026-12-21')
  assert.ok(Math.abs(june.rise-322)<3&&Math.abs(june.set-1322)<3)
  assert.ok(Math.abs(dec.rise-524)<3&&Math.abs(dec.set-992)<3)
  assert.ok(Math.abs(june.position(822).altitude-61.78)<.1)
  assert.ok(Math.abs(dec.position(758).altitude-14.9)<.1)
  for(const day of [june,dec]){
    for(const t of [day.rise,day.set])assert.ok(Math.abs(day.position(t).altitude+.833)<.11)
  }
  assert.equal(timeText(322),'05:22')
})
test('Nederlandse klok wisselt ook na 2026 op de juiste dag',()=>{
  for(const d of ['2026-03-29','2027-03-28','2028-03-26','2026-10-25']){
    const today=daylight(d), yesterday=daylight(new Date(Date.parse(d)-86400000).toISOString().slice(0,10))
    const shift=d.includes('-10-')?-60:60
    assert.equal(today.offset-yesterday.offset,shift)
    assert.ok(Math.abs(today.rise-yesterday.rise-shift)<4)
  }
})
test('Schaduw van de achterschutting op de referentiemiddag',()=>{
  const p=daylight('2026-09-25').position(924)
  assert.ok(Math.abs(p.azimuth-214)<1&&Math.abs(p.altitude-32)<1)
  const [x,y,z]=direction(p,185)
  assert.ok(x<0&&z>0&&Math.abs(1.90*z/y-2.65)<.1)
  assert.ok(direction({azimuth:90,altitude:30},180)[0]>0)
  assert.ok(direction({azimuth:180,altitude:30},0)[2]<0)
})
test('Omgeving werpt alleen schaduw en het tuinhuis achter blijft buiten de tuin',()=>{
  const base=JSON.parse(readFileSync('layout.json'))
  const {group,moveFence}=surroundings(base)
  assert.ok(group.children.every(o=>o.castShadow&&!o.material.depthWrite&&!o.material.colorWrite))
  const bounds=o=>new Box3().setFromObject(o)
  const shed=group.children[0],z=bounds(shed).min.z
  assert.ok(Math.abs(bounds(group.children[1]).min.x-base.W)<.001)
  moveFence(base.D)
  assert.ok(Math.abs(bounds(shed).min.z-z)<.001)
  moveFence(z+1)
  assert.ok(Math.abs(bounds(shed).min.z-z-1.1)<.001)
})
test('Huizen achter de tuin volgen de tekening: kopgevel links, dakvlak ernaast',()=>{
  const base=JSON.parse(readFileSync('layout.json'))
  const {group}=surroundings(base)
  group.updateMatrixWorld(true)
  const ray=new Raycaster(),down=new Vector3(0,-1,0)
  const height=(x,z)=>{
    ray.set(new Vector3(x,50,z),down)
    return ray.intersectObjects(group.children)[0]?.point.y??0
  }
  const near=(a,b)=>assert.ok(Math.abs(a-b)<.03,`${a} != ${b}`)
  // The corner house points its gable at the garden, its neighbour the eaves.
  near(height(7.955,20),10.8)
  near(height(14,20.3),6.12)
  near(height(14,26.04),10.8)
  near(height(30,26.04),10.8)
  // Open sky between the pairs, above flat garages only.
  near(height(20,22),3.38)
  assert.equal(height(20,28),0)
  near(height(3,19),3.38)
})

const plot=JSON.parse(readFileSync(new URL('./layout.json',import.meta.url),'utf8'))
test('De zichtbare huizen hebben dezelfde omtrek als de huizen die schaduw geven',()=>{
  const {group}=surroundings(plot),shown=neighborhood(plot)
  shown.fit(plot)
  for(const g of [group,shown.group])g.updateMatrixWorld(true)
  const ray=new Raycaster(),down=new Vector3(0,-1,0)
  const height=(g,x,z)=>{
    ray.set(new Vector3(x,30,z),down)
    return Math.max(0,ray.intersectObjects(g.children,true)[0]?.point.y??0)
  }
  for(const [x,z] of [[7,25],[6,28],[14,25],[14,22],[30,24],[8,19],[20,20],[3,11],[13,12],[14,7],[14,-7.2],[12,-1.8],[50,25],[2,14]])
    assert.ok(Math.abs(height(group,x,z)-height(shown.group,x,z))<.05,`${x}, ${z}: ${height(group,x,z)} en ${height(shown.group,x,z)}`)
})
test('Alleen een huis tussen de camera en de tuin wordt doorzichtig',()=>{
  const shown=neighborhood(plot)
  shown.fit(plot)
  const faded=()=>shown.group.children.filter(o=>o.userData.boxes&&o.userData.materials.some(m=>m.transparent)).length
  const eye=new PerspectiveCamera()
  eye.position.set(5,1.6,1)
  shown.look(eye)
  assert.equal(faded(),0)
  const above=new OrthographicCamera()
  above.position.set(8,18,40)
  above.lookAt(5,0,4)
  above.updateMatrixWorld()
  shown.look(above)
  assert.ok(faded()>=1)
  shown.look(eye)
  assert.equal(faded(),0)
})

test('De zon volgt een onafhankelijke berekening, ook rond de zomertijd',()=>{
  // NREL SPA (pvlib), 51.66 N 5.01 E, 13:05 local time: altitude, azimuth.
  for(const [date,altitude,azimuth] of [['2027-03-25',40.01,186.21],['2027-03-27',40.79,186.48],['2027-03-28',40.62,166.77]]){
    const p=daylight(date).position(785)
    assert.ok(Math.abs(p.altitude-altitude)<.02&&Math.abs(p.azimuth-azimuth)<.02,date)
  }
  // At the same time of the sun nothing jumps when the clocks change.
  const [a,b]=[daylight('2027-03-27').position(785),daylight('2027-03-28').position(845)]
  assert.ok(Math.abs(a.azimuth-b.azimuth)<.5&&Math.abs(a.altitude-b.altitude)<.5)
})
