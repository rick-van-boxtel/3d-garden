import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {interiorPage} from './model/interior/page.mjs'
import {stage} from './vines.mjs'

const read=name=>JSON.parse(readFileSync('model/interior/'+name+'.json'))
const lux=read('lux'),beam=read('beam'),dates=read('dates')
test('Radiance gebruikt voor elke variant vier punten en een kaart met hetzelfde raster',()=>{
 const scenarios=[lux.nu]
 for(const {id} of dates){
  for(const key of ['design','thin']){
   const scene=lux[id][key]
   assert.equal(scene.lux.length,4)
   assert.ok(scene.lux.every((n,i)=>n>0&&n<=lux.nu.lux[i]))
   scenarios.push(scene)
  }
  assert.ok(lux[id].design.lux[1]<=lux[id].thin.lux[1])
 }
 for(const s of scenarios){
  const grid=lux.fields[s.grid]
  assert.equal(grid.length,18*25)
  assert.ok(grid.every(n=>n===-1||n>=0&&n<10000))
  assert.ok(grid.some(n=>n===-1)&&grid.some(n=>n>0))
 }
 assert.deepEqual(lux.zomer,lux.september)
 assert.deepEqual(lux.winter.design,lux.winter.thin)
 assert.ok(lux.herfst.design.lux[1]<lux.november.design.lux[1])
})
test('Directe zon per maand is afzonderlijk gewogen ten opzichte van de vrije pui',()=>{
 assert.equal(beam.months.length,7)
 for(const x of [...beam.months,beam.summer,beam.autumn,...dates.map(d=>beam[d.id])]){
  assert.ok(x.design>0 && x.design<=x.thin && x.thin<=100)
  assert.ok(x.pergola>=x.design && x.pergola<=100)
 }
 assert.ok(beam.summer.design<beam.autumn.design)
 assert.ok(beam.months.slice(0,3).every(m=>m.design<25))
})
test('De ingerichte woonkamer heeft twintig vergelijkbare standen in vijftien renderbestanden',async()=>{
 const page=await interiorPage()
 const imgs=[...page.matchAll(/<img class="([^"]+)" src="([^"]+)"/g)]
 assert.equal(imgs.length,15)
 for(const {id,date} of dates)for(const sky of ['zon','grijs'])for(const plan of ['nu','beide']){
  const matching=imgs.filter(([,classes])=>[id,sky,plan].every(k=>classes.split(' ').includes(k)))
  assert.equal(matching.length,1)
  const suffix=sky==='zon'?id:plan==='nu'?'herfst':stage('2026-'+date).leaves===1?'zomer':id
  assert.equal(matching[0][2],'renders/salon-'+sky+'-'+plan+'-'+suffix+'.webp')
  const bytes=readFileSync(matching[0][2])
  assert.equal(bytes.toString('ascii',8,12),'WEBP')
  assert.ok(bytes.length>10000)
 }
 assert.ok(readFileSync('viewer.js','utf8').includes('href="daglicht.html"'))
})
test('De zelfstandige daglichtstudie heeft geen netwerk nodig',async()=>{
 const page=await interiorPage(true)
 assert.equal(page.match(/data:image\/webp;base64,/g).length,15)
 assert.match(page,/data:font\/woff2;base64,/)
 assert.doesNotMatch(page,/renders\/|manrope\.woff2|src="https?:|href="woonkamer.html"/)
})
