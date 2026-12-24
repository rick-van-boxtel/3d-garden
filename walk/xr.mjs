import * as T from 'three'

// The eyes of someone of 1.89 m, who this garden is for.
const eye=1.78
const reach=12,pace=1.5,turn=Math.PI/6

// The state of a stick on a controller, without the small drift around its middle.
export function stick(source){
  const axes=source?.gamepad?.axes??[],[x=0,y=0]=axes.length>2?axes.slice(2):axes
  const far=Math.hypot(x,y),dead=.15
  return far<dead?[0,0]:[x,y].map(v=>v/far*Math.min(1,(far-dead)/(.95-dead)))
}

// How many pixels a picture gets in each direction, compared with what the browser finds
// enough. The screen of a Quest 2 shows more than that: below 1.4 everything further away
// starts to look blurred. The user picks one with A or X.
export const steps=[1.7,1.55,1.4,1.27,1.15]
// Measures the speed and lowers the sharpness when the picture stutters. Behind the loading
// screen it tries short periods, until one goes well. After that it only acts when it lasts.
export function governor(start=0){
  let at=Math.min(steps.length-1,Math.max(0,start)),count=0,sum=0,rate=0,sure=false,trying=true,held=false
  const again=()=>{sum=trying?-500:0;count=0}
  again()
  return {
    first:at,
    get at(){return at},
    // Pictures per second, lately.
    get rate(){return rate},
    // Whether a trial has shown that this sharpness is all right.
    get sure(){return sure},
    // A sharpness that is picked by hand stays. Only someone who sees a slide show is helped.
    choose(value){at=value;rate=0;sure=held=true;trying=false;again()},
    // The trial is over.
    begin(){trying=false;again()},
    // Milliseconds since the last picture. Returns whether the sharpness changed.
    pass(time){
      // The menu of the headset was open.
      if(!(time>0)||time>1000)return false
      sum+=time
      if(sum<=0)return false
      count++
      if(sum<(trying?800:held?1500:2500))return false
      rate=Math.round(1000*count/sum)
      const last=at===steps.length-1,fine=rate>=(trying?55:held?15:45)
      if(fine||last){sure=true;trying=false}
      again()
      if(fine||last)return false
      at++
      return true
    }
  }
}
// Darkness around the head with a line of text, that stays in front of the eyes.
function curtain(document){
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d')
  canvas.width=1024;canvas.height=256
  c.textAlign='center'
  c.fillStyle='#fff';c.font='600 64px Manrope,sans-serif';c.fillText('Je tuin wordt klaargezet',512,96)
  c.fillStyle='#cfd8d1';c.font='500 40px Manrope,sans-serif';c.fillText('Dit duurt een paar tellen',512,172)
  const map=new T.CanvasTexture(canvas),group=new T.Group()
  map.colorSpace=T.SRGBColorSpace
  // The garden is drawn behind it all the while, to see how fast that goes.
  const over={transparent:true,depthTest:false,depthWrite:false,fog:false,toneMapped:false}
  const part=(shape,material,order)=>{
    const mesh=new T.Mesh(shape,new T.MeshBasicMaterial({...over,...material}))
    mesh.renderOrder=order
    mesh.frustumCulled=false
    group.add(mesh)
    return mesh
  }
  part(new T.SphereGeometry(.6,16,12),{color:0x18201b,side:T.BackSide},30)
  part(new T.PlaneGeometry(1,.25),{map},31).position.set(0,.04,-1.5)
  part(new T.PlaneGeometry(.5,.012),{color:0x47524a},31).position.set(0,-.13,-1.5)
  const bar=part(new T.PlaneGeometry(.5,.012).translate(.25,0,0),{color:0xa9e39b},32)
  bar.position.set(-.25,-.13,-1.5)
  group.userData.set=(share,opacity=1)=>{
    bar.scale.x=Math.max(.01,share)
    for(const o of group.children)o.material.opacity=opacity
    group.visible=opacity>0
  }
  return group
}

// Coarser edges of the picture, in thirds. At a high sharpness those edges still have as many
// pixels as the lower ones have in the middle, and that saves a lot of drawing.
export const edges=at=>steps[at]>=1.4?.67:.33

function panel(document){
  const canvas=document.createElement('canvas'),c=canvas.getContext('2d')
  canvas.width=1024;canvas.height=730
  const rows=[['Linkerstick','lopen'],['Rechterstick','opzij draait, vooruit loopt'],['Trekker','spring naar de groene ring'],
    ['Trekker op een stoel','gaan zitten'],['Een stick indrukken','staan op ooghoogte'],['A of X','andere scherpte kiezen'],['B of Y','deze uitleg tonen of sluiten']]
  function draw(state){
    c.clearRect(0,0,1024,730)
    c.fillStyle='rgba(24,32,27,.94)'
    c.beginPath();c.roundRect(4,4,1016,722,44);c.fill()
    c.fillStyle='#fff'
    c.font='600 54px Manrope,sans-serif'
    c.fillText('Zo loop je rond',64,104)
    rows.forEach(([key,text],i)=>{
      c.fillStyle='#a9e39b';c.font='600 38px Manrope,sans-serif';c.fillText(key,64,182+i*70)
      c.fillStyle='#fff';c.font='500 38px Manrope,sans-serif';c.fillText(text,484,182+i*70)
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
export async function headset({renderer,scene,rig,camera,route,start,moved,mode,message,ready=()=>true},env=globalThis){
  const button=env.document.querySelector('#vr')
  if(!env.navigator.xr||!env.isSecureContext)return
  try{if(!await env.navigator.xr.isSessionSupported('immersive-vr'))return}catch{return}
  const xr=renderer.xr,memory='tuin33.scherp.2'
  let level=0,last={}
  try{last=JSON.parse(env.localStorage?.getItem(memory))??{};level=last.level??0}catch{/* Start without a memory. */}
  xr.enabled=true
  xr.setReferenceSpaceType('local-floor')
  const head=new T.Vector3(),ahead=new T.Vector3(),origin=new T.Vector3(),dir=new T.Vector3()
  let session,placed=false,sit=null,turned=false,held=false,help=null,helped=0,pacer=governor(level),pushed=false,room=steps[0],wide=0,cover=null,phase='',since=0,culled=[],lift=0,here=null,shifted=false,upright=false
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
  // Someone on a real chair, or a headset that has the floor wrong, would see the garden from
  // the height of a child. Then raise the eyes to those of a standing person.
  function stand(always=false){
    lift=always||camera.position.y<1.5?Math.max(0,eye-camera.position.y):0
  }
  function settle(x,z){
    // Not on top of the real height once the user does get up.
    lift=Math.min(lift,Math.max(0,eye+.1-camera.position.y))
    rig.position.y=route().level(z)+(sit??lift)
    look()
    moved(here={x,z,yaw:facing()})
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
      stand()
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
      if(phase)return
      aim(own)
      if(!own.goal)return
      if(help)help.visible=false
      seated=own.goal.seat?.pose??null
      if(seated){look();spin(seated.yaw-facing())}
      place(own.goal.x,own.goal.z,seated)
    })
    controller.addEventListener('squeeze',()=>phase||spin((own.source?.handedness==='left'?1:-1)*turn))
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
    xr.setFoveation?.(edges(pacer.at))
  }
  // What the headset really does, on the board and afterwards in the help text.
  function state(){
    const {z=0,w=0}=xr.getCamera?.().cameras?.[0]?.viewport??{}
    wide=Math.max(wide,z)
    return `Scherpte ${steps.length-pacer.at} van ${steps.length} · ${z} × ${w} · ${pacer.rate||'…'} beelden per seconde`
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
      const first=last.fixed&&!last.chosen?Math.max(level,last.found??0):level
      pacer=governor(first)
      if(last.chosen)pacer.choose(first)
      // Three.js starts with the edges of the picture as coarse as they come, and those
      // flicker with the smallest movement.
      xr.setFoveation?.(edges(first))
      room=last.fixed?steps[first]:steps[0]
      wide=0
      xr.setFramebufferScaleFactor(room)
      last={level,chosen:last.chosen,fixed:last.fixed,found:last.found}
      await xr.setSession(session)
      // The user held the button that puts the view straight.
      xr.getReferenceSpace?.()?.addEventListener?.('reset',()=>{shifted=true})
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
    placed=shifted=false
    seated=null
    sit=null
    phase='cover'
    since=0
    if(!cover)camera.add(cover=curtain(env.document))
    cover.userData.set(0)
    mode(true)
  })
  xr.addEventListener('sessionend',()=>{
    uncull()
    cover?.userData.set(0,0)
    phase=''
    for(const {ring,beam} of controllers)ring.visible=beam.visible=false
    if(help)help.visible=false
    const now=state()
    if(steps[pacer.at]<room)last.fixed=stuck()
    last={...last,level,state:now}
    keep()
    report()
    mode(false)
  })
  function uncull(){
    for(const o of culled)o.frustumCulled=true
    culled=[]
  }
  // The first seconds, behind the curtain. A picture that stutters makes people sick, so
  // nobody sees the garden before it runs smoothly.
  function prepare(passed,frame){
    since+=Math.min(passed,1000)
    state()
    if(phase==='cover'){
      // The curtain is in place. Draw everything around once, also what is behind you, so
      // there is nothing left to prepare when you turn your head.
      scene.traverseVisible(o=>{if(o.isMesh&&o.frustumCulled){o.frustumCulled=false;culled.push(o)}})
      phase='all'
    }else if(phase==='all'){
      uncull()
      phase='copy'
    }else if(phase==='copy'){
      if(ready()||since>25000)phase='try'
    }else if(phase==='try'){
      const before=pacer.at
      if(pacer.pass(passed)){
        // Not every browser can use a part of the picture. Then going on tells nothing, but
        // the next start can be one step lower.
        if(before>pacer.first&&stuck()){last.fixed=true;last.found=pacer.first+1;pacer.choose(before);phase='open'}
        else sharpness(frame)
      }
      if(pacer.sure||since>30000)phase='open'
      if(phase==='open'){
        pacer.begin()
        since=0
        // By now the headset knows for certain how high it is.
        stand()
        place(here.x,here.z,seated)
        showHelp()
      }
    }else{
      const seen=1-since/600
      cover.userData.set(1,Math.max(0,seen))
      if(seen<=0)phase=''
      return
    }
    cover.userData.set(1-Math.exp(-since/2500))
  }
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
      stand()
      place(pose.x,pose.z,seated)
      sharpness(frame)
    }else if(shifted){
      // Stay in the same spot of the garden, and measure the height again.
      shifted=false
      const {x,z,yaw}=here
      look()
      spin(yaw-facing())
      stand()
      place(x,z,seated)
    }else if(phase)prepare(passed,frame)
    if(phase&&phase!=='open'){
      look()
      settle(head.x,head.z)
      return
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
    const press=hands.some(o=>o.source.gamepad?.buttons[3]?.pressed)
    if(press&&!upright){
      if(sit!==null)step(0,0,0)
      stand(true)
    }
    upright=press
    const pressed=hands.some(o=>o.source.gamepad?.buttons[5]?.pressed)
    if(pressed&&!held){
      if(help?.visible)help.visible=false
      else showHelp()
    }
    held=pressed
    const sharper=hands.some(o=>o.source.gamepad?.buttons[4]?.pressed)
    if(sharper&&!pushed){
      level=(pacer.at+1)%steps.length
      last.chosen=true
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
