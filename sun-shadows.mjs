import * as T from 'three'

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

// Metres in the garden frame, x along the façade and z towards the rear.
export const rearHouses=[[4.88,10.64],[10.64,17],[24.11,29.93],[29.93,36.27]]
const rearExtensions=[[1.33,4.88,24.7],[4.88,17,20.6],[17,24.11,24.7],[29.93,39.45,20.6]]
export function surroundings(b){
  const group=new T.Group()
  // Simplified volumes corresponding to the silhouettes in model/horizon.py.
  function block(x1,x2,z1,z2,h){
    const mesh=caster(new T.BoxGeometry(x2-x1,h,z2-z1))
    mesh.position.set((x1+x2)/2,h/2,(z1+z2)/2)
    group.add(mesh)
    return mesh
  }
  function gable(x1,x2,z1,z2,eave,ridge,alongX){
    const half=(alongX?z2-z1:x2-x1)/2
    const extrude=alongX?x2-x1:z2-z1
    const shape=new T.Shape()
    shape.moveTo(-half,0)
    shape.lineTo(half,0)
    shape.lineTo(half,eave)
    shape.lineTo(0,ridge)
    shape.lineTo(-half,eave)
    shape.closePath()
    const mesh=caster(new T.ExtrudeGeometry(shape,{depth:extrude,bevelEnabled:false}))
    if(alongX)mesh.rotation.y=Math.PI/2
    mesh.position.set(alongX?x1:(x1+x2)/2,0,alongX?(z1+z2)/2:z1)
    group.add(mesh)
  }
  // Footprints of the row and of the houses behind the garden follow the building
  // outlines in OpenStreetMap. Their heights are estimated.
  gable(b.W,26.3,-b.extension-9.6,-b.extension,b.gutter,b.ridge,true)
  const shed=block(1.73,8.67,10.35,13.45,2.48)
  for(const [x1,x2] of rearHouses)gable(x1,x2,20.6,31.4,5.8,9.87,false)
  for(const [x1,x2,z2] of rearExtensions)block(x1,x2,18.2,z2,b.H)
  block(b.W,20.1,-b.extension,-1.2,b.H)
  block(11.66,18.24,5.51,8.09,2.48)
  return {group,moveFence(depth){shed.position.z=11.9+depth-b.D}}
}
