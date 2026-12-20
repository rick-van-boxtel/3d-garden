import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Group} from 'three'
import {daylight} from './solar.mjs'
import {seatRay,seatTrack,canopyHeight} from './seat.mjs'
import {design} from './design.mjs'
import {designLayer} from './design-layer.mjs'
import {stage,sampleDates} from './vines.mjs'

const base=JSON.parse(readFileSync('layout.json'))
const plan=design(base,0,true),p=plan.pergola
const near=(a,b)=>assert.ok(Math.abs(a-b)<.00001)
test('Zon op de stoel in Kaatsheuvel volgt dag, tijd en diepte van de stoel',()=>{
  const june=daylight('2026-06-21'),april=daylight('2026-04-15')
  near(canopyHeight(p),2.80)
  const ray=(sun,minutes,z)=>seatRay(sun.position(minutes),185,p,z)
  assert.equal(ray(june,840,1.5).z.toFixed(2),'2.36')
  assert.equal(ray(april,840,1.5).z.toFixed(2),'2.94')
  assert.equal(ray(april,600,1.5).hit,false)
  assert.equal(ray(june,840,3.1).hit,false)
  assert.equal(ray(june,0,1.5),null)
  near(ray(june,840,2).z-ray(june,840,1.5).z,.5)
})
test('De zonbaan blijft binnen de werkelijke dakranden, inclusief de afstandhouders',()=>{
  for(const roof of [p,design(base).pergola]){
    const track=seatTrack(daylight('2026-06-21'),185,roof,1.5)
    assert.ok(track[0].move)
    assert.ok(track.every(({x,z})=>x>=0&&x<=roof.width&&z>=roof.wallGap&&z<=roof.depth))
    assert.equal(seatRay({azimuth:185,altitude:90},185,roof,.10).hit,roof===p)
  }
})
test('Druiventrossen in augustus, blauwe regen in mei en voor beide kale winterranken',()=>{
  for(const plant of ['druif','blauweregen']){
    const [spring,may,june,august]=sampleDates.map(d=>stage('2026-'+d,plant))
    assert.ok(spring.leaves<may.leaves&&may.leaves<june.leaves)
    assert.equal(june.leaves,1)
    assert.equal(june.buds>0,plant==='druif')
    assert.equal(may.clusters>0,plant==='blauweregen')
    assert.equal(august.clusters>0,plant==='druif')
    assert.deepEqual(stage('2026-01-21',plant),{leaves:0,clusters:0,buds:0})
  }
})
test('De plantkeuze wisselt het 3D-blad en het schaduwmodel zonder extra geometrie achter te laten',()=>{
  const layer=designLayer(new Group())
  const counts=[]
  for(const kind of ['druif','blauweregen','druif']){
    layer.rebuild(plan,kind)
    const vine=layer.root.children.filter(o=>o.userData.vine)
    assert.equal(vine.length,kind==='druif'?4:3)
    const [,leaves,fruit]=vine.map(o=>o.geometry)
    counts.push(leaves.index.count)
    const {leaves:l,clusters:c}=stage('2026-05-15',kind)
    layer.display(true,false,l,false,false,c)
    assert.equal(fruit.drawRange.count>0,kind==='blauweregen')
    assert.ok(leaves.drawRange.count>0&&leaves.drawRange.count<leaves.index.count)
    if(kind==='druif'){
      layer.display(true,false,1,false,false,0,1)
      assert.ok(vine[3].geometry.drawRange.count>0)
      assert.equal(fruit.drawRange.count,0)
    }
    layer.display(true,false,0)
    assert.equal(fruit.drawRange.count,0)
    assert.equal(leaves.drawRange.count,0)
  }
  assert.ok(counts[1]>counts[0])
  assert.equal(counts[0],counts[2])
})
