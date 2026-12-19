import test from 'node:test'
import assert from 'node:assert/strict'
import {daylight,direction,timeText} from './solar.mjs'
import {readFileSync} from 'node:fs'
import {surroundings} from './sun-shadows.mjs'
import {Box3} from 'three'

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
test('Omgeving werpt alleen schaduw en de berging beweegt mee met de erfgrens',()=>{
  const base=JSON.parse(readFileSync('layout.json'))
  const {group,moveFence}=surroundings(base)
  assert.ok(group.children.every(o=>o.castShadow&&!o.material.depthWrite&&!o.material.colorWrite))
  const bounds=o=>new Box3().setFromObject(o)
  assert.ok(Math.abs(bounds(group.children[0]).min.x-base.W)<.001)
  const shed=group.children[1],z=bounds(shed).min.z
  moveFence(base.D+1)
  assert.ok(Math.abs(bounds(shed).min.z-z-1)<.001)
})
