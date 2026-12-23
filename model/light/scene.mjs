import fs from 'node:fs'
import {design} from '../../design.mjs'
import {daylight,direction,facadeBearing} from '../../solar.mjs'
import {placement,diningSet,loungeSet} from '../../furniture.mjs'
import {vines,stage,covers} from '../../vines.mjs'
import {surroundings} from '../../sun-shadows.mjs'
import * as T from 'three'
let L=JSON.parse(fs.readFileSync(new URL('../../layout.json',import.meta.url))),plan=design(L,0,true),p=plan.pergola,s=plan.shelter
const room=process.argv.includes('--room')
const option=name=>process.argv.find(a=>a.startsWith('--'+name+'='))?.split('=')[1]
const plant=option('plant')||'druif',spring=option('spring')||'gemiddeld'
const dates=room?JSON.parse(fs.readFileSync(new URL('./seasons.json',import.meta.url))).map(s=>s.date):['12-21','02-15','03-21','04-15','05-15','06-21','07-21','08-15','09-15']
let data=[]
for(let bearing of [facadeBearing,facadeBearing-5,facadeBearing+5])for(let [i,md] of dates.entries()){
 let date='2026-'+md,day=daylight(date),{growth,canes}=stage(date,plant,'verwacht',spring)
 for(let t=5;t<1440;t+=10){
  let pos=day.position(t),d=direction(pos,bearing)
  if(pos.altitude>0&&d[2]>0)data.push([bearing,i,t,growth,+canes,...d].join(' '))
 }
}
fs.writeFileSync('sun.txt',data.join('\n'))

// One visibility bit per variant. 0 = empty garden, 1..4 = bare frames,
// 5..8 = the same frames with the expected deciduous canopy.
// Leaf ranks are relative to the season's own maximum. 9 is the old strip.
// 10 is a dense, hardly pruned plant, 11 a higher frame with wires and full cover.
const all=(1<<12)-1, high=(1<<4)|(1<<8)|(1<<9)|(1<<11)
const full=(1<<5)|(1<<6)|(1<<7)
const built=all^1
let out=fs.openSync('mesh','w')
function mesh(m,g,rank=-1){
 let a=g.index?g.toNonIndexed():g, v=a.attributes.position.array
 let b=new Float32Array(v.length/9*11),u=new Uint32Array(b.buffer)
 for(let i=0,j=0;i<v.length;i+=9,j+=11){u[j]=m;b[j+1]=rank;b.set(v.subarray(i,i+9),j+2)}
 fs.writeSync(out,b)
}
function box(m,x,x1,z,z1,y,y1){
 mesh(m,new T.BoxGeometry(x1-x,y1-y,z1-z).translate((x+x1)/2,(y+y1)/2,(z+z1)/2))
}
const glb=fs.readFileSync(new URL('../../garden.glb',import.meta.url))
const n=glb.readUInt32LE(12), gl=JSON.parse(glb.subarray(20,20+n))
function attr(i){
 const a=gl.accessors[i],v=gl.bufferViews[a.bufferView],ty=({5126:Float32Array,5123:Uint16Array,5125:Uint32Array})[a.componentType]
 return new T.BufferAttribute(new ty(glb.buffer,glb.byteOffset+28+n+(v.byteOffset||0)+(a.byteOffset||0),a.count*(a.type=='VEC3'?3:1)),a.type=='VEC3'?3:1)
}
for(const o of gl.nodes)if(/^(Haag|Gaas|Buren|Achter|Gevel_(Metaal|Kader|Staal|Kit))_?/.test(o.name)){
 for(let prim of gl.meshes[o.mesh].primitives)mesh(all,new T.BufferGeometry().setAttribute('position',attr(prim.attributes.POSITION)).setIndex(attr(prim.indices)))
}
const ctx=surroundings(L).group;ctx.updateMatrixWorld()
for(let o of ctx.children)mesh(all,o.geometry.clone().applyMatrix4(o.matrixWorld))
// wall reveal, estimated 35 cm. Glazing at 8 cm behind masonry.
box(all,0,L.glass,-.35,0,0,L.H);box(all,L.end,L.W,-.35,0,0,L.H);box(all,L.glass,L.end,-.35,0,L.doorTop,L.H)

// The room series deliberately excludes furniture. Bits 0..3 select the
// existing garden, pergola, both structures and bare pergola without vines.
// Bit 4 tests replacing the remaining battens with wires, same vine and frame.
const roomPergola=(1<<1)|(1<<2)
const cables=1<<4
// Bits 5 and 6 repeat each proposed layout with a dense, hardly pruned plant,
// 7 with a young one. 8..10 keep leaves away from the glass: the first 60 cm
// open, the first 1.20 m thinned by half and the first 1.20 m open.
const dense=(1<<5)|(1<<6),young=1<<7
const strips=[[1<<8,.6,0],[1<<9,1.2,.5],[1<<10,1.2,0]]
const vine=roomPergola|cables|dense|young|strips.reduce((m,[bit])=>m|bit,0)
// 11 is the shelter on its own.
const both=(vine&~((1<<1)|(1<<5)|cables))|(1<<11)
if(room){
 p=design(L,0,true,true).pergola
 for(const [,a,b,z,w,y,h] of s.parts)box(both,a,b,z,w,y,h)
 for(const [material,a,b,z,w,y,h] of p.parts){
  const batten=material.startsWith('Eik')
  box((vine&~cables)|(1<<3)|(batten?0:cables),a,b,z,w,y,h)
  if(batten){
   const x=(a+b)/2
   box(cables,x-.002,x+.002,z,w,y+.05,y+.054)
  }
 }
}else{
 for(const [,a,b,z,w,y,h] of s.parts)box(built,a,b,z,w,y,h)
 let index=0
 for(const [m,a,b,z,w,y,h] of p.parts){
  if(m==='Frame'){
   box(built^high,a,b,z,w,y,h)
   box(high,a,b,z,w,y<0?y:y+.25,h+.25)
  }else{
   const x=(a+b)/2,skip=index++%2===1
   const hybrid=(1<<2)|(1<<6)|(1<<10)
   const highHybrid=(1<<4)|(1<<8)
   box((1<<1)|(1<<5)|(skip?0:hybrid),a,b,z,w,y,h)
   box((1<<3)|(1<<7)|(skip?hybrid:0),x-.002,x+.002,z,w,y+.05,y+.054)
   if(!skip)box(highHybrid,a,b,z,w,y+.25,h+.25)
   box((1<<9)|(1<<11)|(skip?highHybrid:0),x-.002,x+.002,z,w,y+.30,y+.304)
  }
 }
 const f=placement(L,plan)
 for(const {geometry} of [...diningSet(f.dining),...loungeSet(f.lounge)])mesh(built,geometry)
}
const v=vines(p,plant)
const upMask=z=>(1<<8)|(1<<11)|(z>=1.6?1<<9:0)
for(let [a,b,r,annual] of v.stems){
 const rank=annual?-2:-1
 let [u,w]=[a,b].map(([x,z,y])=>new T.Vector3(x,y,z)),dir=w.clone().sub(u)
 let branch=new T.CylinderGeometry(r,r,dir.length(),6).applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),dir.normalize())).translate(...u.lerp(w,.5).toArray())
 if(room){mesh(vine,branch,rank);continue}
 let mid=(a[1]+b[1])/2
 mesh(full|(1<<10),branch,rank)
 mesh(upMask(mid),branch.clone().translate(0,.25,0),rank)
}
for(let [,rank,verts] of v.leaves){
 let list=[]
 for(let i=1;i<verts.length;i++)for(let j of [0,i,i%(verts.length-1)+1]){
 let [x,z,y]=verts[j];list.push(x,y,z)}
 let g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(list,3))
 if(room){
  const roof=verts[0][2]>p.height-.15
  mesh(dense,g,rank)
  if(rank<covers.jong)mesh(young,g,rank/covers.jong)
  let mask=roomPergola|cables
  for(const [bit,depth,share] of strips){
   if(!roof||verts[0][1]>depth)mask|=bit
   else if(rank<covers.verwacht*share)mesh(bit,g,rank/covers.verwacht/share)
  }
  if(rank<covers.verwacht)mesh(mask,g,rank/covers.verwacht)
  continue
 }
 mesh(1<<10,g,rank)
 if(rank<covers.verwacht){
  mesh(full,g,rank/covers.verwacht)
  mesh(upMask(verts[0][1]),g.clone().translate(0,.25,0),rank/covers.verwacht)
 }
}
fs.closeSync(out)
