import * as T from 'three'
import data from './surroundings.json' with {type:'json'}

// Invisible in the camera pass. Three renders the depth of these surfaces
// in the light pass, including the parts cut away in plan and overview.
const shadowMaterial=new T.MeshBasicMaterial({colorWrite:false,depthWrite:false,side:T.DoubleSide})
function caster(geometry){
  const mesh=new T.Mesh(geometry,shadowMaterial)
  mesh.castShadow=true
  return mesh
}
export function hiddenHouse(model){
  const group=new T.Group()
  model.updateMatrixWorld()
  model.traverse(o=>{
    if(o.isMesh&&o.userData.layer==='Woning'&&o.castShadow){
      const copy=caster(o.geometry)
      copy.applyMatrix4(o.matrixWorld)
      group.add(copy)
    }
  })
  return group
}

// Shared with the light study and the renders. See surroundings.json for the sources.
export function surroundings(b){
  const group=new T.Group()
  // Simplified volumes corresponding to the silhouettes in model/horizon.py.
  function block(x1,x2,z1,z2,h){
    const mesh=caster(new T.BoxGeometry(x2-x1,h,z2-z1))
    mesh.position.set((x1+x2)/2,h/2,(z1+z2)/2)
    group.add(mesh)
    return mesh
  }
  // A closed prism from the eaves to the ridge, on the full outline of the roof.
  function roof(x1,x2,z1,z2,eave,ridge,alongX){
    const half=(alongX?z2-z1:x2-x1)/2
    const shape=new T.Shape()
    shape.moveTo(-half,0)
    shape.lineTo(half,0)
    shape.lineTo(0,ridge-eave)
    shape.closePath()
    const mesh=caster(new T.ExtrudeGeometry(shape,{depth:alongX?x2-x1:z2-z1,bevelEnabled:false}))
    if(alongX)mesh.rotation.y=Math.PI/2
    mesh.position.set(alongX?x1:(x1+x2)/2,eave,alongX?(z1+z2)/2:z1)
    group.add(mesh)
  }
  const {houses,extensions,gardenHouse,canopy,sheds,outbuildings,row,nextRow,eave,ridge}=data
  const shed=block(...gardenHouse),front=shed.position.z
  const rear=-b.extension
  block(b.W,row.end,rear-9.6,rear,b.gutter)
  roof(b.W,row.end,rear-9.6,rear,b.gutter,b.ridge,true)
  let start=b.W
  for(const [x,z] of row.extensions){block(start,x,rear,z,b.H);start=x}
  block(...row.garage,b.H)
  block(...nextRow.walls,b.gutter)
  roof(...nextRow.walls,b.gutter,b.ridge,true)
  for(const v of nextRow.extensions)block(...v,b.H)
  for(const {walls,roof:outline,ridge:axis} of houses){
    block(...walls,eave)
    roof(...outline,eave,ridge,axis==='x')
  }
  for(const v of [...extensions,canopy,...sheds,...outbuildings])block(...v)
  // The building stands on the plot behind the path. A deeper garden pushes it back.
  return {group,moveFence(depth){shed.position.z=Math.max(front,depth+.1+(gardenHouse[3]-gardenHouse[2])/2)}}
}
