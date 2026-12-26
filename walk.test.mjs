import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fitModel,layout} from './measurements.mjs'
import {design} from './design.mjs'
import {designLayer} from './design-layer.mjs'
import {placement} from './furniture.mjs'
import {route} from './walk/navigation.mjs'
import {lawn} from './walk/lawn.mjs'
import {skylight} from './walk/house-plan.mjs'
import {dateOf,dayOf,daysIn,long,shift,summer,valid} from './walk/calendar.mjs'
import {simplify} from './walk/shadows.mjs'
import {pack,unpack} from './walk/pack.mjs'
import {durations,expected,span,steps} from './walk/loading.mjs'
import {stage,reach,harvest,density,onset} from './vines.mjs'
import {daylight} from './solar.mjs'
import {BoxGeometry,Group,Matrix4,Vector3} from 'three'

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
  const near=(phase,plant,value,label)=>assert.ok(Math.abs(skylight(phase,plant)*100-value)<=1,label+': '+value)
  for(const {id,date} of JSON.parse(readFileSync('model/light/seasons.json'))){
    const plant=cover=>stage('2026-'+date,'druif',cover)
    assert.equal(skylight(0,plant('verwacht')),1)
    near(1,plant('verwacht'),study[id].pergola.sky,id)
    near(2,plant('verwacht'),study[id].beide.sky,id)
    near(1,plant('vol'),study[id].volPergola.sky,id+' vol')
    near(2,plant('vol'),study[id].volBeide.sky,id+' vol')
    near(2,plant('jong'),study[id].jong.sky,id+' jong')
  }
})
test('Elke dag heeft een zonstand, een vulling van het blad en geloofwaardig daglicht',()=>{
  let previous
  const slider=readFileSync('walk/index.html','utf8').match(/id="time"[^>]*min="(\d+)" max="(\d+)"/).slice(1).map(Number)
  for(let n=1;n<=365;n++){
    const date=dateOf(2027,n),plant=stage(date),{rise,set,position}=daylight(date)
    assert.equal(dayOf(date),n)
    assert.ok(rise>300&&rise<540&&set>980&&set<1330,date)
    // The fixed time slider holds every sunrise and sunset.
    assert.ok(rise>=slider[0]&&set<=slider[1],date)
    const top=position((rise+set)/2).altitude
    assert.ok(top>14&&top<62.5,date)
    const both=skylight(2,plant),one=skylight(1,plant)
    assert.ok(both>=.25&&both<=one+.02&&one<=.77,date)
    // No visible jump from one day to the next, apart from pruning.
    if(previous!==undefined)assert.ok(Math.abs(both-previous)<.06,date)
    previous=both
  }
})
test('De kalender kent schrikkeljaren en stopt aan de randen',()=>{
  assert.equal(daysIn(2028),366)
  assert.equal(dateOf(2028,60),'2028-02-29')
  assert.ok(valid('2028-02-29')&&!valid('')&&!valid('2025-12-31')&&!valid('2046-01-01'))
  assert.equal(shift('2027-12-31',1),'2028-01-01')
  assert.equal(shift('2026-01-01',-1),'2026-01-01')
  assert.equal(shift('2045-12-31',1),'2045-12-31')
  assert.equal(long('2027-07-14'),'wo 14 juli 2027')
})
test('De zomertijd op de jaarschuif klopt met de klok, voor elk jaar',()=>{
  for(let year=2026;year<=2045;year++){
    const [from,to]=summer(year),offset=n=>daylight(dateOf(year,n)).offset
    assert.deepEqual([from-1,from,to,to+1].map(offset),[60,120,120,60])
  }
})
test('Het compacte model geeft hetzelfde model terug, zonder de vervangen verdieping',()=>{
  const glb=new Uint8Array(readFileSync('garden.glb'))
  const read=buffer=>{
    const view=new DataView(buffer),n=view.getUint32(12,true)
    const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(buffer,20,n)))
    const get=(i,type)=>{
      const a=doc.accessors[i],v=doc.bufferViews[a.bufferView]
      return new type(buffer.slice(28+n+(v.byteOffset||0),28+n+(v.byteOffset||0)+a.count*{VEC3:3,VEC2:2,SCALAR:1}[a.type]*type.BYTES_PER_ELEMENT))
    }
    const image=({bufferView})=>{
      const {byteOffset=0,byteLength}=doc.bufferViews[bufferView]
      return Buffer.from(buffer.slice(28+n+byteOffset,28+n+byteOffset+byteLength))
    }
    return {doc,get,image}
  }
  const before=read(glb.slice().buffer),packed=pack(glb),after=read(unpack(packed.slice().buffer))
  const left=new Map(after.doc.nodes.map(node=>[node.name,node]))
  let gone=0
  for(const node of before.doc.nodes){
    if(!left.has(node.name)){gone++;assert.match(node.name,/^(Woning_|Gevel_(Baksteen\d|Verweerd)$)/);continue}
    const [a,b]=[before.doc.meshes[node.mesh],after.doc.meshes[left.get(node.name).mesh]].map(m=>m.primitives[0])
    assert.equal(before.doc.materials[a.material].name,after.doc.materials[b.material].name)
    const type=before.doc.accessors[a.indices].componentType===5123?Uint16Array:Uint32Array
    assert.deepEqual(before.get(a.indices,type),after.get(b.indices,type))
    for(const [key,limit] of [['POSITION',6e-5],['NORMAL',.005],['TEXCOORD_0',1.3e-4]]){
      if(a.attributes[key]===undefined)continue
      // The walk draws its own ivy and only needs the points of the simple one.
      if(key==='NORMAL'&&/^Haag_(Blad|Tak)/.test(node.name)){assert.equal(b.attributes[key],undefined);continue}
      const p=before.get(a.attributes[key],Float32Array),q=after.get(b.attributes[key],Float32Array)
      assert.equal(p.length,q.length)
      let most=0
      for(let i=0;i<p.length;i++)most=Math.max(most,Math.abs(p[i]-q[i]))
      assert.ok(most<=limit,node.name+' '+key+' '+most)
    }
  }
  assert.ok(gone>5&&gone<22,gone)
  // The pictures are the originals, byte for byte. The wood map is not used here.
  assert.deepEqual(after.doc.images.map(i=>i.name).sort(),['dakgrind','gras','grond','klei','steen'])
  for(const picture of after.doc.images){
    const original=before.doc.images.find(i=>i.name===picture.name)
    assert.equal(picture.mimeType,original.mimeType)
    assert.ok(after.image(picture).equals(before.image(original)),picture.name)
  }
  // Edited measurements still apply.
  assert.ok(fitModel(unpack(packed.slice().buffer),base,layout(base,{depth:8.9})).byteLength>1e7)
})
test('Het laadscherm loopt zonder sprongen terug van 0 naar 100%',()=>{
  const names=Object.keys(steps),half=names.map((name,i)=>[name,i*100])
  for(const times of [durations(null),durations('kapot'),durations(JSON.stringify(Object.fromEntries(half)))]){
    let last=0
    for(const name of names){
      const [from,to]=span(name,times)
      assert.ok(Math.abs(from-last)<1e-9&&to>from,name)
      last=to
    }
    assert.ok(Math.abs(last-1)<1e-9)
  }
  // An incomplete or impossible measurement is ignored.
  assert.deepEqual(durations('{"fetch":10}'),durations(null))
  assert.deepEqual(durations(JSON.stringify(Object.fromEntries(names.map(n=>[n,-1])))),durations(null))
  // Some servers send the packed file, others unpack it on the way.
  const sizes={raw:15,zipped:4}
  assert.equal(expected([0x1f,0x8b,8],sizes),4)
  assert.equal(expected([120,3,0],sizes),15)
  const source=readFileSync('walk/main.mjs','utf8')
  for(const name of names.slice(1))assert.ok(source.includes(`progress.step('${name}')`),name)
})
test('De lichte schaduwkopie houdt de vorm en laat dubbele hoekpunten weg',()=>{
  const {position,index}=simplify(new BoxGeometry(1,2,3),new Matrix4().makeTranslation(5,1,0))
  assert.equal(position.length,24)
  assert.equal(index.length,36)
  assert.equal(Math.max(...position.filter((_,i)=>i%3===0)),5.5)
  // A cube keeps facing outward, also after mirroring.
  for(const matrix of [new Matrix4(),new Matrix4().makeScale(-1,1,1)]){
    const {position:p,index:n}=simplify(new BoxGeometry(2,2,2),matrix,.01)
    for(let i=0;i<n.length;i+=3){
      const [a,b,c]=[0,1,2].map(k=>new Vector3().fromArray(p,n[i+k]*3))
      const middle=a.clone().add(b).add(c),out=b.clone().sub(a).cross(c.clone().sub(a))
      assert.ok(out.dot(middle)>0)
    }
  }
  assert.equal(simplify(new BoxGeometry(1,.001,1),new Matrix4(),.02).index.length,12)
})
test('De extra graslaag wijkt voor tegels en staat in de bril alleen dichtbij',()=>{
  const grass=lawn(base,plan.shelter),fixed=grass.tiles.filter(o=>!o.hidden),removed=grass.tiles.filter(o=>o.hidden)
  assert.ok(removed.length&&fixed.length)
  // The GPU now clips individual roots at the stones. Only tufts entirely
  // under both finishes can be dropped as a group.
  const [a,b,c,d]=plan.shelter.cutouts[0]
  for(const {mesh,hidden} of grass.tiles){
    const p=mesh.geometry.attributes.place
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getY(i)
      assert.ok(x>=base.gx&&x<=base.gx1&&z>=base.gz&&z<=base.gz1)
      if(hidden)assert.ok(plan.shelter.cutouts.some(([l,r,t,b])=>x>l+.034&&x<r-.034&&z>t+.034&&z<b-.034))
      else assert.ok(x<=a+.036||x>=b-.036||z<=c+.036||z>=d-.036)
    }
  }
  const shown=()=>[fixed,removed].map(list=>list.every(o=>o.mesh.visible)?1:list.some(o=>o.mesh.visible)?.5:0)
  grass.display(true)
  assert.deepEqual(shown(),[1,0])
  grass.display(false)
  assert.deepEqual(shown(),[1,1])
  // A headset has a painted lawn, with real blades around your feet only.
  const near=lawn(base,plan.shelter,true),drawn=()=>near.tiles.filter(o=>o.mesh.visible).length
  near.display(false)
  near.near(base.gx+1,1.6,base.gz+1)
  assert.ok(drawn()>0&&drawn()<near.tiles.length*.8,drawn()+' van '+near.tiles.length)
  near.near(base.gx,1.6,base.gz-6)
  assert.equal(drawn(),0)
  // Close by every tuft is there, far away about a third.
  const count=()=>grass.tiles.reduce((n,o)=>n+o.mesh.geometry.instanceCount,0),all=grass.tiles.reduce((n,o)=>n+o.n,0)
  grass.near(base.gx+1,1.6,base.gz+1)
  assert.ok(fixed.some(o=>o.mesh.geometry.instanceCount===o.n))
  grass.near(base.gx,1.6,base.gz-20)
  assert.ok(count()<all*.4)
})

test('De graskant volgt de gekozen stapstenen en verdwijnt zonder overkapping',()=>{
  const {display,edges}=lawn(base,plan.shelter)
  const {pathMap,pathArea,paving}=edges
  const {width,height,data}=pathMap.value.image,area=pathArea.value
  function inside(x,z){
    const column=Math.floor(width*(x-area.x)/area.z),row=Math.floor(height*(z-area.y)/area.w)
    return paving.value!==0&&data[2*(row*width+column)+paving.value-1]<128
  }
  for(const [,a,b,c,d] of plan.shelter.steps){
    for(const floor of ['natuursteen','travertijn']){
      display(true,floor)
      assert.equal(inside((a+b)/2,(c+d)/2),true)
      assert.equal(inside(a-.02,(c+d)/2),false)
      assert.equal(inside(a+.008,c+.008),floor==='travertijn')
      assert.equal(inside(b-.008,d-.008),floor==='travertijn')
      display(false,floor)
      assert.equal(inside((a+b)/2,(c+d)/2),false)
    }
  }
})

test('WebXR: lopen, draaien en springen, alleen over vrije vloer',async()=>{
  const {headset}=await import('./walk/xr.mjs')
  const {Group,EventDispatcher,PerspectiveCamera}=await import('three')
  const scene=new Group(),rig=new Group(),camera=new PerspectiveCamera()
  const controller=[new Group(),new Group()],xr=new EventDispatcher()
  scene.add(rig)
  rig.add(camera)
  const button={hidden:true},support={},store={}
  const pen=new Proxy({},{get:(_,k)=>k==='fillStyle'||k==='font'?'':()=>{},set:()=>true})
  const scales=[]
  let requests=0,mode=false,pose
  const env={document:{querySelector:s=>s==='#vr'?button:support,createElement:()=>({getContext:()=>pen})},isSecureContext:true,
    localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>store[k]=v},
    navigator:{xr:{isSessionSupported:async type=>type==='immersive-vr',requestSession:async(type,options)=>{
      requests++
      assert.equal(type,'immersive-vr')
      assert.deepEqual(options.requiredFeatures,['local-floor'])
      // A headset that never answers this may not keep the user waiting.
      return {supportedFrameRates:[72],updateTargetFrameRate:()=>new Promise(()=>{})}
    }}}}
  Object.assign(xr,{setReferenceSpaceType:type=>assert.equal(type,'local-floor'),
    setFramebufferScaleFactor:v=>scales.push(v),setFoveation:v=>assert.ok(v>0&&v<.7),getReferenceSpace:()=>space,getCamera:()=>({cameras:[{viewport:{z:2448,w:2693}}]}),getController:i=>controller[i],
    setSession:async()=>xr.dispatchEvent({type:'sessionstart'})})
  const start={x:4,z:6,yaw:0},space=new EventDispatcher()
  const tick=await headset({renderer:{xr},scene,rig,camera,route:()=>proposed,start:()=>start,moved:p=>pose=p,mode:v=>mode=v,message:assert.fail},env)
  assert.equal(button.hidden,false)
  assert.equal(requests,0)
  await button.onclick()
  assert.equal(requests,1)
  assert.ok(mode)
  // Wherever the user stands in the real room, the walk starts at the chosen place.
  camera.position.set(.4,1.61,-.3)
  camera.rotation.y=.8
  tick(.02)
  const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-6,a+' '+b)
  close(pose.x,4);close(pose.z,6);close(pose.yaw,0);close(rig.position.y,.05)
  // First a dark screen in front of the eyes, that goes away once the picture runs smoothly.
  const curtain=camera.children[0],open=()=>{for(let i=0;i<150;i++)tick(.02,14)}
  assert.ok(curtain.visible)
  const source=[{handedness:'left',gamepad:{axes:[0,0,0,0],buttons:[]}},{handedness:'right',gamepad:{axes:[0,0,0,0],buttons:[]}}]
  controller.forEach((c,i)=>c.dispatchEvent({type:'connected',data:source[i]}))
  // Walking has to wait for it.
  source[0].gamepad.axes[3]=-1
  tick(.02,14)
  close(pose.z,6)
  source[0].gamepad.axes[3]=0
  open()
  assert.equal(curtain.visible,false)
  // Forward follows the eyes.
  source[0].gamepad.axes[3]=-1
  for(let i=0;i<10;i++)tick(.02)
  close(pose.x,4);close(pose.z,5.7)
  source[0].gamepad.axes[3]=0
  // Down on a real chair a pressed stick lifts the eyes to a standing person's, and getting
  // up does not add to that.
  camera.position.y=1.1
  source[0].gamepad.buttons[3]={pressed:true}
  tick(.02)
  source[0].gamepad.buttons[3]={pressed:false}
  close(rig.position.y,.05+.68)
  camera.position.y=1.9
  tick(.02)
  close(rig.position.y,.05)
  // The button that puts the view straight measures the height again and stays in place.
  const spot={...pose}
  camera.position.set(0,1.2,0)
  camera.rotation.y=0
  space.dispatchEvent({type:'reset'})
  tick(.02)
  close(pose.x,spot.x);close(pose.z,spot.z);close(pose.yaw,spot.yaw);close(rig.position.y,.05+.58)
  camera.position.set(.4,1.61,-.3)
  space.dispatchEvent({type:'reset'})
  tick(.02)
  close(pose.x,spot.x);close(pose.z,spot.z);close(rig.position.y,.05)
  // A stick held aside turns once and keeps the head in place.
  source[1].gamepad.axes[2]=1
  for(let i=0;i<5;i++)tick(.02)
  close(pose.yaw,-Math.PI/6);close(pose.x,4);close(pose.z,5.7)
  source[1].gamepad.axes[2]=0
  tick(.02)
  // Walk on for a long time: the fence stops you.
  source[0].gamepad.axes[3]=1
  for(let i=0;i<800;i++)tick(.05)
  assert.ok(proposed.free(...proposed.nearest(pose.x,pose.z))&&pose.z<base.D&&pose.x>base.left)
  source[0].gamepad.axes[3]=0
  // Through the ring to the living room, whose floor is higher than the terrace. The ring
  // used to lie below it.
  const rings=scene.children.filter(o=>o.isMesh&&o.geometry.type==='RingGeometry')
  Object.assign(start,{x:7.35,z:-4.75,yaw:Math.PI})
  xr.dispatchEvent({type:'sessionend'})
  assert.equal(mode,false)
  assert.ok(rings.every(o=>!o.visible))
  assert.ok('tuin33.scherp.2' in store)
  await button.onclick()
  tick(.02)
  assert.ok(curtain.visible)
  open()
  close(pose.x,7.35);close(rig.position.y,.10)
  const hand=controller[0]
  hand.position.set(.4,1.2,-.3)
  hand.rotation.set(-Math.PI/4,.8,0,'YXZ')
  tick(.02)
  assert.ok(rings[0].visible&&rings[0].position.y>.10)
  hand.dispatchEvent({type:'select'})
  close(pose.x,rings[0].position.x);close(pose.z,rings[0].position.z)
  // A picks the next sharpness, once per press, and remembers it.
  source[1].gamepad.buttons[4]={pressed:true}
  tick(.02);tick(.02)
  source[1].gamepad.buttons[4]={pressed:false}
  tick(.02)
  xr.dispatchEvent({type:'sessionend'})
  assert.equal(JSON.parse(store['tuin33.scherp.2']).level,1)
  assert.match(support.textContent,/Scherpte 4 van 5 · 2448 × 2693/)
  await button.onclick()
  tick(.02)
  assert.ok(curtain.visible)
  open()
  // This headset kept drawing all of it, so the next picture is made smaller.
  assert.deepEqual([scales[0],scales.at(-1)],[1.7,1.55])
  // A mistake along the way may not stop the picture, but the next visit should tell.
  const {error}=console
  console.error=()=>{}
  source[0].gamepad=null
  hand.getWorldPosition=()=>{throw Error('stuk')}
  try{tick(.02);tick(.02)}finally{console.error=error}
  xr.dispatchEvent({type:'sessionend'})
  assert.equal(mode,false)
  assert.match(support.textContent,/Fout: stuk/)
})
test('De bril blijft scherp en wordt alleen grover als het echt hapert',async()=>{
  const {governor,steps,stick}=await import('./walk/xr.mjs')
  const run=(g,time,seconds)=>{for(let t=0;t<seconds*1000;t+=time)g.pass(time)}
  // Behind the loading screen it tries, step by step, what this headset can handle.
  const quick=governor()
  run(quick,13.9,1.5)
  assert.deepEqual([quick.at,quick.sure,quick.rate>70],[0,true,true])
  const heavy=governor()
  run(heavy,25,1.35)
  assert.deepEqual([heavy.at,heavy.sure],[1,false])
  run(heavy,18,2)
  assert.deepEqual([heavy.at,heavy.sure],[1,true])
  // After that a short hiccup or a little less speed is no reason for a coarser picture.
  heavy.begin()
  run(heavy,21,30)
  run(heavy,60,.4)
  run(heavy,18,30)
  assert.equal(heavy.at,1)
  run(heavy,40,60)
  assert.equal(heavy.at,steps.length-1)
  heavy.choose(0)
  assert.equal(heavy.at,0)
  // What the user picks stays, also when it is slow. A slide show does not.
  run(heavy,33,60)
  assert.deepEqual([heavy.at,heavy.rate],[0,30])
  run(heavy,100,2.5)
  assert.equal(heavy.at,1)
  assert.deepEqual(stick({gamepad:{axes:[0,0,.05,-.1]}}),[0,0])
  assert.deepEqual(stick({gamepad:{axes:[0,0,0,-1]}}),[0,-1])
  assert.deepEqual(stick(undefined),[0,0])
})
test('De kopie voor de bril houdt vorm, kleur en licht en laat bewegende delen met rust',async()=>{
  const {lighter,levels}=await import('./walk/lighter.mjs')
  const {Group,Mesh,Scene,MeshStandardMaterial,TorusGeometry,Box3}=await import('three')
  const scene=new Scene(),door=new Group(),red=new MeshStandardMaterial({color:0xff0000}),blue=new MeshStandardMaterial({color:0x0000ff})
  const ring=new Mesh(new TorusGeometry(1,.3,60,120),red),box=new Mesh(new BoxGeometry(1,1,1),blue)
  // Both within one cell.
  ring.position.set(2,0,2)
  box.position.set(3,0,2)
  box.scale.x=-1
  ring.receiveShadow=box.receiveShadow=true
  door.add(new Mesh(new BoxGeometry(1,2,.1),red))
  const vine=new Mesh(new BoxGeometry(1,1,1),blue)
  vine.userData.vine=true
  scene.add(ring,box,door,vine)
  const twin=lighter(scene,{moving:[door]})
  await twin.build()
  twin.show(true)
  assert.deepEqual([ring,box,door.children[0],vine].map(o=>!!o.layers.mask),[false,false,true,true])
  assert.equal(twin.group.children.length,1)
  const [mesh]=twin.group.children,size=mesh.geometry.boundingSphere.radius
  assert.ok(mesh.material.vertexColors&&size>1.3&&size<2.5)
  twin.near(2,0,2)
  const all=mesh.geometry.index.count
  assert.ok(all<ring.geometry.index.count+36)
  twin.near(0,0,60)
  assert.ok(mesh.geometry.index.count<all/2)
  // Plainer, but still in place: every point it uses lies on the ring or the box.
  const {position,color,normal}=mesh.geometry.attributes,used=new Box3(),v=new Vector3()
  for(const i of mesh.geometry.index.array)used.expandByPoint(v.fromBufferAttribute(position,i))
  assert.ok(used.min.x>=.6999&&used.max.x<=3.5001&&used.min.x<.7+levels.at(-1)[1]&&used.max.y>1.3-levels.at(-1)[1])
  const colours=new Set(Array.from({length:color.count},(_,i)=>[0,1,2].map(k=>color.array[3*i+k]).join()))
  assert.deepEqual([...colours].sort(),['0,0,1','1,0,0'])
  // The mirrored box still faces outward.
  const a=new Vector3(),b=new Vector3(),c=new Vector3(),index=mesh.geometry.index.array
  for(let i=0;i<index.length;i+=3){
    a.fromBufferAttribute(position,index[i]);b.fromBufferAttribute(position,index[i+1]);c.fromBufferAttribute(position,index[i+2])
    if(color.getZ(index[i])!==1)continue
    assert.ok(b.sub(a).cross(c.sub(a)).dot(v.fromBufferAttribute(normal,index[i]))>0)
  }
  twin.show(false)
  assert.ok([ring,box].every(o=>o.layers.mask===1)&&!twin.group.parent)
})

test('De vooraf berekende vormen voor de bril kloppen en worden gebruikt',async()=>{
  const {levels,lighter,recipes,title}=await import('./walk/lighter.mjs')
  const {gunzipSync}=await import('node:zlib')
  const {Mesh,MeshStandardMaterial,Scene,TorusGeometry}=await import('three')
  const found=await recipes(new Uint8Array(gunzipSync(readFileSync('walk/bril.bin.gz'))))
  assert.ok(found.size>20)
  for(const [name,steps] of found){
    const points=+name.split(',')[0]
    assert.equal(steps.length,levels.length)
    steps.forEach((list,i)=>{
      assert.ok(list.length%3===0&&(!i||list.length<=steps[i-1].length)&&list.every(k=>k<points),name)
    })
  }
  const scene=new Scene(),ring=new Mesh(new TorusGeometry(1,.3,60,120),new MeshStandardMaterial())
  scene.add(ring)
  const list=Uint32Array.from(ring.geometry.index.array.slice(0,3000))
  const twin=lighter(scene,{prepared:async()=>new Map([[title(ring.geometry),levels.map(()=>list)]])})
  await twin.build()
  assert.equal(twin.fresh.size,0)
  assert.equal(twin.stale,false)
  assert.equal(twin.group.children.reduce((n,o)=>n+o.geometry.index.count,0),3000)
  // What the calendar colours keeps its own material. Other changes ask for a new copy.
  ring.material.color.set('red')
  assert.ok(twin.stale)
  ring.material.userData.varies=true
  await twin.build()
  ring.material.color.set('blue')
  assert.equal(twin.stale,false)
  ring.visible=false
  assert.ok(twin.stale)
})

test('Takken in de verte worden eenvoudiger maar houden hun dikte',async()=>{
  const {slim}=await import('./walk/plants.mjs')
  const {BufferGeometry,Float32BufferAttribute}=await import('three')
  const {MeshoptSimplifier}=await import('meshoptimizer/simplifier')
  await MeshoptSimplifier.ready
  // A straight cane of one metre, with every point in its heart and the bark in `ring`.
  const position=[],ring=[],far=[]
  for(let k=0;k<=20;k++)for(let s=0;s<6;s++){
    position.push(0,k/20,0)
    ring.push(.02*Math.cos(s*Math.PI/3),0,.02*Math.sin(s*Math.PI/3),0)
    const p=6*k+s,q=6*k+(s+1)%6
    if(k<20)far.push(p,q,p+6,q,q+6,p+6)
  }
  const geometry=new BufferGeometry().setAttribute('position',new Float32BufferAttribute(position,3)).setAttribute('ring',new Float32BufferAttribute(ring,4))
  const {array}=slim({geometry,far:{array:Uint32Array.from(far)}},.0018)
  assert.ok(array.length>=36&&array.length<far.length/4)
  const wide=axis=>Math.max(...Array.from(array,i=>ring[4*i+axis]))-Math.min(...Array.from(array,i=>ring[4*i+axis]))
  assert.ok(wide(0)>.035&&wide(2)>.03)
  const high=Array.from(array,i=>position[3*i+1])
  assert.ok(Math.min(...high)<.002&&Math.max(...high)>.998)
})

test('In de bril knipperen dunne vormen niet: het gaas wordt een strook',async()=>{
  const {calm,lighter}=await import('./walk/lighter.mjs')
  const {BufferGeometry,Float32BufferAttribute,Mesh,MeshStandardMaterial,Scene}=await import('three')
  const steel=new MeshStandardMaterial(),named=(name,o)=>Object.assign(o,{name})
  // Two wires of 30 points, one upright and one along the garden.
  const points=[[.006,1.9,.006],[.008,.008,8.4]].flatMap(size=>Array.from({length:30},(_,i)=>size.map((v,k)=>v*(i>>k&1))).flat())
  const wire=named('Gaas_Staal001',new Mesh(new BufferGeometry().setAttribute('position',new Float32BufferAttribute(points,3)),steel))
  const posts=named('Gaas_Staal',new Mesh(new BoxGeometry(.05,2,.05,1,1,1),steel))
  const slots=named('Terras_Kit',new Mesh(new BoxGeometry(.01,.04,.01),new MeshStandardMaterial()))
  const scene=new Scene(),root=new Group()
  scene.add(root)
  root.add(wire,posts,slots)
  calm(root)
  const strip=root.children.find(o=>o.name==='Gaas_Draad')
  assert.ok(strip.material.transparent)
  assert.equal(wire.userData.until,0)
  assert.equal(posts.userData.until,undefined)
  const {edge}=strip.geometry.attributes
  assert.ok(Math.abs(edge.getY(0)-.003)<1e-6&&Math.abs(edge.getY(edge.count-1)-.004)<1e-6)
  const twin=lighter(scene)
  await twin.build()
  const count=()=>twin.group.children.reduce((n,o)=>n+o.geometry.index.count,0)
  twin.near(0,1,0)
  assert.equal(count(),72)
  twin.near(0,1,10)
  assert.equal(count(),36)
})

test('Druif en blauwe regen groeien per jaar en eindigen als volgroeide plant',()=>{
  const L=layout(base,{}),plan=design(L,0,true,true),layer=designLayer(new Group())
  layer.rebuild(plan,'druif')
  const cover={}
  for(const [species,summer] of [['druif','2027-08-20'],['blauweregen','2027-08-20'],['druif','2027-08-20']]){
    const leaves=layer.plant(species).geometry,full=leaves.index.array.slice()
    const wood=layer.root.children.find(o=>o.userData.species===species).geometry
    const points=wood.attributes.position.array.slice()
    const at=year=>{
      const {leaves:n,canes}=stage(summer,species),size=reach(year,summer,species)
      layer.grow(size)
      layer.display(true,true,n*density(size,species),false,false,0,0,{},{},canes)
      // Only the chosen climber is visible.
      assert.ok(layer.root.children.every(o=>!o.userData.vine||!o.visible||o.userData.species===species))
      return [leaves.drawRange.count,layer.cover()]
    }
    const years=[1,2,3,4,5,6,7].map(at)
    for(const [i,[count,share]] of years.slice(1).entries())
      assert.ok(count>=years[i][0]&&share>=years[i][1],species+' jaar '+(i+2))
    assert.ok(years[0][0]>0&&years[0][1]<.03)
    assert.ok(Math.abs(years[6][1]-stage(summer,species).leaves)<.02)
    cover[species]=years.map(y=>y[1])
    assert.deepEqual(leaves.index.array,full)
    assert.ok(points.every((v,i)=>Math.abs(v-wood.attributes.position.array[i])<1e-6))
    // Growth never goes back, not even in winter.
    let last=0
    for(let year=1;year<=7;year++)for(let n=1;n<=365;n++){
      const size=reach(year,dateOf(2027,n),species)
      assert.ok(size>=last)
      last=size
    }
  }
  // The wisteria roots first and fills the roof later than the grape.
  const year=(species,share)=>cover[species].findIndex(c=>c>share)+1
  assert.ok(year('blauweregen',.3)>year('druif',.3))
})
test('Het groeitempo volgt de meters per jaar',()=>{
  const p=design(layout(base,{}),0,true,true).pergola,[x,z]=p.posts[0]
  const stem=(y,species)=>onset(p,[x+.13,z,y],species)
  // A shoot of 1.8 m on top of the 20 cm that is planted fills the first season.
  assert.ok(Math.abs(stem(1.1,'druif')-.5)<.01)
  assert.ok(Math.abs(stem(2,'druif')-1)<.01)
  assert.ok(Math.abs(stem(1.3,'blauweregen')-1)<.01)
  assert.ok(Math.abs(stem(2.3,'blauweregen')-2)<.01)
  // Measured peaks were about 4 cm per day.
  let peak=0
  for(let n=2;n<=365;n++)peak=Math.max(peak,reach(1,dateOf(2027,n))-reach(1,dateOf(2027,n-1)))
  assert.ok(peak*270>3&&peak*270<4.2)
  assert.equal(harvest(5,'blauweregen'),0)
  assert.ok(harvest(5.1,'blauweregen')>0)
})
test('Het hemellicht onder de blauwe regen volgt de lichtstudie',()=>{
  const study=JSON.parse(readFileSync('model/light/room.json'))
  for(const {id,date} of JSON.parse(readFileSync('model/light/seasons.json'))){
    const {pergola,beide,volBeide}=study[id].blauweregen
    const at=(phase,cover)=>skylight(phase,stage('2026-'+date,'blauweregen',cover),'blauweregen')*100
    assert.ok(Math.abs(at(1,'verwacht')-pergola.sky)<=1,id)
    assert.ok(Math.abs(at(2,'verwacht')-beide.sky)<=1,id)
    assert.ok(Math.abs(at(2,'vol')-volBeide.sky)<=1,id+' vol')
  }
})
