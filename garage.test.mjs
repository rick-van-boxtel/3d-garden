import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import base from './layout.json' with {type:'json'}
import {layout,transforms} from './measurements.mjs'
import {garageDoor} from './walk/garage.mjs'
import {burning,cube,lantern,wallCube} from './walk/lantern.mjs'

// One small triangle per part, at the place of the part in garden.glb.
function model(){
  const root=new T.Group(),part=(name,material,...at)=>{
    const g=new T.BufferGeometry(),p=at.flatMap(([x,y,z])=>[x,y,z,x+.01,y,z,x,y+.01,z])
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setIndex(p.slice(p.length/3*2).map((_,i)=>i))
    const m=new T.MeshStandardMaterial()
    m.name=material
    const mesh=new T.Mesh(g,m)
    mesh.name=name
    root.add(mesh)
  }
  part('Gevel_Deur','Deur',[2.2,1,-.03])
  part('Gevel_Kit.001','Kit',[2.4,.69,.06])
  // The round stop on the leaf, and the handle of the sliding door.
  part('Gevel_Metaal.001','Metaal',[2.39,.69,0],[6.66,1.1,0])
  part('Gevel_Kader','Kader',[5,1,0])
  // The lamp with the slats, and the lamp on the other side of the terrace.
  part('Gevel_Staal','Staal',[3.38,2,.05],[8.9,2,.05])
  part('Gevel_Staal.003','Staal',[8.84,1.96,.05],[8.96,2.08,.05])
  part('Gevel_Licht','Licht',[3.4,2,.05])
  return root
}
test('De garagedeur vervangt de oude deur met de ronde stop en volgt de maten',()=>{
  for(const values of [{},{garage:1.2,height:2.3}]){
    const L=layout(base,values),root=model()
    garageDoor(root,L,transforms(base,L).Gevel)
    const names=root.children.map(o=>o.name)
    assert.ok(!names.includes('Gevel_Deur')&&!names.includes('Gevel_Kit.001'))
    assert.equal(root.getObjectByName('Gevel_Metaal.001').geometry.index.count,3)
    const size=name=>new T.Box3().setFromObject(root.getObjectByName(name))
    const frame=size('Garagedeur_Kozijn'),steel=size('Garagedeur_Beslag')
    assert.ok(Math.abs(frame.min.x-L.grey)<1e-3&&Math.abs(frame.max.x-L.greyEnd)<1e-3&&Math.abs(frame.max.y-L.doorTop)<.01)
    // The stop hangs on the wall next to the frame, not on the door.
    assert.ok(steel.min.x<L.grey-.3&&steel.min.x>0&&steel.max.z<.15)
    for(const o of root.children)for(const v of o.geometry.attributes.position.array)assert.ok(Number.isFinite(v))
  }
})
test('De lantaarn vervangt de oude lamp en hangt tussen garagedeur en regenpijp',()=>{
  for(const values of [{},{garage:1.2,height:2.3}]){
    const L=layout(base,values),root=model(),[X,Y]=transforms(base,L).Gevel
    // The model is fitted before the lantern is hung.
    for(const {geometry:{attributes:{position:p}}} of root.children)for(let i=0;i<p.count;i++)p.setXY(i,X(p.getX(i)),Y(p.getY(i)))
    lantern(root,L)
    assert.equal(root.getObjectByName('Gevel_Licht'),undefined)
    assert.equal(root.getObjectByName('Gevel_Staal').geometry.index.count,3)
    const frame=new T.Box3().setFromObject(root.getObjectByName('Lantaarn_Frame'))
    assert.ok(frame.min.x>L.greyEnd&&frame.max.x<L.pipe-.04&&frame.max.y<L.H-.1)
  }
})
test('De kubuslamp hangt tussen schuifpui en regenpijp en schijnt overdag zwakker',()=>{
  for(const values of [{},{height:2.3}]){
    const L=layout(base,values),root=model(),map=transforms(base,L).Gevel
    for(const {geometry:{attributes:{position:p}}} of root.children)for(let i=0;i<p.count;i++)p.setXY(i,map[0](p.getX(i)),map[1](p.getY(i)))
    const light=wallCube(root,L,map),house=new T.Box3().setFromObject(root.getObjectByName('Kubus_Huis'))
    assert.equal(root.getObjectByName('Gevel_Staal.003'),undefined)
    assert.ok(house.min.x>L.end+.1&&house.max.x<L.W-.2&&house.max.y<L.doorTop&&house.min.z>=0)
    light.burn(1,0)
    const day=cube.value.w
    light.burn(1,1)
    assert.ok(day>0&&day<cube.value.w/2)
    light.burn(0,1)
    assert.equal(cube.value.w,0)
  }
})
test('De lantaarn brandt in het donker en op een grijze winterdag, niet in de zon',()=>{
  assert.equal(burning(-.2,0),1)
  assert.equal(burning(.25,0),0)
  assert.ok(burning(.25,1)>.5)
  assert.equal(burning(.85,1),0)
})
