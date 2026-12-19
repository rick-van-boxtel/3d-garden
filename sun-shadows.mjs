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
  gable(b.W,b.W+12,-b.extension-9.6,-b.extension,b.gutter,b.ridge,true)
  const shed=block(1.73,8.67,10.35,13.45,2.48)
  for(const [x,z,r] of [[9,28,3.8],[18,26,3.55]])gable(x-r,x+r,z,z+10,5.8,9.87,false)
  return {group,moveFence(depth){shed.position.z=11.9+depth-b.D}}
}
