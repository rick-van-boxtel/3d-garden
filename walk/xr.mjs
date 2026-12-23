import * as T from 'three'
import {ground} from './navigation.mjs'

// Only request tracking in response to a gesture. A local-floor space keeps the
// user's natural eye height. The rig provides virtual steps independent of tracking.
export async function headset({renderer,scene,rig,camera,route,mode,message},env=globalThis){
  const button=env.document.querySelector('#vr')
  if(!env.navigator.xr||!env.isSecureContext)return
  try{if(!await env.navigator.xr.isSessionSupported('immersive-vr'))return}catch{return}
  const xr=renderer.xr
  xr.enabled=true
  xr.setFramebufferScaleFactor(.78)
  xr.setReferenceSpaceType('local-floor')
  const controllers=[]
  const origin=new T.Vector3(),dir=new T.Vector3(),head=new T.Vector3()
  function place(position){
    xr.getCamera().getWorldPosition(head)
    rig.position.x+=position.x-head.x
    rig.position.z+=position.z-head.z
    rig.updateMatrixWorld()
  }
  function aim(controller,ring){
    controller.getWorldPosition(origin)
    dir.set(0,0,-1).transformDirection(controller.matrixWorld)
    const distance=(ground-origin.y)/dir.y
    if(dir.y>-.06||distance<=0||distance>12){ring.visible=false;return false}
    ring.position.copy(origin).addScaledVector(dir,distance)
    ring.position.y=ground+.03
    const ok=route().free(ring.position.x,ring.position.z)
    ring.visible=true
    ring.material.color.setHex(ok?0x84ed81:0xe75638)
    return ok
  }
  for(const i of [0,1]){
    const controller=xr.getController(i)
    rig.add(controller)
    const ring=new T.Mesh(new T.RingGeometry(.078,.106,32),new T.MeshBasicMaterial({side:T.DoubleSide}))
    ring.rotation.x=-Math.PI/2
    ring.visible=false
    scene.add(ring)
    let handedness
    controller.addEventListener('connected',e=>{handedness=e.data.handedness})
    controller.addEventListener('select',()=>{if(aim(controller,ring))place(ring.position)})
    controller.addEventListener('squeeze',()=>{
      const pivot=xr.getCamera().getWorldPosition(new T.Vector3())
      rig.rotation.y+=(handedness==='left'?1:-1)*Math.PI/6
      rig.updateMatrixWorld(true)
      // Use the physical head offset when turning, including away from the origin.
      camera.getWorldPosition(head)
      rig.position.x+=pivot.x-head.x
      rig.position.z+=pivot.z-head.z
    })
    controllers.push({controller,ring})
  }
  button.hidden=false
  env.document.querySelector('#support').textContent='VR is beschikbaar. Kies eerst je tuinversie, seizoen en startplek. Sluit deze uitleg en tik op VR.'
  button.onclick=async()=>{
    button.disabled=true
    let session
    try{
      session=await env.navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor']})
      await xr.setSession(session)
    }catch{
      if(session)await session.end().catch(()=>{})
      message('VR kon niet starten. Controleer de toestemming en de vloerinstelling van je bril.')
    }finally{button.disabled=false}
  }
  xr.addEventListener('sessionstart',()=>mode(true))
  xr.addEventListener('sessionend',()=>{
    for(const {ring} of controllers)ring.visible=false
    mode(false)
  })
  return ()=>{
    for(const {controller,ring} of controllers){
      if(controller.visible)aim(controller,ring)
      else ring.visible=false
    }
  }
}
