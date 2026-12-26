import {test} from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import base from './layout.json' with {type:'json'}
import {layout} from './measurements.mjs'
import {boxPoints,eachBox,panelBoards,realPanels,weatheredFence} from './walk/fence.mjs'
import {closeTerrace,setBack,threshold} from './walk/frontage.mjs'
import {recess} from './walk/house-plan.mjs'
import {hoseReel,pipePlaces,pipes,tap} from './walk/water.mjs'
import {bins,drawBins} from './walk/bins.mjs'
import {vegetablePlot} from './vegetable-plan.mjs'
import {kit} from './walk/cloth.mjs'

// Boxes [x, x1, y, y1, z, z1] with as many points as those of the model.
function boxes(name,list){
  const position=[],index=[]
  for(const [x,x1,y,y1,z,z1] of list){
    const g=new T.BoxGeometry(x1-x,y1-y,z1-z).translate((x+x1)/2,(y+y1)/2,(z+z1)/2),first=position.length/3
    for(let i=0;i<boxPoints;i++)position.push(...g.attributes.position.array.slice(i%24*3,i%24*3+3))
    index.push(...Array.from(g.index.array,i=>i+first))
  }
  const g=new T.BufferGeometry().setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  const mesh=new T.Mesh(g,new T.MeshStandardMaterial())
  mesh.name=name
  return mesh
}
test('Rechts van de poort staan vakken van 12, 10 en 10 planken tussen de palen',()=>{
  const at=[-.23,1.965,3.465,5.855,7.855,9.515],root=new T.Group(),wood=[]
  for(const [i,n] of [[2,12],[3,10],[4,8]]){
    const a=at[i]+.1,pitch=(at[i+1]-a-.145)/(n-1)
    wood.push([a,at[i+1],.29,.37,8.425,8.455])
    for(let k=0;k<n;k++)wood.push([a+k*pitch,a+k*pitch+.145,.15,1.9,8.406,8.425])
    for(let k=0;k<n-1;k++)wood.push([a+(k+.5)*pitch,a+(k+.5)*pitch+.145,.15,1.9,8.455,8.474])
  }
  root.add(boxes('Achter_Paal',at.map(x=>[x,x+.1,0,1.97,8.39,8.49])),boxes('Achter_Hout0',wood))
  assert.ok(realPanels(root))
  const posts=[],front=[],back=[],rails=[]
  eachBox(root.children[0],b=>posts.push(b))
  eachBox(root.children[1],b=>(b.max[0]-b.min[0]>.5?rails:b.max[2]<8.44?front:back).push(b))
  assert.ok(posts.every((p,i)=>[3,4].includes(i)||Math.abs(p.min[0]-at[i])<1e-5))
  panelBoards.forEach((n,i)=>{
    const a=posts[i+2].max[0],b=posts[i+3].min[0],inside=list=>list.filter(o=>o.min[0]>a-1e-4&&o.max[0]<b+1e-4)
    assert.equal(inside(front).length,n)
    assert.equal(inside(back).length,n-1)
    assert.equal(inside(rails).length,1)
  })
  assert.equal(front.length,32)
})
test('De kozijnen liggen dieper en de tegels lopen door tot de gevel',()=>{
  const L=layout(base,{}),root=new T.Group(),door=new T.Group()
  root.add(boxes('Gevel_Kader',[[L.glass,L.glass+.06,.055,L.doorTop,-.134,-.024],[L.pipe-.04,L.pipe+.04,.02,3,.02,.1]]),
    boxes('Terras_Keramiek0',[[5,5.6,.02,.05,.08,.68],[5,5.6,.02,.05,L.tz1-.6,L.tz1]]),door)
  setBack(root,L,door)
  closeTerrace(root,L)
  const found=[]
  for(const o of root.children.slice(0,2))eachBox(o,b=>found.push(b))
  const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-5,`${a} ${b}`)
  near(found[0].max[2],-.024-recess);near(found[1].max[2],.1);near(door.position.z,-recess)
  near(found[2].min[2],.003);near(found[3].max[2],L.tz1)
})
test('Regenpijp, kraan, haspel en containers blijven binnen hun ruimte, ook met eigen maten',()=>{
  for(const values of [{},{width:10.4,height:2.3,roof:3.4,fixed:1.5}]){
    const L=layout(base,values),root=new T.Group()
    pipes(root,L);tap(root,L);hoseReel(root,L)
    const size=new T.Box3().setFromObject(root)
    assert.ok(size.max.x<L.X-.049&&size.max.y<L.H-.07&&size.max.z<.8)
    assert.ok(pipePlaces(L)[1]>L.end+.6)
    for(const o of root.children)assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
    const tools=kit(),{containers}=vegetablePlot(L)
    drawBins(tools,containers)
    const all=new T.Box3()
    for(const {geometry} of tools.finish()){geometry.computeBoundingBox();all.union(geometry.boundingBox)}
    assert.ok(all.max.z<L.D-.03&&all.max.y<1.2&&all.min.y>.03)
    containers.slice(1).forEach((c,i)=>assert.ok(containers[i].x-c.x>(bins[i].w+bins[i+1].w)/2))
  }
})
test('Onder de kozijnen is het zwart, ook waar het model een witte onderregel had',()=>{
  for(const values of [{},{fixed:1.5,height:2.3}]){
    const L=layout(base,values),root=new T.Group(),door=new T.Group()
    const frame=boxes('Gevel_Kader',[[L.glass,L.glass+.06,.055,L.doorTop,-.134,-.024],[L.glass+.06,L.end-.06,.055,.114,-.134,-.024]])
    frame.material.name='Kader'
    door.position.set(L.middle,0,-.036)
    root.add(frame,door)
    setBack(root,L,door)
    threshold(root,L,door)
    root.updateMatrixWorld(true)
    let white=0
    root.traverse(o=>{
      if(!o.isMesh)return
      assert.ok(o.geometry.attributes.position.array.every(Number.isFinite))
      if(o.material.name!=='Kader')return
      white++
      const {index,attributes:{position}}=o.geometry
      for(let i=0;i<index.count;i++){
        const v=new T.Vector3().fromBufferAttribute(position,index.getX(i)).applyMatrix4(o.matrixWorld)
        assert.ok(v.y>(o.parent===door?.11:.117)&&v.z<.03)
      }
    })
    assert.ok(white>=3)
  }
})

test('Schuttingplanken houden hun eigen uitsnede zonder sprong in de nerf',()=>{
  for(const height of [1.65,1.9,2.4]){
    const root=new T.Group()
    const fence=boxes('Achter_Hout0',Array.from({length:12},(_,i)=>{
      const x=-.22+i*.187
      return [x,x+.145,.15,height,8.4,8.42]
    }))
    root.add(fence,boxes('Achter_Paal',[[0,.1,0,height,8.39,8.49]]),
      boxes('Buren_Paal',[[9,9.1,0,height,0,.1]]))
    for(const {geometry:g} of root.children){
      const size=g.attributes.position.count
      g.setAttribute('uv',new T.BufferAttribute(new Float32Array(size*2),2))
      g.setAttribute('normal',new T.BufferAttribute(new Float32Array(size*3),3))
    }
    const map=new T.Texture()
    weatheredFence(root,{planken:map,'planken-nerf':map,beton:map,korrel:map})
    const {uv}=fence.geometry.attributes,starts=new Set()
    let last
    eachBox(fence,({first})=>{
      const column=Math.floor(10*uv.getX(first))
      assert.notEqual(column,last)
      last=column
      starts.add(uv.getY(first))
      for(let i=first;i<first+boxPoints;i++){
        assert.ok(uv.getX(i)>0&&uv.getX(i)<1&&uv.getY(i)>0&&uv.getY(i)<1)
        assert.equal(Math.floor(10*uv.getX(i)),column)
      }
    })
    if(height<2)assert.equal(starts.size,12)
  }
})
