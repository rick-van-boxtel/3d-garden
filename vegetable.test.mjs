import test from 'node:test'
import assert from 'node:assert/strict'
import base from './layout.json' with {type:'json'}
import {bed,crops,head,monthOf,rack,season,styles,vegetablePlot} from './vegetable-plan.mjs'
import {look,pictures,planting} from './walk/crops.mjs'

const overlap=(a,b)=>a[0]<b[1]&&b[0]<a[1]&&a[2]<b[3]&&b[2]<a[3]
test('de moestuin past op de strook en niets staat in elkaar',()=>{
  const plot=vegetablePlot(base)
  assert.ok(plot.valid)
  for(const [i,a] of plot.boxes.entries())for(const b of plot.boxes.slice(i+1))assert.ok(!overlap(a,b),`${a} raakt ${b}`)
  for(const b of plot.beds){
    assert.ok(b.x1<base.tx,'bak staat op het pad')
    assert.ok(b.x0-base.left>=.7,'te smal pad langs de hedera')
  }
  // A path between the beds.
  for(const [i,b] of plot.beds.slice(1).entries())assert.ok(b.z0-plot.beds[i].z1>=.599)
  // As much room at the wall as at the screen, and nearly the same along the ivy.
  const wall=plot.beds[0].z0,screen=plot.screen.z-plot.beds[2].z1,ivy=plot.beds[0].x0-base.left
  assert.ok(Math.abs(wall-screen)<.001&&Math.abs(wall-ivy)<.05&&wall>=.7,`${wall} ${screen} ${ivy}`)
  // The grey door, held by its stop, stays above the terrace. The rest of its swing would
  // hit the rack against the wall.
  const {door,trellis}=plot
  assert.ok(door.x>base.tx&&door.x-plot.beds[0].x1>=.3)
  assert.ok(trellis.x0>=0&&trellis.x1===plot.beds[0].x1)
  // Room to empty the compost bins and to wheel a container out.
  assert.ok(plot.containers[0].z-plot.containers[0].depth/2-plot.screen.end>=.899)
})
test('zonder genoeg ruimte blijft de moestuin weg',()=>{
  const plot=vegetablePlot({...base,tx:base.tx-.9,px:base.px-.9})
  assert.equal(plot.valid,false)
  assert.deepEqual(plot.boxes,[])
})
test('gewassen volgen het jaar',()=>{
  assert.ok(Math.abs(monthOf('2027-05-16')-5.5)<.03)
  for(let m=1;m<=12;m++)for(const d of ['01','15','28']){
    const date=`2027-${String(m).padStart(2,'0')}-${d}`
    for(const crop of crops)for(const [k,v] of Object.entries(season(crop,date)))assert.ok(v>=0&&v<=1,`${crop} ${k} ${date}`)
    for(let i=0;i<4;i++)assert.ok(head(i,date)>=0&&head(i,date)<=1)
  }
  for(const crop of ['bonen','tomaten','komkommers','wortel','biet']){
    assert.equal(season(crop,'2027-01-15').size,0)
    assert.equal(season(crop,'2027-08-01').size,1)
  }
  assert.ok(season('aardbeien','2027-06-20').ripe>.8)
  assert.equal(season('aardbeien','2027-09-01').fruit,0)
  assert.ok(season('tomaten','2027-09-10').ripe>season('tomaten','2027-07-20').ripe)
})
test('elk blad valt binnen het veelvlak en het vlak van zijn plaatje',()=>{
  for(const {outlines,hulls,box:[x,y,size]} of Object.values(pictures))outlines.forEach((outline,k)=>{
    const edge=[...hulls[k],...hulls[k].slice(1).reverse().map(([u,v])=>[u,-v])]
    assert.equal(new Set(edge.map(String)).size,edge.length)
    for(const [u,v] of outline){
      assert.ok(u>=x&&u<=x+size&&v>=y&&v<=y+size)
      let sign=0
      edge.forEach(([a,b],i)=>{
        const [c,d]=edge[(i+1)%edge.length],s=Math.sign((c-a)*(v-b)-(d-b)*(u-a))
        assert.ok(!sign||!s||s===sign,`${u},${v} valt buiten`)
        sign||=s
      })
    }
  })
})
test('planten staan in hun bak en klimmers blijven onder de bovenregel',()=>{
  for(const style of Object.keys(styles)){
    const plot=vegetablePlot(base,style),plants=planting(plot)
    for(const crop of crops){
      const {leaves}=plants[crop]
      assert.ok(leaves.length&&pictures[look(crop).picture])
      for(const o of leaves)assert.ok([...o.at,...o.along,...o.across,...o.root].every(Number.isFinite))
    }
    for(const [i,names] of [['bonen','biet','kruiden'],['tomaten','wortel','sla'],['komkommers','aardbeien']].entries())for(const name of names){
      const {x0,x1,z0,z1,wall}=plot.beds[i]
      for(const {root:[x,y,z]} of plants[name].leaves)assert.ok(x>x0+wall&&x<x1-wall&&z>z0+wall&&z<z1-wall&&y>=bed.height-.05&&y<=rack,`${name} ${x} ${y} ${z}`)
    }
  }
})
