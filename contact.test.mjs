import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,Mesh} from 'three'
import {contacts,gardenContacts,gardenDirections,roomDirection} from './walk/contact.mjs'

const size=[200,100],bounds=[0,2,-1,1]
const at=(x,z)=>Math.floor(x*100)+200*Math.floor((z+1)*50)
function post(x,bottom=.05){
  const mesh=new Mesh(new BoxGeometry(.1,.5,.1))
  mesh.position.set(x,bottom+.25,0)
  mesh.updateMatrixWorld()
  return mesh
}

test('Contact volgt de voet in wereldcoördinaten en verdwijnt waar hij eerst stond',()=>{
  const leg=post(.5)
  const read=()=>contacts([leg],size,bounds,.072)
  const first=read()
  assert.ok(first[at(.55,0)]>first[at(.58,0)])
  assert.ok(first[at(.58,0)]>first[at(.63,0)])
  assert.equal(first[at(.7,0)],0)
  assert.deepEqual(contacts([leg,leg],size,bounds,.072),first)
  leg.position.x+=1
  leg.updateMatrixWorld()
  leg.geometry=leg.geometry.toNonIndexed()
  const next=read()
  assert.equal(next[at(.55,0)],0)
  assert.equal(next[at(1.55,0)],first[at(.55,0)])
})

test('Geen afdruk van zwevende delen, vloeren of objecten voorbij de kaartrand',()=>{
  const tile=new Mesh(new BoxGeometry(1,.04,1).translate(.6,.03,0))
  const mask=contacts([post(1,.12),tile,post(-.3)],size,bounds,.072)
  assert.ok(mask.every(v=>v===0))
})

test('Nu, Pergola en Compleet houden aparte contactschaduwen en sparen de daglichtgegevens',()=>{
  const soil=[0,1].map(()=>new Uint8Array(4*size[0]*size[1]).fill(117))
  gardenContacts(soil,size,bounds,{fixed:[post(.3)],pergola:[post(.9)],shelter:[post(1.5)]})
  for(const [x,layer] of [[.35,0],[.95,1],[1.55,2]]){
    const i=at(x,0)*4
    const values=[soil[0][i+3],soil[1][i+2],soil[1][i+3]]
    assert.ok(values[layer]>60 && values[layer]<120)
    assert.equal(values.filter(Boolean).length,1)
  }
  for(const [index,count] of [[0,3],[1,2]]){
    assert.ok(soil[index].every((v,i)=>i%4>=count||v===117))
  }
})

test('Een zitting schermt meer omgevingslicht af dan een hoger blad en laat de randen geleidelijk vrij',()=>{
  const slab=height=>new Mesh(new BoxGeometry(.6,.05,.6).translate(1,height,0))
  const profile=objects=>contacts(objects,size,bounds,.072,true)
  const seat=profile([slab(.45)]),top=profile([slab(.8)])
  const centre=at(1,0)
  assert.ok(seat[centre]>top[centre]&&top[centre]>0)
  assert.ok(seat[centre]>seat[at(1.3,0)]&&seat[at(1.3,0)]>seat[at(1.5,0)])
  assert.equal(seat[at(1.8,0)],0)
  assert.deepEqual(profile([slab(.45),slab(.8)]),seat)
  assert.ok(profile([slab(2.4)]).every(x=>x===0))
})

test('Bij een andere lichtzijde keert de schaduw om, het voetpunt blijft liggen',()=>{
  const leg=post(1)
  const map=side=>contacts([leg],size,bounds,.072,false,()=>[side,0])
  const a=map(1),b=map(-1)
  // Equidistant from the two edges, using texel centres.
  const left=at(.92,0),right=at(1.07,0)
  assert.ok(a[right]>a[left]+25)
  assert.equal(a[right],b[left])
  assert.equal(a[left],b[right])
  assert.ok(a[at(1.05,0)]>a[right]&&b[at(1.05,0)]>b[right])
  assert.equal(a[at(1.20,0)],0)
})

test('De pui, de keukenzijde en de open kanten van het afdak geven elk hun eigen richting',()=>{
  const L={glass:4.81,end:8.515,left:-.23,X:9.565,D:8.44,gz:3.19}
  const inside=roomDirection(L)
  assert.ok(inside(6.6,-3)[1]<-.7)
  assert.ok(inside(5,-9)[1]>.7)
  const outside=gardenDirections(L,{pergola:{x:4,width:5},shelter:{x:6,z:5,width:3,depth:3}})
  assert.ok(outside.pergola(6.5,1.4)[1]<0)
  const [x,z]=outside.shelter(7.5,6.5)
  assert.ok(x>0&&z>0)
  const left=outside.shelter(6.1,7.8),front=outside.shelter(8.8,5.1)
  assert.ok(left[0]>left[1]&&front[1]>front[0])
})

test('Zacht licht verschuift de schaduw onder een blad van de opening af',()=>{
  const slab=new Mesh(new BoxGeometry(.6,.05,.6).translate(1,.5,0))
  const depth=contacts([slab],size,bounds,.072,true,()=>[0,-.8])
  assert.ok(depth[at(1,-.31)]>depth[at(1,.29)]+15)
  assert.equal(depth[at(1,.8)],0)
})
