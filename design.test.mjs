import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {design} from './design.mjs'
import {layout} from './measurements.mjs'
import {designLayer} from './design-layer.mjs'
import {Group,Box3} from 'three'

const base=JSON.parse(readFileSync('layout.json'))
const near=(a,b)=>assert.ok(Math.abs(a-b)<.00001)
test('Pergola volgt pui en tegelrand en laat pad, goot en regenpijp vrij',()=>{
  const {pergola:p}=design(base)
  assert.ok(p.valid)
  near(p.width,5.78)
  near(p.depth,3.08)
  near(p.x,base.px1)
  near(p.x+p.width,base.tx1)
  for(const [,x,x1,z,z1,y,y1] of p.parts){
    assert.ok(x>=base.px1&&x1<=base.tx1&&z1<=base.tz1)
    if(y<base.doorTop)assert.ok(z>base.tz1-.25&&z1<base.tz1)
    if(z<.105)assert.ok(x1<base.pipe-.045||x>base.pipe+.045)
    assert.ok(y1<base.H)
  }
})
test('Dak blijft 3 × 3 m in de grashoek bij gewijzigde tuindiepte',()=>{
  for(const depth of [7.6,8.44,9.1]){
    const L=layout(base,{depth}), {shelter:s}=design(L)
    assert.ok(s.valid)
    near(s.z+s.depth,depth-.15)
    near(s.x+s.width,L.X-.15)
    near(s.width,3)
    near(s.depth,3)
    assert.ok(s.x>L.px1&&s.z>L.gz)
    if(depth===8.44)near(s.z-L.tz1,2.21)
  }
  assert.equal(design(layout(base,{lawnD:2.9})).shelter.valid,false)
})
test('De interactieve geometrie volgt de buitenmaten na opnieuw opbouwen',()=>{
  const layer=designLayer(new Group())
  for(const length of [3,3.4]){
    const sketch=design(layout(base,{length}))
    layer.rebuild(sketch)
    for(const [id,item] of Object.entries(sketch)){
      const bounds=new Box3()
      for(const child of layer.root.children.filter(o=>o.userData.design===id)){
        assert.ok(child.castShadow&&child.receiveShadow)
        bounds.expandByObject(child)
      }
      near(bounds.min.x,item.x)
      near(bounds.max.x,item.x+item.width)
      near(bounds.min.z,item.z)
      near(bounds.max.z,item.z+item.depth)
      near(bounds.max.y,item.height+.05)
    }
  }
})
