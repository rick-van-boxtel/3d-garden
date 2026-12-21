import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {roomPage} from './model/light/room-page.mjs'
import {lightPage} from './model/light/page.mjs'
import {stage} from './vines.mjs'

const stats=JSON.parse(readFileSync('model/light/room.json'))
const seasons=JSON.parse(readFileSync('model/light/seasons.json'))
test('Elke dag heeft een eigen referentie, twee ontwerpen en drie vloerkaarten',()=>{
 assert.deepEqual(Object.keys(stats),seasons.map(s=>s.id))
 for(const day of Object.values(stats)){
  for(const key of ['sky','m1','m2','m3','m4','sun','east','west']){
   assert.equal(day.nu[key],100)
   assert.ok(day.beide[key]>0 && day.beide[key]<=day.pergola[key])
   assert.ok(day.pergola[key]<=day.zonderRanken[key])
   assert.ok(day.pergola[key]<=day.dunPergola[key])
   assert.ok(day.beide[key]<=day.dunBeide[key])
  }
  for(const key of ['nu','pergola','beide']){
   assert.match(day[key].map,/^data:image\/png;base64,/)
   assert.ok(day[key].minutes>=0 && day[key].minutes<=day.nu.minutes)
  }
 }
 assert.ok(stats.winter.pergola.minutes>stats.winter.beide.minutes)
 assert.ok(stats.winter.pergola.sky<stats.winter.kabels.sky)
 assert.equal(stats.winter.beide.sky,stats.maart.beide.sky)
 assert.ok(stats.maart.beide.sun>stats.mei.beide.sun && stats.mei.beide.sun>stats.zomer.beide.sun)
 assert.ok(stats.herfst.beide.sky>stats.zomer.beide.sky)
 assert.ok(stats.zomer.beide.sun<stats.zomer.dunBeide.sun)
})
test('Alle zestig standen tonen het juiste beeld met de gekozen zon en bladgroei',async()=>{
 const page=await roomPage()
 const files=new Set()
 const imgs=[...page.matchAll(/<img class="([^"]+)" src="([^"]+)"/g)]
 for(const {id,date} of seasons){
  assert.ok(page.includes('id="'+id+'"'))
  for(const view of ['kamer','bank'])for(const sky of ['grijs','zon'])for(const variant of ['nu','pergola','beide']){
   const matching=imgs.filter(([,classes])=>[view,sky,variant,id].every(k=>classes.split(' ').includes(k)))
   assert.equal(matching.length,1)
   const suffix=id==='winter'||(sky==='grijs'&&(variant==='nu'||!stage('2026-'+date).leaves))?'':'-'+id
   const path='renders/'+[view,sky,variant].join('-')+suffix+'.webp'
   assert.equal(matching[0][2],path)
   files.add(path)
   const img=readFileSync(path)
   assert.equal(img.toString('ascii',8,12),'WEBP')
   assert.ok(img.length>10000)
  }
 }
 assert.equal(files.size,48)
 assert.equal(page.match(/type="range"/g).length,1)
 assert.equal(page.match(/type="radio"/g).length,14)
 for(const id of ['bank','zon','beide','zomer','after'])assert.ok(page.includes('id="'+id+'" checked'))
 assert.ok((await lightPage()).includes('href="woonkamer.html"'))
 assert.ok(readFileSync('viewer.js','utf8').includes('href="woonkamer.html"'))
})
test('Het losse bestand bevat alle beelden, vloerkaarten en het lettertype',async()=>{
 const page=await roomPage(true)
 assert.equal(page.match(/data:image\/webp;base64,/g).length,48)
 assert.equal(page.match(/data:image\/png;base64,/g).length,15)
 assert.match(page,/data:font\/woff2;base64,/)
 assert.doesNotMatch(page,/renders\/|manrope\.woff2|src="https?:|href="\.\//)
})
