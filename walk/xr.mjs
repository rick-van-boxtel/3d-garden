import * as T from 'three'

const reach=12,pace=1.5,turn=Math.PI/6

// The state of a stick on a controller, without the small drift around its middle.
export function stick(source){
  const axes=source?.gamepad?.axes??[],[x=0,y=0]=axes.length>2?axes.slice(2):axes
  const far=Math.hypot(x,y),dead=.15
  return far<dead?[0,0]:[x,y].map(v=>v/far*Math.min(1,(far-dead)/(.95-dead)))
}

// The sharpest picture that the headset can keep up with. `scale` is the share of the
// pixels in each direction, `edge` how much coarser the corners of the eyes are drawn.
// Coarse edges flicker with the smallest movement: at half the pixels leaves and lines
// flicker more than twice as much. So they come last.
export const steps=[{scale:1,edge:0},{scale:.9,edge:0},{scale:.82,edge:0},{scale:.75,edge:0},{scale:.7,edge:.33},{scale:.62,edge:.67}]
export function governor(start=1){
  let at=Math.min(steps.length-1,Math.max(0,start)),count=0,sum=0,calm=0,tries=0,mean=0
  return {
    get at(){return at},
    // Pictures per second, lately.
    get rate(){return mean?Math.round(1000/mean):0},
    // Milliseconds since the last picture, and how long one may take. Returns whether to change.
    pass(time,budget){
      // The menu of the headset was open, or the garden was still loading.
      if(!(time>0)||time>250)return false
      sum+=time
      if(++count<45)return false
      mean=sum/count
      sum=count=0
      if(mean>budget*1.12){
        calm=0
        if(at===steps.length-1)return false
        at++
        return true
      }
      // Try a sharper picture again after a while, but not over and over.
      if(++calm<24*(1+tries)||!at||tries>2)return false
      calm=0
      tries++
      at--
      return true
    }
  }
}

function panel(document){
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d')
  canvas.width=1024;canvas.height=600
  c.fillStyle='rgba(24,32,27,.94)'
  c.beginPath();c.roundRect(4,4,1016,592,44);c.fill()
  c.fillStyle='#fff'
  c.font='600 54px Manrope,sans-serif'
  c.fillText('Zo loop je rond',64,104)
  const rows=[['Linkerstick','lopen'],['Rechterstick','opzij draait, vooruit loopt'],['Trekker','spring naar de groene ring'],
    ['Trekker op een stoel','gaan zitten'],['B of Y','deze uitleg tonen of sluiten']]
  rows.forEach(([key,text],i)=>{
    c.fillStyle='#a9e39b';c.font='600 38px Manrope,sans-serif';c.fillText(key,64,196+i*82)
    c.fillStyle='#fff';c.font='500 38px Manrope,sans-serif';c.fillText(text,484,196+i*82)
  })
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const mesh=new T.Mesh(new T.PlaneGeometry(1.1,.645),new T.MeshBasicMaterial({map,transparent:true,depthTest:false,fog:false}))
  mesh.renderOrder=20
  mesh.visible=false
  return mesh
}

// Only request tracking in response to a gesture. A local-floor space keeps the user's
// natural eye height. The rig provides virtual steps independent of tracking.
// `start` gives the pose to begin with, `moved` hears where the head is.
export async function headset({renderer,scene,rig,camera,route,start,moved,mode,message},env=globalThis){
  const button=env.document.querySelector('#vr')
  if(!env.navigator.xr||!env.isSecureContext)return
  try{if(!await env.navigator.xr.isSessionSupported('immersive-vr'))return}catch{return}
  const xr=renderer.xr,memory='tuin33.scherpte'
  let level=1,last={}
  try{last=JSON.parse(env.localStorage?.getItem(memory))??{};level=last.level??1}catch{/* Start without a memory. */}
  xr.enabled=true
  xr.setReferenceSpaceType('local-floor')
  const head=new T.Vector3(),ahead=new T.Vector3(),origin=new T.Vector3(),dir=new T.Vector3()
  let session,placed=false,sit=null,turned=false,held=false,help=null,helped=0,pacer=governor(level),size=1
  const look=()=>{
    rig.updateMatrixWorld(true)
    head.copy(camera.position)
    rig.localToWorld(head)
  }
  const facing=()=>{
    ahead.set(0,0,-1).applyQuaternion(camera.quaternion).transformDirection(rig.matrixWorld)
    return Math.atan2(-ahead.x,-ahead.z)
  }
  // Bring the head to a place on the floor, whatever the user does inside the room.
  function place(x,z,seat=null){
    look()
    rig.position.x+=x-head.x
    rig.position.z+=z-head.z
    // Lower the eyes to the height of the seat. Someone who really sits barely notices.
    sit=seat?seat.sit-camera.position.y:null
    settle(x,z)
  }
  function settle(x,z){
    rig.position.y=route().level(z)+(sit??0)
    look()
    moved({x,z,yaw:facing()})
  }
  function spin(angle){
    look()
    const {x,z}=head
    rig.rotation.y+=angle
    look()
    rig.position.x+=x-head.x
    rig.position.z+=z-head.z
    rig.updateMatrixWorld(true)
  }
  function step(forward,right,time){
    look()
    if(sit!==null){
      // Leave the seat for the free place next to it.
      const [x,z]=route().nearest(...(seated?.out??[head.x,head.z]))
      seated=null
      place(x,z)
    }
    const yaw=facing(),c=Math.cos(yaw),s=Math.sin(yaw),k=pace*time/Math.max(1,Math.hypot(forward,right))
    // The head may lean over a table. Then walk from the free place beside it.
    const [x,z]=route().nearest(head.x,head.z)
    const [u,v]=route().step(x,z,k*(right*c-forward*s),-k*(right*s+forward*c))
    rig.position.x+=u-x
    rig.position.z+=v-z
  }
  let seated=null
  const controllers=[0,1].map(i=>{
    const controller=xr.getController(i),grip=xr.getControllerGrip?.(i)
    const ring=new T.Mesh(new T.RingGeometry(.10,.15,40).rotateX(-Math.PI/2),new T.MeshBasicMaterial({color:0x84ed81,fog:false}))
    const beam=new T.Mesh(new T.CylinderGeometry(.002,.004,1,6,1,true).rotateX(-Math.PI/2).translate(0,0,-.5),
      new T.MeshBasicMaterial({color:0xdff7dc,fog:false}))
    ring.visible=beam.visible=false
    scene.add(ring)
    controller.add(beam)
    rig.add(controller)
    if(grip){
      grip.add(new T.Mesh(new T.CapsuleGeometry(.017,.085,4,10).rotateX(Math.PI/2),new T.MeshBasicMaterial({color:0x2b302d})))
      rig.add(grip)
    }
    const own={controller,ring,beam,source:null,goal:null}
    controller.addEventListener('connected',e=>{own.source=e.data})
    controller.addEventListener('disconnected',()=>{own.source=null})
    controller.addEventListener('select',()=>{
      aim(own)
      if(!own.goal)return
      if(help)help.visible=false
      seated=own.goal.seat?.pose??null
      if(seated){look();spin(seated.yaw-facing())}
      place(own.goal.x,own.goal.z,seated)
    })
    controller.addEventListener('squeeze',()=>spin((own.source?.handedness==='left'?1:-1)*turn))
    return own
  })
  // Point at the floor or at a seat.
  function aim(own){
    const {controller,ring,beam}=own
    rig.updateMatrixWorld(true)
    controller.getWorldPosition(origin)
    dir.set(0,0,-1).transformDirection(controller.matrixWorld)
    own.goal=null
    const ray=[origin.toArray(),dir.toArray()],seat=route().seat(...ray)
    let far=2.5
    if(seat){
      const {x,z}=seat.pose
      own.goal={x,z,seat}
      ring.position.set(x,seat.top+.02,z)
    }else if(dir.y<-.04){
      const spot=route().target(...ray)
      if(spot&&Math.hypot(spot[0]-origin.x,spot[1]-origin.z)<reach){
        own.goal={x:spot[0],z:spot[1]}
        ring.position.set(spot[0],route().level(spot[1])+.012,spot[1])
      }
    }
    if(own.goal)far=origin.distanceTo(ring.position)
    ring.visible=!!own.goal
    beam.visible=true
    beam.scale.z=Math.max(.1,far)
  }
  function showHelp(){
    if(!help)scene.add(help=panel(env.document))
    look()
    const yaw=facing()
    help.position.set(head.x-1.5*Math.sin(yaw),head.y-.12,head.z-1.5*Math.cos(yaw))
    help.rotation.set(0,yaw,0)
    help.visible=true
    helped=0
  }
  function sharpness(frame){
    const {scale,edge}=steps[pacer.at]
    xr.setFoveation?.(edge)
    // The size of the picture itself is fixed until the next visit, but part of it can be used.
    const views=frame?.getViewerPose(xr.getReferenceSpace())?.views??[]
    for(const view of views)view.requestViewportScale?.(Math.min(1,scale/size))
  }
  // How it went last time, for a question about a slow or empty picture.
  function report(){
    env.document.querySelector('#support').textContent='VR is beschikbaar. Kies eerst je tuinversie, seizoen en startplek. Sluit deze uitleg en tik op VR.'+
      (last.rate?` Vorige keer: ${last.rate} beelden per seconde, scherpte ${Math.round(steps[level].scale*100)}%.`:'')+(last.error?` Fout: ${last.error}`:'')
  }
  function keep(){try{env.localStorage?.setItem(memory,JSON.stringify(last))}catch{/* Nothing to compare with next time. */}}
  button.hidden=false
  report()
  button.onclick=async()=>{
    button.disabled=true
    session=null
    try{
      session=await env.navigator.xr.requestSession('immersive-vr',{requiredFeatures:['local-floor']})
      // From here on the headset shows its own loading screen until the first picture. So
      // wait for nothing else: a promise that hangs would keep the user there forever.
      pacer=governor(level)
      size=steps[pacer.at].scale
      xr.setFramebufferScaleFactor(1.2*size)
      last={level}
      await xr.setSession(session)
      const rates=session.supportedFrameRates
      if(rates&&Array.from(rates).includes(72))session.updateTargetFrameRate(72).catch(()=>{/* Keeps its own pace. */})
    }catch(e){
      last.error=String(e?.message??e).slice(0,160)
      keep()
      report()
      if(session)await session.end().catch(()=>{})
      message('VR kon niet starten. Controleer de toestemming en de vloerinstelling van je bril.')
    }finally{button.disabled=false}
  }
  xr.addEventListener('sessionstart',()=>{
    placed=false
    seated=null
    sit=null
    mode(true)
  })
  xr.addEventListener('sessionend',()=>{
    for(const {ring,beam} of controllers)ring.visible=beam.visible=false
    if(help)help.visible=false
    level=pacer.at
    last={...last,level,rate:pacer.rate}
    keep()
    report()
    mode(false)
  })
  // Call this before every picture in the headset.
  function tick(time,passed,frame){
    // The first picture tells where the head is. Then stand where the walk was.
    if(!placed){
      if(!camera.position.lengthSq())return
      placed=true
      const pose=start()
      look()
      spin(pose.yaw-facing())
      seated=pose.sit?pose:null
      place(pose.x,pose.z,seated)
      showHelp()
      sharpness(frame)
    }
    const hands=controllers.filter(o=>o.source)
    const by=side=>hands.find(o=>o.source.handedness===side)?.source
    const [lx,ly]=stick(by('left')),[rx,ry]=stick(by('right'))
    // Sideways on the right stick turns in steps, which is easier on the stomach.
    if(Math.abs(rx)<.4)turned=false
    else if(!turned&&Math.abs(rx)>.7&&Math.abs(rx)>Math.abs(ry)){turned=true;spin(-Math.sign(rx)*turn)}
    const forward=-ly-(Math.abs(ry)>Math.abs(rx)?ry:0)
    if(forward||lx){
      step(Math.max(-1,Math.min(1,forward)),lx,time)
      helped+=time
      if(help&&helped>1.2)help.visible=false
    }
    const pressed=hands.some(o=>o.source.gamepad?.buttons[5]?.pressed)
    if(pressed&&!held){
      if(help?.visible)help.visible=false
      else showHelp()
    }
    held=pressed
    look()
    settle(head.x,head.z)
    for(const own of controllers){
      if(own.source&&own.controller.visible)aim(own)
      else own.ring.visible=own.beam.visible=false
    }
    if(pacer.pass(passed,1000/(session?.frameRate||72)))sharpness(frame)
  }
  // Whatever goes wrong here, the picture itself must go on.
  return (time,passed=0,frame=null)=>{
    try{tick(time,passed,frame)}catch(e){
      if(last.error)return
      last.error=String(e?.message??e).slice(0,160)
      keep()
      console.error(e)
    }
  }
}
