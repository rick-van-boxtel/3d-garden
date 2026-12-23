import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {createElement,ChevronLeft,ChevronRight,ChevronUp,ChevronDown,Sun,ArrowLeft,Glasses,CircleHelp,X} from 'lucide'
import base from '../layout.json'
import {fitModel,layout,transforms} from '../measurements.mjs'
import {design} from '../design.mjs'
import {designLayer} from '../design-layer.mjs'
import {placement} from '../furniture.mjs'
import {daylight,direction,facadeBearing,timeText} from '../solar.mjs'
import {stage} from '../vines.mjs'
import {neighborhood} from '../neighbors.mjs'
import {surroundings} from '../sun-shadows.mjs'
import {route,ground,eye} from './navigation.mjs'
import {grass,contact,surfaces,skyDome} from './materials.mjs'
import {headset} from './xr.mjs'

const $=selector=>document.querySelector(selector)
const icons={left:ChevronLeft,right:ChevronRight,up:ChevronUp,down:ChevronDown,back:ArrowLeft,
  sun:Sun,vr:Glasses,help:CircleHelp,close:X}
for(const i of document.querySelectorAll('i[data-icon]')){
  i.replaceWith(createElement(icons[i.dataset.icon],{width:21,height:21,'aria-hidden':'true'}))
}
let timeout
function message(text){
  clearTimeout(timeout)
  $('#hint').textContent=text
  $('#hint').hidden=false
  timeout=setTimeout(()=>$('#hint').hidden=true,5500)
}
function failure(){
  $('#load').hidden=false
  $('#load div').innerHTML='<b>De wandeling kon niet starten</b><span>Controleer je verbinding en of je browser WebGL 2 ondersteunt.</span><a href="./#inrichting">Bekijk de vaste beelden</a>'
}
async function load(){
  const url=typeof DecompressionStream==='function'?'garden.glb.gz':'garden.glb'
  const response=await fetch(url)
  if(!response.ok)throw Error('Tuinmodel '+response.status)
  const data=await response.arrayBuffer()
  if(new DataView(data).getUint16(0)===0x1f8b)
    return new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  return data
}

async function start(){
  const canvas=$('canvas'),renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(66,1,.04,110)
  const rig=new T.Group()
  rig.add(camera)
  scene.add(rig)
  const keys=new Set()
  let dirty=true,proposed=true,immersive=false,bearing=facadeBearing,L=layout(base,{}),warning=''
  const redraw=()=>{dirty=true}
  try{
    L=layout(base,JSON.parse(localStorage.getItem('tuin33.metingen.1')||'{}'))
    const saved=localStorage.getItem('tuin33.tuinrichting')
    if(saved&&Number.isInteger(+saved)&&+saved>=0&&+saved<360)bearing=+saved
  }catch{warning='Opgeslagen maten onbruikbaar. Je ziet de basismaten.'}
  const model=await load()
  const {scene:root}=await new GLTFLoader().parseAsync(fitModel(model,base,L),'')
  const {lucht,reflect}=await surfaces(root)
  const layer=designLayer(root,redraw),plan=design(L,0,true,true)
  const sets=placement(L,plan)
  layer.rebuild(plan,'druif',{...sets,styles:{pergola:'zwart',shelter:'zwart'}})
  const context=surroundings(base),houses=neighborhood(base)
  context.moveFence(L.D)
  houses.attach(root)
  // The model is already fitted, the upper floors that replace it are not.
  const maps=transforms(base,L)
  root.traverse(o=>{
    if(o.name!=='Woning_Rij')return
    const {position}=o.geometry.attributes,[x,y,z]=maps[o.userData.layer]
    for(let i=0;i<position.count;i++)position.setXYZ(i,x(position.getX(i)),y(position.getY(i)),z(position.getZ(i)))
  })
  houses.fit(L)
  const blades=grass(L,plan.shelter),occlusion=contact(L,plan,sets)
  const sun=new T.DirectionalLight(),ambient=new T.HemisphereLight(0xfffcf6,0xcac1aa,1.52)
  const ray=new T.Vector3()
  scene.add(root,layer.root,houses.group,context.group,sun,sun.target,ambient,skyDome(lucht,ray),occlusion,...blades.meshes)
  scene.fog=new T.FogExp2(0xd3e0e6,.012)
  sun.target.position.set((L.X+L.left)/2,1.3,L.D/2)
  sun.castShadow=true
  const extent=Math.max(8,Math.hypot(L.X-L.left,L.D)/2+1)
  Object.assign(sun.shadow.camera,{left:-extent,right:extent,top:extent,bottom:-extent,near:.25,far:90})
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.mapSize.set(2048,2048)
  sun.shadow.normalBias=.007
  sun.shadow.bias=-.00009
  renderer.shadowMap.enabled=true
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.type=T.PCFSoftShadowMap
  const routes=[false,true].map(value=>route(L,plan,sets,value))
  const path=()=>routes[+proposed]
  let pose=path().pose('gazon'),spot='gazon',refresh
  function move(){
    rig.position.set(pose.x,ground,pose.z)
    rig.rotation.y=pose.yaw
    camera.position.set(0,eye,0)
    camera.rotation.set(pose.pitch,0,0)
    redraw()
  }
  function select(name){
    spot=name
    for(const b of document.querySelectorAll('[data-spot]'))b.setAttribute('aria-pressed',String(spot===b.dataset.spot))
  }
  for(const b of document.querySelectorAll('[data-spot]'))b.onclick=()=>{
    select(b.dataset.spot)
    pose=path().pose(spot)
    move()
  }
  function resize(){
    if(immersive)return
    renderer.setPixelRatio(Math.min(1.55,devicePixelRatio))
    renderer.setSize(innerWidth,innerHeight,false)
    camera.aspect=innerWidth/innerHeight
    camera.fov=innerWidth<innerHeight?83:66
    camera.updateProjectionMatrix()
    redraw()
  }
  window.addEventListener('resize',resize)
  function show(){
    const date=$('#date').value,minutes=Number($('#time').value)
    const position=daylight(date).position(minutes)
    ray.fromArray(direction(position,bearing))
    sun.position.copy(sun.target.position).addScaledVector(ray,46)
    const high=T.MathUtils.clamp(ray.y,0,1)
    sun.intensity=ray.y>0?1.39+high*1.78:0
    sun.color.setRGB(1,.79+.17*high,.59+.30*high)
    ambient.intensity=1.09+.73*high
    $('output').textContent=timeText(minutes)
    const phase=stage(date,'druif','verwacht')
    const p=proposed&&plan.pergola.valid,s=proposed&&plan.shelter.valid
    layer.display(p,s,phase.leaves,false,false,phase.clusters,phase.buds,{}, {},phase.canes)
    occlusion.visible=proposed
    blades.display(s,immersive)
    renderer.shadowMap.needsUpdate=true
    redraw()
    clearTimeout(refresh)
    refresh=setTimeout(()=>{
      if(!immersive){reflect(scene,renderer,L);redraw()}
    },320)
  }
  function change(value){
    proposed=value
    $('#now').setAttribute('aria-pressed',String(!value))
    $('#future').setAttribute('aria-pressed',String(value))
    if(!path().free(pose.x,pose.z)){
      const [x,z]=path().nearest(pose.x,pose.z)
      pose.x=x;pose.z=z
      select(null)
      move()
      message('Je staat net naast het nieuwe meubel of de paal.')
    }
    show()
  }
  $('#now').onclick=()=>change(false)
  $('#future').onclick=()=>change(true)
  $('#date').oninput=show
  $('#time').oninput=show
  $('#help').onclick=()=>{keys.clear();$('dialog').showModal()}
  const controls=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyS','KeyA','KeyD']
  window.addEventListener('keydown',e=>{
    if(!controls.includes(e.code)||e.altKey||e.ctrlKey||e.metaKey||immersive||$('dialog').open||
       e.target.matches('input,select'))return
    keys.add(e.code)
    e.preventDefault()
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',()=>keys.clear())
  for(const b of document.querySelectorAll('[data-key]')){
    b.onpointerdown=e=>{
      b.setPointerCapture(e.pointerId)
      keys.add(b.dataset.key)
    }
    b.onlostpointercapture=()=>keys.delete(b.dataset.key)
    b.oncontextmenu=e=>e.preventDefault()
  }
  let drag
  canvas.onpointerdown=e=>{
    canvas.focus()
    canvas.setPointerCapture(e.pointerId)
    drag=[e.clientX,e.clientY]
  }
  canvas.onpointermove=e=>{
    if(!drag||!canvas.hasPointerCapture(e.pointerId)||immersive)return
    pose.yaw+=(e.clientX-drag[0])*.005
    pose.pitch=T.MathUtils.clamp(pose.pitch+(e.clientY-drag[1])*.005,-1.47,1.47)
    drag=[e.clientX,e.clientY]
    move()
  }
  canvas.onlostpointercapture=()=>{drag=null}
  function mode(value){
    keys.clear()
    immersive=value
    blades.display(proposed&&plan.shelter.valid,value)
    if(value){
      camera.position.set(0,0,0)
      camera.rotation.set(0,0,0)
    }else{
      move()
      resize()
    }
  }
  let xrTick,prev=0
  headset({renderer,scene,rig,camera,route:path,mode,message}).then(tick=>xrTick=tick)
  function frame(t){
    const distance=1.28*Math.min(.05,Math.max(0,(t-prev)/1000))
    prev=t
    if(immersive)xrTick?.()
    else if(keys.size){
      const f=Number(keys.has('ArrowUp')||keys.has('KeyW'))-Number(keys.has('ArrowDown')||keys.has('KeyS'))
      const r=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'))
      const a=pose.yaw,c=Math.cos(a),s=Math.sin(a),k=distance/Math.max(1,Math.hypot(f,r))
      const [x,z]=path().step(pose.x,pose.z,k*(r*c-f*s),-k*(r*s+f*c))
      pose.x=x;pose.z=z
      if(spot)select(null)
      move()
    }
    if(!dirty&&!immersive)return
    dirty=false
    renderer.render(scene,camera)
  }
  resize()
  move()
  // Every viewpoint is within the plot. Use a world-space eye for the surrounding streets.
  houses.look(rig)
  show()
  frame(0)
  renderer.setAnimationLoop(frame)
  $('#load').hidden=true
  if(!plan.pergola.valid||!plan.shelter.valid)warning='Een constructie past niet binnen je opgeslagen maten en is verborgen.'
  message(warning||'Sleep om te kijken · Loop met de pijlen of WASD')
  canvas.addEventListener('webglcontextlost',failure)
}
start().catch(e=>{console.error(e);failure()})
