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
test('De extra graslaag wijkt voor tegels en is uitgeschakeld in VR',()=>{
  const grass=lawn(base,plan.shelter),fixed=grass.tiles.filter(o=>!o.hidden),removed=grass.tiles.filter(o=>o.hidden)
  assert.ok(removed.length&&fixed.length)
  for(const {mesh} of fixed){
    const p=mesh.geometry.attributes.place
    for(let i=0;i<p.count;i++)for(const [a,b,c,d] of plan.shelter.cutouts){
      const x=p.getX(i),z=p.getY(i)
      assert.ok(x<=a||x>=b||z<=c||z>=d)
    }
  }
  const shown=()=>[fixed,removed].map(list=>list.every(o=>o.mesh.visible)?1:list.some(o=>o.mesh.visible)?.5:0)
  grass.display(true,false)
  assert.deepEqual(shown(),[1,0])
  grass.display(false,false)
  assert.deepEqual(shown(),[1,1])
  grass.display(true,true)
  assert.deepEqual(shown(),[0,0])
  // Close by every tuft is there, far away about a third.
  const count=()=>grass.tiles.reduce((n,o)=>n+o.mesh.geometry.instanceCount,0),all=grass.tiles.reduce((n,o)=>n+o.n,0)
  grass.near(base.gx+1,1.6,base.gz+1)
  assert.ok(fixed.some(o=>o.mesh.geometry.instanceCount===o.n))
  grass.near(base.gx,1.6,base.gz-20)
  assert.ok(count()<all*.4)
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
