import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,Mesh} from 'three'
import {contacts,gardenContacts} from './walk/contact.mjs'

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
    assert.ok(values[layer]>100)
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
