import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import {createElement, ChevronLeft, ChevronRight, RotateCw, Orbit, Images, Undo2, Check, Pencil, ArrowRight, Upload, ClipboardList, RotateCcw, Box, Grid3x3, Ruler, RulerDimensionLine, PanelsTopLeft, Sun, Layers, Download, ChevronDown, Plus, Minus, Scan, Maximize2, CircleHelp, X, Image as ImageIcon, FileBox, FileDown} from 'lucide'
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
const icons={ChevronLeft,ChevronRight,RotateCw,Orbit,Images,Undo2,Check,Pencil,ArrowRight,Upload,ClipboardList,RotateCcw,Box,Grid3x3,Ruler,RulerDimensionLine,PanelsTopLeft,Sun,Layers,Download,ChevronDown,Plus,Minus,Scan,Maximize2,CircleHelp,X,ImageIcon,FileBox,FileDown}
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
let bearing=180,minutes=930,solar=false,date='2026-09-25'
let openPanel='',lastView='overzicht'
const groups={
  facade:['Gevel en deuren','aanzicht'],
  paving:['Terras en paden','boven'],
  planting:['Gazon en borders','boven'],
  boundary:['Erfgrenzen','boven']
}
let group='',previousView='overzicht'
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
  if(edited())reshape()
  scene.add(root)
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
    const prev=originals.get(g),axes=maps[o.userData.layer]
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
  model?.traverse(o=>{
    if(o.isMesh)o.visible=group==='facade'?o.userData.layer==='Gevel':enabled[o.userData.layer]!==false
  })
  if(renderer)renderer.shadowMap.needsUpdate=true
}
function go(name,category=''){
  close()
  stopMeasure()
  group=category
  sync()
  main.classList.toggle('grouped',!!group)
  $('groups').hidden=!group
  $('gallery').hidden=!!group
  if(group){
    $('groupOptions').innerHTML=groupButtons()
    bindGroups($('groupOptions'))
  }
  view=name
  plan=name==='boven'
  $('turnLeft').hidden=$('turnRight').hidden=plan||!!group
  ortho=plan||group==='facade'||name==='overzicht'||name==='woning'
  if(!plan&&!group)lastView=name
  const [eye,target]=views[name]
  const centre=vector(target)
  controls?.dispose()
  camera=ortho?new T.OrthographicCamera(-1,1,1,-1,.05,110):new T.PerspectiveCamera(54,1,.025,100)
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
  if(!solar){
    const direction={terras:[5,-3,5],hoek:[-5,-4,6],gevel:[-5,6,5],boven:[1,1,10],overzicht:[-5.3,4,7]}[name]||[-5,6,7]
    sun.position.copy(sun.target.position).add(vector(direction).multiplyScalar(3))
  }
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
  const reserve=short?72:mobile?182:Math.min(171,118+w*.034)
  cy=ortho?(h-(short?38:mobile?80:reserve-36))/2:h/2
  const size=views[view][2]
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
      :Math.min(w*(plan?.85:mobile?.98:.93),Math.max(240,h-reserve)/(plan?.96:view==='woning'?.96:.785))
    const fit=plan?Math.max(1,(L.X-L.left)/9.795,(L.D+.95)/9.39):view==='overzicht'?Math.max(1,L.D/8.44):1
    scale=side/size/fit
    Object.assign(camera,{left:-w/2/scale,right:w/2/scale,top:cy/scale,bottom:(cy-h)/scale})

  }else{
    const width=Math.max(w,h*1.6)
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
  live=!!model&&(edited()||(!group&&((changed&&!aligned)||solar||custom)))&&!modelError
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
      renderer.setClearColor(0xc8d7e2,ortho?0:1)
      renderer.render(scene,camera)
    }catch(error){
      console.error(error)
      modelError=true
      live=false
    }
  }
  still.hidden=live||edited()
  el.hidden=!live
  const busy=(edited()||solar||custom||(changed&&!aligned))&&!model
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
  }else if(ortho&&dimensions&&!measuring&&view!=='woning'){
    const pad=plan?.48:.76
    const x=L.left-pad,z=L.D+pad
    const ext=plan?0:-.29
    dim(xy(x,0,ext),xy(x,L.D,ext),approx('depth')+fmt(L.D)+' m',false,'depth')
    dim(xy(L.left,z,ext),xy(L.X,z,ext),approx('width')+fmt(L.X-L.left)+' m',false,'width')
    if(plan){
      dim(xy(L.tx,1),xy(L.tx1,1),fmt(L.tx1-L.tx)+' m',true,'terrace')
      dim(xy(8,L.tz),xy(8,L.tz1),fmt(L.tz1-L.tz)+' m',true,'length')
      dim(xy(L.px,(L.tz1+L.D)/2),xy(L.px1,(L.tz1+L.D)/2),fmt(L.px1-L.px)+' m',true,'path')
      dim(xy(L.px1,(L.gz+L.gz1)/2),xy(L.gx1,(L.gz+L.gz1)/2),approx('lawnW')+fmt(L.gx1-L.px1)+' m',true,'lawnW')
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
  const cm=n=>fmt(n*100,1).replace(/,0$/,'')+' cm'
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
    tag(xy(5.9,L.tz1+.29),'Goot · 6 cm')
  }else if(id==='planting'){
    const gx=L.gx1-L.px1,gz=L.gz1-L.gz
    dim(xy(L.px1,L.gz+gz*.7),xy(L.gx1,L.gz+gz*.7),approx('lawnW')+metres(gx),true,'lawnW')
    dim(xy(L.gx1-.68,L.gz),xy(L.gx1-.68,L.gz1),approx('lawnD')+metres(gz),true,'lawnD')
    tag(xy(L.px1+gx*.34,L.gz+gz*.28),(estimate('lawnW')||estimate('lawnD')?'≈ ':'')+fmt(gx*gz,1)+' m²',estimate('lawnW')||estimate('lawnD'))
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
on('fit',()=>go(view,group))
on('full',async()=>{
  if(document.fullscreenElement)await document.exitFullscreen()
  else try{await document.documentElement.requestFullscreen()}catch{panel('full','Volledig scherm','<p>Deze browser ondersteunt geen volledig scherm. Open het bestand in een apart browservenster.</p>')}
})
on('grid',()=>{grid=!grid;$('grid').classList.toggle('active',grid);draw()})
on('measure',()=>{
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
  if(openPanel)return close()
  if(!model)return
  const hit=ray.intersectObjects(model.children,true).find(h=>h.object.visible)
  if(hit){
    properties(hit.object.userData.layer)
  }
})
window.addEventListener('resize',resize)
new ResizeObserver(()=>resize()).observe(viewport)
window.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('edit').open&&!$('lightbox').open){if(group&&!openPanel)leaveGroup();else{close();stopMeasure()}}})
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
    Terras:[['Grindstrook','8 cm'],['Afvoergoot','6 cm']],
    Pad:[['Pad',area(L.px1-L.px,L.D-.05-L.tz1,estimate('depth'))],['Naast poort',area(L.paving,L.apron)]],
    Gazon:[['Oppervlakte',area(L.gx1-L.px1,L.gz1-L.gz,estimate('lawnW')||estimate('lawnD'))]],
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
    Gazon:`${approx('lawnW')}${metres(L.gx1-L.px1)} × ${approx('lawnD')}${metres(L.gz1-L.gz)}`,
    Buren:`Diepte tot hart achterpaal ${approx('depth')}${metres(L.D)}`,
    Achter:`Poort ${approx('gate')}${metres(L.gate)} · scherm ${approx('fence')}${metres(L.FH-.05)} hoog`,
    Gaas:`Afstand tot de hoek van het huis ${metres(-L.left)}`,
    Haag:'De klimop bij de gevel is dichter dan langs de rest van het hek. Hoogte en dichtheid zijn geschat.'
  }
  return n[layer]
}
function close(){
  $(openPanel)?.classList.remove('active')
  openPanel=''
  $('panel').hidden=true
  main.classList.remove('docked')
  sync()
}
function panel(id,title,html,right=false){
  const same=openPanel===id
  close()
  if(same)return false
  openPanel=id
  $(id)?.classList.add('active')
  $('panel').classList.toggle('right',right)
  $('panel').hidden=false
  main.classList.toggle('docked',['sizes','photos','info'].includes(id))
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
  $('browse').classList.toggle('selected',!measuringMode&&openPanel!=='photos')
  $('sizes').classList.toggle('selected',!!measuringMode)
  $('photos').classList.toggle('selected',openPanel==='photos')
  $('undo').disabled=!history.length
  $('status').textContent=edited()?'Eigen maten':'Bestaande situatie'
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
on('browse',()=>{if(group)leaveGroup();else{close();stopMeasure()}})
const photos={...names,boven:'Plattegrond',aanzicht:'Gevelaanzicht'}
const previewBox=$('lightbox')
function showPhoto(id){
  const ids=Object.keys(photos)
  let index=ids.indexOf(id)
  const update=offset=>{
    index=(index+offset+ids.length)%ids.length
    const name=ids[index]
    $('large').src=renderURL(name)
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
  if(!panel('photos','Basisrenders',`<p>Bekijk de oorspronkelijke maten in zeven beelden. De omgeving is geschat.</p>
    <div class="stills">${Object.entries(photos).map(([id,title])=>
    `<button data-photo="${id}"><img alt="" src="${renderURL(id)}"><span>${title}<i data-icon="Maximize2"></i></span></button>`).join('')}</div>`,true))return
  $('content').querySelectorAll('[data-photo]').forEach(btn=>btn.onclick=()=>showPhoto(btn.dataset.photo))
})

function current(id){
  if(id==='pui')return L.end-L.glass
  if(id==='lawnW')return L.gx1-L.px1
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
      ${row('Gazon',(estimate('lawnW')||estimate('lawnD')?'≈ ':'')+fmt((L.gx1-L.px1)*(L.gz1-L.gz))+' m²')}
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
function updateSun(){
  // Central Netherlands and 2026 local time, including daylight saving.
  const day=(Date.parse(date)-Date.UTC(2025,11,31))/86400000
  const lat=52.1*rad
  const dec=23.44*rad*Math.sin(2*Math.PI*(284+day)/365)
  const b=2*Math.PI*(day-81)/364
  const eot=9.87*Math.sin(2*b)-7.53*Math.cos(b)-1.5*Math.sin(b)
  const hour=((minutes-(day>=88&&day<298?120:60)+5.1*4+eot)/4-180)*rad
  const alt=Math.asin(Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(hour))
  const az=Math.atan2(Math.sin(hour),Math.cos(hour)*Math.sin(lat)-Math.tan(dec)*Math.cos(lat))+Math.PI-bearing*rad
  sun.position.copy(sun.target.position).add(new T.Vector3(-Math.sin(az)*Math.cos(alt),Math.sin(alt),Math.cos(az)*Math.cos(alt)).multiplyScalar(36))
  sun.intensity=alt<=0?0:Math.min(2.85,alt*10)
  sky.intensity=alt<=0?.35:1.55
  if(renderer)renderer.shadowMap.needsUpdate=true
  $('timeLabel').textContent=String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')
  $('alt').textContent=alt>0?'≈ '+Math.round(alt/rad)+'°':'Onder de horizon'
  solar=true
  draw()
}
function showSun(){
  if(!panel('sun','Zon en schaduw',`
    <label class="row">Datum<input type="date" id="date" value="${date}" min="2026-01-01" max="2026-12-31"></label>
    ${row('Nederlandse tijd','<span id="timeLabel"></span>')}
    <input id="time" aria-label="Tijd" type="range" min="300" max="1350" step="15" value="${minutes}">
    <label class="row">Richting naar poort<select id="bearing">${['Noord','Noordoost','Oost','Zuidoost','Zuid','Zuidwest','West','Noordwest'].map((d,i)=>`<option value="${i*45}" ${bearing===i*45?'selected':''}>${d}</option>`).join('')}</select></label>
    ${row('Zonshoogte','<span id="alt"></span>')}
    <p>Indicatie voor Midden-Nederland. De oriëntatie is geschat. Omringende gebouwen en bomen ontbreken. Kies Woning voor schaduw van het volledige huis.</p>
    <button class="primary" id="resetLight">Terug naar renderlicht</button>`))return
  $('date').onchange=e=>{if(e.target.value&&e.target.validity.valid)date=e.target.value;else e.target.value=date;updateSun()}
  $('time').oninput=e=>{minutes=Number(e.target.value);updateSun()}
  $('bearing').onchange=e=>{bearing=Number(e.target.value);updateSun()}
  on('resetLight',()=>{solar=false;sun.intensity=2.38;sky.intensity=1.58;go(view)})
  updateSun()
}
on('sun',showSun)
on('compass',showSun)
on('guide',()=>panel('guide','Bediening',`
  ${row('Draaien','Slepen')}${row('Verschuiven','Rechtermuisknop')}
  ${row('Zoomen','Scrollen of knijpen')}${row('Onderdeel bekijken','Aanklikken')}
  <p>Kies bij Inmeten een groep en tik op een maat. Oranje met ≈ betekent geschat. Gebruik de pijl bovenaan om je laatste wijziging terug te draaien.</p>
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
  c.toBlob(blob=>download(blob,'Tuin-33-'+view+'.png'))
}
on('save',()=>{
  if(!panel('save','Exporteren',`
    <button id="screenshot" class="option"><i data-icon="ImageIcon"></i>Huidige weergave · PNG</button>
    <button id="original" class="option"><i data-icon="FileDown"></i>Basisrender · WebP</button>
    <button id="glb" class="option"><i data-icon="FileBox"></i>Volledig model · GLB</button>
    <button id="json" class="option"><i data-icon="ClipboardList"></i>Meetgegevens · JSON</button>
    <button id="read" class="option"><i data-icon="Upload"></i>Meetgegevens openen</button>
    <p>De basisrender toont de oorspronkelijke maten. De GLB bevat alle vaste onderdelen op ware grootte in meters.</p>`,true))return
  on('json',saveEdits)
  on('read',()=>$('import').click())
  on('screenshot',async()=>{await capture();close()})
  on('original',async()=>{download(await (await fetch(renderURL(view))).blob(),'Tuin-33-'+view+'.webp');close()})
  on('glb',async()=>{const blob=await file;if(blob){download(edited()?new Blob([fitModel(source,base,L)],{type:blob.type}):blob,'Tuin-33.glb');close()}})
})
go('overzicht')
const file=loadModel().catch(e=>{console.error(e);modelError=true;draw()})
