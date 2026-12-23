import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {layout} from './measurements.mjs'
import {design} from './design.mjs'
import {placement} from './furniture.mjs'
import {route} from './walk/navigation.mjs'
import {grass} from './walk/materials.mjs'
import {skylight} from './walk/house-plan.mjs'

const base=JSON.parse(readFileSync('layout.json'))
const plan=design(base,0,true,true)
const sets=placement(base,plan)
const current=route(base,plan,sets,false)
const proposed=route(base,plan,sets,true)

test('Elk kijkpunt past bij de basismaten en bij aangepaste tuinmaten',()=>{
  for(const edits of [{},{depth:7.6,gate:1.55},{length:3.75,depth:9.5,width:10.1},{depth:6.9,length:4.4}]){
    const L=layout(base,edits),P=design(L,0,true,true)
    for(const active of [false,true]){
      const walk=route(L,P,placement(L,P),active)
      const start=walk.pose('uitzicht')
      for(const key of walk.spots){
        const pose=walk.pose(key),stand=walk.nearest(pose.x,pose.z)
        if(!pose.sit)assert.deepEqual(stand,[pose.x,pose.z])
        assert.ok(walk.free(...stand))
        // Every place can be reached on foot from the living room.
        const points=walk.path([start.x,start.z],stand)
        assert.ok(points,key)
        assert.deepEqual(points.at(-1),stand)
        assert.ok(Number.isFinite(pose.yaw))
      }
    }
  }
})
test('Grenzen, meubilair en palen begrenzen zowel lopen als teleportatie',()=>{
  const {dining:d,lounge:b}=sets
  for(const [x,z] of [[d.x,d.z],[b.coffeeX,b.coffeeZ],...plan.pergola.posts,...plan.shelter.posts]){
    if(x<base.X-.32&&z<base.D-.32)assert.ok(current.free(x,z))
    assert.ok(!proposed.free(x,z))
    assert.ok(proposed.free(...proposed.nearest(x,z)))
  }
  assert.ok(proposed.step(d.x,3.15,0,-8)[1]>d.back)
  assert.ok(current.step(d.x,3.15,0,-8)[1]<.41)
  assert.ok(current.step(4,4,0,10)[1]<base.D)
  assert.ok(!current.free(NaN,1))
})
test('Vrije looplijn van de pui langs het eetgedeelte tot onder het afdak',()=>{
  const {x,z}=proposed.pose('pui'),end={x:plan.shelter.x+.59,z:plan.shelter.z+.72}
  const [a,b]=proposed.step(x,z,0,end.z-z)
  assert.ok(Math.abs(end.z-b)<1e-6)
  assert.ok(Math.abs(proposed.step(a,b,end.x-a,0)[0]-end.x)<1e-6)
})
test('Muren en meubels houden tegen en de deur is de enige doorgang',()=>{
  const middle=(base.fixed+base.middle)/2
  assert.ok(proposed.free(middle,-.2))
  assert.ok(!proposed.free(base.glass+.5,-.2))
  // Next to the opening you slide along the frame and still get outside.
  assert.ok(proposed.step(middle+.5,-1.2,0,2.2)[1]>.6)
  assert.ok(proposed.step(8.2,-.9,0,2)[1]<-.5)
  assert.ok(!proposed.free(9.2,-7)&&!proposed.free(5.2,-6))
  const route=proposed.path([middle,-3.5],[5.7,2.4])
  for(let i=1;i<route.length;i++)for(let j=0;j<=20;j++){
    const at=k=>route[i-1][k]+(route[i][k]-route[i-1][k])*j/20
    assert.ok(proposed.free(at(0),at(1)))
  }
  assert.equal(proposed.level(-1),.10)
  assert.equal(proposed.level(1),.05)
})
test('Een tik door de pui wijst naar buiten en een tik op de muur blijft binnen',()=>{
  const eyes=[7.1,1.7,-4]
  assert.ok(proposed.target(eyes,[0,-.25,1])[1]>.34)
  assert.ok(proposed.target(eyes,[1.9,-.2,3.6])[1]<-.5)
  assert.ok(proposed.target([7.1,1.66,3],[0,-.25,-1])[1]<-.5)
  assert.equal(proposed.target(eyes,[0,0,0]),null)
})
test('Met alleen de pergola blijft de hoek van de overkapping vrij',()=>{
  const first=route(base,plan,sets,{pergola:true,shelter:false})
  assert.ok(!first.free(sets.dining.x,sets.dining.z))
  assert.ok(first.free(sets.lounge.coffeeX,sets.lounge.coffeeZ))
  assert.equal(first.pose('lounge').sit,undefined)
  assert.ok(first.pose('tafel').sit)
})
test('Het daglicht binnen volgt de uitkomsten van de lichtstudie',()=>{
  const study=JSON.parse(readFileSync('model/light/room.json'))
  for(const {id,date} of JSON.parse(readFileSync('model/light/seasons.json'))){
    const share=skylight['2026-'+date]
    assert.deepEqual(share.map(v=>Math.round(v*100)),['nu','pergola','beide'].map(k=>Math.round(study[id][k].sky)))
  }
  const page=readFileSync('walk/index.html','utf8')
  for(const [,date] of page.matchAll(/data-date="([^"]+)"/g))assert.ok(skylight[date])
})
test('De extra graslaag wijkt voor tegels en is uitgeschakeld in VR',()=>{
  const lawn=grass(base,plan.shelter)
  const [fixed,removed]=lawn.meshes
  assert.ok(removed.geometry.attributes.position.count>0)
  const p=fixed.geometry.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i)
    for(const [a,b,c,d] of plan.shelter.cutouts)assert.ok(x<=a||x>=b||z<=c||z>=d)
  }
  lawn.display(true,false)
  assert.ok(!removed.visible&&fixed.visible)
  lawn.display(false,false)
  assert.ok(removed.visible&&fixed.visible)
  lawn.display(true,true)
  assert.ok(!removed.visible&&!fixed.visible)
})

test('WebXR start na een klik en verplaatst alleen naar vrije vloer',async()=>{
  const {headset}=await import('./walk/xr.mjs')
  const {Group,EventDispatcher,PerspectiveCamera}=await import('three')
  const scene=new Group(),rig=new Group(),camera=new PerspectiveCamera()
  const controller=[new Group(),new Group()],xr=new EventDispatcher()
  scene.add(rig)
  rig.add(camera)
  rig.position.set(4,.05,6)
  camera.position.set(0,1.61,0)
  const button={hidden:true},support={}
  let requests=0,mode=false
  const env={document:{querySelector:s=>s==='#vr'?button:support},isSecureContext:true,
    navigator:{xr:{isSessionSupported:async type=>type==='immersive-vr',requestSession:async(type,options)=>{
      requests++
      assert.equal(type,'immersive-vr')
      assert.deepEqual(options.requiredFeatures,['local-floor'])
      return {}
    }}}}
  Object.assign(xr,{setReferenceSpaceType:type=>assert.equal(type,'local-floor'),
    setFramebufferScaleFactor:()=>{},getController:i=>controller[i],getCamera:()=>camera,
    setSession:async()=>xr.dispatchEvent({type:'sessionstart'})})
  const tick=await headset({renderer:{xr},scene,rig,camera,route:()=>proposed,mode:v=>mode=v,message:assert.fail},env)
  assert.equal(button.hidden,false)
  assert.equal(requests,0)
  await button.onclick()
  assert.equal(requests,1)
  assert.ok(mode)
  const hand=controller[0]
  hand.position.set(0,1,0)
  hand.rotation.x=-Math.PI/4
  tick()
  hand.dispatchEvent({type:'select'})
  assert.ok(Math.abs(rig.position.z-5)<1e-6)
  hand.rotation.x=-.11
  hand.dispatchEvent({type:'select'})
  assert.ok(Math.abs(rig.position.z-5)<1e-6)
  hand.dispatchEvent({type:'squeeze'})
  assert.ok(Math.abs(rig.rotation.y+Math.PI/6)<1e-6)
  xr.dispatchEvent({type:'sessionend'})
  assert.equal(mode,false)
  assert.ok(scene.children.filter(o=>o.isMesh).every(o=>!o.visible))
})
