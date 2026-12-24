import {paint} from './loading.mjs'

// Resolves when the graphics chip has finished everything it was given so far.
export async function settled(gl){
  const fence=gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE,0)
  if(!fence)return
  gl.flush()
  const end=performance.now()+4000
  while(performance.now()<end){
    const state=gl.clientWaitSync(fence,0,0)
    if(state!==gl.TIMEOUT_EXPIRED)break
    await paint()
  }
  gl.deleteSync(fence)
}

// Compile all materials while the page stays responsive, where the browser supports it.
export async function compile(renderer,scene,camera,report){
  let busy=true
  const job=renderer.compileAsync(scene,camera).finally(()=>{busy=false})
  while(busy){
    const {programs}=renderer.info
    report(programs.filter(p=>p.isReady()).length/Math.max(1,programs.length))
    await Promise.race([job,paint()])
  }
  await job
}

// Send the model to the graphics chip in small portions. The first real picture then
// has nothing left to prepare, and neither has the first look over your shoulder.
export async function upload(renderer,scene,camera,report){
  const meshes=[]
  scene.traverseVisible(o=>{if(o.isMesh)meshes.push(o)})
  const before=meshes.map(o=>[o.layers.mask,o.frustumCulled])
  // Blocks of one mesh share their points, see split.mjs.
  const met=new Set(),sizes=new Map(meshes.map(o=>{
    const {position}=o.geometry.attributes,known=met.has(position)
    met.add(position)
    return [o,known?0:position.count]
  })),size=o=>sizes.get(o)
  const total=meshes.reduce((n,o)=>n+size(o),0)
  // The loading screen covers the canvas, so a tiny picture will do.
  const ratio=renderer.getPixelRatio()
  renderer.setPixelRatio(ratio/16)
  try{
    // Layer 31 is seen by no camera, so only the current portion is drawn.
    for(const o of meshes){o.layers.set(31);o.frustumCulled=false}
    let sent=0
    for(let i=0;i<meshes.length;){
      const portion=[]
      let n=0
      while(i<meshes.length&&(!portion.length||n+size(meshes[i])<150000&&portion.length<90)){
        n+=size(meshes[i])
        portion.push(i++)
      }
      for(const k of portion)meshes[k].layers.mask=before[k][0]
      renderer.render(scene,camera)
      for(const k of portion)meshes[k].layers.set(31)
      await settled(renderer.getContext())
      sent+=n
      report(sent/total)
      await paint()
    }
  }finally{
    renderer.setPixelRatio(ratio)
    meshes.forEach((o,k)=>{[o.layers.mask,o.frustumCulled]=before[k]})
  }
}
