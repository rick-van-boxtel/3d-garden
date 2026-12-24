import * as T from 'three'

const reach=12,pace=1.5,turn=Math.PI/6

// The state of a stick on a controller, without the small drift around its middle.
export function stick(source){
  const axes=source?.gamepad?.axes??[],[x=0,y=0]=axes.length>2?axes.slice(2):axes
  const far=Math.hypot(x,y),dead=.15
  return far<dead?[0,0]:[x,y].map(v=>v/far*Math.min(1,(far-dead)/(.95-dead)))
}

// How many pixels a picture gets in each direction, compared with what the browser finds
// enough. The screen of a Quest 2 shows more than that: below 1.4 everything further away
// looks blurred. The user picks one with A or X.
export const steps=[1.7,1.4,1.15]
export const names=['hoog','midden','laag']
// Measures the speed. Only a picture that really stutters lowers the sharpness by itself,
// after the first seconds, in which the garden is still being prepared.
export function governor(start=0){
  let at=Math.min(steps.length-1,Math.max(0,start)),total=0,count=0,sum=0,rate=0
  return {
    get at(){return at},
    // Pictures per second, lately.
    get rate(){return rate},
    choose(value){at=value;total=count=sum=0},
    // Milliseconds since the last picture. Returns whether the sharpness changed.
    pass(time){
      // The menu of the headset was open.
      if(!(time>0)||time>1000)return false
      total+=time
      sum+=time
      count++
      if(sum<1000*(total>8000?4:1))return false
      rate=Math.round(1000*count/sum)
      sum=count=0
      if(total<8000||rate>=40||at===steps.length-1)return false
      at++
      total=0
      return true
    }
  }
}

function panel(document){
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d')
  canvas.width=1024;canvas.height=730
  const rows=[['Linkerstick','lopen'],['Rechterstick','opzij draait, vooruit loopt'],['Trekker','spring naar de groene ring'],
    ['Trekker op een stoel','gaan zitten'],['A of X','andere scherpte'],['B of Y','deze uitleg tonen of sluiten']]
  function draw(state){
    c.clearRect(0,0,1024,730)
    c.fillStyle='rgba(24,32,27,.94)'
    c.beginPath();c.roundRect(4,4,1016,722,44);c.fill()
    c.fillStyle='#fff'
    c.font='600 54px Manrope,sans-serif'
    c.fillText('Zo loop je rond',64,104)
    rows.forEach(([key,text],i)=>{
      c.fillStyle='#a9e39b';c.font='600 38px Manrope,sans-serif';c.fillText(key,64,190+i*78)
      c.fillStyle='#fff';c.font='500 38px Manrope,sans-serif';c.fillText(text,484,190+i*78)
    })
    c.fillStyle='#cfd8d1';c.font='500 34px Manrope,sans-serif';c.fillText(state,64,676)
  }
  draw('')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const mesh=new T.Mesh(new T.PlaneGeometry(1.1,.784),new T.MeshBasicMaterial({map,transparent:true,depthTest:false,fog:false}))
  mesh.renderOrder=20
  mesh.visible=false
  let shown=''
  mesh.userData.tell=state=>{
    if(state===shown)return
    draw(shown=state)
    map.needsUpdate=true
  }
  return mesh
}

// Only request tracking in response to a gesture. A local-floor space keeps the user's
// natural eye height. The rig provides virtual steps independent of tracking.
// `start` gives the pose to begin with, `moved` hears where the head is.
export async function headset({renderer,scene,rig,camera,route,start,moved,mode,message},env=globalThis){
  const button=env.document.querySelector('#vr')
  if(!env.navigator.xr||!env.isSecureContext)return
  try{if(!await env.navigator.xr.isSessionSupported('immersive-vr'))return}catch{return}
  const xr=renderer.xr,memory='tuin33.beeld'
  let level=0,last={}
  try{last=JSON.parse(env.localStorage?.getItem(memory))??{};level=last.level??0}catch{/* Start without a memory. */}
  xr.enabled=true
  xr.setReferenceSpaceType('local-floor')
  const head=new T.Vector3(),ahead=new T.Vector3(),origin=new T.Vector3(),dir=new T.Vector3()
  let session,placed=false,sit=null,turned=false,held=false,help=null,helped=0,pacer=governor(level),pushed=false,room=steps[0],wide=0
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
    // Use a part of the picture for the steps below the sharpest.
    const views=frame?.getViewerPose(xr.getReferenceSpace())?.views??[]
    for(const view of views)view.requestViewportScale?.(Math.min(1,steps[pacer.at]/room))
  }
  // What the headset really does, on the board and afterwards in the help text.
  function state(){
    const {z=0,w=0}=xr.getCamera?.().cameras?.[0]?.viewport??{}
    wide=Math.max(wide,z)
    return `Scherpte ${names[pacer.at]} · ${z} × ${w} · ${pacer.rate||'…'} beelden per seconde`
  }
  // Not every browser can use a part of the picture. Then the choice counts from the next
  // start, with a picture of that size.
  const stuck=()=>(xr.getCamera?.().cameras?.[0]?.viewport.z??0)>=.98*wide
  // How it went last time, for a question about a slow or empty picture.
  function report(){
    env.document.querySelector('#support').textContent='VR is beschikbaar. Kies eerst je tuinversie, seizoen en startplek. Sluit deze uitleg en tik op VR.'+
      (last.state?` Vorige keer: ${last.state}.`:'')+(last.error?` Fout: ${last.error}`:'')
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
      // Three.js starts with the edges of the picture as coarse as they come, and those
      // flicker with the smallest movement.
      xr.setFoveation?.(0)
      room=last.fixed?steps[level]:steps[0]
      wide=0
      xr.setFramebufferScaleFactor(room)
      last={level,fixed:last.fixed}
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
    const now=state()
    if(steps[pacer.at]<room)last.fixed=stuck()
    last={...last,level,state:now}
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
    const sharper=hands.some(o=>o.source.gamepad?.buttons[4]?.pressed)
    if(sharper&&!pushed){
      level=(pacer.at+1)%steps.length
      pacer.choose(level)
      sharpness(frame)
      if(!help?.visible)showHelp()
    }
    pushed=sharper
    if(help?.visible)help.userData.tell(state())
    look()
    settle(head.x,head.z)
    for(const own of controllers){
      if(own.source&&own.controller.visible)aim(own)
      else own.ring.visible=own.beam.visible=false
    }
    if(pacer.pass(passed))sharpness(frame)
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
