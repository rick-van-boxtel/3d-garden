import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {fields,layout,transforms,fitModel} from './measurements.mjs'
import { guides, projectGuide } from './guides.mjs'
const b=JSON.parse(readFileSync('layout.json'))
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-5,`${x} vs ${y}`)
const area=l=>(l.gx1-l.gx)*(l.gz1-l.gz)

test('De basismaten zijn een vaste referentie',()=>{
  const shape=layout(b,{})
  for(const key in b)near(shape[key],b[key])
  for(const [id,[,,v]] of Object.entries(fields(b))){
    const updated=layout(b,{[id]:v})
    for(const key in shape)near(updated[key],shape[key])
  }
  near(area(shape),31.3728)
})
test('Poort, schutting en bestrating sluiten aan na een wijziging',()=>{
  const l=layout(b,{depth:8.9,width:10,gate:1.55,terrace:7,length:3.3,path:1.35})
  const m=transforms(b,l)
  near(m.Achter[0](b.gateX+b.gate)-m.Achter[0](b.gateX),1.55)
  near(m.Buren[2](b.D),m.Achter[2](b.D))
  near(m.Gaas[0](b.left),l.X-10)
  near(m.Terras[2](b.tz1),m.Pad[2](b.tz1))
  near(m.Pad[0](b.px1),m.Gazon[0](b.px1))
  near(m.Gazon[0](b.gx)-m.Pad[0](b.px1),.05)
  near(m.Gazon_Beton[0](b.gx),m.Gazon[0](b.gx))
  near(m.Gazon_Beton[2](b.D-.05),l.D-.05)
  near(m.Gazon_Beton[2](b.gz),m.Terras[2](b.gz))
  near(m.Gazon[2](b.gz1),8.81)
  near(m.Gazon[2](b.gz),3.49)
})
test('Expliciet ingemeten gazon blijft vast bij een ruimere tuin',()=>{
  const l=layout(b,{lawnW:5.8,lawnD:5,depth:9})
  near(area(l),29)
  assert.throws(()=>layout(b,{depth:7,lawnD:5}),/schutting/)
  for(const data of [{invalid:5},{roof:2},{depth:Infinity},{path:'1.2'},{constructor:42}]){
    assert.throws(()=>layout(b,data))
  }
})
test('De pui volgt de kozijnbreedtes. Aansluiting met de uitbouw blijft dicht',()=>{
  const l=layout(b,{door:.995,height:2.4,roof:3.15})
  const m=transforms(b,l)
  near(m.Gevel[0](b.end)-m.Gevel[0](b.glass),3.755)
  near(m.Gevel[0](b.W),b.W)
  near(m.Gevel[1](b.doorTop),2.45)
  near(m.Gevel[1](b.H-.05),m.Woning[1](b.H-.05))
})
test('De geëxporteerde GLB bevat de nieuwe coördinaten en begrenzingen',()=>{
  const bytes=readFileSync('garden.glb')
  const original=bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length)
  const out=fitModel(original,b,layout(b,{depth:8.9}))
  const header=new DataView(out)
  assert.equal(header.getUint32(8,true),out.byteLength)
  const size=header.getUint32(12,true)
  const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(out,20,size)))
  const n=doc.nodes.find(n=>n.name==='Gazon_Gras')
  const a=doc.accessors[doc.meshes[n.mesh].primitives[0].attributes.POSITION]
  const edge=doc.nodes.find(n=>n.name==='Gazon_Beton')
  const band=doc.accessors[doc.meshes[edge.mesh].primitives[0].attributes.POSITION]
  near(band.min[0],b.px1)
  near(band.max[0]-band.min[0],.05)
  near(band.max[0],a.min[0])
  near(band.min[2],b.gz)
  near(band.max[2],8.85)
  const v=doc.bufferViews[a.bufferView]
  const xyz=new Float32Array(out,28+size+v.byteOffset,a.count*3)
  near(a.max[2],8.81)
  near(Math.max(...xyz.filter((_,i)=>i%3===2)),8.81)
  assert.ok(bytes.equals(Buffer.from(original)))
})

test('Elke meetlijn volgt de basismaten en beide markers blijven in beeld',()=>{
  const views=JSON.parse(readFileSync('views.json'))
  const values=Object.fromEntries(Object.entries(fields(b)).map(([key,f])=>[key,f[2]]))
  values.pui=b.end-b.glass
  const lines=guides(b)
  assert.deepEqual(Object.keys(lines).sort(),Object.keys(values).sort())
  for(const [id,g] of Object.entries(lines)){
    assert.ok(g.from && g.to && g.note)
    assert.ok(g.a[0]===g.b[0] || g.a[1]===g.b[1])
    near(Math.hypot(g.b[0]-g.a[0],g.b[1]-g.a[1]),values[id])
    const {w,h,start,end}=projectGuide(g,views)
    const vertical=start[0]===end[0]
    for(const [x,y] of [start,end]){
      const ax=x-(vertical?28:0),ay=y-(vertical?0:27)
      assert.ok(Math.min(x,y,w-x,h-y)>7,id)
      assert.ok(Math.min(ax,ay,w-ax,h-ay)>13,id)
    }
  }
})
