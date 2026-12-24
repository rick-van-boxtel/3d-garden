import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import {fixed,split,splitAll} from './walk/split.mjs'
import {edgeDistance} from './walk/leaf-maps.mjs'
import {breeze} from './walk/breeze.mjs'

const large=()=>new T.Mesh(new T.PlaneGeometry(20,8,120,60),new T.MeshBasicMaterial())
const triangles=index=>Array.from({length:index.length/3},(_,i)=>index.slice(3*i,3*i+3).join())
test('Een groot model in blokken tekent precies dezelfde driehoeken',()=>{
  const mesh=large(),before=triangles(Array.from(mesh.geometry.index.array)),parts=split(mesh)
  assert.ok(parts.length>2)
  const after=parts.flatMap(o=>triangles(Array.from(o.geometry.index.array)))
  assert.deepEqual(after.sort(),before.sort())
  // The model itself is no longer drawn, its blocks follow when it is hidden.
  assert.equal(mesh.layers.mask,0)
  const v=new T.Vector3()
  for(const {geometry:g,parent} of parts){
    assert.equal(parent,mesh)
    assert.equal(g.attributes.position,mesh.geometry.attributes.position)
    for(const i of g.index.array)assert.ok(g.boundingSphere.distanceToPoint(v.fromBufferAttribute(g.attributes.position,i))<1e-5)
  }
})
test('Trossen en bloemen, die per seizoen deels zichtbaar zijn, blijven heel',()=>{
  const fruit=large(),vine=large(),wall=large()
  fruit.geometry.setDrawRange(0,30)
  vine.userData.vine=true
  assert.deepEqual([fruit,vine,wall].map(fixed),[false,false,true])
  splitAll([new T.Group().add(fruit,vine,wall)])
  assert.deepEqual([fruit,vine,wall].map(o=>o.children.length>0),[false,false,true])
})
test('De snelle afstand tot de bladrand is gelijk aan die langs alle randen',()=>{
  const outline=Array.from({length:60},(_,i)=>{
    const a=-i*Math.PI/30,r=i%2?1:.7
    return [1+r*Math.cos(a),r*Math.sin(a)]
  }),box=[-.2,-1.2,2.4],n=48,fast=edgeDistance(outline,box,n)
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const u=box[0]+box[2]*(i+.5)/n,v=box[1]+box[2]*(j+.5)/n
    let best=1e9,inside=false
    outline.forEach(([a,b],k)=>{
      const [c,d]=outline[(k||outline.length)-1],ex=c-a,ey=d-b,t=Math.max(0,Math.min(1,((u-a)*ex+(v-b)*ey)/(ex*ex+ey*ey)))
      best=Math.min(best,Math.hypot(u-a-ex*t,v-b-ey*t))
      if((b>v)!==(d>v)&&u<ex*(v-b)/ey+a)inside=!inside
    })
    assert.ok(Math.abs(fast[j*n+i]-(inside?best:-best))<1e-6)
  }
})
test('Een telefoon die de wind duidelijk niet bijhoudt, krijgt snel verlichting',()=>{
  const air=breeze(2)
  for(let i=1;i<=7;i++)air.drew(i*120,true)
  assert.equal(air.level,1)
})
