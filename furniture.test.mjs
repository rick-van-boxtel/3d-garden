import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,Group} from 'three'
import {design} from './design.mjs'
import {designLayer} from './design-layer.mjs'
import {diningSet,loungeSet,placement,soulac,styledParts,styles} from './furniture.mjs'

const L=JSON.parse(readFileSync('layout.json'))
const plan=design(L,0,true)
const near=(a,b,tolerance=.00001)=>assert.ok(Math.abs(a-b)<tolerance,`${a} vs ${b}`)
function bounds(batches){
  const box=new Box3()
  for(const {geometry} of batches){
    geometry.computeBoundingBox()
    box.union(geometry.boundingBox)
    geometry.dispose()
  }
  return box
}

test('Beide frames houden de tuindeur en route naar de staptegels vrij bij acht stoelen',()=>{
  for(const compact of [false,true]){
    const sketch=design(L,0,compact)
    for(const pulled of [false,true]){
      const {dining:d}=placement(L,sketch,pulled)
      assert.ok(d.fits)
      near(d.doorGap,.2)
      near(d.wallGap,pulled ? .34 : .64)
      near(d.grassGap,pulled ? .26 : .56)
      assert.equal(d.chairs.length,8)
      for(const sign of [-1,1]){
        const row=d.chairs.filter(c=>c.sign===sign)
        assert.equal(row.length,4)
        for(let i=1;i<4;i++)near(row[i].x-row[i-1].x,.60)
      }
      const {min,max}=bounds(diningSet(d))
      near(min.y,.05)
      near(max.x-min.x,2.4)
      assert.ok(min.x>sketch.pergola.x && max.x<L.fixed && max.x<sketch.shelter.pathX-.3)
      assert.ok(min.z>=d.front && max.z<=d.back)
    }
  }
})

test('Soulac staat binnen de vier hoekpalen met beide plateaus op de tegelvloer',()=>{
  const {lounge}=placement(L,plan)
  const {min,max}=bounds(loungeSet(lounge))
  const s=plan.shelter
  assert.ok(lounge.fits)
  near(max.x-min.x,2.43,.004)
  near(max.z-min.z,2.43,.004)
  near(min.y,.05,.001)
  near(max.y-.05,soulac.height,.001)
  near(lounge.gap,.33)
  assert.ok(min.x>s.x+.12 && min.z>s.z+.12)
  assert.ok(max.x<s.x+s.width-.15 && max.z<s.z+s.depth-.15)
})

test('Stijlen houden de balken op dezelfde plek en losse meubels volgen hun eigen schakelaar',()=>{
  for(const key of Object.keys(plan))for(const style of Object.keys(styles)){
    const positions=parts=>parts.map(p=>p.slice(1))
    assert.deepEqual(positions(styledParts(plan[key],key,style)),positions(plan[key].parts))
  }
  const layer=designLayer(new Group())
  layer.rebuild(plan,'druif',{...placement(L,plan),styles:{pergola:'hout',shelter:'zand'}})
  const visible=key=>layer.root.children.some(m=>m.visible&&m.userData.design===key&&m.userData.furniture)
  layer.display(true,true,0,true,false,0,0,{pergola:true,shelter:false})
  assert.ok(visible('pergola')&&!visible('shelter'))
  assert.ok(!layer.root.children.some(m=>m.visible&&m.userData.roof))
  const old=layer.root.children.find(m=>m.userData.furniture)
  layer.moveSeats(placement(L,plan,true).dining)
  layer.display(true,true,0)
  assert.ok(visible('pergola')&&!layer.root.children.includes(old))
  layer.display(false,true,0)
  assert.ok(!visible('pergola')&&visible('shelter'))
  assert.equal(placement({...L,tz1:1.75},plan).dining.fits,false)
})

test('Het tafelblad loopt door, met een ronde rand van 75 cm bij de bank',()=>{
  const {dining,lounge}=placement(L,plan)
  for(const coffee of [false,true]){
    const pieces=coffee?loungeSet(lounge):diningSet(dining)
    const {position:p,normal:n,uv}=pieces.find(item=>item.material==='Meubelhout').geometry.attributes
    const top=.05+(coffee?soulac.tableHeight:dining.height)
    const x=coffee?lounge.coffeeX:dining.x,z=coffee?lounge.coffeeZ:dining.z
    let area=0,edge=0
    for(let i=0;i<p.count;i++){
      const dx=p.getX(i)-x,dz=p.getZ(i)-z
      if(coffee&&p.getY(i)<top-.023)continue // side shelves
      near(Math.hypot(n.getX(i),n.getY(i),n.getZ(i)),1)
      if(coffee&&Math.abs(n.getY(i))<.001){
        near(Math.hypot(dx,dz),.375)
        edge++
      }
      if(Math.abs(p.getY(i)-top)<.00001){
        near(uv.getX(i),.5+dx/2.5)
        near(uv.getY(i),.5+dz/1.25)
      }
      if(i%3===0&&[i,i+1,i+2].every(k=>n.getY(k)>.999)){
        // Signed top surface area also catches reversed triangles.
        area+=((p.getZ(i+1)-z-dz)*(p.getX(i+2)-x-dx)-(p.getX(i+1)-x-dx)*(p.getZ(i+2)-z-dz))/2
      }
    }
    const flatArea=coffee?Math.PI*.371**2:(dining.length-.012)*(dining.width-.012)-(4-Math.PI)*.079**2
    near(area,flatArea,.001)
    if(coffee)assert.ok(edge>=128)
    for(const {geometry} of pieces)geometry.dispose()
  }
})
