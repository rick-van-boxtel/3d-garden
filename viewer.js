import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import {createElement, Box, Grid3x3, Ruler, RulerDimensionLine, PanelsTopLeft, Sun, Layers, Download, ChevronDown, Plus, Minus, Scan, Maximize2, CircleHelp, X, Image as ImageIcon, FileBox, FileDown} from 'lucide'
import L from './layout.json'
import views from './views.json'

const $ = id=>document.getElementById(id)
const on = (id,fn)=>$(id).onclick=fn
const icons={Box,Grid3x3,Ruler,RulerDimensionLine,PanelsTopLeft,Sun,Layers,Download,ChevronDown,Plus,Minus,Scan,Maximize2,CircleHelp,X,ImageIcon,FileBox,FileDown}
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
let homeRotation,live=false,changed=false,grid=false,dimensions=true,measuring=false,points=[],preview,frame=0
let bearing=180,minutes=930,solar=false,date='2026-09-25'
let openPanel='',picked='',lastView='overzicht'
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
    const response=await fetch('garden.glb')
    if(!response.ok) throw Error(response.status)
    bytes=await response.arrayBuffer()
  }
  const gltf=await new GLTFLoader().parseAsync(bytes,'')
  const root=gltf.scene
  root.traverse(o=>{
    if(!o.isMesh)return
    o.userData.layer=o.name.split('_')[0]
    o.castShadow=!/^Spriet/.test(o.material.name)
    o.receiveShadow=true
    const m=o.material
    if(m.map)m.map.anisotropy=4
    if(m.name==='Glas'){
      m.metalness=.05
      m.color.set('#44535c')
      m.roughness=.32
    }
    if(m.name.startsWith('Keramiek'))m.color.multiplyScalar(1.11)
    if(m.name==='Licht')m.color.multiplyScalar(1.6)
    if(m.name==='Metaal')m.metalness=.25
  })
  model=root
  scene.add(root)
  updateLayers()
  draw()
  return new Blob([bytes],{type:'model/gltf-binary'})
}
function updateLayers(){
  model?.traverse(o=>{
    if(o.isMesh)o.visible=enabled[o.userData.layer]!==false
  })
  if(renderer)renderer.shadowMap.needsUpdate=true
}
function go(name,category=''){
  close()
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
  ortho=plan||group==='facade'||name==='overzicht'||name==='woning'
  if(!plan&&!group)lastView=name
  const [eye,target]=views[name]
  controls?.dispose()
  camera=ortho?new T.OrthographicCamera(-1,1,1,-1,.05,110):new T.PerspectiveCamera(54,1,.025,100)
  camera.position.copy(vector(eye))
  if(plan)camera.position.z+=.0001
  controls=new OrbitControls(camera,viewport)
  controls.target.copy(vector(target))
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
    if((!model || modelError)&&!plan&&!group)return
    changed=true
    draw()
  })
  changed=false
  if(!solar){
    const direction={terras:[-5,2,7],boven:[1,1,10],overzicht:[5.3,4,7]}[name]||[-5,6,7]
    sun.position.copy(sun.target.position).add(vector(direction).multiplyScalar(3))
  }
  for(const k of Object.keys(enabled))enabled[k]=k!=='Woning'||(!plan&&name!=='overzicht')
  updateLayers()
  $('model').classList.toggle('selected',!plan)
  $('plan').classList.toggle('selected',plan)
  for(const b of $('gallery').children)b.classList.toggle('chosen',b.dataset.view===view)
  main.classList.toggle('perspective',!ortho)
  still.src=renderURL(name)
  still.alt=names[name]||'Plattegrond van de tuin'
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
    const side=group==='facade'
      ?Math.min(w*(mobile?.94:.82),Math.max(180,h-(short?170:270))/.36)
      :Math.min(w*(plan?.85:mobile?.98:.93),Math.max(240,h-reserve)/(plan?.96:view==='woning'?.96:.785))
    scale=side/size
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
  live=!!model&&!group&&((changed&&!aligned)||solar||custom)&&!modelError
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
  still.hidden=live
  el.hidden=!live
  const busy=(solar||custom||(changed&&!aligned))&&!model
  const status=$('readout')
  status.hidden=!measuring&&!busy&&!modelError
  status.textContent=measuring ? (points.length===2?'≈ '+fmt(points[0].distanceTo(points[1]))+' m · Klik om opnieuw te meten':points.length?'Kies het eindpunt':'Kies het beginpunt') :
    modelError?'3D niet beschikbaar · Vaste beelden blijven bruikbaar':busy?'3D-model laden…':''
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
  function dim(a,b,title,inside=false){
    const dx=b[0]-a[0],dy=b[1]-a[1]
    const len=Math.hypot(dx,dy)
    const ux=7*dy/len,uy=-7*dx/len
    const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2
    const bw=title.length*(w<660?5.4:6.5)+17
    let angle=Math.atan2(dy,dx)/rad
    if(angle>90)angle-=180
    if(angle<-90)angle+=180
    const estimate=title.includes('≈')
    const ink=inside?'#ffffff':estimate&&group?'#8a531f':'#606e62'
    html+=line(a,b,ink,1.2)
    for(const [x,y] of [a,b])html+=line([x-ux,y-uy],[x+ux,y+uy],ink,1.3)
    html+=`<g transform="translate(${mx} ${my}) rotate(${angle})">
      <rect x="${-bw/2}" y="-11" width="${bw}" height="22" rx="6" fill="${inside?(estimate?'#83501e':'#244d3b'):'#f5f6f2'}"/>
      <text fill="${inside?'white':ink}">${title}</text></g>`
  }
  if(grid&&group!=='facade'){
    for(let i=0;i<10;i++){
      html+=line(xy(i,0,.1),xy(i,L.D,.1),'#102e2580')
      if(i<L.D)html+=line(xy(L.left,i,.1),xy(L.X,i,.1),'#102e2580')
    }
  }
  if(group&&!measuring){
    const labels=dimensionGroup(group,xy,dim,line)
    html+=labels
  }else if(ortho&&dimensions&&!measuring&&view!=='woning'){
    const pad=plan?.48:.76
    const x=L.left-pad,z=L.D+pad
    const ext=plan?0:-.29
    dim(xy(x,0,ext),xy(x,L.D,ext),'≈ '+fmt(L.D)+' m')
    dim(xy(L.left,z,ext),xy(L.X,z,ext),'≈ '+fmt(L.X-L.left)+' m')
    if(plan){
      dim(xy(L.tx,1),xy(L.tx1,1),fmt(L.tx1-L.tx)+' m',true)
      dim(xy(8,L.tz),xy(8,L.tz1),fmt(L.tz1-L.tz)+' m',true)
      dim(xy(L.px,5.3),xy(L.px1,5.3),fmt(L.px1-L.px)+' m',true)
      dim(xy(L.px1,6.65),xy(L.gx1,6.65),'≈ '+fmt(L.gx1-L.px1)+' m',true)
      dim(xy(7.75,L.gz),xy(7.75,L.gz1),'≈ '+fmt(L.gz1-L.gz)+' m',true)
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
  function tag([x,y],text,estimated=false){
    const len=text.length*(w<660?5.8:7.3)+15
    labels+=`<g transform="translate(${x} ${y})">
      <rect x="${-len/2}" y="-11" width="${len}" height="22" rx="6" fill="${estimated?'#83501e':'#244d3b'}"/>
      <text fill="white">${text}</text></g>`
  }
  function segment(a,b,title,offset=0){
    const shifted=p=>[p[0],p[1]+offset]
    if(offset)labels+=line(a,shifted(a))+line(b,shifted(b))
    segments.push([shifted(a),shifted(b),title])
  }
  if(id==='facade'){
    const face=(x,y)=>xy(x,0,y)
    const compact=width<65
    segment(face(0,L.H),face(L.W,L.H),'Gevel · '+fmt(L.W,3)+' m',compact?-86:-64)
    const spans=[0,L.grey,L.greyEnd,L.glass,L.end,L.W]
    for(let i=0;i<spans.length-1;i++){
      const a=spans[i],b=spans[i+1]
      const name=i===1?'Garage · ':i===3?'Pui · ':''
      segment(face(a,L.H),face(b,L.H),(width>113||i===3?name:'')+cm(b-a),compact&&i%2===0?-54:-24)
    }
    const panels=[L.glass,L.fixed,L.middle,L.end]
    for(let i=0;i<3;i++){
      const a=panels[i],b=panels[i+1]
      const name=i===1?'Deur · ':width>123?'Vast · ':''
      segment(face(a,0),face(b,0),name+cm(b-a),width<96&&i===1?64:32)
    }
    for(const args of segments)dim(...args)
    if(width>42){
      for(const x of [(L.grey+L.greyEnd)/2,(L.fixed+L.middle)/2]){
        dim(face(x,.05),face(x,L.doorTop),'≈ '+metres(L.doorTop-.05),true)
      }
      dim(face(.6,.05),face(.6,L.H),'≈ '+metres(L.H-.05),true)
    }else{
      const [x,y]=face(L.W/2,0)
      tag([x,y+105],'≈ deurhoogte '+metres(L.doorTop-.05)+' · dakrand '+metres(L.H-.05),true)
    }
  }else if(id==='paving'){
    dim(xy(L.tx,.85),xy(L.tx1,.85),metres(L.tx1-L.tx),true)
    dim(xy(8,L.tz),xy(8,L.tz1),metres(L.tz1-L.tz),true)
    dim(xy(L.px,4.9),xy(L.px1,4.9),metres(L.px1-L.px),true)
    tag(xy(5.2,2.1),fmt((L.tx1-L.tx)*(L.tz1-L.tz))+' m²')
    const edge=L.D-L.post/2
    dim(xy(L.px-1.88,edge-1.1),xy(L.px,edge-1.1),'1,88 m',true)
    dim(xy(L.px+.51,edge-1.3),xy(L.px+.51,edge),'1,30 m',true)
    tag(xy(5.9,3.37),'Goot · 6 cm')
  }else if(id==='planting'){
    const gx=L.gx1-L.px1,gz=L.gz1-L.gz
    dim(xy(L.px1,6.8),xy(L.gx1,6.8),'≈ '+metres(gx),true)
    dim(xy(8.36,L.gz),xy(8.36,L.gz1),'≈ '+metres(gz),true)
    tag(xy(5.66,4.8),'≈ '+fmt(gx*gz,1)+' m²',true)
    dim(xy(L.left,2.3),xy(L.tx,2.3),'≈ '+metres(L.tx-L.left),true)
    dim(xy(L.left,3.48),xy(L.px,3.48),'≈ '+metres(L.px-L.left),true)
    dim(xy(.89,L.tz1),xy(.89,L.D-.05-1.30),'≈ '+metres(L.D-.05-1.30-L.tz1),true)
    const p=xy(L.tx1+.20,1.52)
    const q=[p[0]-103,p[1]]
    labels+=line(p,q,'#244d3b',1.8)
    tag(q,'Border · '+cm(L.X-L.post/2-L.tx1))
  }else if(id==='boundary'){
    dim(xy(L.left-.5,0),xy(L.left-.5,L.D),'≈ '+metres(L.D))
    dim(xy(L.left,L.D+.45),xy(L.X,L.D+.45),'≈ '+metres(L.X-L.left))
    dim(xy(L.gateX,L.D-.53),xy(L.gateX+L.gate,L.D-.53),'≈ '+metres(L.gate),true)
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
    picked=hit.object.userData.layer
    panel('info',layers[picked]||'Bodem',`<p>${notes[picked]||'Het maaiveld en de aarde zijn schematisch weergegeven.'}</p><button class="primary" id="more">Alle maten</button>`)
    on('more',showSizes)
  }
})
window.addEventListener('resize',resize)
window.addEventListener('keydown',e=>{if(e.key==='Escape'){if(group&&!openPanel)leaveGroup();else{close();stopMeasure()}}})
const notes={
  Gevel:'De uitbouw is 2,40 m diep. De optelsom van de gemeten gevelstukken is 9,485 m. De dakrand ligt op ≈ 3,21 m boven peil.',
  Woning:'Type C1, bouwnummer 17. De vloeren liggen op 2,93 en 5,86 m boven peil. Nok, goot en kozijnhoogtes zijn op schaal afgelezen.',
  Terras:'12 × 5 tegels van 60 cm. Het terras is 7,20 × 3,00 m (21,60 m²). Aan de gevel ligt 8 cm grind, aan de graszijde een goot van 6 cm.',
  Pad:'Het pad is 1,20 m breed en begint 22 cm vanaf de terrasrand. Naast de poort ligt 1,88 × 1,30 m bestrating.',
  Gazon:`Het grasvlak is ≈ ${fmt(L.gx1-L.px1)} × ${fmt(L.gz1-L.gz)} m. De randen bij de schutting en de goot zijn geschat.`,
  Buren:'Vier vakken met 12, 10, 10 en 10 planken. De geschatte diepte tot het hart van de achterste paal is 8,44 m.',
  Achter:'De poort is ≈ 1,40 m breed. Het laatste vak en de totale breedte zijn nog niet ingemeten.',
  Gaas:'Het gaashek staat 23 cm buiten de hoek van het huis. De hoogte is geschat.',
  Haag:'De klimop bij de gevel is dichter dan langs de rest van het hek. Hoogte en dichtheid zijn geschat op basis van de foto’s.'
}
function close(){
  $(openPanel)?.classList.remove('active')
  openPanel=''
  $('panel').hidden=true
}
function panel(id,title,html,right=false){
  const same=openPanel===id
  close()
  if(same)return false
  openPanel=id
  $(id)?.classList.add('active')
  $('panel').classList.toggle('right',right)
  $('panel').hidden=false
  $('panel').scrollTop=0
  document.querySelector('h2').textContent=title
  $('content').innerHTML=html
  decorate()
  return true
}
on('close',close)
const row=(k,v)=>`<div class="row"><span>${k}</span><b>${v}</b></div>`
const check=(id,k,v)=>`<label class="row">${k}<input type="checkbox" id="${id}" ${v?'checked':''}></label>`
function showSizes(){
  if(!panel('sizes','Maatvoering',`
    <div class="groupPicker">${groupButtons()}</div>
    ${check('lines','Maatlijnen tonen',dimensions)}
    <p>≈ is een schatting. Controleer die maten ter plaatse.</p>
    <h3>Ingemeten</h3>
    ${row('Terras','7,20 × 3,00 m')}${row('Klinkerpad','1,20 m')}${row('Tegelvlak bij poort','1,88 × 1,30 m')}
    ${row('Grind / goot / border','8 / 6 / 40 cm')}
    <h3>Achtergevel · vanaf de veldzijde</h3>
    ${row('Muur / deur','216 / 104 cm')}${row('Muur incl. regenpijp','161 cm')}
    ${row('Glaspui / muur','370,5 / 97 cm')}${row('Totaal',fmt(L.W,3)+' m')}
    <h3>Tekening · C1 · bouwnummer 17</h3>
    ${row('Uitbouw',fmt(L.extension)+' m')}${row('Vloeren boven peil','2,93 / 5,86 m')}
    ${row('Goot boven peil','≈ '+fmt(L.gutter-L.P)+' m')}
    ${row('Dakrand boven peil','≈ '+fmt(L.H-L.P)+' m')}${row('Nok boven peil','≈ '+fmt(L.ridge-L.P)+' m')}
    <h3>Nog te meten</h3>
    ${row('Terras tot dakrand','≈ '+fmt(L.H-.05)+' m')}
    ${row('Breedte tussen heklijnen','≈ '+fmt(L.X-L.left)+' m')}
    ${row('Gevel tot hart achterpaal','≈ '+fmt(L.D)+' m')}
    ${row('Gazon','≈ '+fmt(L.gx1-L.px1)+' × '+fmt(L.gz1-L.gz)+' m')}
    ${row('Poortbreedte','≈ '+fmt(L.gate)+' m')}
    ${row('Schuttinghoogte','≈ '+fmt(L.FH)+' m')}
    <p>De achterste planktelling wijkt circa 35 cm af van de breedte langs het huis. Het terras ligt in dit model ≈ 5 cm onder peil.</p>
    <button class="primary" id="showPlan">Naar plattegrond</button>`,true))return
  bindGroups($('content'))
  $('lines').onchange=e=>{
    dimensions=e.target.checked
    if(!dimensions&&group)leaveGroup()
    if(dimensions&&(!ortho||view==='woning'))go('boven')
    draw()
  }
  on('showPlan',()=>{dimensions=true;go('boven')})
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
  <p>Kies bij Maten een groep. Wissel onderaan tussen de aanzichten. Bruin met ≈ betekent geschat. Sluit met het kruisje of Esc.</p>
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
    <button id="original" class="option"><i data-icon="FileDown"></i>Originele render · WebP</button>
    <button id="glb" class="option"><i data-icon="FileBox"></i>Volledig model · GLB</button>
    <p>De GLB bevat alle vaste onderdelen op ware grootte in meters.</p>`,true))return
  on('screenshot',async()=>{await capture();close()})
  on('original',async()=>{download(await (await fetch(renderURL(view))).blob(),'Tuin-33-'+view+'.webp');close()})
  on('glb',async()=>{const blob=await file;if(blob){download(blob,'Tuin-33.glb');close()}})
})
go('overzicht')
const file=loadModel().catch(e=>{console.error(e);modelError=true;draw()})
