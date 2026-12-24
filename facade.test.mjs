import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {BoxGeometry,BufferAttribute,Group,Mesh,MeshStandardMaterial} from 'three'
import {layout} from './measurements.mjs'
import {facade} from './walk/brickwork.mjs'
import {beyond} from './walk/frontage.mjs'
import {boxPoints,eachBox,keepBoxes} from './walk/fence.mjs'
import {edgePath} from './walk/paths.mjs'

const base=JSON.parse(readFileSync('layout.json'))
test('Het metselwerk sluit aan op deur, pui en dakrand, ook met eigen maten',()=>{
  for(const changes of [{},{garage:.9,height:2.3,roof:3.4,fixed:1.5}]){
    const L=layout(base,changes),parts=facade(L)
    parts.forEach(([a,b,low,high],i)=>{
      assert.ok(b>a&&high>low)
      assert.equal(a,i?parts[i-1][1]:0)
    })
    assert.equal(parts.at(-1)[1],L.W+beyond)
    const area=parts.reduce((sum,[a,b,low,high])=>sum+(b-a)*(high-low),0)
    const open=(L.greyEnd-L.grey+L.end-L.glass)*L.doorTop
    assert.ok(Math.abs(area-((L.W+beyond)*(L.H-.065)-open))<1e-9)
  }
})
// Boxes with as many points as those of the model.
function bricks(list){
  const position=[],normal=[],uv=[],index=[]
  for(const [x,x1,z,z1] of list){
    const g=new BoxGeometry(x1-x,.017,z1-z).translate((x+x1)/2,.0385,(z+z1)/2),first=position.length/3
    for(let i=0;i<boxPoints;i++){
      const k=i%24
      for(const [out,from,n] of [[position,g.attributes.position,3],[normal,g.attributes.normal,3],[uv,g.attributes.uv,2]])out.push(...from.array.slice(k*n,k*n+n))
    }
    index.push(...Array.from(g.index.array,i=>i+first))
  }
  const g=new BoxGeometry()
  for(const [name,array,n] of [['position',position,3],['normal',normal,3],['uv',uv,2]])g.setAttribute(name,new BufferAttribute(new Float32Array(array),n))
  return g.setIndex(index)
}
test('Langs beide kanten van het pad ligt een rij in de lengte, de andere klinkers wijken daarvoor',()=>{
  const L=layout(base,{}),z=L.tz1+.1,root=new Group()
  const mesh=new Mesh(bricks([[L.px,L.px+.2,z,z+.062],[L.px+.5,L.px+.7,z,z+.062],[L.px1-.05,L.px1,z,z+.062]]),new MeshStandardMaterial())
  mesh.name='Pad_Klinker0'
  root.add(mesh)
  edgePath(root,L)
  const left=[]
  eachBox(mesh,b=>left.push(b))
  assert.ok(left[0].min[0]>=L.px+.066&&Math.abs(left[1].min[0]-L.px-.5)<1e-5)
  assert.equal(mesh.geometry.index.count,2*36)
  const edge=root.children.find(o=>o.name==='Pad_Klinkerrand')
  eachBox(edge,({min,max})=>{
    assert.ok(max[2]-min[2]>max[0]-min[0])
    assert.ok(min[0]>=L.px&&max[0]<=L.px1&&min[2]>=L.tz1&&max[2]<=L.D-.05)
  })
  keepBoxes(mesh,()=>false)
  assert.equal(mesh.geometry.index.count,0)
})
