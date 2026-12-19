import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Use the same wood map as the garden model. Batch the slats by finish.
export function designLayer(model){
  const root=new T.Group()
  let map=null
  model.traverse(o=>{if(o.isMesh&&o.material.name.startsWith('Hout'))map=o.material.map})
  const materials={
    Frame:new T.MeshStandardMaterial({color:0x303433,metalness:.38,roughness:.38}),
    Voet:new T.MeshStandardMaterial({color:0x1c2122,metalness:.48,roughness:.42}),
    Dakvlak:new T.MeshStandardMaterial({color:0x424442,roughness:.85})
  }
  ;[.82,.92,1,1.07,1.16].forEach((value,i)=>{
    const color=new T.Color(1.1,.81,.52).multiplyScalar(value)
    materials['Eik'+i]=new T.MeshStandardMaterial({map,color,roughness:.78})
  })
  function rebuild(items){
    root.traverse(o=>o.geometry?.dispose())
    root.clear()
    for(const [key,{parts}] of Object.entries(items)){
      const batches=new Map()
      for(const [finish,x,x1,z,z1,y,y1] of parts){
        const g=new T.BoxGeometry(x1-x,y1-y,z1-z)
        const {uv,position:p,normal:n}=g.attributes
        for(let i=0;i<uv.count;i++){
          const u=Math.abs(n.getX(i))>.5?p.getZ(i):p.getX(i)
          const v=Math.abs(n.getY(i))>.5?p.getZ(i):p.getY(i)
          uv.setXY(i,u/1.7+x,v/1.7+z)
        }
        g.translate((x+x1)/2,(y+y1)/2,(z+z1)/2)
        if(!batches.has(finish))batches.set(finish,[])
        batches.get(finish).push(g)
      }
      for(const [name,boxes] of batches){
        const mesh=new T.Mesh(mergeGeometries(boxes),materials[name])
        mesh.castShadow=mesh.receiveShadow=true
        mesh.userData.design=key
        root.add(mesh)
      }
    }
  }
  return {root,rebuild}
}
