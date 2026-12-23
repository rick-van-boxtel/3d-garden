import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,Group,MeshStandardMaterial,Vector3} from 'three'
import {design} from './design.mjs'
import {designLayer} from './design-layer.mjs'
import {diningSet,loungeSet,placement} from './furniture.mjs'
import {fineDining,fineLounge} from './walk/furnishing.mjs'
import {timber,fittings} from './walk/joinery.mjs'
import {pad,pillow} from './walk/cloth.mjs'

const L=JSON.parse(readFileSync('layout.json')),plan=design(L,0,true,true),sets=placement(L,plan)
const box=geometries=>geometries.reduce((all,g)=>{
  g.computeBoundingBox()
  return all.union(g.boundingBox)
},new Box3())
function close(a,b,limit,label){
  for(const side of ['min','max'])for(const k of ['x','y','z'])
    assert.ok(Math.abs(a[side][k]-b[side][k])<=limit,`${label} ${side}.${k}: ${a[side][k]} en ${b[side][k]}`)
}
function sound(g,label){
  const {position:p,normal:n,uv}=g.attributes
  for(const a of [p,n,uv])assert.ok(a.array.every(Number.isFinite),label)
  for(const i of g.index.array){
    const l=Math.hypot(n.getX(i),n.getY(i),n.getZ(i))
    assert.ok(Math.abs(l-1)<.01,label+' normaal '+l)
  }
}

test('De fijne meubels houden de buitenmaten en de plaats van het ontwerp',()=>{
  for(const [label,fine,plain] of [['eethoek',fineDining(sets.dining),diningSet(sets.dining)],['lounge',fineLounge(sets.lounge),loungeSet(sets.lounge)]]){
    const all=box(fine.map(p=>p.geometry))
    close(all,box(plain.map(p=>p.geometry)),.02,label)
    for(const {material,geometry} of fine)sound(geometry,label+' '+material)
    // The light copy that casts the shadow has the same outline.
    const shadows=fine.filter(p=>p.shadow)
    assert.equal(shadows.length,1)
    close(all,box([shadows[0].shadow]),.02,label+' schaduw')
    const count=fine.reduce((n,p)=>n+p.geometry.index.count,0)
    assert.ok(shadows[0].shadow.index.count<count/3)
  }
})
test('Elke plank en balk houdt precies de maat van het ontwerp',()=>{
  for(const key of ['pergola','shelter'])for(const [i,part] of plan[key].parts.entries()){
    const pieces=timber(part,i)
    if(!pieces)continue
    const [name,x,x1,z,z1,y,y1]=part
    pieces.forEach(([finish,g])=>sound(g,name+' '+finish))
    close(box(pieces.map(p=>p[1])),new Box3(new Vector3(x,y,z),new Vector3(x1,y1,z1)),name==='Metaal'?.0005:1e-5,name)
  }
})
test('Het beslag steekt nergens ver buiten het ontwerp en houdt de doorgang vrij',()=>{
  for(const key of ['pergola','shelter']){
    const item=plan[key],{min,max}=box(fittings(item,key).map(p=>p.geometry))
    assert.ok(min.x>item.x-.02&&max.x<item.x+item.width+.02&&max.z<item.z+item.depth+.02&&max.y<item.height+.1,key)
    if(key==='pergola')assert.ok(min.y>item.clear-.10)
  }
})
test('De schaduw van pergola en overkapping blijft die van de rechte blokken',()=>{
  const material=new MeshStandardMaterial(),craft={finish:all=>{for(const name of ['Kops','Beslag','Schroef','Rvs','Bout'])all[name]=material},
    sets:{},timber,fittings}
  const [plain,fine]=[null,craft].map(c=>{
    const layer=designLayer(new Group(),undefined,c)
    layer.rebuild(plan,'druif')
    const casts=layer.root.children.filter(o=>o.castShadow&&!o.userData.vine).map(o=>Array.from((o.userData.shadow??o.geometry).attributes.position.array))
    return casts.sort((a,b)=>a.length-b.length||a[0]-b[0]||a[1]-b[1])
  })
  assert.deepEqual(fine,plain)
})
test('Kussens blijven binnen hun vak en de naden liggen op de stof',()=>{
  const cushion=pad(.8,.16,.6,{dent:.01,creases:3,seed:4})
  sound(cushion.geometry,'kussen')
  const {min,max}=box([cushion.geometry])
  assert.ok(max.x<.42&&max.z<.32&&max.y<.11&&min.y>-.10)
  for(const p of cushion.ring(.055)){
    const {position:q}=cushion.geometry.attributes
    let near=1
    for(let i=0;i<q.count;i++)near=Math.min(near,Math.hypot(q.getX(i)-p.x,q.getY(i)-p.y,q.getZ(i)-p.z))
    assert.ok(near<.03)
  }
  const loose=pillow(.5,.5,.2)
  sound(loose.geometry,'sierkussen')
  // Both sides face outward.
  const {position:p,normal:n}=loose.geometry.attributes
  for(let i=0;i<p.count;i++)if(Math.abs(p.getY(i))>.06)assert.ok(p.getY(i)*n.getY(i)>0)
})
