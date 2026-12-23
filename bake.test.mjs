import {test} from 'node:test'
import assert from 'node:assert/strict'
import {BoxGeometry,PlaneGeometry,ShaderChunk,Vector3} from 'three'
import {directions,subdivide} from './walk/bake.mjs'
import {soften} from './walk/softness.mjs'

const triangles=g=>{
  const {index,attributes:{position:p}}=g,out=[]
  for(let i=0;i<index.count;i+=3)out.push([0,1,2].map(k=>new Vector3().fromBufferAttribute(p,index.getX(i+k))))
  return out
}
const area=([a,b,c])=>b.clone().sub(a).cross(c.clone().sub(a)).length()/2

test('Fijner verdelen houdt vorm, oppervlak en kleur gelijk en laat geen open naden',()=>{
  const g=new BoxGeometry(2,.8,1.3),fine=subdivide(g,.25)
  const sum=list=>list.reduce((n,t)=>n+area(t),0),parts=triangles(fine)
  assert.ok(Math.abs(sum(triangles(g))-sum(parts))<1e-6)
  for(const t of parts)for(let i=0;i<3;i++)assert.ok(t[i].distanceTo(t[(i+1)%3])<=.25+1e-6)
  // On a closed box every edge belongs to exactly two triangles.
  const edges=new Map(),name=v=>v.toArray().map(x=>Math.round(x*1e4)).join()
  for(const t of parts)for(let i=0;i<3;i++){
    const key=[name(t[i]),name(t[(i+1)%3])].sort().join('|')
    edges.set(key,(edges.get(key)??0)+1)
  }
  assert.ok([...edges.values()].every(n=>n===2))
  const {uv,position,normal}=subdivide(new PlaneGeometry(1,1),.2).attributes
  for(let i=0;i<uv.count;i++){
    assert.ok(Math.abs(uv.getX(i)-position.getX(i)-.5)<1e-6)
    assert.equal(normal.getZ(i),1)
  }
})
test('Dunne delen en overgeslagen vlakken blijven zoals ze zijn',()=>{
  const wire=new BoxGeometry(2,.01,.01),floor=new PlaneGeometry(4,4)
  assert.equal(subdivide(wire,.2,.02),wire)
  assert.equal(subdivide(floor,.2,0,()=>true),floor)
})
test('De richtingen zijn gelijk verdeeld over hemel en kamer',()=>{
  const sky=directions(96,true),room=directions(64)
  assert.ok(sky.every(d=>d.y>0&&Math.abs(d.length()-1)<1e-9))
  const mean=list=>list.reduce((v,d)=>v.add(d),new Vector3()).divideScalar(list.length)
  assert.ok(mean(room).length()<.03)
  assert.ok(Math.abs(mean(sky).y-.5)<.01&&Math.hypot(mean(sky).x,mean(sky).z)<.03)
})
test('De zachte zonschaduw past nog in de schaduwcode van three.js',()=>{
  soften()
  assert.match(ShaderChunk.shadowmap_pars_fragment,/fineSpiral/)
  assert.equal(ShaderChunk.shadowmap_pars_fragment.split('float getShadow(').length,2)
  assert.match(ShaderChunk.lights_fragment_begin,/SUN_REACHES\(directLight\) && directLight\.visible/)
})
