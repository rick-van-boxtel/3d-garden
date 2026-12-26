import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3} from 'three'
import {layout} from './measurements.mjs'
import {design} from './design.mjs'
import {conditions} from './walk/conditions.mjs'
import {blocked,covers,opening,present,sag,shadeSet,sizes,stands} from './shade.mjs'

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
    const L=layout(base,edits),plan=design(L,0,true,true),o=opening(plan)
    for(const size of Object.keys(sizes))for(const [kind,share] of [['harmonica',1],['harmonica',stands.half],['harmonica',stands.open],['spandoek']]){
      const {min,max}=bounds(shadeSet(kind,plan,share,size))
      assert.ok(min.x>=plan.pergola.x&&max.x<=plan.pergola.x+plan.pergola.width,kind)
      assert.ok(min.z>=0&&max.z<=plan.pergola.depth,kind)
      assert.ok(min.y>2.05,kind+min.y)
      // The covers stay below the battens, where the vine does not grow.
      assert.ok(max.y<=o.batten+.001,kind)
    }
  }
})
test('Een ingeschoven harmonicadoek hangt voor het metselwerk en niet voor het glas',()=>{
  const plan=design(base,0,true,true)
  for(const size of Object.keys(sizes)){
    const parts=shadeSet('harmonica',plan,stands.open,size).filter(p=>p.material!=='Kabel')
    assert.ok(bounds(parts).max.x<base.glass-.3)
  }
  assert.ok(Math.abs(sag(1,1.0001))<.02&&sag(.05,.5)>.2)
})
test('Het grote harmonicadoek vult de opening tot aan de gevelbalk',()=>{
  const plan=design(base,0,true,true),o=opening(plan)
  const {min,max}=bounds(shadeSet('harmonica',plan,1,'heel').filter(p=>p.material==='Doek'))
  for(const gap of [min.x-o.x,o.x1-max.x,min.z-o.z,o.z1-max.z])assert.ok(gap>=0&&gap<.06,String(gap))
})
test('Een groter of verder uitgetrokken doek houdt meer hemellicht tegen',()=>{
  const plan=design(base,0,true,true),harmonica=(...a)=>blocked(plan,'harmonica',...a)
  assert.ok(harmonica('dicht','heel')>harmonica('dicht','voor')&&harmonica('dicht','heel')<=.9)
  assert.ok(harmonica('dicht','heel')>harmonica('half','heel')&&harmonica('open','heel')<.1)
  assert.ok(blocked(plan,'spandoek','dicht','heel')>blocked(plan,'spandoek','dicht','voor'))
})
test('Doeken zijn in de winter opgeborgen',()=>{
  assert.ok(!present('harmonica','2027-03-31')&&present('harmonica','2027-04-01')&&!present('spandoek','2027-11-01'))
  assert.ok(!present(null,'2027-06-21'))
})
test('De lichtstudie bevat elke keuze en een link kiest ze',()=>{
  for(const day of Object.values(study)){
    for(const key of [...Object.keys(covers).filter(k=>k!=='harmonica'),...Object.keys(stands),'heelDicht','heelHalf','heelOpen','heelSpandoek']){
      assert.ok(day[key].sky<=day.kaal.sky&&day[key].shade>=day.kaal.shade-1,key)
    }
    // Leaving the strip along the house open is what keeps the room light.
    assert.ok(day.heelOpen.sky>=day.kaal.sky-3)
    assert.ok(day.dicht.sky>day.breed.sky+15)
  }
  const pick=query=>conditions(new URLSearchParams(query),'2027-06-21')
  assert.deepEqual([pick('schaduw=spandoek&jaar=3').shade,pick('jaar=3').year,pick('schaduw=x&stand=y&jaar=99').shade],['spandoek',3,null])
  assert.deepEqual([pick('stand=y').position,pick('jaar=99').year],['dicht',null])
  assert.equal(pick('plek=gazon').spot,'gazon')
})

test('Een doek wijzigt alleen de schaduw, de druif blijft even oud',async()=>{
  const {lightComparison}=await import('./walk/daylight.mjs')
  const {stage}=await import('./vines.mjs')
  const date='2026-10-21',plant=stage(date)
  const check=shade=>lightComparison(2,plant,'druif',date,120,{shade,size:'heel',position:'dicht'})
  const start=check(null),closed=check('harmonica')
  assert.equal(Math.round(start.share*100),40)
  assert.equal(closed.without,start.share)
  assert.ok(closed.share<start.share&&closed.share>.18)
  assert.deepEqual(check(null),start)
  assert.deepEqual(conditions(new URLSearchParams('schaduw=harmonica&jaar=6'),date).year,6)
})

test('Tafelschaduw volgt zon en blad, een opgeborgen doek heeft geen effect',async()=>{
  const {lightComparison}=await import('./walk/daylight.mjs')
  const {stage}=await import('./vines.mjs')
  const {daylight}=await import('./solar.mjs')
  const cloth={shade:'harmonica',size:'heel',position:'dicht'}
  const read=(day,settings,plant=stage(day))=>lightComparison(2,plant,'druif',day,daylight(day).offset,settings)
  const june='2026-06-21',oct='2026-10-21'
  assert.ok(read(june,{}).table>read(oct,{}).table+40)
  assert.ok(read(june,cloth).table>read(june,{}).table)
  const bare={leaves:0,canes:false}
  assert.equal(read(june,cloth,bare).table,study['06-21'].heelDicht.shade)
  for(const date of ['2026-11-01','2026-12-21','2028-02-29','2029-03-31']){
    assert.deepEqual(read(date,cloth),read(date,{}))
  }
  assert.deepEqual(lightComparison(0,bare,'druif',june,120,cloth),{share:1,without:1,table:null})
})

test('Beide klimplanten en alle doekstanden houden de lichtvergelijking begrensd',async()=>{
  const {lightComparison}=await import('./walk/daylight.mjs')
  const {skylight}=await import('./walk/house-plan.mjs')
  for(const species of ['druif','blauweregen'])for(const phase of [1,2]){
    for(const leaves of [0,.025,.1,.24,.55,.6,.87,1]){
      const plant={leaves,canes:leaves>.1}
      const get=options=>lightComparison(phase,plant,species,'2031-06-15',120,options)
      const bare=get({})
      assert.equal(bare.share,skylight(phase,plant,species))
      for(const size of Object.keys(sizes))for(const shade of Object.keys(covers))for(const position of Object.keys(stands)){
        const sample=get({shade,size,position})
        assert.ok(sample.table>=bare.table&&sample.table<=100)
        assert.ok(sample.share>0&&sample.share<=bare.share)
      }
    }
  }
})
