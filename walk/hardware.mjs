import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {eachBox,boxPoints} from './fence.mjs'

// The clamps that hold the wire panels to the posts of the mesh fence.
export function meshFence(root){
  const parts=[]
  let steel=null
  root.traverse(o=>{
    if(!o.isMesh||!/^Gaas_Staal/.test(o.name)||o.geometry.attributes.position.count%boxPoints)return
    eachBox(o,({min,max})=>{
      const tall=max[1]-min[1]
      if(tall<1||max[2]-min[2]>.2)return
      steel=o.material
      for(const t of [.10,.37,.64,.91])
        parts.push(new T.BoxGeometry(max[0]-min[0]+.022,.034,max[2]-min[2]+.030).translate((min[0]+max[0])/2+.004,min[1]+t*tall,(min[2]+max[2])/2))
    })
  })
  if(!parts.length)return
  const mesh=new T.Mesh(mergeGeometries(parts),steel)
  mesh.name='Gaas_Klemmen'
  mesh.castShadow=mesh.receiveShadow=true
  root.add(mesh)
}
