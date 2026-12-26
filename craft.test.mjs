import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {Box3,Group,MeshStandardMaterial,Vector3} from 'three'
import {design} from './design.mjs'
import {designLayer} from './design-layer.mjs'
import {diningSet,loungeSet,placement} from './furniture.mjs'
import {fineDining,fineLounge,loungeCushions} from './walk/furnishing.mjs'
import {timber,fittings} from './walk/joinery.mjs'
import {pad,pillow,placed} from './walk/cloth.mjs'
import {sofa,pillows} from './walk/sofa.mjs'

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

// Which points lie inside a closed shape: count the faces above the point.
function solid(g){
  const {position:p,normal:n}=g.attributes,cell=.04,bins=new Map(),key=(x,z)=>Math.floor(x/cell)+','+Math.floor(z/cell)
  const corner=i=>[p.getX(i),p.getY(i),p.getZ(i)]
  for(let i=0;i<g.index.count;i+=3){
    const t=[0,1,2].map(k=>corner(g.index.getX(i+k))),[x,z]=[0,2].map(k=>t.map(v=>v[k]))
    for(let a=Math.floor(Math.min(...x)/cell);a<=Math.floor(Math.max(...x)/cell);a++)
      for(let b=Math.floor(Math.min(...z)/cell);b<=Math.floor(Math.max(...z)/cell);b++){
        const k=a+','+b
        bins.set(k,[...bins.get(k)??[],t])
      }
  }
  const inside=(x,y,z)=>{
    x+=1.3e-6;z+=2.7e-6
    let odd=false
    for(const [A,B,C] of bins.get(key(x,z))??[]){
      const d=(B[2]-C[2])*(A[0]-C[0])+(C[0]-B[0])*(A[2]-C[2])
      if(Math.abs(d)<1e-14)continue
      const u=((B[2]-C[2])*(x-C[0])+(C[0]-B[0])*(z-C[2]))/d,v=((C[2]-A[2])*(x-C[0])+(A[0]-C[0])*(z-C[2]))/d
      if(u>=0&&v>=0&&u+v<=1&&u*A[1]+v*B[1]+(1-u-v)*C[1]>y)odd=!odd
    }
    return odd
  }
  // Points of this shape that lie deeper than `depth` inside the other one.
  const into=(other,depth)=>{
    let count=0
    for(let i=0;i<p.count;i++)
      if(other.inside(p.getX(i)-depth*n.getX(i),p.getY(i)-depth*n.getY(i),p.getZ(i)-depth*n.getZ(i)))count++
    return count
  }
  return {inside,into}
}
const apart=(list,depth,label)=>list.forEach((a,i)=>list.slice(0,i).forEach((b,j)=>
  assert.equal(a.into(b,depth)+b.into(a,depth),0,`${label}: ${j} en ${i} steken in elkaar`)))

test('Kussens van de loungebank en de bank liggen op elkaar en niet in elkaar',()=>{
  const at=(shape,x,y,z,turn)=>solid(shape.geometry.applyMatrix4(placed(x,y,z,turn)))
  // Two soft cushions may press into each other by a few millimetres.
  apart(loungeCushions(sets.lounge).map(({size,options,at:p,turn})=>at(pad(...size,{...options,open:false}),...p,turn)),.005,'lounge')
  apart([
    ...sofa.map(({x,d,h,w,l,t,turn,options},i)=>at(pad(w,t,l,{...options,cell:.036,open:false,seed:100+i}),x,h,-d,turn)),
    ...pillows.map(([,x,d,h,s,a],i)=>at(pillow(s*1.06,s*1.06,.20,{seed:100+sofa.length+i}),x,h,-d,a))
  ],.007,'bank')
})
test('Het zitkussen van de stoel blijft binnen het vlechtwerk',()=>{
  const parts=fineDining(sets.dining),shape=name=>solid(parts.find(p=>p.material===name).geometry),seat=shape('Zitstof')
  for(const name of ['Koord','Wikkel','Stel'])
    assert.equal(shape(name).into(seat,.002)+seat.into(shape(name),.002),0,name)
})

test('De nerf loopt langs de vier verschillende balkvlakken, met apart kopshout',()=>{
  for(const size of [[.12,2.7,.12],[5.3,.19,.17],[.12,.18,3]]){
    const [x,y,z]=size,long=size.indexOf(Math.max(...size))
    const part=['Frame',0,x,0,z,0,y]
    const [[,sides],[,ends]]=timber(part,1)
    assert.ok(sides.attributes.sawn.array.every(v=>v===0))
    assert.ok(ends.attributes.sawn.array.every(v=>v===1))
    assert.ok(ends.attributes.uv.array.every(v=>v>=0&&v<=1))
    const {position,normal,uv,color}=sides.attributes
    const faces=new Map()
    for(let i=0;i<position.count;i++){
      const n=new Vector3().fromBufferAttribute(normal,i)
      if(!n.toArray().some(v=>Math.abs(v)===1))continue
      const key=n.toArray().join()
      if(!faces.has(key))faces.set(key,[])
      faces.get(key).push([uv.getX(i),uv.getY(i),position.getComponent(i,long)])
    }
    assert.equal(faces.size,4)
    const strips=[]
    for(const face of faces.values()){
      face.sort((a,b)=>a[2]-b[2])
      assert.equal(face[0][1],face[1][1])
      assert.ok(face.at(-1)[1]>face[0][1]+.65)
      const u=face.map(p=>p[0])
      strips.push([Math.min(...u),Math.max(...u)])
    }
    strips.sort(([a],[b])=>a-b)
    for(let j=1;j<4;j++)assert.ok(strips[j][0]>strips[j-1][1])
    assert.deepEqual(timber(part,1)[0][1].attributes.color.array,color.array)
    assert.notDeepEqual(timber(part,2)[0][1].attributes.color.array,color.array)
  }
})
