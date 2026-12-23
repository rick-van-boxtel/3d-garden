// Scene for the temporary shade: one visibility bit per option, no climber on the
// roof unless stated. Built from the same parts as scene.mjs --room.
import fs from 'node:fs'
import * as T from 'three'
import {design} from '../../design.mjs'
import {placement} from '../../furniture.mjs'
import {shadeSet,harmonica,stands} from '../../shade.mjs'
import {vines,covers} from '../../vines.mjs'
import {surroundings} from '../../sun-shadows.mjs'
import {daylight,direction,facadeBearing} from '../../solar.mjs'
import {stage} from '../../vines.mjs'

export const cases=['nu','kaal','dicht','half','open','spandoek','mat','parasol','jong','jongDicht','volgroeid','breed',
  'heelDicht','heelHalf','heelOpen','heelSpandoek','heelMat']
export const dates=['04-15','05-15','06-21','08-15','09-15']
const L=JSON.parse(fs.readFileSync(new URL('../../layout.json',import.meta.url)))
const plan=design(L,0,true,true),p=plan.pergola,sets=placement(L,plan)
const bit=name=>1<<cases.indexOf(name),all=(1<<cases.length)-1,built=all&~bit('nu')
const out=fs.openSync('mesh','w')
function mesh(m,g,rank=-1){
  const a=g.index?g.toNonIndexed():g,v=a.attributes.position.array
  const b=new Float32Array(v.length/9*11),u=new Uint32Array(b.buffer)
  for(let i=0,j=0;i<v.length;i+=9,j+=11){u[j]=m;b[j+1]=rank;b.set(v.subarray(i,i+9),j+2)}
  fs.writeSync(out,b)
}
const box=(m,x,x1,z,z1,y,y1)=>mesh(m,new T.BoxGeometry(x1-x,y1-y,z1-z).translate((x+x1)/2,(y+y1)/2,(z+z1)/2))
const glb=fs.readFileSync(new URL('../../garden.glb',import.meta.url))
const n=glb.readUInt32LE(12),gl=JSON.parse(glb.subarray(20,20+n))
function attr(i){
  const a=gl.accessors[i],v=gl.bufferViews[a.bufferView],Type={5126:Float32Array,5123:Uint16Array,5125:Uint32Array}[a.componentType]
  const size=a.type==='VEC3'?3:1
  return new T.BufferAttribute(new Type(glb.buffer,glb.byteOffset+28+n+(v.byteOffset||0)+(a.byteOffset||0),a.count*size),size)
}
for(const o of gl.nodes)if(/^(Haag|Gaas|Buren|Achter|Gevel_(Metaal|Kader|Staal|Kit))_?/.test(o.name)){
  for(const prim of gl.meshes[o.mesh].primitives)
    mesh(all,new T.BufferGeometry().setAttribute('position',attr(prim.attributes.POSITION)).setIndex(attr(prim.indices)))
}
const context=surroundings(L).group
context.updateMatrixWorld()
for(const o of context.children)mesh(all,o.geometry.clone().applyMatrix4(o.matrixWorld))
box(all,0,L.glass,-.35,0,0,L.H);box(all,L.end,L.W,-.35,0,0,L.H);box(all,L.glass,L.end,-.35,0,L.doorTop,L.H)
for(const [,a,b,z,w,y,h] of p.parts)box(built,a,b,z,w,y,h)

const add=(m,kind,share,size)=>{for(const {geometry} of shadeSet(kind,L,plan,sets,share,size))mesh(m,geometry)}
add(bit('dicht')|bit('jongDicht'),'harmonica',stands.dicht)
add(bit('half'),'harmonica',stands.half)
add(bit('open'),'harmonica',stands.open)
for(const kind of ['spandoek','mat','parasol'])add(bit(kind),kind)
for(const [name,share] of [['heelDicht',stands.dicht],['heelHalf',stands.half],['heelOpen',stands.open]])add(bit(name),'harmonica',share,'heel')
add(bit('heelSpandoek'),'spandoek',1,'heel')
add(bit('heelMat'),'mat',1,'heel')
// A standard accordion of 290 cm reaches almost to the house. For comparison.
for(const {geometry} of harmonica(plan,stands.dicht,2.9))mesh(bit('breed'),geometry)
for(const [,rank,verts] of vines(p,'druif').leaves){
  if(rank>=covers.verwacht)continue
  const list=[]
  for(let i=1;i<verts.length;i++)for(const j of [0,i,i%(verts.length-1)+1]){
    const [x,z,y]=verts[j]
    list.push(x,y,z)
  }
  const g=new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(list,3))
  mesh(bit('volgroeid'),g,rank/covers.verwacht)
  if(rank<covers.jong)mesh(bit('jong')|bit('jongDicht'),g,rank/covers.jong)
}
fs.closeSync(out)
const lines=[]
for(const [i,md] of dates.entries()){
  const date='2026-'+md,day=daylight(date),{growth}=stage(date,'druif')
  for(let t=5;t<1440;t+=10){
    const pos=day.position(t),d=direction(pos,facadeBearing)
    if(pos.altitude>0&&d[2]>0)lines.push([facadeBearing,i,t,growth,0,...d].join(' '))
  }
}
fs.writeFileSync('sun.txt',lines.join('\n'))
fs.writeFileSync('cases.json',JSON.stringify({cases,dates}))
