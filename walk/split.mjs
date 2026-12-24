import * as T from 'three'

// Large meshes hold parts all around the garden. The graphics chip can only skip a mesh as
// a whole, so it would draw every house of the street, also those behind your back. Here
// such a mesh is cut into blocks that share its points. The picture stays exactly the same.
const most=5000,smallest=.8

// Halves a list of triangles along its longest side until the blocks are small enough.
export function blocks(position,index,limit=most){
  const n=index.length/3,middle=new Float32Array(3*n),out=[]
  for(let i=0;i<n;i++)for(let k=0;k<3;k++)
    middle[3*i+k]=(position.array[3*index[3*i]+k]+position.array[3*index[3*i+1]+k]+position.array[3*index[3*i+2]+k])/3
  const cut=list=>{
    const low=[Infinity,Infinity,Infinity],high=[-Infinity,-Infinity,-Infinity]
    for(const i of list)for(let k=0;k<3;k++){
      low[k]=Math.min(low[k],middle[3*i+k]);high[k]=Math.max(high[k],middle[3*i+k])
    }
    const size=high.map((v,k)=>v-low[k]),long=size.indexOf(Math.max(...size))
    if(list.length<=limit||size[long]<smallest){out.push(list);return}
    const half=(low[long]+high[long])/2,one=[],two=[]
    // Keeps the order of the triangles, which the chip reads quickest.
    for(const i of list)(middle[3*i+long]<half?one:two).push(i)
    cut(one)
    cut(two)
  }
  cut(Array.from({length:n},(_,i)=>i))
  return out
}
export function sphereOf(position,index,margin=0){
  const box=new T.Box3(),v=new T.Vector3()
  for(const i of index)box.expandByPoint(v.fromBufferAttribute(position,i))
  const sphere=box.getBoundingSphere(new T.Sphere())
  sphere.radius+=margin
  return sphere
}
// The mesh stays in place for everything that shows, hides or repaints it, but its blocks
// are drawn instead. `margin` is how far wind moves the points.
export function split(mesh,margin=0){
  const {geometry:g}=mesh,{position}=g.attributes
  const index=g.index?.array??Uint32Array.from({length:position.count},(_,i)=>i)
  const lists=blocks(position,index)
  if(lists.length<2)return []
  const parts=lists.map(list=>{
    const part=new T.BufferGeometry(),own=new index.constructor(list.length*3)
    list.forEach((i,k)=>{for(let j=0;j<3;j++)own[3*k+j]=index[3*i+j]})
    Object.assign(part.attributes,g.attributes)
    part.setIndex(new T.BufferAttribute(own,1))
    part.boundingSphere=sphereOf(position,own,margin)
    const block=new T.Mesh(part,mesh.material)
    block.receiveShadow=mesh.receiveShadow
    block.renderOrder=mesh.renderOrder
    return block
  })
  mesh.add(...parts)
  mesh.layers.disableAll()
  return parts
}
// Everything large that stands still. Fruit and flowers draw a changing part of their
// triangles, and crops move their points, so those stay whole.
export const fixed=o=>!!o.isMesh&&!!o.layers.mask&&!o.isInstancedMesh&&!o.geometry.isInstancedBufferGeometry&&
  !Array.isArray(o.material)&&!o.userData.vine&&o.geometry.drawRange.count===Infinity
export function splitAll(groups){
  const large=[]
  for(const group of groups)group.traverse(o=>{
    if(fixed(o)&&(o.geometry.index??o.geometry.attributes.position).count>3*most)large.push(o)
  })
  for(const o of large)split(o)
}
