import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {interiorPage} from './model/interior/page.mjs'

const read=name=>JSON.parse(readFileSync('model/interior/'+name+'.json'))
const lux=read('lux'),beam=read('beam'),dates=read('dates')
test('Radiance gebruikt voor elke variant vier punten en een kaart met hetzelfde raster',()=>{
 const scenarios=[lux.nu]
 for(const {id} of dates){
  for(const key of ['design','full','young']){
   const scene=lux[id][key]
   assert.equal(scene.lux.length,4)
   assert.ok(scene.lux.every((n,i)=>n>0&&n<=lux.nu.lux[i]))
   scenarios.push(scene)
  }
  assert.ok(lux[id].full.lux[1]<=lux[id].design.lux[1] && lux[id].design.lux[1]<=lux[id].young.lux[1])
 }
 for(const s of scenarios){
  const grid=lux.fields[s.grid]
  assert.equal(grid.length,18*25)
  assert.ok(grid.every(n=>n===-1||n>=0&&n<10000))
  assert.ok(grid.some(n=>n===-1)&&grid.some(n=>n>0))
 }
 assert.deepEqual(lux.winter.design,lux.winter.full)
 assert.deepEqual(lux.winter.design,lux.winter.young)
 assert.ok(lux.herfst.design.lux[1]<lux.november.design.lux[1])
})
test('Directe zon per maand is afzonderlijk gewogen ten opzichte van de vrije pui',()=>{
 assert.equal(beam.months.length,7)
 for(const x of [...beam.months,beam.summer,beam.autumn,...dates.map(d=>beam[d.id])]){
  assert.ok(x.full>0 && x.full<=x.design && x.design<=x.young && x.young<=100)
  assert.ok(x.pergola>=x.design && x.pergola<=100)
 }
 assert.ok(beam.summer.design<beam.autumn.design)
 assert.ok(beam.months.slice(0,3).every(m=>m.design<35))
})
test('De ingerichte woonkamer heeft twintig standen met elk een eigen beeld',async()=>{
 const page=await interiorPage()
 const imgs=[...page.matchAll(/<img class="([^"]+)" src="([^"]+)"/g)]
 assert.equal(imgs.length,20)
 for(const {id} of dates)for(const sky of ['zon','grijs'])for(const plan of ['nu','beide']){
  const matching=imgs.filter(([,classes])=>[id,sky,plan].every(k=>classes.split(' ').includes(k)))
  assert.equal(matching.length,1)
  assert.equal(matching[0][2],'renders/salon-'+sky+'-'+plan+'-'+id+'.webp')
  const bytes=readFileSync(matching[0][2])
  assert.equal(bytes.toString('ascii',8,12),'WEBP')
  assert.ok(bytes.length>10000)
 }
 assert.ok(readFileSync('viewer.js','utf8').includes('href="daglicht.html"'))
})
test('De zelfstandige daglichtstudie heeft geen netwerk nodig',async()=>{
 const page=await interiorPage(true)
 assert.equal(page.match(/data:image\/webp;base64,/g).length,20)
 assert.match(page,/data:font\/woff2;base64,/)
 assert.doesNotMatch(page,/renders\/|manrope\.woff2|src="https?:|href="woonkamer.html"/)
})
