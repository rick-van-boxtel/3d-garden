import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {toCreasedNormals} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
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

// The same outline all along x, from a list of [z, y] seen from the side.
export function bar(x,x1,outline){
  const shape=new T.Shape(outline.map(([z,y])=>new T.Vector2(z,y)))
  return new T.ExtrudeGeometry(shape,{depth:x1-x,bevelEnabled:false}).rotateY(-Math.PI/2).translate(x1,0,0)
}
// Moulded plastic: a stack of rounded rectangles with crisp edges between flat faces.
// Rings are [y, half width, back, front, radius], with the front at the smallest z.
export function moulded(rings,{bottom=false,top=true,crease=.5}={}){
  const position=[],index=[],arc=5,n=4*(arc+1)
  for(const [y,w,back,front,r] of rings)for(const [cx,cz,from] of [[w-r,back-r,0],[r-w,back-r,1],[r-w,front+r,2],[w-r,front+r,3]])
    for(let i=0;i<=arc;i++){
      const a=(from+i/arc)*Math.PI/2
      position.push(cx+r*Math.cos(a),y,cz+r*Math.sin(a))
    }
  for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
    const j=(i+1)%n,p=k*n
    index.push(p+i,p+n+i,p+j,p+j,p+n+i,p+n+j)
  }
  const lid=(first,up)=>{for(let i=1;i<n-1;i++)index.push(...up?[first,first+i+1,first+i]:[first,first+i,first+i+1])}
  if(top)lid((rings.length-1)*n,true)
  if(bottom)lid(0,false)
  return crisp(position,index,crease)
}
export function crisp(position,index,crease=.5){
  const g=new T.BufferGeometry().setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.computeVertexNormals()
  const sharp=toCreasedNormals(g,crease)
  sharp.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(sharp.attributes.position.count*2),2))
  return sharp
}

// Small parts on the house, one mesh per material: a material of the
// house or [colour, roughness, metalness].
export function fittings(parent,prefix,looks,at=[0,0,0]){
  const tools=kit()
  return {...tools,done(){
    return tools.finish().map(({material,geometry})=>{
      const look=looks[material],[color,roughness=.6,metalness=0]=look.isMaterial?[]:look
      const m=look.isMaterial?look:new T.MeshStandardMaterial({color:new T.Color().setRGB(...color),roughness,metalness})
      if(m!==look)m.name=prefix+material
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
