import {rainPanel,bindRain,rainImages,frontImages,syncRain} from './rain-panel.mjs'
import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import {createElement, ChevronLeft, ChevronRight, RotateCw, Orbit, Images, Undo2, Check, Pencil, ArrowRight, Upload, ClipboardList, RotateCcw, Box, Grid3x3, Ruler, RulerDimensionLine, PanelsTopLeft, Sun, House, Layers, Download, ChevronDown, Plus, Minus, Scan, Maximize2, CircleHelp, X, Image as ImageIcon, FileBox, FileDown} from 'lucide'
import {daylight,direction,timeText,facadeBearing} from './solar.mjs'
import {hiddenHouse,surroundings} from './sun-shadows.mjs'
import {neighborhood} from './neighbors.mjs'
import {stage,sampleDates} from './vines.mjs'
import {openStudy,plants} from './study.mjs'
import {design,steppingStones} from './design.mjs'
import {detailCameras,placement,styles} from './furniture.mjs'
import {openInterior} from './interior.mjs'
import {designLayer} from './design-layer.mjs'
import {cornerDetail} from './corner.mjs'
import {footingPlan} from './footing.mjs'
import base from './layout.json'
import {guides,diagram} from './guides.mjs'
const instructions=guides(base)
function illustration(id,mini=false){
  const guide=instructions[id]
  return diagram(guide,views,renderURL(guide.view),mini)
}
import {fields, estimates, layout, transforms, fitModel} from './measurements.mjs'
const key='tuin33.metingen.1'
const spec=fields(base)
spec.pui=['Gevel en deuren','Achterpui',base.end-base.glass,0,0,'Deur en zijlicht houden hun breedte. Het verschil gaat naar het dubbele raam.']
const history=[]
let edits={},local=true,source,onlyMissing=false
try{
  const saved=JSON.parse(localStorage.getItem(key)||'{}')
  layout(base,saved)
  edits=saved
}catch{local=false}
let L=layout(base,edits)
const edited=()=>Object.entries(edits).some(([id,n])=>Math.abs(spec[id][2]-n)>.00001)
const estimate=id=>estimates.includes(id)&&edits[id]==null
const approx=id=>estimate(id)?'≈ ':''
const metres=n=>fmt(n)+' m'

import views from './views.json'

const $ = id=>document.getElementById(id)
const on = (id,fn)=>$(id).onclick=fn
const icons={ChevronLeft,ChevronRight,RotateCw,Orbit,Images,Undo2,Check,Pencil,ArrowRight,Upload,ClipboardList,RotateCcw,Box,Grid3x3,Ruler,RulerDimensionLine,PanelsTopLeft,Sun,House,Layers,Download,ChevronDown,Plus,Minus,Scan,Maximize2,CircleHelp,X,ImageIcon,FileBox,FileDown}
function decorate(){
  document.querySelectorAll('i[data-icon]').forEach(i=>i.replaceWith(createElement(icons[i.dataset.icon],{'aria-hidden':'true'})))
}
decorate()
const main=document.querySelector('main'), viewport=$('viewport'), still=$('still')
const names={overzicht:'Overzicht',gevel:'Achtergevel',terras:'Vanaf terras',hoek:'Tuinhoek',woning:'Woning'}
const renderURL=name=>window.gardenImages?.[name]||`renders/${name}.webp`
for(const [id,title] of Object.entries(names)){
  const b=document.createElement('button')
  b.innerHTML=`<img src="${renderURL(id)}" alt="">${title}`
  b.dataset.view=id
  b.onclick=()=>go(id)
  $('gallery').append(b)
}
const vector=([x,z,y])=>new T.Vector3(x,y,z)
const fmt=(n,d=2)=>(n+1e-8).toFixed(d).replace('.',',')
const rad=Math.PI/180
const scene=new T.Scene(), sky=new T.HemisphereLight(0xfffbf7,0xb4ad9c,1.58)
const sun=new T.DirectionalLight(0xffedcd,2.38)
sun.target.position.set(4.6,0,3.8)
sun.position.copy(sun.target.position).add(vector([5.3,4,7]).multiplyScalar(3))
sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:.5,far:78})
sun.shadow.mapSize.set(2048,2048)
sun.shadow.bias=-.00015
sun.shadow.normalBias=.008
scene.add(sky,sun,sun.target)
const layers={Gevel:'Uitbouw',Woning:'Verdieping en dak',Terras:'Terras en afvoer',Pad:'Paden en tegelvlak',Gazon:'Gazon',Buren:'Zijschutting',Achter:'Achterschutting en poort',Gaas:'Gaashek',Haag:'Haag in groei'}
const enabled=Object.fromEntries(Object.keys(layers).map(k=>[k,true]))
let renderer,model,modelError,camera,controls,view,plan,ortho,w,h,scale,cy
let homeTarget,homeRotation,live=false,changed=false,grid=false,dimensions=true,measuring=false,points=[],preview,frame=0
const mapBearing=facadeBearing, bearingKey='tuin33.tuinrichting'
const context=surroundings(base), background=new T.Color(0xc8d7e2)
context.group.visible=false
const houses=neighborhood(base),housesKey='tuin33.huizen'
let showHouses=true
try{showHouses=localStorage.getItem(housesKey)!=='uit'}catch{ /* Visible by default. */ }
scene.add(context.group,houses.group)
// The plan and the measuring views stay free of the surroundings.
const housesVisible=()=>showHouses&&!plan&&!group
let houseShadow, neighbors=true, manual=false, bearing=mapBearing
let minutes=924,solar=false,date='2026-09-25',day=daylight(date)
try{
  const saved=localStorage.getItem(bearingKey)
  if(saved&&Number.isInteger(+saved)&&+saved>=0&&+saved<360){bearing=+saved;manual=true}
}catch{ /* The estimate also works offline. */ }
let openPanel='',lastView='overzicht'
const groups={
  facade:['Gevel en deuren','aanzicht'],
  paving:['Terras en paden','boven'],
  planting:['Gazon en borders','boven'],
  boundary:['Erfgrenzen','boven']
}
let group='',previousView='overzicht'
const phases=['april','mei','summer','augustus']
const coverNames={jong:'Jonge plant',verwacht:'Verwacht',vol:'Heel dicht'}
const rainOptions={cover:true,border:true,position:'rear'}
let rain=location.hash==='#regenwater'
let wires=location.hash==='#bladerdak'
let cover='verwacht'
let species='druif',growth=wires?'summer':'bare',compact=location.hash!=='#ontwerp-breed'
const cm=n=>fmt(n*100,1).replace(/,0$/,'')+' cm'
// A wider path or a changed garage door can rule out the full-width frame.
function measuredDesign(){
  if(!compact&&L.px1<L.greyEnd)compact=true
  return design(L,0,compact,wires,rain&&rainOptions.position)
}
let sketch=measuredDesign(), structures, choice={pergola:false,shelter:false}
const furnished={pergola:true,shelter:true}
let finishes={pergola:'zwart',shelter:'zwart'},pulled=false
function rebuildDesign(){
  structures?.rebuild(sketch,species,{...placement(L,sketch,pulled),styles:finishes})
}
const included=id=>choice[id]&&sketch[id].valid
const hasDesign=()=>Object.keys(sketch).some(included)
function clearDesign(){
  choice={pergola:false,shelter:false}
  updateLayers()
  draw()
}
function groupButtons(){
  return Object.entries(groups).map(([id,[label]])=>
    `<button data-group="${id}" aria-pressed="${group===id}">${label}</button>`).join('')
}
function selectGroup(id){
  if(!group)previousView=view
  dimensions=true
  go(groups[id][1],id)
}
function leaveGroup(){
  go(previousView)
}
function bindGroups(container){
  container.querySelectorAll('[data-group]').forEach(b=>b.onclick=()=>selectGroup(b.dataset.group))
}
on('exitGroup',leaveGroup)
const ray=new T.Raycaster(),ground=new T.Plane(new T.Vector3(0,1,0),0)
const el=$('canvas')
async function loadModel(){
  let bytes
  if(window.gardenGLB){
    const compressed=Uint8Array.from(atob(window.gardenGLB),c=>c.charCodeAt(0))
    bytes=await new Response(new Blob([compressed]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
  } else {
    if(typeof DecompressionStream!=='undefined'){
      try{
        const res=await fetch('garden.glb.gz')
        if(res.ok){
          const body=await res.arrayBuffer()
          const magic=new DataView(body)
          if(magic.getUint16(0)===0x1f8b){
            bytes=await new Response(new Blob([body]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
          }else if(magic.getUint32(0)===0x676c5446)bytes=body
        }
      }catch{ /* The uncompressed file remains available on older hosts. */ }
    }
    if(!bytes){
      const res=await fetch('garden.glb')
      if(!res.ok)throw Error(res.status)
      bytes=await res.arrayBuffer()
    }
  }
  source=bytes
  const gltf=await new GLTFLoader().parseAsync(bytes,'')
  const root=gltf.scene
  root.traverse(o=>{
    if(!o.isMesh)return
    o.userData.layer=o.name.split('_')[0]
    o.castShadow=!/^Spriet/.test(o.material.name)
    o.receiveShadow=true
    const m=o.material
    if(m.map)m.map.anisotropy=4
    if(m.map&&/^(Baksteen|Hout|Keramiek|Gras|Dak|Klinker)/.test(m.name)){
      m.bumpMap=m.map
      m.bumpScale=m.name==='Dak'?.025:.008
    }
    if(m.name==='Glas'){
      m.metalness=.24
      m.color.set('#44535c')
      m.roughness=.12
    }
    if(m.name.startsWith('Keramiek'))m.color.multiplyScalar(1.11)
    if(m.name==='Licht')m.color.multiplyScalar(1.6)
    if(m.name==='Metaal')m.metalness=.25
  })
  model=root
  houses.attach(root)
  structures=designLayer(root,draw)
  if(edited())reshape()
  rebuildDesign()
  scene.add(structures.root)
  houseShadow=hiddenHouse(root)
  scene.add(root,houseShadow)
  updateLayers()
  draw()
  return new Blob([bytes],{type:'model/gltf-binary'})
}
const originals=new WeakMap()
function reshape(){
  const maps=transforms(base,L)
  model?.traverse(o=>{
    if(!o.isMesh)return
    const g=o.geometry,attr=g.attributes.position
    if(!originals.has(g))originals.set(g,attr.array.slice())
    const prev=originals.get(g),axes=maps[o.name]??maps[o.userData.layer]
    for(let i=0;i<prev.length;i+=3){
      attr.array[i]=axes[0](prev[i])
      attr.array[i+1]=axes[1](prev[i+1])
      attr.array[i+2]=axes[2](prev[i+2])
    }
    attr.needsUpdate=true
    g.computeBoundingSphere()
    g.computeBoundingBox()
  })
}
function updateLayers(){
  const current=stage(solar?date:'2026-'+(sampleDates[phases.indexOf(growth)]||'12-21'),species,cover)
  structures?.display(!group&&included('pergola'),!group&&included('shelter'),current.leaves,plan&&!solar,!solar&&growth==='bare',current.clusters,current.buds,furnished,rainOptions,current.canes)
  if(houseShadow)houseShadow.visible=solar&&!enabled.Woning
  context.group.visible=solar&&neighbors
  context.moveFence(L.D)
  houses.group.visible=housesVisible()
  houses.fit(L)
  $('houses').classList.toggle('active',showHouses)
  $('houses').setAttribute('aria-pressed',String(showHouses))
  $('houses').disabled=plan||!!group
  model?.traverse(o=>{
    if(!o.isMesh)return
    o.visible=group==='facade'?o.userData.layer==='Gevel':enabled[o.userData.layer]!==false
    // The gravel runs on over the neighbours, where only the sun study has shadows.
    if(o.material.name==='Dak')o.receiveShadow=solar
  })
  if(renderer)renderer.shadowMap.needsUpdate=true
}
function studioLight(name){
  const direction={terras:[5,-3,5],hoek:[-5,-4,6],gevel:[-5,6,5],boven:[1,1,10],overzicht:[-5.3,4,7]}[name]||[-5,6,7]
  sun.position.copy(sun.target.position).add(vector(direction).multiplyScalar(3))
}
function furnitureCamera(zone){
  if(sketch.shelter.rain){
    const {x,z,rear}=sketch.shelter.rain
    const {x:left,z:front}=sketch.shelter
    // Keep the overview and roof cameras fixed while comparing the two positions.
    if(zone==='rain')return [[left-4.04,front-1.47,2.14],[left+.50,front+1.03,1.20],24.5]
    if(zone==='roof')return [[left-1.85,front-2.57,6.32],[left+1.24,front+1.02,1.83],32]
    if(zone==='bench')return rear?[[x+2.85,z-1.07,1.18],[x,z-.33,1.05],30]:
      [[x-1.24,z+2.84,1.19],[x-.33,z-.08,1.12],29]
    if(zone==='tank')return rear?[[x-1.83,z-2.35,1.36],[x+.22,z-.1,.94],38]:
      [[x-2.30,z-1.39,1.19],[x-.18,z-.15,.69],34]
  }
  const {dining:d,lounge:s}=placement(L,sketch,pulled)
  if((zone==='tafel-detail'&&d.fits)||(zone==='lounge-detail'&&s.fits)){
    return detailCameras({dining:d,lounge:s})[zone]
  }
  if(zone==='shelter'&&s.fits)return [[s.wall-2.32,Math.max(.5,s.rear-6.85),1.87],[s.wall-1.32,s.rear-1.32,1.26],34]
  if(zone==='pergola'&&d.fits)return [[d.x+.06,Math.min(L.D-.65,d.z+6),2.2],[d.x+.53,d.z,1.28],29]
}
function go(name,category='',focus=''){
  if(category)exitSun()
  if(category||!['sun','design'].includes(openPanel))close()
  stopMeasure()
  group=category
  main.classList.toggle('grouped',!!group)
  $('groups').hidden=!group
  $('gallery').hidden=!!group
  if(group){
    $('groupOptions').innerHTML=groupButtons()
    bindGroups($('groupOptions'))
  }
  view=name
  plan=name==='boven'
  sync()
  $('turnLeft').hidden=$('turnRight').hidden=plan||!!group
  ortho=plan||group==='facade'||name==='overzicht'||name==='woning'
  if(!plan&&!group)lastView=name
  const detail=focus&&furnitureCamera(focus)
  const [eye,target]=detail||views[name]
  const centre=vector(target)
  controls?.dispose()
  camera=ortho?new T.OrthographicCamera(-1,1,1,-1,-90,140):new T.PerspectiveCamera(54,1,.025,100)
  if(detail)camera.userData.focus=focus
  camera.position.copy(vector(eye))
  if(plan)camera.position.z+=.0001
  controls=new OrbitControls(camera,viewport)
  controls.target.copy(centre)
  homeTarget=centre.clone()
  controls.minPolarAngle=0
  controls.maxPolarAngle=Math.PI*.499
  controls.minZoom=.42
  controls.maxZoom=9
  controls.minDistance=.2
  controls.maxDistance=32
  controls.rotateSpeed=.68
  controls.enableRotate=!plan&&!group
  if(plan||group){
    controls.mouseButtons.LEFT=T.MOUSE.PAN
    controls.touches.ONE=T.TOUCH.PAN
  }
  controls.update()
  homeRotation=camera.quaternion.clone()
  controls.addEventListener('change',()=>{
    if(modelError&&!plan&&!group)return
    changed=true
    draw()
  })
  changed=false
  if(!solar)studioLight(name)
  for(const k of Object.keys(enabled))enabled[k]=k!=='Woning'||(!plan&&name!=='overzicht')
  updateLayers()
  $('model').classList.toggle('selected',!plan)
  $('plan').classList.toggle('selected',plan)
  for(const b of $('gallery').children)b.classList.toggle('chosen',b.dataset.view===view)
  main.classList.toggle('perspective',!ortho)
  still.src=renderURL(name)
  still.alt=names[name]||(name==='aanzicht'?'Achtergevel met maatvoering':'Plattegrond van de tuin')
  resize()
}
function resize(){
  w=viewport.clientWidth
  h=viewport.clientHeight
  const mobile=w<=660&&innerHeight>570, short=innerHeight<=570
  const compact=['sun','design'].includes(openPanel)&&innerWidth<=1119
  const reserve=compact?75:short?72:mobile?182:Math.min(171,118+w*.034)
  cy=ortho?(h-(short?38:mobile?80:reserve-36))/2:h/2
  if(compact&&ortho)cy=(h+48)/2
  const focus=camera.userData.focus
  const size=(focus&&furnitureCamera(focus)||views[view])[2]
  if(ortho){
    const target=vector(views[view][1])
    if(edited()&&plan)target.set((L.left+L.X)/2,0,(L.cut+L.D)/2)
    if(edited()&&group==='facade')target.y=L.H/2
    if(edited()&&view==='overzicht')target.z+=(L.D-base.D)*.5
    const delta=target.sub(homeTarget)
    camera.position.add(delta)
    controls.target.add(delta)
    homeTarget.add(delta)
  }
  if(ortho){
    const side=group==='facade'
      ?Math.min(w*(mobile?.94:.82),Math.max(180,h-(short?170:270))/.36)
      :Math.min(w*(plan?.85:mobile?.98:.93),Math.max(compact?80:240,h-reserve)/(plan?.96:view==='woning'?.96:.785))
    const fit=plan?Math.max(1,(L.X-L.left)/9.795,(L.D+.95)/9.39):view==='overzicht'?Math.max(1,L.D/8.44):1
    scale=side/size/fit
    Object.assign(camera,{left:-w/2/scale,right:w/2/scale,top:cy/scale,bottom:(cy-h)/scale})

  }else{
    const width=focus?Math.max(w,h*1.03):Math.max(w,h*1.6)
    camera.aspect=w/h
    camera.fov=2*Math.atan((18/size)*h/width)/rad
    Object.assign(still.style,{left:'50%',width:width+'px',height:width/1.6+'px',top:'50%'})
  }
  camera.updateProjectionMatrix()
  renderer?.setSize(w,h,false)
  draw()
}
function draw(){
  if(!frame)frame=requestAnimationFrame(paint)
}
function paint(){
  frame=0
  camera.updateMatrixWorld()
  const custom=Object.keys(enabled).some(k=>enabled[k]!== (k!=='Woning'||(!plan&&view!=='overzicht')))
  const aligned=ortho&&camera.quaternion.angleTo(homeRotation)<.00001
  if(aligned){
    const [cx,centerY]=screen(vector(views[view][1]))
    const side=scale*views[view][2]*camera.zoom
    Object.assign(still.style,{left:cx+'px',top:centerY+'px',width:side+'px',height:'auto'})
  }
  const plain=!rain&&!wires&&!furnished.pergola&&!furnished.shelter&&finishes.pergola==='zwart'&&finishes.shelter==='zwart'
  const sketchRender=plain&&compact&&species==='druif'&&cover==='verwacht'&&['winter','summer'].includes(growth)&&!group&&view==='overzicht'&&included('pergola')&&included('shelter')&&sketch.shelter.steps.length===3
  const dynamicDesign=!group&&hasDesign()&&!sketchRender
  const imageName=sketchRender?(growth==='summer'?'schets':'winter'):view
  if(still.getAttribute('src')!==renderURL(imageName))still.src=renderURL(imageName)
  still.alt=sketchRender?'Tuin met open pergola en overkapping':names[view]|| (plan?'Plattegrond':'Achtergevel')
  // The studio renders of these two views show the garden without its surroundings.
  const around=housesVisible()&&ortho
  live=!!model&&(around||dynamicDesign||edited()||(!group&&((changed&&!aligned)||solar||custom)))&&!modelError
  if(live){
    try{
      if(!renderer){
        renderer=new T.WebGLRenderer({canvas:el,antialias:true,alpha:true,preserveDrawingBuffer:true})
        renderer.setPixelRatio(Math.min(1.7,devicePixelRatio))
        renderer.setSize(w,h,false)
        renderer.shadowMap.enabled=true
        renderer.shadowMap.autoUpdate=false
        renderer.shadowMap.needsUpdate=true
        renderer.shadowMap.type=T.PCFSoftShadowMap
      }
      if(houses.group.visible)houses.look(camera)
      renderer.setClearColor(background,ortho?0:1)
      renderer.render(scene,camera)
    }catch(error){
      console.error(error)
      modelError=true
      live=false
    }
  }
  still.hidden=live||edited()||solar||dynamicDesign
  el.hidden=!live
  const busy=(dynamicDesign||edited()||solar||custom||(changed&&!aligned))&&!model
  const status=$('readout')
  status.hidden=!measuring&&!busy&&!modelError
  status.textContent=measuring ? (points.length===2?'≈ '+fmt(points[0].distanceTo(points[1]))+' m · Klik om opnieuw te meten':points.length?'Kies het eindpunt':'Kies het beginpunt') :
    modelError?'3D niet beschikbaar · Controleer WebGL of herstel de basismaten':busy?'3D-model laden…':''
  const north=new T.Vector3(-Math.sin(-bearing*rad),0,Math.cos(-bearing*rad)).transformDirection(camera.matrixWorldInverse)
  $('needle').style.transform=`rotate(${Math.atan2(north.x,north.y)}rad)`
  overlay()
}

// All plan annotations share the camera projection with the 3D model.
function screen(p){
  const v=p.clone().project(camera)
  return [(1+v.x)*w/2,(1-v.y)*h/2]
}
function overlay(){
  const svg=$('drawing')
  let html=''
  const line=([x,y],[a,b],color='#647065',stroke=1)=>`<path d="M${x} ${y}L${a} ${b}" stroke="${color}" stroke-width="${stroke}"/>`
  const xy=(x,z,y=0)=>screen(new T.Vector3(x,y,z))
  function dim(a,b,title,inside=false,id=''){
    const dx=b[0]-a[0],dy=b[1]-a[1]
    const len=Math.hypot(dx,dy)
    const ux=7*dy/len,uy=-7*dx/len
    const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2
    const bw=title.length*(w<660?5.4:6.5)+17
    let angle=Math.atan2(dy,dx)/rad
    if(angle>90)angle-=180
    if(angle<-90)angle+=180
    const estimate=title.includes('≈')
    const ink=inside?'#ffffff':estimate?'#a45619':'#245943'
    html+=line(a,b,ink,1.2)
    for(const [x,y] of [a,b])html+=line([x-ux,y-uy],[x+ux,y+uy],ink,1.3)
    html+=`<g ${editAttr(id)} transform="translate(${mx} ${my}) rotate(${angle})">
      <rect x="${-bw/2}" y="-11" width="${bw}" height="22" rx="6" fill="${inside?(estimate?'#a45619':'#205b43'):'#f5f6f2'}"/>
      <text fill="${inside?'white':ink}">${title}</text></g>`
  }
  if(grid&&group!=='facade'){
    for(let i=Math.ceil(L.left);i<=Math.max(L.D,L.X);i++){
      if(i<=L.X)html+=line(xy(i,0,.1),xy(i,L.D,.1),'#102e2580')
      if(i>=0&&i<L.D)html+=line(xy(L.left,i,.1),xy(L.X,i,.1),'#102e2580')
    }
  }
  if(group&&!measuring){
    const labels=dimensionGroup(group,xy,dim,line)
    html+=labels
  }else if(hasDesign()&&!measuring){
    if(plan&&!solar&&dimensions){
      if(included('pergola')&&furnished.pergola&&placement(L,sketch,pulled).dining.fits){
        const radius=L.middle-L.fixed
        const arc=Array.from({length:25},(_,i)=>xy(L.middle-radius*Math.cos(i*Math.PI/48),radius*Math.sin(i*Math.PI/48)))
        html+=`<path id="doorSwing" d="M${xy(L.middle,0)} L${arc.join(' L')} Z" stroke="#ad5d12" stroke-dasharray="4 2" stroke-width="1.6" fill="#ffb44855"><title>Geschatte draai van de tuindeur</title></path>`
      }
      for(const [id,{x,z,width,depth}] of Object.entries(sketch)){
        if(!included(id))continue
        const [u,v]=xy(x,z),[r,b]=xy(x+width,z+depth)
        html+=`<rect x="${u}" y="${v}" width="${r-u}" height="${b-v}" stroke="#184c39" fill="none" stroke-dasharray="5 3" stroke-width="1.5"/>`
        const title=fmt(width)+' × '+fmt(depth)+' m'
        const axis=furnished[id]?(id==='pergola'?z+depth-.21:z+depth+.10):z+depth/2
        dim(xy(x,axis),xy(x+width,axis),title,true)
      }
      if(included('shelter')){
        const {x,z,pathX,centres,pitch}=sketch.shelter
        const start=included('pergola')?sketch.pergola.depth:L.gz
        if(z-start>.7)dim(xy(x+2.25,start),xy(x+2.25,z),'≈ '+metres(z-start))
        if(centres.length>=2){
          const x0=pathX-(furnished.pergola&&included('pergola')?2.85:1.1)
          const [a,b]=centres.map(d=>L.gz+d)
          for(const d of [a,b]){
            const [u,v]=xy(pathX,d)
            html+=line(xy(x0,d),[u,v],'#245943')+`<circle cx="${u}" cy="${v}" r="3" fill="#245943" stroke="#fff"/>`
          }
          dim(xy(x0,a),xy(x0,b),'≈ '+cm(pitch),true)
        }
      }
    }
  }else if(!solar&&ortho&&dimensions&&!measuring&&view!=='woning'){
    const pad=plan?.48:.76
    const x=L.left-pad,z=L.D+pad
    const ext=plan?0:-.29
    dim(xy(x,0,ext),xy(x,L.D,ext),approx('depth')+fmt(L.D)+' m',false,'depth')
    dim(xy(L.left,z,ext),xy(L.X,z,ext),approx('width')+fmt(L.X-L.left)+' m',false,'width')
    if(plan){
      dim(xy(L.tx,1),xy(L.tx1,1),fmt(L.tx1-L.tx)+' m',true,'terrace')
      dim(xy(8,L.tz),xy(8,L.tz1),fmt(L.tz1-L.tz)+' m',true,'length')
      dim(xy(L.px,(L.tz1+L.D)/2),xy(L.px1,(L.tz1+L.D)/2),fmt(L.px1-L.px)+' m',true,'path')
      dim(xy(L.gx,(L.gz+L.gz1)/2),xy(L.gx1,(L.gz+L.gz1)/2),approx('lawnW')+fmt(L.gx1-L.gx)+' m',true,'lawnW')
      dim(xy(L.gx1-.8,L.gz),xy(L.gx1-.8,L.gz1),approx('lawnD')+fmt(L.gz1-L.gz)+' m',true,'lawnD')
    }
  }
  if(measuring&&points.length){
    const a=screen(points[0]),b=points[1]||preview
    if(b)html+=line(a,screen(b),'#ffc849',3)
    for(const p of points){
      const [x,y]=screen(p)
      html+=`<circle cx="${x}" cy="${y}" r="5" stroke="white" fill="#204f3b" stroke-width="2"/>`
    }
  }
  svg.innerHTML=html
}
// The elevation uses the same orthographic projection and metre coordinates as Blender.
function dimensionGroup(id,xy,dim,line){
  let labels=''
  const segments=[]
  const width=scale*camera.zoom
  const metres=n=>fmt(n)+' m'
  function tag([x,y],text,estimated=false,id=''){
    const len=text.length*(w<660?5.8:7.3)+15
    labels+=`<g ${editAttr(id)} transform="translate(${x} ${y})">
      <rect x="${-len/2}" y="-11" width="${len}" height="22" rx="6" fill="${estimated?'#83501e':'#244d3b'}"/>
      <text fill="white">${text}</text></g>`
  }
  function segment(a,b,title,offset=0,id=''){
    const shifted=p=>[p[0],p[1]+offset]
    if(offset)labels+=line(a,shifted(a))+line(b,shifted(b))
    segments.push([shifted(a),shifted(b),title,false,id])
  }
  if(id==='facade'){
    const face=(x,y)=>xy(x,0,y)
    const compact=width<65
    segment(face(0,L.H),face(L.W,L.H),'Gevel · '+fmt(L.W,3)+' m',compact?-86:-64)
    const spans=[0,L.grey,L.greyEnd,L.glass,L.end,L.W]
    for(let i=0;i<spans.length-1;i++){
      const a=spans[i],b=spans[i+1]
      const name=i===1?'Garage · ':i===3?'Pui · ':''
      segment(face(a,L.H),face(b,L.H),(width>113||i===3?name:'')+cm(b-a),compact&&i%2===0?-54:-24,i===1?'garage':i===3?'pui':'')
    }
    const panels=[L.glass,L.fixed,L.middle,L.end]
    for(let i=0;i<3;i++){
      const a=panels[i],b=panels[i+1]
      const name=i===1?'Deur · ':width>123?'Vast · ':''
      segment(face(a,0),face(b,0),name+cm(b-a),width<96&&i===1?64:32,['fixed','door','pane'][i])
    }
    for(const args of segments)dim(...args)
    if(width>42){
      for(const x of [(L.grey+L.greyEnd)/2,(L.fixed+L.middle)/2]){
        dim(face(x,.05),face(x,L.doorTop),approx('height')+metres(L.doorTop-.05),true,'height')
      }
      dim(face(.6,.05),face(.6,L.H),approx('roof')+metres(L.H-.05),true,'roof')
    }else{
      const [x,y]=face(L.W/2,0)
      tag([x,y+105],approx('height')+'deur '+metres(L.doorTop-.05),estimate('height'),'height')
      tag([x,y+132],approx('roof')+'dakrand '+metres(L.H-.05),estimate('roof'),'roof')
    }
  }else if(id==='paving'){
    dim(xy(L.tx,.85),xy(L.tx1,.85),metres(L.tx1-L.tx),true,'terrace')
    dim(xy(8,L.tz),xy(8,L.tz1),metres(L.tz1-L.tz),true,'length')
    dim(xy(L.px,L.tz1+(L.D-L.tz1)*.31),xy(L.px1,L.tz1+(L.D-L.tz1)*.31),metres(L.px1-L.px),true,'path')
    tag(xy((L.tx+L.tx1)/2,L.tz1*.7),fmt((L.tx1-L.tx)*(L.tz1-L.tz))+' m²')
    const edge=L.D-L.post/2
    dim(xy(L.px-L.paving,edge-L.apron*.84),xy(L.px,edge-L.apron*.84),metres(L.paving),true,'paving')
    dim(xy(L.px+.51,edge-L.apron),xy(L.px+.51,edge),metres(L.apron),true,'apron')
    tag(xy(5.9,L.tz1+.29),'Goot '+cm(L.drain)+' · band '+cm(L.edging))
  }else if(id==='planting'){
    const gx=L.gx1-L.gx,gz=L.gz1-L.gz
    dim(xy(L.gx,L.gz+gz*.7),xy(L.gx1,L.gz+gz*.7),approx('lawnW')+metres(gx),true,'lawnW')
    dim(xy(L.gx1-.68,L.gz),xy(L.gx1-.68,L.gz1),approx('lawnD')+metres(gz),true,'lawnD')
    tag(xy(L.gx+gx*.34,L.gz+gz*.28),(estimate('lawnW')||estimate('lawnD')?'≈ ':'')+fmt(gx*gz,1)+' m²',estimate('lawnW')||estimate('lawnD'))
    dim(xy(L.left,L.tz1-.72),xy(L.tx,L.tz1-.72),'≈ '+metres(L.tx-L.left),true)
    dim(xy(L.left,L.tz1+.37),xy(L.px,L.tz1+.37),'≈ '+metres(L.px-L.left),true)
    dim(xy((L.left+L.px)/2,L.tz1),xy((L.left+L.px)/2,L.D-.05-L.apron),'≈ '+metres(L.D-.05-L.apron-L.tz1),true)
    const p=xy(L.tx1+.20,1.52)
    const q=[p[0]-103,p[1]]
    labels+=line(p,q,'#244d3b',1.8)
    tag(q,'Border · '+cm(L.X-L.post/2-L.tx1),false,'border')
  }else if(id==='boundary'){
    dim(xy(L.left-.5,0),xy(L.left-.5,L.D),approx('depth')+metres(L.D),false,'depth')
    dim(xy(L.left,L.D+.45),xy(L.X,L.D+.45),approx('width')+metres(L.X-L.left),false,'width')
    tag(xy(5.2,L.D*.46),approx('fence')+'Schutting '+metres(L.FH-.05),estimate('fence'),'fence')
    dim(xy(L.gateX,L.D-.53),xy(L.gateX+L.gate,L.D-.53),approx('gate')+metres(L.gate),true,'gate')
    dim(xy(0,-.45),xy(L.W,-.45),fmt(L.W,3)+' m',true)
    tag(xy(6.6,L.D-.74),'≈ laatste vak '+metres(L.last),true)
  }
  return labels
}
function stopMeasure(){
  measuring=false
  points=[]
  preview=null
  $('measure').classList.remove('active')
  viewport.classList.remove('measuring')
  if(controls)controls.enabled=true
  draw()
}
function zoom(f){
  if(ortho){
    camera.zoom=T.MathUtils.clamp(camera.zoom*f,.42,9)
    camera.updateProjectionMatrix()
  }else{
    const delta=camera.position.clone().sub(controls.target)
    camera.position.copy(controls.target).add(delta.setLength(T.MathUtils.clamp(delta.length()/f,.2,32)))
  }
  controls.update()
  changed=true
  draw()
}
on('model',()=>go(plan||group?lastView:view))
on('plan',()=>{go('boven');dimensions=true})
function turn(sign){
  if(plan||group||measuring)return
  const offset=camera.position.clone().sub(controls.target)
  offset.applyAxisAngle(new T.Vector3(0,1,0),sign*Math.PI/6)
  camera.position.copy(controls.target).add(offset)
  controls.update()
  changed=true
  draw()
}
on('turnLeft',()=>turn(-1))
on('turnRight',()=>turn(1))
on('plus',()=>zoom(1.23))
on('minus',()=>zoom(1/1.23))
on('fit',()=>go(view,group,camera.userData.focus))
on('full',async()=>{
  if(document.fullscreenElement)await document.exitFullscreen()
  else try{await document.documentElement.requestFullscreen()}catch{panel('full','Volledig scherm','<p>Deze browser ondersteunt geen volledig scherm. Open het bestand in een apart browservenster.</p>')}
})
function setHouses(value){
  showHouses=value
  try{localStorage.setItem(housesKey,value?'aan':'uit')}catch{ /* The choice lasts until the page closes. */ }
  updateLayers()
  draw()
}
on('houses',()=>setHouses(!showHouses))
on('grid',()=>{grid=!grid;$('grid').classList.toggle('active',grid);draw()})
on('measure',()=>{
  exitSun()
  if(measuring)return stopMeasure()
  close()
  if(!plan||group)go('boven')
  measuring=true
  controls.enabled=false
  $('measure').classList.add('active')
  viewport.classList.add('measuring')
  draw()
})
let start
viewport.addEventListener('pointerdown',e=>{if(e.target.closest('[data-edit]')){start=null;e.stopImmediatePropagation()}},true)
function aim(e){
  const r=viewport.getBoundingClientRect()
  ray.setFromCamera({x:(e.clientX-r.left)/w*2-1,y:1-(e.clientY-r.top)/h*2},camera)
  return ray.ray.intersectPlane(ground,new T.Vector3())
}
viewport.addEventListener('pointerdown',e=>{start=[e.clientX,e.clientY]})
viewport.addEventListener('pointermove',e=>{
  if(measuring&&points.length===1){preview=aim(e);draw()}
})
viewport.addEventListener('pointerup',e=>{
  if(!start||e.button!==0||Math.hypot(start[0]-e.clientX,start[1]-e.clientY)>5)return
  if(e.target.closest('[data-edit]'))return
  if(group)return close()
  const p=aim(e)
  if(measuring&&p){
    if(points.length===2)points=[]
    points.push(p)
    preview=null
    draw()
    return
  }
  if(['sun','design'].includes(openPanel))return
  if(openPanel)return close()
  if(!model)return
  const hit=ray.intersectObjects([...model.children,...structures.root.children],true).find(h=>h.object.visible)
  if(hit?.object.userData.design)return showDesign()
  if(hit){
    properties(hit.object.userData.layer)
  }
})
window.addEventListener('resize',resize)
new ResizeObserver(()=>resize()).observe(viewport)
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('plantStudy')&&!$('edit').open&&!$('lightbox').open){if(group&&!openPanel)leaveGroup();else{close();stopMeasure()}}})
// Use the visible layer as a shortcut to its orthographic drawing.
const details={
  Gevel:['facade','Bruine baksteen · glas · aluminium'],
  Woning:['facade','Metselwerk · dakpannen · dakgrind'],
  Terras:['paving','Keramische tegels · grind · afvoergoot'],
  Pad:['paving','Klinkers · betontegels'],
  Gazon:['planting','Gras · opsluitband'],
  Buren:['boundary','Hout · betonpalen'],
  Achter:['boundary','Hout · betonpalen · metalen poortframe'],
  Gaas:['boundary','Staal'],
  Haag:['planting','Klimop in groei'],
  Basis:['planting','Grond']
}
function properties(id){
  const [category,materials]=details[id]||details.Basis
  const area=(w,d,uncertain=false)=>(uncertain?'≈ ':'')+fmt(w*d)+' m²'
  const metrics={
    Gevel:[['Breedte',fmt(L.W,3)+' m'],['Hoogte kozijn',approx('height')+metres(L.doorTop-.05)]],
    Woning:[['Goot boven peil','≈ 5,70 m'],['Nok boven peil','≈ 10,09 m']],
    Terras:[['Grindstrook','8 cm'],['Afvoergoot',cm(L.drain)],['Opsluitband',cm(L.edging)]],
    Pad:[['Pad',area(L.px1-L.px,L.D-.05-L.tz1,estimate('depth'))],['Naast poort',area(L.paving,L.apron)]],
    Gazon:[['Band langs het pad',cm(L.edging)],['Oppervlakte',area(L.gx1-L.gx,L.gz1-L.gz,estimate('lawnW')||estimate('lawnD'))]],
    Buren:[['Schuttinghoogte',approx('fence')+metres(L.FH-.05)]],
    Achter:[['Tuinbreedte',approx('width')+metres(L.X-L.left)]],
    Basis:[['Tuinoppervlak',area(L.X-L.left,L.D,true)]]
  }
  panel('info',layers[id]||'Bodem',`
    <small class="material">${materials}</small>
    <p>${info(id)||'De tuin is in het model rechthoekig.'}</p>
    ${(metrics[id]||[]).map(([label,v])=>row(label,v)).join('')}
    <button class="primary" id="drawingLink"><i data-icon="Ruler"></i>${groups[category][0]}</button>
    <button id="more"><i data-icon="ClipboardList"></i>Alle maten</button>`,true)
  on('drawingLink',()=>selectGroup(category))
  on('more',()=>showSizes())
}

function info(layer){
  const n={
    Gevel:`Pui ${fmt((L.end-L.glass)*100,1)} cm · dakrand ${approx('roof')}${metres(L.H-.05)} vanaf het terras.`,
    Woning:'Uitbouw 2,40 m · vloeren op 2,93 en 5,86 m boven peil. Nok en goot zijn geschat.',
    Terras:`${metres(L.tx1-L.tx)} × ${metres(L.tz1-L.tz)} · ${fmt((L.tx1-L.tx)*(L.tz1-L.tz))} m²`,
    Pad:`Pad ${metres(L.px1-L.px)} · bij de poort ${metres(L.paving)} × ${metres(L.apron)}`,
    Gazon:`${approx('lawnW')}${metres(L.gx1-L.gx)} × ${approx('lawnD')}${metres(L.gz1-L.gz)}`,
    Buren:`Diepte tot hart achterpaal ${approx('depth')}${metres(L.D)}`,
    Achter:`Poort ${approx('gate')}${metres(L.gate)} · scherm ${approx('fence')}${metres(L.FH-.05)} hoog`,
    Gaas:`Afstand tot de hoek van het huis ${metres(-L.left)}`,
    Haag:'De klimop bij de gevel is dichter dan langs de rest van het hek. Hoogte en dichtheid zijn geschat.'
  }
  return n[layer]
}
function close(){
  main.classList.remove('study')
  $(openPanel)?.classList.remove('active')
  openPanel=''
  $('panel').hidden=true
  main.classList.remove('docked')
  if(solar)$('sun').classList.add('active')
  sync()
}
function panel(id,title,html,right=false){
  if(!['sun','save','guide'].includes(id))exitSun()
  const same=openPanel===id
  close()
  if(same)return false
  openPanel=id
  $(id)?.classList.add('active')
  $('panel').classList.toggle('right',right)
  $('panel').hidden=false
  main.classList.toggle('docked',['sizes','photos','info','sun','design'].includes(id))
  main.classList.toggle('study',id==='sun'||id==='design')
  sync()
  $('panel').scrollTop=0
  $('panel').querySelector('h2').textContent=title
  $('content').innerHTML=html
  decorate()
  return true
}
on('close',close)
const row=(k,v)=>`<div class="row"><span>${k}</span><b>${v}</b></div>`
const check=(id,k,v)=>`<label class="row">${k}<input type="checkbox" id="${id}" ${v?'checked':''}></label>`
const missing=()=>estimates.filter(estimate)
function sync(){
  const measuringMode=group||openPanel==='sizes'
  $('browse').classList.toggle('selected',!solar&&!measuringMode&&!hasDesign()&&!['photos','design'].includes(openPanel))
  $('sizes').classList.toggle('selected',!!measuringMode)
  $('photos').classList.toggle('selected',openPanel==='photos')
  $('design').classList.toggle('selected',!solar&&!measuringMode&&openPanel!=='photos'&&(openPanel==='design'||hasDesign()))
  if(openPanel==='design'&&$('compare')){
    $('compare').textContent=hasDesign()?'Toon bestaand':'Toon ontwerp'
    const {gap,steps,joint,margin,z}=sketch.shelter
    $('route').hidden=!included('shelter')
    $('cornerInfo').hidden=!included('shelter')
    $('footing').hidden=!included('pergola')
    $('spacing').textContent=(included('pergola')?`≈ ${cm(z-sketch.pergola.depth)} tussen dakranden · `:'')+`≈ ${cm(gap)} gras`
    for(const button of $('stepChoice').children){
      button.setAttribute('aria-pressed',String(+button.dataset.steps===steps.length))
    }
    const spacing=steps.length>1&&Math.abs(joint-margin)<.001?
      `Overal ≈ ${cm(joint)} gras, ook aan de uiteinden.`:
      `${steps.length>1?'≈ '+cm(joint)+' gras ertussen, ':''}≈ ${cm(margin)} aan beide uiteinden.`
    $('stones').textContent=steps.length?'60 × 40 cm per tegel. '+spacing:'Te weinig gras voor een losse staptegel.'
    syncFurniture()
    $('rainInfo').hidden=!included('shelter')
    syncRain($,rain,rainOptions,sketch.shelter.rain)
    $('frameOptions').hidden=!included('pergola')
    $('plantControls').hidden=plan
    for(const button of $('species').children)button.setAttribute('aria-pressed',String(button.dataset.kind===species&&growth!=='bare'))
    for(const button of $('cover').children)button.setAttribute('aria-pressed',String(button.dataset.cover===cover))
    for(const button of $('growth').children){
      button.disabled=!included('pergola')
      button.setAttribute('aria-pressed',String(button.id===growth))
    }
  }
  if($('foliage'))$('foliage').hidden=!included('pergola')
  $('undo').disabled=!history.length
  $('status').textContent=hasDesign()&&!group?'Schetsontwerp':edited()?'Eigen maten':'Bestaande situatie'
  $('status').title=local?'Metingen op dit apparaat':'Lokale opslag niet beschikbaar'
}
function notice(text){
  const hint=$('hint')
  hint.hidden=false
  hint.textContent=text
  clearTimeout(notice.timer)
  notice.timer=setTimeout(()=>hint.hidden=true,3200)
}
function commit(next,remember=true){
  const shape=layout(base,next)
  if(remember)history.push(edits)
  edits=next
  L=shape
  sketch=measuredDesign()
  rebuildDesign()
  if(['sun','design'].includes(openPanel)){
    document.querySelector('#content .structures').innerHTML=switches()
    bindSwitches()
    if(openPanel==='design')designDetails()
  }
  try{localStorage.setItem(key,JSON.stringify(next));local=true}catch{local=false}
  reshape()
  updateLayers()
  sync()
  resize()
  if(openPanel==='sizes'){
    const top=$('panel').scrollTop
    close()
    showSizes()
    $('panel').scrollTop=top
  }
  notice(local?'Metingen bijgewerkt op dit apparaat':'Opslag niet beschikbaar. Exporteer je meetgegevens.')
}
function saveEdits(){
  download(new Blob([JSON.stringify({version:1,metres:edits},null,2)],{type:'application/json'}),'Tuin-33-metingen.json')
}
$('import').onchange=async e=>{
  const selected=e.target.files[0]
  e.target.value=''
  if(!selected)return
  try{
    if(selected.size>12000)throw Error()
    const {version,metres}=JSON.parse(await selected.text())
    if(version!==1||!metres||Array.isArray(metres)||typeof metres!=='object')throw Error()
    commit(metres)
    close()
    showSizes()
  }catch{notice('Controleer het meetbestand en de afmetingen.')}
}
on('undo',()=>{if(history.length)commit(history.pop(),false)})
on('browse',()=>{clearDesign();exitSun();if(group)leaveGroup();else{close();stopMeasure()}})
const conceptImages={smal:'Frame 5,33 m',frame:'Frame 5,78 m',buissmal:'Pijp · 5,33 m',buisbreed:'Pijp · 5,78 m',schets:'Zomer',winter:'Winter',pergola:'Pergola',overkapping:'Overkapping',paal:'Uitsparing op de hoek'}
function designDetails(){
  const {gap,automatic,options}=sketch.shelter
  const p=sketch.pergola
  for(const button of $('frameWidth').children){
    const narrow=button.id==='compact'
    const variant=narrow===compact?p:design(L,0,narrow).pergola
    button.disabled=!variant.valid
    button.setAttribute('aria-pressed',String(narrow===compact))
    button.textContent=(narrow?'Tegen gevel':'Tot pad')+' · '+metres(variant.width)
  }
  const mounting=p.wallGap?'De balk staat op afstandhouders, '+cm(p.wallGap)+' van de gevel.':'De balk ligt direct tegen de bakstenen.'
  const clearance=p.besidePipe?'naast de pijpbeugel':'vóór de regenpijp'
  $('pipeInfo').textContent=mounting+' Er blijft ≈ '+cm(p.pipeClearance)+' vrij '+clearance+'. Vier randbalken en '+p.slatCount+' latten'+(wires?' met '+p.wireCount+' geleidekabels.':'.')
  $('wires').checked=wires
  $('poerShift').closest('label').hidden=compact
  $('cornerPlan').innerHTML=cornerDetail(sketch.shelter,L.post,cm)
  const drawFooting=()=>{
    const width=Number($('poerWidth').value)/100
    const shift=!compact&&$('poerShift').checked ? .10 : 0
    $('poerPlan').innerHTML=footingPlan(L,sketch.pergola,width,shift,cm)
  }
  $('poerWidth').onchange=$('poerShift').onchange=drawFooting
  $('footing').ontoggle=()=>{
    const section=$('footing')
    if(section?.open)section.scrollIntoView({block:'start'})
  }
  drawFooting()
  const counts=[...new Set([...options,automatic])].sort((a,b)=>a-b)
  $('stepChoice').hidden=counts.length<2
  $('stepChoice').innerHTML=counts.map(n=>{
    const {pitch}=steppingStones(gap,n)
    return `<button data-steps="${n}">${n} ${n===1?'tegel':'tegels'}${n===automatic?' · advies':''}<small>${pitch?'≈ '+cm(pitch)+' hart-op-hart':'Centraal'}</small></button>`
  }).join('')
  for(const button of $('stepChoice').children)button.onclick=()=>{
    if(sketch.shelter.steps.length!==+button.dataset.steps){
      sketch=design(L,+button.dataset.steps,compact,wires,rain&&rainOptions.position)
      rebuildDesign()
    }
    if(!plan)go('boven')
    updateLayers()
    sync()
    draw()
  }
}
function switches(){
  return Object.entries(sketch).map(([id,item])=>{
    const title=id==='shelter'?'Overkapping':'Pergola'
    const note=item.valid?`${fmt(item.width)} × ${fmt(item.depth)} m · ${metres(item.clear)} vrij`:'Past niet binnen de ingevoerde maten'
    return `<label class="row structure"><span>${title}<small>${note}</small></span><input id="${id}" type="checkbox" ${item.valid?'':'disabled'} ${included(id)?'checked':''}></label>`
  }).join('')
}
function bindSwitches(){
  for(const id of Object.keys(sketch)){
    $(id).onchange=e=>{
      choice[id]=e.target.checked
      updateLayers()
      sync()
      draw()
    }
  }
}
function miniatures(items){
  return Object.entries(items).map(([id,title])=>
    `<button data-photo="${id}"><img alt="" src="${renderURL(id)}"><span>${title}<i data-icon="Maximize2"></i></span></button>`).join('')
}
function bindPhotos(){
  $('content').querySelectorAll('[data-photo]').forEach(btn=>btn.onclick=()=>showPhoto(btn.dataset.photo))
}
function focusFurniture(zone){
  if(included(zone))go(zone==='pergola'?'gevel':'hoek','',zone)
}
function syncFurniture(){
  const {dining,lounge}=placement(L,sketch,pulled)
  $('furnishings').hidden=!hasDesign()
  for(const [id,key] of [['table','pergola'],['sofa','shelter']]){
    $(id).closest('label').hidden=!included(key)
    $(id).checked=furnished[key]
  }
  $('atTable').hidden=!included('pergola')||!furnished.pergola||!dining.fits
  $('atSofa').hidden=!included('shelter')||!furnished.shelter||!lounge.fits
  $('moveSeats').closest('label').hidden=!included('pergola')||!furnished.pergola
  $('moveSeats').checked=pulled
  $('fitDining').hidden=$('moveSeats').closest('label').hidden
  $('fitDining').textContent=dining.fits?
    `≈ ${Math.round(dining.wallGap*100)} cm tot de gevel en ≈ ${Math.round(dining.grassGap*100)} cm tot het gras achter de stoelen. `+
    (dining.wallGap<.6?'Te krap om achterlangs te lopen. ':'')+(plan&&dimensions?'Oranje toont de geschatte draai van de tuindeur.':''):
    'De eethoek past zo niet op het terras en is verborgen.'
  $('fitLounge').hidden=!included('shelter')||!furnished.shelter
  $('fitLounge').textContent=lounge.fits?'Bank van 243 × 243 cm met ronde tafel van Ø 75 cm.':'De loungeset past niet en is verborgen.'
  $('finishLabel').textContent=finishes.pergola===finishes.shelter?styles[finishes.pergola].title:
    styles[finishes.pergola].title+' / '+styles[finishes.shelter].title
  $('furniturePlan').textContent=plan?'Naar 3D':'Plattegrond'
}
function interior(initial){
  if($('interior')||$('plantStudy'))return
  openInterior({initial,selected:finishes,renderURL,apply(next,top,zone,detail){
    if(['#inrichting','#lounge'].includes(location.hash))location.hash=next?'ontwerp':''
    if(next){
      if(openPanel)close()
      if(group)leaveGroup()
      exitSun()
      finishes=next
      furnished.pergola=furnished.shelter=true
      choice={pergola:true,shelter:true}
      if(top)dimensions=true
      rebuildDesign()
      if(detail&&!top&&furnitureCamera(detail)){
        go(zone==='pergola'?'gevel':'hoek','',detail)
      }else{
        go(top?'boven':'overzicht')
        showDesign()
        if(!top)focusFurniture(zone)
        $('furnishings').open=true
        $('furnishings').scrollIntoView({block:'nearest'})
      }
    }
    ensureModel()
  }})
}
function study(mode){
  if($('plantStudy'))return
  const i=phases.indexOf(growth)
  openStudy({mode,initialKind:species,initialMonth:i>=0?i:mode==='zitplek'?2:1,p:sketch.pergola,bearing,renderURL,
    apply(result){
      if(['#zitplek','#planten'].includes(location.hash))location.hash=result?'ontwerp':''
      if(result){
        setPlant(result.kind,phases[result.month])
        if(openPanel)close()
        if(group)leaveGroup()
        exitSun()
        choice.pergola=true
        go('overzicht')
        showDesign()
        if(matchMedia('(max-width:760px)').matches&&sketch.pergola.valid)$('plantControls').scrollIntoView({block:'start'})
        if(!sketch.pergola.valid)notice('De pergola past niet bij de huidige maten.')
      }
      ensureModel()
    }
  })
}
function setPlant(next,phase){
  if(species!==next){
    species=next
    rebuildDesign()
  }
  growth=phase
  updateLayers()
  sync()
  draw()
}
function showDesign(){
  if(openPanel==='design')return close()
  if(group)leaveGroup()
  stopMeasure()
  exitSun()
  if(!hasDesign())choice={pergola:true,shelter:true}
  if(!plan&&view!=='overzicht')go('overzicht')
  panel('design','Tuinontwerp',`
    <div class="structures">${switches()}</div>
    <div class="designActions">
      <button id="styles">Meubels en stijlen</button><button id="furniturePlan"></button>
    </div>
    ${rainPanel(rain,check,miniatures,rainOptions)}
    <details id="furnishings">
      <summary>Inrichting · <span id="finishLabel"></span></summary>
      ${check('table','Eettafel met 8 stoelen',furnished.pergola)}
      ${check('moveSeats','Stoelen 30 cm uitschuiven',pulled)}
      <p id="fitDining" aria-live="polite"></p>
      ${check('sofa','Soulac-loungeset',furnished.shelter)}
      <p id="fitLounge"></p>
      <div class="designActions">
        <button id="atTable">Bij de tafel</button><button id="atSofa">Bij de bank</button>
      </div>
    </details>
    <a class="lightLink" href="daglicht.html">Daglicht bij de bank en eettafel →</a>
    <a class="lightLink" href="woonkamer.html">Vier seizoenen vanuit de lege kamer →</a>
    <a class="lightLink" href="licht.html">Zon in huis en op het terras →</a>
    <div class="designActions explore">
      <button id="plantsStudy">Vergelijk planten</button><button id="seatStudy">Zon op je zitplek</button>
    </div>
    <div id="frameOptions">
      <div id="frameWidth" role="group" aria-label="Breedte pergola"><button id="compact"></button><button id="wide"></button></div>
      ${check('wires','Om en om hout en kabels',wires)}
      <p id="pipeInfo" aria-live="polite"></p>
      <div class="designActions">
        <button id="framePhoto"><i data-icon="Maximize2"></i>Bekijk frame</button>
        <button id="pipePhoto"><i data-icon="Maximize2"></i>Detail regenpijp</button>
      </div>
      <div id="plantControls">
        <div id="species" class="studySwitch" role="group" aria-label="Klimplant">${Object.entries(plants).map(([k,label])=>`<button data-kind="${k}">${label}</button>`).join('')}</div>
        <div id="growth" role="group" aria-label="Bladgroei">
          <button id="bare">Kaal frame</button><button id="april">Apr</button><button id="mei">Mei</button><button id="summer">Jun</button><button id="augustus">Aug</button><button id="winter">Winter</button>
        </div>
        <div id="cover" class="studySwitch" role="group" aria-label="Dichtheid van het blad">${Object.entries(coverNames).map(([k,label])=>`<button data-cover="${k}">${label}</button>`).join('')}</div>
      </div>
    </div>
    <div id="route">
      <div id="spacing"></div>
      <div id="stepChoice" role="group" aria-label="Aantal staptegels op de plattegrond"></div>
      <p id="stones" aria-live="polite"></p>
    </div>
    <div class="designActions">
      <button id="compare">Bestaand</button>
      <button id="shade"><i data-icon="Sun"></i>Bekijk schaduw</button>
    </div>
    <details id="footing">
      <summary>Betonpoer bij het pad</summary>
      <p>De stippellijn toont de breedste maat van het betonblok onder de paal. Dit is een rekenvoorbeeld. Beide opsluitbanden blijven liggen.</p>
      <label class="row">Breedste maat
        <select id="poerWidth">${[15,16,20,30].map(n=>`<option value="${n}" ${n===16?'selected':''}>${n} × ${n} cm</option>`).join('')}</select>
      </label>
      ${check('poerShift','10 cm verder van het pad',false)}
      <div id="poerPlan" aria-live="polite"></div>
      <p>Deze vergelijking verandert alleen de tekening hierboven. De vrije ruimte is gemeten tot de zichtbare banden. De fundering eronder, graafruimte en draagkracht zijn nog onbekend.</p>
    </details>
    <h3>Ontwerpbeelden</h3>
    <p>Vaste beelden met de oorspronkelijke tuinmaten en houten latten. De zomer- en winterbeelden tonen de smallere pergola.</p>
    <div class="stills concepts">${miniatures(conceptImages)}</div>
    <section id="cornerInfo">
      <h3>Rechterachterhoek bij de schutting</h3>
      <p>De vier palen van 12 × 12 cm staan op de buitenhoeken. Uit elke hoektegel is één hoek gezaagd. Achter de twee dichte wanden ligt geen tegelstrook.</p>
      <div id="cornerPlan"></div>
      <p>De maten lopen tot de binnenkant van de betonnen hoekpaal. De vrije ruimte is voorlopig. Controleer ook de tussenpalen en de ruimte voor montage en afwatering.</p>
    </section>
    <h3>Verbinding door het gras</h3>
    <p>Reken als vuistregel met 56 tot 66 cm van midden tot midden. Probeer de afstand in het gras met losse markeringen. Op de plattegrond verbinden de lijnen de middelpunten van de eerste twee tegels.</p>
    <h3>Bladverliezende klimplanten</h3>
    <p>De palen staan met hun hart 20 cm voorbij de band bij de goot. Twee klimplanten groeien erlangs over de liggers. De beelden tonen een volwassen, gesnoeide plant bij gelijk licht. De eerste jaren is het dak veel opener. Kies Zon om de lichtinval per datum te bekijken.</p>
    <p>Op de plattegrond zie je de vloer en de palen. De stippellijn markeert de dakrand.</p>
    <p class="sunInfo">Schetsontwerp. Controleer de positie van de regenpijp en de beugels ter plaatse. Balkmaten en afstanden zijn voorlopig. De bevestiging aan de gevel, windbelasting, fundering en afwatering vragen nog om technische uitwerking.</p>`,true)
  bindSwitches()
  designDetails()
  bindPhotos()
  on('compare',()=>{
    const active=hasDesign()
    choice={pergola:!active,shelter:!active}
    for(const id of Object.keys(choice))$(id).checked=included(id)
    updateLayers()
    sync()
    draw()
  })
  on('framePhoto',()=>showPhoto(compact?'smal':'frame'))
  on('pipePhoto',()=>showPhoto(compact?'buissmal':'buisbreed'))
  for(const button of $('frameWidth').children)button.onclick=()=>{
    if(compact===(button.id==='compact'))return
    compact=button.id==='compact'
    sketch=design(L,sketch.shelter.steps.length,compact,wires,rain&&rainOptions.position)
    rebuildDesign()
    document.querySelector('#content .structures').innerHTML=switches()
    bindSwitches()
    designDetails()
    updateLayers()
    sync()
    draw()
  }
  on('styles',()=>interior(!included('pergola')&&included('shelter')?'shelter':'pergola'))
  on('atTable',()=>focusFurniture('pergola'))
  on('atSofa',()=>focusFurniture('shelter'))
  on('furniturePlan',()=>{
    if(!plan)dimensions=true
    go(plan?'overzicht':'boven')
  })
  for(const [id,key] of [['table','pergola'],['sofa','shelter']])$(id).onchange=e=>{
    furnished[key]=e.target.checked
    updateLayers()
    sync()
    draw()
  }
  $('moveSeats').onchange=e=>{
    pulled=e.target.checked
    structures?.moveSeats(placement(L,sketch,pulled).dining)
    updateLayers()
    sync()
    draw()
  }
  bindRain($,(active,position)=>{
    rain=active
    if(position)rainOptions.position=position
    sketch=design(L,sketch.shelter.steps.length,compact,wires,rain&&rainOptions.position)
    rebuildDesign()
    const focus=camera.userData.focus
    const rainView=['rain','bench','roof','tank'].includes(focus)
    if(sketch.shelter.rain){
      if(!position||!plan)go('hoek','',position&&rainView?focus:'rain')
    }else if(rainView)go('hoek')
    updateLayers()
    sync()
    draw()
  },focus=>go('hoek','',focus),(key,visible)=>{
    rainOptions[key]=visible
    updateLayers()
    draw()
  })
  $('wires').onchange=e=>{
    wires=e.target.checked
    sketch=design(L,sketch.shelter.steps.length,compact,wires,rain&&rainOptions.position)
    rebuildDesign()
    designDetails()
    updateLayers()
    sync()
    draw()
  }
  on('plantsStudy',()=>study('planten'))
  on('seatStudy',()=>study('zitplek'))
  for(const button of $('species').children)button.onclick=()=>setPlant(button.dataset.kind,growth==='bare'?'mei':growth)
  for(const button of $('cover').children)button.onclick=()=>{
    cover=button.dataset.cover
    updateLayers()
    sync()
    draw()
  }
  for(const button of $('growth').children)button.onclick=()=>setPlant(species,button.id)
  on('shade',()=>showSun(date.slice(0,5)+(sampleDates[phases.indexOf(growth)]||(growth==='winter'?'12-21':'06-21'))))
  updateLayers()
  sync()
  draw()
}
on('design',showDesign)
const photos={...rainImages,...frontImages,...conceptImages,...names,boven:'Plattegrond',aanzicht:'Gevelaanzicht'}
const previewBox=$('lightbox')
function showPhoto(id){
  const series=name=>name in rainImages?rainImages:name in frontImages?frontImages:name in conceptImages?conceptImages:names
  const ids=Object.keys(photos).filter(key=>series(key)===series(id))
  let index=ids.indexOf(id)
  const update=offset=>{
    index=(index+offset+ids.length)%ids.length
    const name=ids[index]
    $('large').src=renderURL(name)
    const pair=[['smal','frame'],['buissmal','buisbreed']].find(keys=>keys.includes(name))
    $('photoWidths').hidden=!pair
    $('count').hidden=!!pair
    if(pair)Array.from($('photoWidths').children).forEach((button,i)=>{
      button.setAttribute('aria-pressed',String(name===pair[i]))
      button.onclick=()=>update(ids.indexOf(pair[i])-index)
    })
    $('lightbox').querySelector('small').textContent=series(name)!==names?'Schets · oorspronkelijke maten':'Basisrender'
    $('large').alt=photos[name]
    $('large').classList.remove('zoomed')
    $('photoTitle').textContent=photos[name]
    $('count').textContent=(index+1)+' / '+ids.length
  }
  update(0)
  previewBox.showModal()
  on('prev',()=>update(-1))
  on('next',()=>update(1))
  on('large',()=>$('large').classList.toggle('zoomed'))
  on('back',()=>previewBox.close())
  on('getPhoto',async()=>{
    const name=ids[index]
    download(await (await fetch(renderURL(name))).blob(),'Tuin-33-'+name+'.webp')
  })
  previewBox.onkeydown=e=>{
    if(e.key==='ArrowRight')update(1)
    if(e.key==='ArrowLeft')update(-1)
  }
}
on('photos',()=>{
  if(!panel('photos','Beelden',`<h3>Ontwerp</h3>
    <div class="stills concepts">${miniatures(conceptImages)}</div>
    <h3>Bestaande tuin</h3><p>De renders gebruiken de oorspronkelijke maten. De omgeving is geschat.</p>
    <div class="stills">${miniatures({...names,boven:'Plattegrond',aanzicht:'Gevelaanzicht'})}</div>`,true))return
  bindPhotos()
})

function current(id){
  if(id==='pui')return L.end-L.glass
  if(id==='lawnW')return L.gx1-L.gx
  if(id==='lawnD')return L.gz1-L.gz
  return edits[id]??spec[id][2]
}
function editAttr(id){
  return id?`data-edit="${id}" role="button" aria-label="${spec[id][1]} wijzigen" tabindex="0"`:''
}
function edit(id){
  if(!Object.hasOwn(spec,id))return
  const [category,label,value]=spec[id],modal=$('edit')
  const guide=instructions[id]
  const angle={boven:'Plattegrond · richting huis ↑',aanzicht:'Vanaf de tuin naar het huis',achterhek:'Vanaf het huis naar de poort'}[guide.view]
  const stored=id==='pui'?'fixed':id
  const cm=n=>String(Math.round(n*1000)/10).replace('.',',')
  modal.innerHTML=`<form>
    <div class="panelHead"><small>${category}</small><button type="button" id="cancel" aria-label="Sluiten"><i data-icon="X"></i></button></div>
    <h2 id="editTitle">${label}</h2>
    <figure class="instruction">
      ${illustration(id)}
      <figcaption>${angle}${edited()?' · basisbeeld':''}</figcaption>
    </figure>
    <div class="point"><b>A</b><span>${guide.from}</span></div>
    <div class="point"><b>B</b><span>${guide.to}</span></div>
    <p class="instructionNote">${guide.note}</p>
    <label class="number"><input id="distance" required inputmode="decimal" aria-label="Afstand in centimeter" value="${cm(current(id))}"><span>cm</span></label>
    <p id="error" role="alert"></p>
    <div class="reference">${estimates.includes(id)?'Oorspronkelijke schatting':'Oorspronkelijke maat'} · ${cm(value)} cm</div>
    <button class="primary" type="submit"><i data-icon="Check"></i>Maat bevestigen</button>
    ${edits[stored]!=null?'<button id="resetOne" type="button">Oorspronkelijke maat herstellen</button>':''}
    </form>`
  decorate()
  on('cancel',()=>modal.close())
  function apply(next){
    try{commit(next);modal.close()}catch(error){$('error').textContent=error.message}
  }
  modal.querySelector('form').onsubmit=e=>{
    e.preventDefault()
    const raw=$('distance').value.trim().replace(',','.')
    if(!/^\d{1,4}(\.\d)?$/.test(raw)){
      $('error').textContent='Vul centimeters in met maximaal één decimaal.'
      return
    }
    const metres=Number(raw)/100
    if(id==='pui')apply({...edits,fixed:Math.round((metres-current('door')-current('pane'))*1000)/1000})
    else apply({...edits,[id]:metres})
  }
  if($('resetOne'))on('resetOne',()=>{
    const next={...edits}
    delete next[stored]
    apply(next)
  })
  modal.showModal()
  modal.scrollTop=0
  // Leave the diagram visible until the user taps the input on a phone.
  $('distance').onfocus=e=>e.target.select()
  if(matchMedia('(pointer:fine)').matches)$('distance').focus({preventScroll:true})
}
document.addEventListener('click',e=>{
  const target=e.target.closest('[data-edit]')
  if(target)edit(target.dataset.edit)
})
$('drawing').addEventListener('keydown',e=>{
  if(['Enter',' '].includes(e.key)&&e.target.dataset.edit){e.preventDefault();edit(e.target.dataset.edit)}
})
function showSizes(){
  clearDesign()
  const todo=missing(),done=estimates.length-todo.length
  if(!todo.length)onlyMissing=false
  const field=id=>`<button class="field ${estimate(id)?'pending':''}" data-edit="${id}">
    ${illustration(id,true)}<span>${spec[id][1]}</span>
    <b>${approx(id)}${fmt(current(id)*100,1).replace(/,0$/,'')} cm</b>
    <i data-icon="Pencil"></i></button>`
  if(!panel('sizes','Inmeten',`
    <div class="progress"><div><b>${todo.length?'Nog '+todo.length+' te meten':'Alles gecontroleerd'}</b><span>${done} / ${estimates.length}</span></div>
    <progress max="${estimates.length}" value="${done}"></progress>
    <p>Tik op een maat voor de meetlijn van A naar B. ≈ betekent geschat.</p></div>
    <div class="groupPicker">${groupButtons()}</div>
    ${check('lines','Maatlijnen tonen',dimensions)}
    <div class="totals">${row('Terras',fmt((L.tx1-L.tx)*(L.tz1-L.tz))+' m²')}
      ${row('Gazon',(estimate('lawnW')||estimate('lawnD')?'≈ ':'')+fmt((L.gx1-L.gx)*(L.gz1-L.gz))+' m²')}
      ${row('Achterpui',fmt((L.end-L.glass)*100,1)+' cm')}</div>
    ${todo.length?`<button id="todo" aria-pressed="${onlyMissing}"><i data-icon="ClipboardList"></i>${onlyMissing?'Alle maten bekijken':'Alleen nog te meten'}<i data-icon="ArrowRight"></i></button>`:''}
    ${Object.values(groups).map(([name])=>{
      const ids=Object.keys(spec).filter(id=>spec[id][0]===name&&(!onlyMissing||estimate(id)))
      return ids.length?`<h3>${name}</h3>${ids.map(field).join('')}`:''
    }).join('')}
    <h3>Tekening · C1 · bouwnummer 17</h3>
    ${row('Uitbouw','2,40 m')}${row('Vloeren boven peil','2,93 / 5,86 m')}
    ${row('Goot / nok boven peil','≈ 5,70 / ≈ 10,09 m')}
    <p>Metingen blijven in deze browser. Gebruik Exporteren om ze op een ander apparaat of een andere URL te openen. De tegel- en planktelling blijft gelijk.</p>
    <button id="backup" class="option"><i data-icon="Download"></i>Meetgegevens bewaren</button>
    <button id="resetAll" class="option"><i data-icon="RotateCcw"></i>Alle basismaten herstellen</button>`,true))return
  bindGroups($('content'))
  $('lines').onchange=e=>{
    dimensions=e.target.checked
    if(!dimensions&&group)leaveGroup()
    if(dimensions&&(!ortho||view==='woning'))go('boven')
    draw()
  }
  if($('todo'))on('todo',()=>{
    onlyMissing=!onlyMissing
    close()
    showSizes()
    $('panel').scrollTop=$('todo').offsetTop-68
  })
  on('backup',saveEdits)
  on('resetAll',()=>commit({}))
}
on('sizes',showSizes)

on('layers',()=>{
  if(!panel('layers','Lagen',Object.entries(layers).map(([k,title])=>check(k,title,enabled[k])).join('')+
    '<p>Een nieuw camerastandpunt herstelt de standaardlagen. In Overzicht is het huis achter de gevel afgesneden voor vrij zicht op de tuin.</p>'))return
  for(const k of Object.keys(enabled))$(k).onchange=e=>{
    enabled[k]=e.target.checked
    if(k==='Woning'&&enabled[k]&&view==='overzicht'){go('woning');return}
    updateLayers()
    draw()
  }
})
const seasons=[['Lente','03-20'],['Zomer','06-21'],['Herfst','09-22'],['Winter','12-21']]
const compassName=angle=>['N','NO','O','ZO','Z','ZW','W','NW'][Math.round(angle/45)%8]
const dateLabel=()=>date.split('-').reverse().join('-')
function updateSun(){
  minutes=Math.max(day.rise,Math.min(minutes,day.set))
  const position=day.position(minutes)
  const {altitude,azimuth}=position
  const warm=1-T.MathUtils.smoothstep(altitude,0,24)
  const bright=T.MathUtils.smoothstep(altitude,-2,14)
  sun.position.copy(sun.target.position).addScaledVector(new T.Vector3(...direction(position,bearing)),36)
  sun.color.set(0xfff1dc).lerp(new T.Color(0xff9a4c),warm)
  sun.intensity=2.9*T.MathUtils.smoothstep(altitude,0,9)
  sky.intensity=.7+.82*bright
  sky.color.set(0xfafcff).lerp(new T.Color(0xd2dcff),warm)
  background.set(0xc8dcec).lerp(new T.Color(0xffd5aa),warm)
  if(renderer)renderer.shadowMap.needsUpdate=true
  $('clock').textContent=timeText(minutes)+' · '+dateLabel()
  if(openPanel==='sun'){
    const slider=$('time')
    Object.assign(slider,{min:day.rise,max:day.set,value:minutes})
    slider.setAttribute('aria-valuetext',timeText(minutes))
    $('timeLabel').textContent=timeText(minutes)
    $('alt').textContent=altitude<=0?'Zon aan de horizon':Math.round(azimuth)%360+'° '+compassName(azimuth)+' · '+Math.round(altitude)+'° hoog'
    $('sunDot').setAttribute('cx',300*(minutes-day.rise)/(day.set-day.rise))
    $('sunDot').setAttribute('cy',84-Math.max(0,altitude)*1.13)
    $('orientation').textContent=(manual?'Eigen richting ':'Kaart ≈ ')+bearing+'° '+compassName(bearing)
  }
  draw()
}
function changeDay(next){
  date=next
  day=daylight(date)
  $('date').value=date
  $('rise').textContent=timeText(day.rise)
  $('set').textContent=timeText(day.set)
  $('seasons').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(date.endsWith(b.dataset.date))))
  const points=Array.from({length:61},(_,i)=>{
    const t=day.rise+(day.set-day.rise)*i/60
    return [5*i,84-Math.max(0,day.position(t).altitude)*1.13]
  })
  $('sunArc').setAttribute('d','M'+points.join(' L'))
  updateLayers()
  const {growth:share,clusters,buds}=stage(date,species,cover)
  const detail=buds>0?' · bloei':clusters>0?(species==='druif'?' · druiventrossen':' · bloei'):''
  $('foliage').textContent=plants[species]+' · '+(share===0?'kale ranken':(share===1?'volgroeid':'gedeeltelijk blad')+' · dichtheid '+coverNames[cover].toLowerCase())+detail
  updateSun()
}
function exitSun(){
  if(!solar)return
  solar=false
  sun.color.set(0xffedcd)
  sun.intensity=2.38
  sky.color.set(0xfffbf7)
  sky.intensity=1.58
  background.set(0xc8d7e2)
  main.classList.remove('sunMode')
  $('sun').classList.remove('active')
  $('clock').hidden=true
  studioLight(view)
  updateLayers()
  sync()
  draw()
}
function showSun(startDate=date){
  if(group)leaveGroup()
  stopMeasure()
  if(!solar)go(view==='overzicht'?'boven':view)
  if(!panel('sun','Zon en schaduw',`
    <div id="seasons" role="group" aria-label="Seizoen">${seasons.map(([label,d])=>`<button data-date="${d}">${label}</button>`).join('')}</div>
    <a class="lightLink" href="daglicht.html">Daglicht bij de bank en eettafel →</a>
    <a class="lightLink" href="woonkamer.html">Vier seizoenen vanuit de lege kamer →</a>
    <a class="lightLink" href="licht.html">Zon in huis en op het terras →</a>
    <button class="seatLink" id="seatFromSun">Zon op je zitplek →</button>
    <div class="sunDate"><output id="timeLabel" for="time"></output>
      <input type="date" id="date" aria-label="Datum" value="${date}" min="2000-01-01" max="2099-12-31"></div>
    <div class="sunChart">
      <svg viewBox="-10 0 320 89" aria-hidden="true">
        <defs><linearGradient id="sunFade" x1="0" x2="0" y1="0" y2="1">
          <stop offset="0" stop-color="#f6c563" stop-opacity=".36"/><stop offset="1" stop-color="#f6c563" stop-opacity=".06"/>
        </linearGradient></defs>
        <path id="sunArc" stroke="#d89132" fill="url(#sunFade)" stroke-width="1.6"/>
        <circle id="sunDot" r="8" fill="#f3a12e" stroke="white" stroke-width="2.5"/>
      </svg>
      <input id="time" aria-label="Nederlandse tijd" type="range" step="1">
    </div>
    <div class="dayEnds"><span>Op <b id="rise"></b></span><span id="alt"></span><span>Onder <b id="set"></b></span></div>
    <label class="row">Huizen eromheen <small>in 3D</small><input type="checkbox" id="seeHouses" ${showHouses?'checked':''}></label>
    <label class="row">Schaduw van buren<input type="checkbox" id="neighbors" ${neighbors?'checked':''}></label>
    <div class="structures">${switches()}</div>
    <p id="foliage"></p>
    <details id="settings"><summary>Tuinrichting <b id="orientation"></b></summary>
      <p>Ga bij de achterpui staan. Richt je telefoon recht de tuin in, parallel aan het pad. Lees de kompasrichting af, liefst op afstand van metaal.</p>
      <label class="row">Graden vanaf noord <input id="bearing" type="number" inputmode="numeric" min="0" max="359" step="1" value="${bearing}"></label>
      <button id="estimateBearing">Herstel kaartrichting van ${mapBearing}°</button>
    </details>
    <p class="sunInfo">De bladgroei is een seizoensindicatie. Nederlandse tijd · helder weer. De woning en schuttingen tellen ook in de plattegrond mee. De tuinrichting komt van de kaart (© OpenStreetMap-bijdragers), de plek van de huizen eromheen uit de BAG (Kadaster). Hun hoogte komt uit metingen van 3DBAG en PDOK. Bomen buiten de tuin ontbreken.</p>
    <button class="primary" id="resetLight">Terug naar renderlicht</button>`,true))return
  solar=true
  on('seatFromSun',()=>study('zitplek'))
  bindSwitches()
  main.classList.add('sunMode')
  $('clock').hidden=false
  sync()
  updateLayers()
  $('seasons').querySelectorAll('button').forEach(b=>b.onclick=()=>changeDay(date.slice(0,5)+b.dataset.date))
  $('date').onchange=e=>{
    if(e.target.value&&e.target.validity.valid)changeDay(e.target.value)
    else e.target.value=date
  }
  $('time').oninput=e=>{minutes=Number(e.target.value);updateSun()}
  $('seeHouses').onchange=e=>setHouses(e.target.checked)
  $('neighbors').onchange=e=>{neighbors=e.target.checked;updateLayers();draw()}
  function setBearing(value){
    manual=value!==null
    bearing=value??mapBearing
    $('bearing').value=bearing
    try{
      if(manual)localStorage.setItem(bearingKey,String(bearing))
      else localStorage.removeItem(bearingKey)
    }catch{notice('Tuinrichting geldt alleen voor deze sessie.')}
    updateSun()
  }
  $('bearing').onchange=e=>{
    if(e.target.value&&e.target.validity.valid)setBearing(Number(e.target.value))
    else {e.target.value=bearing;notice('Vul een heel getal van 0 tot 359 in.')}
  }
  on('estimateBearing',()=>setBearing(null))
  on('resetLight',()=>{exitSun();go(view)})
  changeDay(startDate)
}
on('sun',()=>showSun())
on('clock',()=>showSun())
on('compass',()=>{
  if(openPanel!=='sun')showSun()
  $('settings').open=true
  $('settings').scrollIntoView({block:'nearest'})
})
on('guide',()=>panel('guide','Bediening',`
  ${row('Draaien','Slepen')}${row('Verschuiven','Rechtermuisknop')}
  ${row('Zoomen','Scrollen of knijpen')}${row('Onderdeel bekijken','Aanklikken')}
  <p>Kies bij Inmeten een groep en tik op een maat. Oranje met ≈ betekent geschat. Gebruik de pijl bovenaan om je laatste wijziging terug te draaien.</p>
  <p>De knop met het huisje toont of verbergt de huizen eromheen. Staat een huis voor de tuin, dan wordt het doorzichtig.</p>
  <p>Bij gewijzigde afmetingen zie je het interactieve model. Beelden bevat de oorspronkelijke renders. De bomen aan de horizon zijn een sfeerindicatie.</p>
  <p>Op de plattegrond verschuif je met één vinger. Kies Afstand meten en tik op twee punten voor een horizontale modelmaat. Druk op Esc of tik nogmaals op het gereedschap om te stoppen.</p>
  <p>Elk camerastandpunt opent met een Blender-render. Tijdens het bewegen zie je het interactieve model. Met Herstel beeld keer je terug naar het vaste standpunt.</p>
  <p>Het kompas is indicatief. Pas de oriëntatie aan via Zon en schaduw.</p>`))
function download(blob,name){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download=name
  a.click()
  setTimeout(()=>URL.revokeObjectURL(a.href),30000)
}
async function capture(){
  const c=document.createElement('canvas')
  c.width=w*2
  c.height=h*2
  const ctx=c.getContext('2d')
  ctx.scale(2,2)
  ctx.fillStyle='#f5f6f2'
  ctx.fillRect(0,0,w,h)
  if(live)ctx.drawImage(el,0,0,w,h)
  else {
    await still.decode()
    const {width,height}=still.getBoundingClientRect()
    const rect=still.getBoundingClientRect(),bounds=viewport.getBoundingClientRect()
    ctx.drawImage(still,rect.left-bounds.left,rect.top-bounds.top,width,height)
  }
  const svg=$('drawing').cloneNode(true)
  svg.setAttribute('width',w)
  svg.setAttribute('height',h)
  const style=document.createElementNS(svg.namespaceURI,'style')
  style.textContent='text{font:bold 12px Arial;dominant-baseline:central;text-anchor:middle}'
  svg.prepend(style)
  const annotation=new Image()
  annotation.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(svg))
  await annotation.decode()
  ctx.drawImage(annotation,0,0,w,h)
  if(solar){
    ctx.fillStyle='#184c39'
    ctx.fillRect(0,h-32,w,32)
    ctx.fillStyle='#fff'
    ctx.font='bold 12px Arial'
    const label=`${dateLabel()} · ${timeText(minutes)} · ${manual?'':'≈ ' }${bearing}° · ${neighbors?'met':'zonder'} buren · indicatie`
    ctx.fillText(label,12,h-12,w-24)
  }
  const suffix=(hasDesign()?'-ontwerp':'')+(solar?'-'+date+'-'+timeText(minutes).replace(':',''):'')
  c.toBlob(blob=>download(blob,'Tuin-33-'+view+suffix+'.png'))
}
on('save',()=>{
  if(!panel('save','Exporteren',`
    <button id="screenshot" class="option"><i data-icon="ImageIcon"></i>Huidige weergave · PNG</button>
    <button id="original" class="option"><i data-icon="FileDown"></i>Basisrender · WebP</button>
    <button id="glb" class="option"><i data-icon="FileBox"></i>Bestaande tuin · GLB</button>
    <button id="json" class="option"><i data-icon="ClipboardList"></i>Meetgegevens · JSON</button>
    <button id="read" class="option"><i data-icon="Upload"></i>Meetgegevens openen</button>
    <p>De basisrender toont de oorspronkelijke maten. De GLB bevat de bestaande tuin in meters. Bewaar het ontwerp als PNG.</p>`,true))return
  if((solar||hasDesign())&&!live&&still.hidden)$('screenshot').disabled=true
  on('json',saveEdits)
  on('read',()=>$('import').click())
  on('screenshot',async()=>{await capture();close()})
  on('original',async()=>{download(await (await fetch(renderURL(view))).blob(),'Tuin-33-'+view+'.webp');close()})
  on('glb',async()=>{const blob=await ensureModel();if(blob){download(edited()?new Blob([fitModel(source,base,L)],{type:blob.type}):blob,'Tuin-33.glb');close()}})
})
go('overzicht')
if(location.hash==='#zon')showSun()
if(['#ontwerp','#ontwerp-breed','#bladerdak','#regenwater'].includes(location.hash)){
  showDesign()
  if(rain){
    if(sketch.shelter.rain)go('hoek','','rain')
    $('rainInfo').scrollIntoView({block:'start'})
  }else if(wires)focusFurniture('pergola')
}
let file
function ensureModel(){
  return file??=loadModel().catch(e=>{console.error(e);modelError=true;draw()})
}
function linkedStudy(){
  if(['#inrichting','#lounge'].includes(location.hash)){
    interior(location.hash==='#lounge'?'shelter':'pergola')
    return true
  }
  if(!['#zitplek','#planten'].includes(location.hash))return false
  study(location.hash.slice(1))
  return true
}
if(!linkedStudy())ensureModel()
window.addEventListener('hashchange',linkedStudy)
