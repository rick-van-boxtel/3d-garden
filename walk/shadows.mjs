import * as T from 'three'

// While a day plays, the shadows are redrawn for every frame. The visible model is
// far too detailed for that, so this scene keeps a light copy of everything that
// casts a shadow. Fixed parts become one mesh, small relief is left out.

const materials=new Map()
function material(side){
  if(!materials.has(side))materials.set(side,new T.MeshBasicMaterial({side}))
  return materials.get(side)
}

// Snap vertices to a grid and drop the triangles that collapse. Without a grid
// the shape stays exactly the same.
export function simplify(geometry,matrix,grid=0){
  const p=geometry.attributes.position,old=geometry.index
  const v=new T.Vector3(),seen=new Map(),position=[],index=[],to=new Uint32Array(p.count)
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i).applyMatrix4(matrix)
    if(grid)v.divideScalar(grid).round().multiplyScalar(grid)
    const key=[v.x,v.y,v.z].map(c=>Math.round(c*1e4)).join()
    if(!seen.has(key)){
      seen.set(key,position.length/3)
      position.push(v.x,v.y,v.z)
    }
    to[i]=seen.get(key)
  }
  const flip=matrix.determinant()<0,done=new Set(),n=old?old.count:p.count
  for(let i=0;i<n;i+=3){
    let [a,b,c]=[0,1,2].map(k=>to[old?old.getX(i+k):i+k])
    if(a===b||b===c||a===c)continue
    if(flip)[b,c]=[c,b]
    // The same triangle twice, in the same direction, adds nothing.
    while(a>b||a>c)[a,b,c]=[b,c,a]
    const key=a+','+b+','+c
    if(done.has(key))continue
    done.add(key)
    index.push(a,b,c)
  }
  return {position,index}
}

function toMesh(parts,side){
  const position=[],index=[]
  for(const part of parts){
    const first=position.length/3
    for(const c of part.position)position.push(c)
    for(const i of part.index)index.push(first+i)
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.Float32BufferAttribute(position,3))
  geometry.setIndex(index)
  const mesh=new T.Mesh(geometry,material(side))
  mesh.castShadow=true
  return mesh
}

// The relief of the bricks lies against a closed wall, the twigs hide in the hedge.
// Paving lies in the ground.
const relief=/^((Gevel|Woning)_(Baksteen|Verweerd)|Haag_Tak)/
function flat(geometry,matrix){
  geometry.computeBoundingBox()
  const {min,max}=geometry.boundingBox.clone().applyMatrix4(matrix)
  return max.y<.09&&max.y-min.y<.09
}

// pass(share) is awaited between meshes, so a loading screen can keep moving.
export async function shadows(renderer,sun,{fixed,moving,layers},pass=()=>{}){
  const scene=new T.Scene(),light=new T.DirectionalLight()
  light.castShadow=true
  light.shadow=sun.shadow
  scene.add(light,light.target)
  // Nothing is drawn for this camera itself. It only makes three.js draw the shadow map.
  const camera=new T.PerspectiveCamera(1,1,.01,.02),target=new T.WebGLRenderTarget(1,1)
  camera.position.y=-500
  camera.lookAt(0,-900,0)
  const batches=new Map(),jobs=[]
  for(const root of fixed){
    root.updateMatrixWorld(true)
    root.traverse(o=>{
      if(!o.isMesh||!o.castShadow||relief.test(o.name)||flat(o.geometry,o.matrixWorld))return
      for(let up=o;up;up=up.parent)if(moving.includes(up))return
      jobs.push([o,root.userData.shadowGrid||0])
    })
  }
  const size=([o])=>o.geometry.attributes.position.count,all=jobs.reduce((n,job)=>n+size(job),0)
  let ready=0
  for(const job of jobs){
    // The simple ivy of the model only counts for the sky light. Its leaves in view cast
    // the shadow of the sun themselves.
    const [o,grid]=job,side=o.userData.replaced?'replaced':o.material.side
    if(!batches.has(side))batches.set(side,[])
    batches.get(side).push(simplify(o.userData.shadow??o.geometry,o.matrixWorld,grid))
    ready+=size(job)
    await pass(ready/all)
  }
  for(const [side,parts] of batches){
    const mesh=toMesh(parts,side==='replaced'?T.DoubleSide:side)
    mesh.visible=side!=='replaced'
    scene.add(mesh)
  }
  // Parts that turn or disappear follow their original.
  const pairs=[]
  function follow(o,geometry){
    const {shadowMaterial,shadowPicture}=o.userData
    const mesh=new T.Mesh(geometry,shadowPicture??material(o.material.side))
    if(shadowMaterial)mesh.customDepthMaterial=shadowMaterial
    mesh.castShadow=true
    mesh.matrixAutoUpdate=mesh.matrixWorldAutoUpdate=false
    scene.add(mesh)
    pairs.push([o,mesh])
  }
  for(const root of moving)root.traverse(o=>{if(o.isMesh&&o.castShadow)follow(o,o.userData.shadow??o.geometry)})
  const known=new Set()
  function sync(){
    // Furniture is built when its phase is first shown.
    for(const o of layers.flatMap(layer=>layer.children)){
      if(known.has(o))continue
      known.add(o)
      if(!o.isMesh||!o.castShadow||flat(o.geometry,o.matrixWorld))continue
      // Leaves share their geometry, so the number that is drawn follows the season.
      if(!o.userData.furniture)follow(o,o.userData.shadow??o.geometry)
      else{
        const {position,index}=simplify(o.userData.shadow??o.geometry,o.matrixWorld,o.userData.shadow?0:.01)
        follow(o,toMesh([{position,index}],T.FrontSide).geometry)
      }
    }
    for(const [o,mesh] of pairs){
      o.updateWorldMatrix(true,false)
      mesh.matrixWorld.copy(o.matrixWorld)
      mesh.visible=o.visible
    }
  }
  function draw(){
    sync()
    light.position.copy(sun.position)
    light.target.position.copy(sun.target.position)
    const previous=renderer.getRenderTarget(),xr=renderer.xr.enabled
    renderer.xr.enabled=false
    renderer.shadowMap.needsUpdate=true
    try{
      renderer.setRenderTarget(target)
      renderer.render(scene,camera)
    }finally{
      renderer.setRenderTarget(previous)
      renderer.xr.enabled=xr
    }
  }
  // What stands in the way of the sky: the fixed parts and each structure, without the vine.
  function casters(){
    sync()
    const of=name=>pairs.filter(([o])=>o.userData.design===name&&!o.userData.vine).map(([,mesh])=>mesh)
    return {fixed:scene.children.filter(o=>o.isMesh&&!pairs.some(([,mesh])=>mesh===o)),pergola:of('pergola'),shelter:of('shelter')}
  }
  return {draw,scene,casters}
}
