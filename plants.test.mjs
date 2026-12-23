import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Group,Vector3,Box3} from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import base from './layout.json' with {type:'json'}
import {layout} from './measurements.mjs'
import {design} from './design.mjs'
import {designLayer} from './design-layer.mjs'
import {grapeOutline} from './vines.mjs'
import {area,shapes} from './walk/leaf-maps.mjs'
import {depths,frame,leafShapes,readIvy} from './walk/plants.mjs'
import {breeze} from './walk/breeze.mjs'
import {gusts} from './walk/wind.mjs'

const layer=designLayer(new Group())
layer.rebuild(design(layout(base,{}),0,true,true),'druif')
const surface=(p,list)=>{
  const [a,b,c]=[0,1,2].map(()=>new Vector3())
  let sum=0
  for(let i=0;i<list.length;i+=3){
    ;[a,b,c].forEach((v,k)=>v.fromBufferAttribute(p,list[i+k]))
    sum+=b.sub(a).cross(c.sub(a)).length()/2
  }
  return sum
}

test('Het getekende blad is even groot als het blad van de lichtstudie',()=>{
  assert.ok(Math.abs(area(shapes.grape.outlines[0])/area(grapeOutline)-1)<.05)
  assert.ok(Math.abs(area(shapes.grape.outlines[1])/area(grapeOutline)-1)<.05)
  // The outline has to fit in the triangles that carry the picture.
  for(const {outlines,hull} of Object.values(shapes)){
    const edge=[...hull,...hull.slice(1).reverse().map(([u,v])=>[u,-v])]
    for(const [u,v] of outlines.flat())edge.forEach(([a,b],i)=>{
      const [c,d]=edge[(i+1)%edge.length]
      assert.ok((c-a)*(v-b)-(d-b)*(u-a)>-1e-6)
    })
  }
  // One pinnate leaf against the twelve simple parts it replaces, seen flat.
  const {geometry}=layer.plant('blauweregen'),items=geometry.userData.items
  let simple=0,fine=0
  const leaf=leafShapes.wisteria(),flat=leaf.attributes.position.clone()
  for(let i=0;i<flat.count;i++)flat.setZ(i,0)
  const one=surface(flat,leaf.index.array)
  for(const {from,to,frame:f} of items){
    simple+=surface(geometry.attributes.position,geometry.index.array.slice(from,to))
    if(f)fine+=one*f.size**2
  }
  assert.ok(Math.abs(fine/simple-1)<.2,'oppervlak '+fine/simple)
  layer.plant('druif')
})
test('Elk blad staat op de plek van het blad dat groei en schaduw bepaalt',()=>{
  const {geometry}=layer.plant('druif'),p=geometry.attributes.position,{items}=geometry.userData
  assert.equal(items.filter(o=>o.frame).length,items.length)
  const v=new Vector3(),middle=new Vector3()
  for(const {from,frame:f} of items){
    const {at,along}=frame(f)
    middle.fromArray(at).add(v.fromArray(along))
    assert.ok(middle.distanceTo(v.fromBufferAttribute(p,geometry.index.getX(from)))<1e-5)
  }
})
test('De klimop houdt al zijn bladeren en blijft aan het hek',async()=>{
  globalThis.self??=globalThis
  // Only the shapes matter here, node has no pictures.
  const glb=readFileSync('garden.glb'),length=glb.readUInt32LE(12),doc=JSON.parse(glb.subarray(20,20+length))
  delete doc.images;delete doc.textures
  for(const m of doc.materials)delete m.pbrMetallicRoughness?.baseColorTexture
  doc.nodes=doc.nodes.filter(o=>o.name.startsWith('Haag'))
  doc.scenes=[{nodes:doc.nodes.map((_,i)=>i)}]
  doc.buffers=[{byteLength:glb.length-28-length}]
  const json=Buffer.from(JSON.stringify(doc).padEnd(Math.ceil(JSON.stringify(doc).length/4)*4)),head=Buffer.alloc(20),tail=Buffer.from(glb.subarray(20+length))
  head.write('glTF');head.writeUInt32LE(2,4);head.writeUInt32LE(20+json.length+tail.length,8);head.writeUInt32LE(json.length,12);head.write('JSON',16)
  const file=Buffer.concat([head,json,tail])
  const {scene}=await new GLTFLoader().parseAsync(file.buffer.slice(file.byteOffset,file.byteOffset+file.length),'')
  const {leaves,chains,hidden}=readIvy(scene)
  assert.equal(leaves.length,12096)
  assert.equal(chains.length,96)
  assert.ok(chains.every(c=>c.length===13))
  assert.equal(hidden.length,7)
  const box=new Box3()
  for(const {at,along,across} of leaves){
    box.expandByPoint(new Vector3(...at))
    assert.ok(Math.hypot(...along)>.015&&Math.hypot(...along)<.12&&Math.hypot(...across)>.01)
  }
  assert.ok(box.min.x>-.45&&box.max.x<.1&&box.max.y<2.1)
  // Leaves in the heart of the hedge see less sky than those on top of it.
  const depth=depths(leaves),mean=pick=>{
    const list=depth.filter((_,i)=>pick(leaves[i].at));return list.reduce((a,b)=>a+b,0)/list.length
  }
  assert.ok(mean(([,y,z])=>y<.7&&z<2.5)>1.5*mean(([,y])=>y>1.8))
})
test('De wind geeft stap voor stap toe op een langzaam toestel en blijft gelijk op een vlot toestel',()=>{
  const run=(gap,n)=>{
    const air=breeze(2)
    let moved=0
    for(let i=1;i<=n;i++)moved+=air.drew(i*gap,true)
    return {air,moved}
  }
  const quick=run(33.4,400)
  assert.equal(quick.air.level,0)
  assert.equal(quick.air.sharp,2)
  assert.equal(quick.moved,200)
  assert.ok(!run(90,400).air.blows)
  // Pictures while walking or after a break do not count, nor does one hiccup.
  const air=breeze(2)
  for(let i=1;i<400;i++)air.drew(i*90,false)
  for(let i=1;i<400;i++)air.drew(1e5+i*3000,true)
  for(let i=1,t=1e7;i<400;i++)air.drew(t+=i%25?33:900,true)
  assert.equal(air.level,0)
  // The next visit starts where this one ended, but always gives the wind a chance.
  assert.equal(breeze(2,3).level,3)
  assert.ok(breeze(2,99).blows)
})
test('De wind komt in vlagen met rust ertussen',()=>{
  let seed=7
  const wind=gusts(()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296))
  const spells=[]
  for(let i=0,last=null;i<600*30;i++){
    const blows=wind.step(1/30)
    if(blows!==last)spells.push([last=blows,0])
    spells.at(-1)[1]+=1/30
  }
  const calm=spells.filter(([b])=>!b).map(([,s])=>s),busy=spells.filter(([b])=>b).map(([,s])=>s)
  assert.ok(busy.length>20)
  assert.ok(calm.slice(0,-1).every(s=>s>3.9&&s<13.2))
  assert.ok(busy.slice(0,-1).every(s=>s>7&&s<18))
})
