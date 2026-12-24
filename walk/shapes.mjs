import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {kit} from './cloth.mjs'

// Rounded boxes and round pots: rings of [height, width, depth, shift to the back].
export function loft(rings,{square=.42,n=40,closed=true}={}){
  const position=[],index=[],bent=v=>Math.sign(v)*Math.abs(v)**square
  for(const [y,w,d,dz=0] of rings)for(let i=0;i<n;i++){
    const a=2*Math.PI*i/n
    position.push(bent(Math.cos(a))*w/2,y,bent(Math.sin(a))*d/2+dz)
  }
  for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
    const j=(i+1)%n,p=k*n
    index.push(p+i,p+n+i,p+j,p+j,p+n+i,p+n+j)
  }
  if(closed){
    const [y,,,dz=0]=rings.at(-1),p=(rings.length-1)*n
    position.push(0,y,dz)
    for(let i=0;i<n;i++)index.push(p+i,rings.length*n,p+(i+1)%n)
  }
  const g=new T.BufferGeometry().setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(position.length/3*2),2))
  g.computeVertexNormals()
  return g
}
export const slab=(x,x1,y,y1,z,z1)=>new T.BoxGeometry(x1-x,y1-y,z1-z).translate((x+x1)/2,(y+y1)/2,(z+z1)/2)
export const soft=(x,x1,y,y1,z,z1,r=.004)=>new RoundedBoxGeometry(x1-x,y1-y,z1-z,2,r).translate((x+x1)/2,(y+y1)/2,(z+z1)/2)

// Small parts on the house, one mesh per material: [colour, roughness, metalness].
export function fittings(parent,prefix,looks,at=[0,0,0]){
  const tools=kit()
  return {...tools,done(){
    return tools.finish().map(({material,geometry})=>{
      const [color,roughness=.6,metalness=0]=looks[material],m=new T.MeshStandardMaterial({color:new T.Color().setRGB(...color),roughness,metalness})
      m.name=prefix+material
      const mesh=new T.Mesh(geometry.translate(...at.map(v=>-v)),m)
      mesh.name=prefix+'_'+material
      mesh.castShadow=mesh.receiveShadow=true
      parent.add(mesh)
      return mesh
    })
  }}
}
// Keep the triangles of a mesh that `test`, given their three points, does not take out.
export function takeOut(mesh,test){
  const {index,attributes:{position:p}}=mesh.geometry,keep=[]
  for(let i=0;i<index.count;i+=3){
    const v=[0,1,2].map(k=>index.getX(i+k))
    if(!test(v.map(k=>[p.getX(k),p.getY(k),p.getZ(k)])))keep.push(...v)
  }
  if(!keep.length)mesh.removeFromParent()
  else if(keep.length<index.count)mesh.geometry.setIndex(keep)
}
