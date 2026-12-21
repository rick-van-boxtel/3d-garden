import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {roomPage} from './model/light/room-page.mjs'
import {lightPage} from './model/light/page.mjs'

const stats=JSON.parse(readFileSync('model/light/room.json'))
test('De winterstudie vergelijkt dezelfde lege kamer en houdt zon en hemellicht apart',()=>{
 for(const key of ['sky','m1','m2','m3','m4','sun','east','west']){
  assert.equal(stats.nu[key],100)
  assert.ok(stats.beide[key]>0 && stats.beide[key]<=stats.pergola[key])
  assert.ok(stats.pergola[key]<stats.zonderRanken[key])
  assert.ok(stats.pergola[key]<stats.kabels[key])
 }
 for(const key of ['nu','pergola','beide']){
  assert.match(stats[key].map,/^data:image\/png;base64,/)
  assert.ok(stats[key].minutes>0 && stats[key].minutes<=stats.nu.minutes)
 }
 assert.ok(stats.pergola.minutes>stats.beide.minutes)
})
test('Beide standpunten, lichtsituaties en drie ontwerpen gebruiken twaalf afzonderlijke renders',async()=>{
 const page=await roomPage()
 for(const view of ['kamer','bank'])for(const sky of ['grijs','zon'])for(const variant of ['nu','pergola','beide']){
  const path='renders/'+[view,sky,variant].join('-')+'.webp'
  assert.ok(page.includes('src="'+path+'"'))
  const img=readFileSync(path)
  assert.equal(img.toString('ascii',8,12),'WEBP')
  assert.ok(img.length>10000)
 }
 assert.equal(page.match(/type="range"/g).length,1)
 assert.equal(page.match(/type="radio"/g).length,9)
 assert.ok((await lightPage()).includes('href="woonkamer.html"'))
 assert.ok(readFileSync('viewer.js','utf8').includes('href="woonkamer.html"'))
})
test('Het losse bestand bevat alle beelden, vloerkaarten en het lettertype',async()=>{
 const page=await roomPage(true)
 assert.equal(page.match(/data:image\/webp;base64,/g).length,12)
 assert.equal(page.match(/data:image\/png;base64,/g).length,3)
 assert.match(page,/data:font\/woff2;base64,/)
 assert.doesNotMatch(page,/renders\/|manrope\.woff2|src="https?:|href="\.\//)
})
