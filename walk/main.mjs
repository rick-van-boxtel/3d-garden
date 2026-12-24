import * as T from 'three'
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js'
import {createElement,Map as Plan,Sun,CloudSun,Cloud,Sprout,Leaf,Snowflake,CalendarDays,Play,Pause,ArrowLeft,ChevronLeft,ChevronRight,Glasses,CircleHelp,X,Umbrella} from 'lucide'
import base from '../layout.json'
import {fitModel,layout,transforms} from '../measurements.mjs'
import {design} from '../design.mjs'
import {designLayer} from '../design-layer.mjs'
import {placement} from '../furniture.mjs'
import {daylight,direction,facadeBearing,timeText} from '../solar.mjs'
import {stage,reach,harvest,density,growth,lastYear} from '../vines.mjs'
import {neighborhood} from '../neighbors.mjs'
import {surroundings} from '../sun-shadows.mjs'
import {route,eye} from './navigation.mjs'
import {clothMaps} from './cloth.mjs'
import {craft} from './craft.mjs'
import {interior,openHouse,openUpper} from './house.mjs'
import {skies,conditions} from './conditions.mjs'
import {fenceDetail,weatheredFence,realPanels} from './fence.mjs'
import {backing,brickwork} from './brickwork.mjs'
import {garageDoor} from './garage.mjs'
import {burning,lantern,lit,wallCube} from './lantern.mjs'
import {edgePath,layTiles} from './paths.mjs'
import {hoseReel,pipes,tap} from './water.mjs'
import {closeTerrace,pebbles,setBack,threshold,widen} from './frontage.mjs'
import {meshFence} from './hardware.mjs'
import {gardenColors} from './foliage.mjs'
import {climber,ivy,leafUniforms} from './plants.mjs'
import {lawn as grass} from './lawn.mjs'
import {gusts,tieDown,windUniforms} from './wind.mjs'
import {breeze} from './breeze.mjs'
import {skylight,front} from './house-plan.mjs'
import {temporaryShade} from './cover.mjs'
import {vegetables} from './vegetables.mjs'
import {finishes} from './look.mjs'
import {blocked} from '../shade.mjs'
import study from '../model/light/shade.json'
import {shadows} from './shadows.mjs'
import {bake,bounce,gardenLight} from './bake.mjs'
import {soften,sunRadius} from './softness.mjs'
import {dateOf,dayOf,daysIn,first,last,long,shift,shiftedClock,short,summer,valid} from './calendar.mjs'
import {panels} from './panels.mjs'
import {drawPlan} from './plan.mjs'
import {joystick} from './joystick.mjs'
import {surfaces,skyDome} from './materials.mjs'
import {headset} from './xr.mjs'
import {calm,lighter,recipes} from './lighter.mjs'
import {unpack} from './pack.mjs'
import {expected,loading,paint} from './loading.mjs'
import {compile,settled,upload} from './warm.mjs'
import {lightStore,unzipped} from './light-store.mjs'
import {splitAll} from './split.mjs'
import {drawAhead,shapes as leaves} from './leaf-maps.mjs'
import {pictures as crops} from './crops.mjs'
import {installable,stayCurrent,versioned} from './files.mjs'

const $=selector=>document.querySelector(selector)
const icons={map:Plan,back:ArrowLeft,spring:Sprout,fall:Leaf,winter:Snowflake,calendar:CalendarDays,pause:Pause,
  sun:Sun,haze:CloudSun,cloud:Cloud,shade:Umbrella,earlier:ChevronLeft,later:ChevronRight,vr:Glasses,help:CircleHelp,close:X}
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
  $('#load>div').innerHTML='<b>De wandeling kon niet starten</b><span>Controleer je verbinding en of je browser WebGL 2 ondersteunt.</span><a href="./#inrichting">Bekijk de vaste beelden</a>'
}
installable($('#install'))
const progress=loading($('#load'))
async function load(){
  const zipped=typeof DecompressionStream==='function'
  const response=await fetch(versioned(zipped?'wandelen.bin.gz':'wandelen.bin'))
  if(!response.ok)throw Error('Tuinmodel '+response.status)
  const parts=[],reader=response.body.getReader()
  let size=0,total=0
  for(;;){
    const {done,value}=await reader.read()
    if(done)break
    // build.mjs fills in both sizes. The server does not always send them.
    total||=expected(value,MODEL_SIZES)
    parts.push(value)
    size+=value.length
    progress.part(size/total)
  }
  await progress.step('model')
  const file=new Uint8Array(size)
  let at=0
  for(const part of parts){file.set(part,at);at+=part.length}
  return unpack((await unzipped(file)).buffer)
}

async function start(){
  // The browser of a headset also draws the lighter copy, or it is slow before VR starts.
  const glasses=/OculusBrowser|Quest|Pico/i.test(navigator.userAgent)||/[?&]bril=aan/.test(location.search)
  soften(glasses)
  const store=lightStore(versioned('licht.bin.gz'))
  const canvas=$('canvas'),renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(66,1,.04,110)
  const rig=new T.Group()
  rig.add(camera)
  scene.add(rig)
  const keys=new Set()
  let dirty=true,phase=2,immersive=false,bearing=facadeBearing,L=layout(base,{}),warning=''
  const redraw=()=>{dirty=true}
  const spare=()=>glasses||immersive
  let levels
  // `vers=1` is for bake-light.mjs, which has to work everything out again.
  const prepared=async()=>/[?&]vers=1/.test(location.search)?null:levels??=fetch(versioned('bril.bin.gz')).then(r=>r.ok?r.arrayBuffer():null).then(b=>b&&unzipped(new Uint8Array(b))).then(b=>b&&recipes(b))
  if(glasses)prepared().catch(()=>{/* Worked out on the device. */})
  // Start on the next longest day.
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Amsterdam'})
  let date=today.slice(0,4)+'-06-21'
  if(date<today)date=Number(today.slice(0,4))+1+'-06-21'
  if(!valid(date))date=first+'-06-21'
  const settings=conditions(new URLSearchParams(location.search),date)
  date=settings.date
  try{
    L=layout(base,JSON.parse(localStorage.getItem('tuin33.metingen.1')||'{}'))
    const saved=localStorage.getItem('tuin33.tuinrichting')
    if(saved&&Number.isInteger(+saved)&&+saved>=0&&+saved<360)bearing=+saved
  }catch{warning='Opgeslagen maten onbruikbaar. Je ziet de basismaten.'}
  drawAhead([leaves.ivy,leaves.grape,...Object.values(crops)]).catch(()=>{/* Drawn when they are needed. */})
  const model=await load()
  const {scene:root}=await new GLTFLoader().parseAsync(fitModel(model,base,L),'')
  await progress.step('house')
  garageDoor(root,L,transforms(base,L).Gevel)
  const outside=[lantern(root,L),wallCube(root,L,transforms(base,L).Gevel)]
  const {door,panes}=openHouse(root,L)
  setBack(root,L,door)
  threshold(root,L,door)
  widen(root,L)
  closeTerrace(root,L)
  pipes(root,L)
  tap(root,L)
  hoseReel(root,L)
  realPanels(root)
  const [{lucht,reflect,textures},cloth]=await Promise.all([surfaces(root,panes),clothMaps()])
  const room=interior(L,textures,cloth)
  await progress.step('garden')
  const layer=designLayer(root,redraw,craft(textures,cloth)),plan=design(L,0,true,true)
  const sets=placement(L,plan)
  layer.rebuild(plan,'druif',{...sets,styles:{pergola:'zwart',shelter:'zwart'}})
  const temporary=temporaryShade(plan),plot=vegetables(L,root,textures,cloth,settings.garden,settings.bare)
  const finish=finishes(L,plan,sets,layer,textures,cloth)
  await progress.step('street')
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
  openUpper(root,L)
  houses.fit(L)
  tieDown(plan.pergola)
  const foliage={druif:climber(layer,layer.plant('druif'),'druif')}
  const blades=grass(L,plan.shelter),hedge=ivy(root)
  const lawn=gardenColors(root,[blades.meshes[0].material,...hedge.materials],hedge.cold)
  const boards=weatheredFence(root,textures)
  backing(root,L)
  root.add(brickwork(L,textures))
  layTiles(root)
  edgePath(root,L)
  meshFence(root)
  root.traverse(o=>{
    if(o.isMesh&&(/^(Garagedeur_(Kozijn|Blad)|Gevel_Metselwerk)$/.test(o.name)||/^(Regenpijp\w*|Keramiek\d)$/.test(o.material.name)))lit(o.material)
  })
  if(glasses)calm(root)
  scene.add(fenceDetail(root,base.FH,maps.Achter[1],boards))
  const sun=new T.DirectionalLight(),ambient=new T.HemisphereLight(0xfffcf6,0xcac1aa,1.52)
  const ray=new T.Vector3()
  const sky=skyDome(lucht,ray)
  const stones=pebbles(L)
  scene.add(root,stones,room.group,layer.root,temporary.root,plot.group,finish.group,houses.group,sun,sun.target,ambient,sky,hedge.group,...blades.meshes)
  scene.fog=new T.FogExp2(0xd3e0e6,.012)
  sun.target.position.set((L.X+L.left)/2,1.3,(L.D-front)/2)
  sun.castShadow=true
  // A headset draws this once and then looks at it from close by.
  sun.shadow.mapSize.setScalar(glasses?4096:2048)
  sun.shadow.normalBias=.007
  sun.shadow.bias=-.00009
  renderer.shadowMap.enabled=true
  renderer.shadowMap.autoUpdate=false
  renderer.shadowMap.type=T.PCFSoftShadowMap
  await progress.step('light')
  room.group.userData.shadowGrid=.02
  const cast=await shadows(renderer,sun,{fixed:[root,room.group,context.group],moving:[door,hedge.group],layers:[layer.root,temporary.root,plot.group,finish.group]},progress.pass)
  // The simple ivy has served its purpose, for the shadows and as an example.
  for(const o of hedge.hidden)o.removeFromParent()
  // Light from the sky, the windows and the surroundings. See bake.mjs.
  const outdoor=gardenLight(L),relight=bounce(renderer,sun,L,outdoor.uniforms,room.uniforms)
  let baked=false
  const drawShade=()=>{cast.draw();relight()}
  let shade=true
  const routes=[0,1,2].map(n=>route(L,plan,sets,{pergola:n>0,shelter:n>1,vegetables:n>1}))
  const path=()=>routes[phase]
  // At rest the picture uses every pixel of the screen. While moving, the resolution
  // drops to a pace that the phone can keep up with.
  const best=Math.min(glasses?1.25:3,devicePixelRatio),top=Math.min(2,best)
  let pace=top,sharp=top,slow=16,restore=0
  const remembered='tuin33.wind'
  let seen=0
  try{seen=+localStorage.getItem(remembered)||0}catch{/* Start without a memory. */}
  // A headset starts with shadows that stand still in the wind.
  const air=breeze(top,Math.max(seen,glasses?3:0)),wind=gusts(),query=new URLSearchParams(location.search)
  const windy=query.get('wind')!=='uit'&&!matchMedia('(prefers-reduced-motion:reduce)').matches
  let spot=path().spots.includes(settings.spot)?settings.spot:'uitzicht',seat=null,pose=path().pose(spot),refresh,walk=null,height=pose.sit??eye
  const plan2d=drawPlan($('#map'),L)
  function move(){
    rig.position.set(pose.x,path().level(pose.z),pose.z)
    rig.rotation.y=pose.yaw
    camera.position.set(0,height,0)
    camera.rotation.set(pose.pitch,0,0)
    adapt()
    if(!$('#places').hidden)plan2d.here(pose)
    redraw()
  }
  // The eyes adapt: from the garden the room looks dark, once inside it does not.
  function adapt(){room.uniforms.adapt.value=.36+.94*T.MathUtils.smoothstep(-pose.z,-1,1.1)}
  // A spot from the list, a seat that was tapped, or neither.
  function select(name,chosen=null){
    spot=name
    seat=chosen
    for(const b of document.querySelectorAll('[data-spot]'))b.setAttribute('aria-pressed',String(spot===b.dataset.spot))
    here()
  }
  function here(){
    $('#where').textContent=seat?.label||(spot&&$(`[data-spot="${spot}"]`)?.textContent)||'Rondlopen'
  }
  // Leave the seat before taking the first step.
  function rise(){
    if(!pose.sit)return
    const [x,z]=path().nearest(...(pose.out??[pose.x,pose.z]))
    pose={x,z,yaw:pose.yaw,pitch:pose.pitch}
  }
  function arrive(end){
    walk=null
    marker.visible=false
    pose=end
    height=end.sit??eye
    move()
  }
  function walkTo(x,z,end=null){
    const from=[pose.x,pose.z]
    const points=path().path(pose.out??from,end?.out??[x,z])
    if(!points||matchMedia('(prefers-reduced-motion:reduce)').matches){
      const [u,v]=path().nearest(x,z)
      arrive(end??{x:u,z:v,yaw:pose.yaw,pitch:pose.pitch})
      return
    }
    // From a seat the first point is the free place next to it, so start where we are.
    walk={points:[from,...points,...(end?[[end.x,end.z]]:[])],i:1,end,look:true,speed:end?2:1.5}
    pose={x:pose.x,z:pose.z,yaw:pose.yaw,pitch:pose.pitch}
    marker.position.set(points.at(-1)[0],path().level(points.at(-1)[1])+.012,points.at(-1)[1])
    marker.visible=!end
    redraw()
  }
  // Sit down on the chair or cushion that was tapped. A second tap skips the walk.
  let told=false
  function sit(chosen){
    const end={...chosen.pose}
    if(pose.sit&&Math.hypot(pose.x-end.x,pose.z-end.z)<.2)return
    const again=walk&&seat===chosen
    select(null,chosen)
    if(again)arrive(end)
    else{
      walkTo(end.x,end.z,end)
      if(walk){
        marker.position.set(end.x,chosen.top+.02,end.z)
        marker.visible=true
      }
    }
    if(!told)message('Je gaat zitten · Tik op de grond om weer op te staan')
    told=true
  }
  for(const b of document.querySelectorAll('[data-spot]'))b.onclick=()=>{
    const name=b.dataset.spot,end=path().pose(name)
    if(walk&&spot===name){sheet(null);arrive(end);return}
    select(name)
    sheet(null)
    if(name==='moestuin'&&(phase<2||!plot.plot.valid))message(plot.plot.valid?'Kies bovenaan Compleet om de moestuin te zien.':'De moestuin past niet binnen je opgeslagen maten.')
    walkTo(end.x,end.z,end)
  }
  select(spot)
  const sheet=panels(()=>{plan2d.boxes(path().boxes);plan2d.here(pose)})
  $('#map').onclick=e=>{
    const [x,z]=plan2d.point(e)
    select(null)
    sheet(null)
    walkTo(...path().nearest(x,z))
  }
  const marker=new T.Mesh(new T.RingGeometry(.10,.15,40).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.85,depthWrite:false}))
  marker.visible=false
  scene.add(marker)
  function resize(){
    if(immersive)return
    renderer.setPixelRatio(Math.min(sharp,devicePixelRatio))
    renderer.setSize(innerWidth,innerHeight,false)
    camera.aspect=innerWidth/innerHeight
    camera.fov=innerWidth<innerHeight?83:66
    camera.updateProjectionMatrix()
    redraw()
  }
  window.addEventListener('resize',resize)
  // Cover house and garden as tightly as the direction of the sun allows.
  const corner=new T.Vector3(),view=new T.Matrix4(),dusk=new T.Color(.62,.36,.22)
  function frameShadow(){
    const camera=sun.shadow.camera
    view.lookAt(sun.position,sun.target.position,camera.up).setPosition(sun.position).invert()
    let [l,r,b,t]=[Infinity,-Infinity,Infinity,-Infinity]
    for(const x of [L.left-.4,L.X+.1])for(const y of [0,3.4])for(const z of [-front-.4,L.D+.1]){
      corner.set(x,y,z).applyMatrix4(view)
      l=Math.min(l,corner.x);r=Math.max(r,corner.x);b=Math.min(b,corner.y);t=Math.max(t,corner.y)
    }
    Object.assign(camera,{left:l,right:r,bottom:b,top:t,near:.25,far:95})
    camera.updateProjectionMatrix()
    // Size of the penumbra on the shadow map. Thin clouds make the sun a larger lamp.
    const disc=sunRadius*(settings.weather==='sluier'?5:1)
    sun.shadow.radius=(camera.far-camera.near)*disc/(r-l)*sun.shadow.mapSize.x
    sun.shadow.intensity=(t-b)/(r-l)
    // Zero asks for the short, even blur of softness.mjs.
    if(spare())sun.shadow.radius=0
  }
  // What depends on the date: leaves, light through the roof and the calendar itself.
  let ready=false,light,tomorrow,clock=780,minutes=clock,share=1
  // Years since the vine was planted. While the growth plays, grown replaces the date.
  // Links with a young plant (blad=jong) open in the third year.
  let species='druif',age=lastYear,grown=null
  if(settings.cover==='jong'){age=3;settings.cover='verwacht'}
  if(settings.year)age=settings.year
  else if(settings.shade)age=2
  const story={
    druif:['Klimt langs de palen, zo’n 1,8 m dit jaar.','Bereikt de voorbalk en volgt die, zo’n 2,3 m groei.',
      'De eerste ranken groeien over het dak, met een paar trossen.','Het dak raakt dicht, met zo’n 2,7 m groei per jaar.','Volgroeid.'],
    blauweregen:['Wortelt vooral en groeit zo’n halve meter.','Klimt verder, zo’n meter dit jaar.',
      'Bereikt de voorbalk, zo’n 1,5 m groei.','Volgt de voorbalk, vanaf nu zo’n 2,5 m per jaar.',
      'Nieuwe ranken groeien over het dak.','Het dak raakt dicht. De eerste bloei komt.','Volgroeid.']
  }
  const advice={'':'Alleen de latten en de klimplant geven schaduw.',
    harmonica:'Schuif je opzij langs kabels onder de latten. Ingeschoven hangt het voor de muur, niet voor het raam.',
    spandoek:'Hangt vast aan vier hoeken. Bij harde wind en in de winter haal je het eraf.'}
  const beds={'stuc-schors':'Gestucte muurtjes van 12 cm dik met een deksteen, en boomschors tot onder de klimop.',
    stuc:'Gestucte muurtjes van 12 cm dik met een deksteen, en licht split tot onder de klimop.',
    hout:'Houten planken geven ongeveer de helft meer teeltgrond dan de muurtjes. Boomschors loopt door tot onder de klimop.'}
  const looksNote={hout:'Balken, palen, wanden en plafond van hetzelfde warme hout.',
    zwart:'Zwart gebeitste balken en palen, met latten en wanden van warm hout.'}
  const floorNote={natuursteen:'Onregelmatige platte stenen met brede, lichte voegen, en losse stapstenen in het gras.',
    travertijn:'Lichte travertijn in verschillende maten door elkaar, met stapstenen uit één stuk.'}
  const slider=$('#time'),year=$('#year')
  const write=(selector,text)=>{
    const node=$(selector)
    if(node.textContent!==text)node.textContent=text
  }
  // Without the pergola or the vegetable garden a page offers to show it.
  function missing(page,there,chosen,hidden,unfit){
    $(page+' .missing').hidden=there
    $(page+' .missing button').hidden=chosen
    write(page+' .missing p',chosen?unfit:hidden)
  }
  function season(){
    light=daylight(date)
    tomorrow=daylight(shift(date,1))
    const plant=stage(date,species,settings.cover)
    lawn(date)
    const p=phase>0&&plan.pergola.valid,s=phase>1&&plan.shelter.valid
    const years=grown??reach(age,date,species),size=years>=growth[species].full?Infinity:years,crop=harvest(size,species)
    layer.grow(size)
    layer.display(p,s,plant.leaves*density(size,species),false,false,plant.clusters*crop,plant.buds*crop,{}, {},plant.canes)
    finish.show(settings,p,s)
    foliage[species](date,plant.growth,size)
    plot.show(date,phase>1)
    const there=phase>1&&plot.plot.valid
    for(const b of document.querySelectorAll('[data-garden]'))b.setAttribute('aria-pressed',String(b.dataset.garden===settings.garden))
    $('#beds').hidden=!there
    write('#gardenNote',beds[settings.garden])
    missing('#plot',there,phase>1,'Je ziet de moestuin bij Compleet.','De moestuin past niet binnen je opgeslagen maten.')
    for(const key of ['look','floor'])for(const b of document.querySelectorAll(`[data-${key}]`))b.setAttribute('aria-pressed',String(b.dataset[key]===settings[key]))
    $('#finish').hidden=!p&&!s
    $('#floors').hidden=!s
    write('#styleNote',[looksNote[settings.look],s&&floorNote[settings.floor]].filter(Boolean).join(' '))
    missing('#style',p||s,phase>0,'Hiervoor heb je de pergola nodig.','Pergola en overkapping passen niet binnen je opgeslagen maten.')
    // Sky light through the glazing, relative to the garden without pergola.
    share=skylight(s?2:p?1:0,size===Infinity?plant:{leaves:layer.cover(),canes:plant.canes&&size>2},species)
    // The cover takes its share of what the vine lets through.
    const june=study['06-21'],stand=settings.shade==='harmonica'?settings.position:settings.shade
    const option=stand&&settings.size==='heel'?'heel'+stand[0].toUpperCase()+stand.slice(1):stand
    const without=share,up=temporary.show(settings.shade,settings.position,settings.size,date,p)
    if(up)share*=june[option].sky/june.kaal.sky
    for(const b of document.querySelectorAll('[data-shade]'))b.setAttribute('aria-pressed',String(b.dataset.shade===(settings.shade??'')))
    for(const b of document.querySelectorAll('[data-position]'))b.setAttribute('aria-pressed',String(b.dataset.position===settings.position))
    for(const b of document.querySelectorAll('[data-size]'))b.setAttribute('aria-pressed',String(b.dataset.size===settings.size))
    $('#shades').hidden=!p
    $('#size').hidden=!settings.shade
    $('#position').hidden=settings.shade!=='harmonica'
    write('#tableShade',`≈ ${june[option??'kaal'].shade}%`)
    write('#roomLight',`≈ ${Math.round(share*100)}%`)
    $('#stored').hidden=!settings.shade||up
    write('#stored',`Op ${short(date)} is het doek opgeborgen. Je ziet het van april tot en met oktober.`)
    write('#shadeNote',`${advice[settings.shade??'']} Tafel: 21 juni, 12 tot 16 uur, zonder blad. Binnen: vergeleken met de tuin van nu, in jaar ${age}${age===lastYear?'+':''}${settings.shade?`. Zonder extra schaduw is dat ≈ ${Math.round(without*100)}%`:''}.`)
    if(baked)baked.phase(s?2:p?1:0)
    // Leaves stop most of the light above the table, the rest comes through them. Cloth takes
    // the same part of the sky away, spread evenly over the pergola.
    outdoor.uniforms.through.value=(p?1-.82*layer.cover():1)*(up?1-blocked(plan,settings.shade,settings.position,settings.size):1)
    blades.display(s,spare())
    renew()
    // The slider keeps the same scale all year. A bar below it shows when the sun is up.
    const place=time=>(time-slider.min)/(slider.max-slider.min)
    $('#sunlight').style.cssText=`--from:${place(light.rise)};--to:${place(light.set)}`
    write('#sunlight i',timeText(light.rise))
    write('#sunlight i:last-child',timeText(light.set))
    year.max=daysIn(+date.slice(0,4))
    year.value=dayOf(date)
    // Mark summer time below the slider.
    const [from,to]=summer(+date.slice(0,4))
    $('#months b').style.cssText=`--from:${(from-1)/(year.max-1)};--to:${(to-1)/(year.max-1)}`
    $('#day').value=date
    write('#date span',long(date))
    for(const b of document.querySelectorAll('[data-season]')){
      b.setAttribute('aria-pressed',String(date.slice(5)===b.dataset.season))
    }
    write('[data-spot="tafel"]',p&&sets.dining.fits?'Aan tafel':'Terras')
    write('[data-spot="lounge"]',s&&sets.lounge.fits?'Lounge':'Tuinhoek')
    here()
    write('output[for=year]',short(date))
    const top=light.position((light.rise+light.set)/2).altitude
    write('#sun',`De zon komt deze dag tot ${Math.round(top)}° hoog.`)
    const now=light.offset>60
    write('#zone',now?'zomertijd':'wintertijd')
    $('#zone').classList.toggle('summer',now)
    for(const b of document.querySelectorAll('[data-cover]')){
      b.disabled=!p
      b.setAttribute('aria-pressed',String(p&&b.dataset.cover===settings.cover))
    }
    const percent=Math.round(share*100)
    for(const b of document.querySelectorAll('[data-year]'))b.setAttribute('aria-pressed',String(+b.dataset.year===age))
    for(const b of document.querySelectorAll('[data-plant]'))b.setAttribute('aria-pressed',String(b.dataset.plant===species))
    $('#vine').hidden=!p
    for(const page of ['#canopy','#cover'])missing(page,p,phase>0,'Hiervoor heb je de pergola nodig.','De pergola past niet binnen je opgeslagen maten.')
    write('#grown',phase?`Jaar ${age}${age===lastYear?'+':''}`:'Zoals nu')
    write('#growth',`${story[species][Math.min(age,growth[species].full)-1]}${plant.leaves?'':` Op ${short(date)} heeft hij geen blad.`}`)
    write('#daylight',`≈ ${percent}%`)
  }
  // What depends on the time. While a year plays, part is the elapsed share of the day,
  // so the sun glides from one date to the next.
  const neutral=new T.Color(.90,.95,1)
  function shine(part=0){
    minutes=T.MathUtils.clamp(clock,+slider.min,+slider.max)
    ray.fromArray(direction(light.position(minutes),bearing))
    if(part){
      const same=T.MathUtils.clamp(shiftedClock(clock,light.offset,tomorrow.offset),+slider.min,+slider.max)
      const later=corner.fromArray(direction(tomorrow.position(same),bearing))
      ray.lerp(later,part).normalize()
    }
    leafUniforms.sunRay.value.copy(ray)
    sun.position.copy(sun.target.position).addScaledVector(ray,46)
    frameShadow()
    const high=T.MathUtils.clamp(ray.y,0,1),day=T.MathUtils.smoothstep(ray.y,-.03,.24)
    const warm=Math.exp(-high*8)
    sun.intensity=(1.39+high*1.78)*T.MathUtils.smoothstep(ray.y,0,.10)
    sun.color.setRGB(1,.79+.17*high-.21*warm,.59+.30*high-.27*warm)
    const night=T.MathUtils.smoothstep(-ray.y,.02,.20),dim=(.5+.5*day)*(1-.72*night)
    ambient.intensity=(1.09+.73*high)*dim
    ambient.color.setRGB(.99-.1*(1-day),.98-.08*(1-day),.92+.06*(1-day))
    scene.fog.color.setRGB(.65,.75,.79).multiplyScalar(dim).lerp(dusk,.3*(1-day))
    const level=(.55+.45*high)*dim
    room.uniforms.garden.value.setRGB(1,.975,.93).multiplyScalar(level)
    room.uniforms.street.value.setRGB(.93,.97,1).multiplyScalar(level)
    const {direct,diffuse,cloud}=skies[settings.weather]
    sky.material.uniforms.overcast.value=cloud
    for(const lamp of outside)lamp.burn(burning(ray.y,cloud),1-day)
    sun.intensity*=direct
    ambient.intensity*=diffuse
    ambient.color.lerp(neutral,cloud*day)
    scene.fog.color.lerp(neutral,cloud*.42*day)
    room.uniforms.garden.value.lerp(room.uniforms.street.value,cloud).multiplyScalar(share*diffuse)
    room.uniforms.street.value.multiplyScalar(diffuse)
    slider.value=minutes
    const text=timeText(Math.round(minutes/5)*5)
    write('output[for=time]',text)
    write('#when',short(date)+' · '+text)
    shade=true
    redraw()
    clearTimeout(refresh)
    // While loading, the materials are not ready yet. The mirror is drawn at the end.
    if(ready)refresh=setTimeout(mirror,320)
  }
  // The reflection in the glass is drawn once, when the light has come to rest.
  function mirror(){
    if(immersive)return
    if(shade){shade=false;drawShade()}
    reflect(scene,renderer,L)
    redraw()
  }
  function weatherIcon(){
    const icon={zon:Sun,sluier:CloudSun,bewolkt:Cloud}[settings.weather]
    $('[aria-controls="light"]').title='Seizoen, tijd en weer · '+settings.weather
    $('[aria-controls="light"] svg').replaceWith(createElement(icon,{width:21,height:21,'aria-hidden':'true'}))
    for(const b of document.querySelectorAll('[data-weather]')){
      b.setAttribute('aria-pressed',String(b.dataset.weather===settings.weather))
    }
  }
  weatherIcon()
  for(const b of document.querySelectorAll('[data-weather]'))b.onclick=()=>{
    settings.weather=b.dataset.weather
    weatherIcon()
    shine(playing?.part)
  }
  for(const b of document.querySelectorAll('[data-cover]'))b.onclick=()=>{
    settings.cover=b.dataset.cover
    season()
    shine(playing?.part)
  }
  function show(){season();shine()}
  for(const b of document.querySelectorAll('[data-shade]'))b.onclick=()=>{
    const kind=b.dataset.shade||null
    // A cover makes sense while the roof is still open.
    if(kind&&!settings.shade&&age>=growth[species].full-1){
      if(playing?.what==='growth')play(null)
      age=2;grown=null
      message('De klimplant staat nu op jaar 2. Pas het aan bij Tuin, Klimplant.')
    }
    settings.shade=kind
    season()
    shine(playing?.part)
  }
  for(const b of document.querySelectorAll('[data-garden]'))b.onclick=()=>{
    settings.garden=b.dataset.garden
    for(const o of plot.use(settings.garden))outdoor.apply(o.material)
    season()
    shine(playing?.part)
  }
  for(const key of ['look','floor'])for(const b of document.querySelectorAll(`[data-${key}]`))b.onclick=()=>{
    settings[key]=b.dataset[key]
    season()
    shine(playing?.part)
  }
  for(const key of ['position','size'])for(const b of document.querySelectorAll(`[data-${key}]`))b.onclick=()=>{
    settings[key]=b.dataset[key]
    season()
    shine(playing?.part)
  }
  function change(value){
    phase=value
    if(!value&&playing?.what==='growth')play(null)
    for(const b of document.querySelectorAll('[data-phase]'))b.setAttribute('aria-pressed',String(+b.dataset.phase===value))
    walk=null
    marker.visible=false
    // Still on the way to the seat.
    if(seat&&!pose.sit)select(null)
    if(!$('#places').hidden)plan2d.boxes(path().boxes)
    if(['tafel','lounge'].includes(spot)){
      const {yaw,pitch}=pose
      pose={...path().pose(spot),yaw,pitch}
      height=pose.sit??eye
      move()
    }else if(seat&&pose.sit&&!path().seats.some(s=>s.label===seat.label)){
      // The seat is not there in this version of the garden.
      rise()
      select(null)
      move()
    }else if(!pose.sit&&!path().free(pose.x,pose.z)){
      const [x,z]=path().nearest(pose.x,pose.z)
      pose.x=x;pose.z=z
      select(null)
      move()
      message('Je staat net naast het nieuwe meubel of de paal.')
    }
    show()
  }
  for(const b of document.querySelectorAll('[data-phase]'))b.onclick=()=>change(+b.dataset.phase)
  for(const b of document.querySelectorAll('[data-show]'))b.onclick=()=>change(+b.dataset.show)
  // Play a day from sunrise to sunset, or a year at one time of the day.
  let playing=null,resume=false
  const buttons={day:$('#play'),year:$('#playyear'),growth:$('#playvine')}
  const names={day:'Dag',year:'Jaar',growth:'Groei'}
  function play(what){
    if(playing?.what==='day'&&what!=='day')resume=true
    if(what==='day'&&!(resume&&clock>=light.rise&&clock<light.set))clock=light.rise
    if(what==='growth')grown??=0
    // Steps of the calendar are whole days. The part in between moves the sun.
    playing=what?{what,last:0,part:0,left:daysIn(+date.slice(0,4))}:null
    for(const [name,button] of Object.entries(buttons)){
      const on=name===what
      const label=on?'Pauzeren':names[name]+' afspelen'
      button.replaceChildren(createElement(on?Pause:Play,{width:17,height:17,'aria-hidden':'true'}))
      button.title=label
      button.setAttribute('aria-label',label)
      button.setAttribute('aria-pressed',String(on))
    }
    $('#pause').hidden=!what
    if(what)write('#pause span',names[what]+' pauzeren')
    redraw()
  }
  play(null)
  $('#pause').onclick=()=>play(null)
  for(const b of document.querySelectorAll('[data-season]'))b.onclick=()=>{
    if(playing)play(null)
    resume=false
    go(date.slice(0,5)+b.dataset.season,$('#fixedClock').checked)
    shine()
  }
  for(const [name,button] of Object.entries(buttons))button.onclick=()=>play(playing?.what===name?null:name)
  // Keep the time of the sun when the clocks change. Otherwise the sun, and every
  // shadow with it, jumps back an hour between two days.
  function go(next,fixedClock=false){
    const before=light.offset
    date=next
    grown=null
    season()
    clock=shiftedClock(fixedClock?minutes:clock,before,light.offset,fixedClock)
    if(!fixedClock&&light.offset!==before)message(light.offset>before?'Zomertijd · klok één uur vooruit':'Wintertijd · klok één uur terug')
  }
  function advance(time){
    if(playing.what==='day'){
      clock=Math.min(light.set,Math.max(clock,light.rise)+time*(light.set-light.rise)/28)
      shine()
      if(clock>=light.set){play(null);resume=false}
      return
    }
    if(playing.what==='growth'){
      grown+=time*.55
      age=Math.max(1,Math.min(lastYear,Math.ceil(grown)))
      if(grown>=lastYear){grown=null;play(null)}
      show()
      return
    }
    playing.part+=time*9
    while(playing.part>=1){
      const next=shift(date,1)
      playing.part--
      if(next===date||--playing.left<=0){
        go(next)
        shine()
        play(null)
        return
      }
      if(next.slice(0,4)!==date.slice(0,4))age=Math.min(lastYear,age+1)
      go(next)
    }
    shine(playing.part)
  }
  slider.oninput=()=>{
    if(playing?.what==='day')play(null)
    resume=true
    clock=+slider.value
    shine()
  }
  for(const b of document.querySelectorAll('[data-plant]'))b.onclick=()=>{
    species=b.dataset.plant
    const leaves=layer.plant(species)
    foliage[species]??=climber(layer,leaves,species)
    season()
    shine(playing?.part)
  }
  for(const b of document.querySelectorAll('[data-year]'))b.onclick=()=>{
    if(playing?.what==='growth')play(null)
    age=+b.dataset.year
    grown=null
    season()
    shine(playing?.part)
  }
  function pick(value){
    if(!valid(value))return
    if(playing&&playing.what!=='day')play(null)
    else if(!playing)resume=false
    go(value)
    shine()
  }
  year.oninput=()=>pick(dateOf(+date.slice(0,4),+year.value))
  $('#earlier').onclick=()=>pick(shift(date,-1))
  $('#later').onclick=()=>pick(shift(date,1))
  const day=$('#day')
  day.min=first+'-01-01'
  day.max=last+'-12-31'
  day.onchange=()=>pick(day.value)
  day.onclick=()=>{try{day.showPicker()}catch{/* The browser opens its own calendar. */}}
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
  const stick=joystick($('#stick'),redraw)
  let drag
  const ray2=new T.Raycaster()
  canvas.onpointerdown=e=>{
    if(drag)return
    canvas.focus()
    canvas.setPointerCapture(e.pointerId)
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,far:0,time:e.timeStamp}
  }
  const aim=e=>{
    ray2.setFromCamera(new T.Vector2(e.clientX/innerWidth*2-1,1-e.clientY/innerHeight*2),camera)
    return [ray2.ray.origin.toArray(),ray2.ray.direction.toArray()]
  }
  canvas.onpointermove=e=>{
    if(!drag&&!immersive&&e.pointerType==='mouse')canvas.classList.toggle('seat',!!path().seat(...aim(e)))
    if(drag?.id!==e.pointerId||immersive)return
    const dx=e.clientX-drag.x,dy=e.clientY-drag.y
    drag.far+=Math.hypot(dx,dy)
    drag.x=e.clientX
    drag.y=e.clientY
    if(drag.far<8)return
    if(walk)walk.look=false
    // The view follows the finger: drag to the upper left to look to the upper left.
    pose.yaw-=dx*.005
    pose.pitch=T.MathUtils.clamp(pose.pitch-dy*.005,-1.47,1.47)
    move()
  }
  canvas.onpointerup=e=>{
    if(drag?.id!==e.pointerId||immersive||drag.far>=8||e.timeStamp-drag.time>450)return
    // A tap outside an open panel closes it. Dragging keeps it, to look around meanwhile.
    if(document.querySelector('.sheet:not([hidden])')){sheet(null);return}
    const ray=aim(e),chosen=path().seat(...ray)
    if(chosen){sit(chosen);return}
    const goal=path().target(...ray)
    if(!goal)return
    select(null)
    walkTo(...goal)
  }
  canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId)drag=null}
  const twin=lighter(scene,{moving:[door,rig],prepared})
  // Everything that differs between the full garden and the copy for a headset.
  function thrifty(){
    const on=spare()
    blades.display(phase>1&&plan.shelter.valid,on)
    turf(on)
    // Every surface hides what is behind it, so draw the nearest first.
    renderer.setOpaqueSort(on?(a,b)=>a.groupOrder-b.groupOrder||a.renderOrder-b.renderOrder||a.z-b.z||a.id-b.id:null)
    frameShadow()
    seenFrom.set(Infinity,0,0)
    if(on)renew()
    else twin.show(false)
  }
  // Bring the copy up to date in the background. Until then the old one stays in view.
  let renewal
  function renew(){
    if(!ready||!spare())return
    clearTimeout(renewal)
    renewal=setTimeout(async()=>{
      if(!twin.stale){swap();return}
      try{
        // Give way to the picture, but only after enough work: a turn can take a whole frame.
        let since=performance.now(),slice=8
        await twin.build(async()=>{
          if(performance.now()-since<slice)return
          const asked=performance.now()
          await new Promise(done=>setTimeout(done))
          since=performance.now()
          // Slow pictures: work longer in between, or this never ends.
          slice=Math.min(100,Math.max(8,(since-asked)/3))
        })
        if(spare()&&!twin.stale)swap()
      }catch(e){console.error(e)}
    },immersive?0:300)
  }
  function swap(){
    twin.show(true)
    seenFrom.set(Infinity,0,0)
    redraw()
  }
  function mode(value){
    keys.clear()
    walk=null
    marker.visible=false
    immersive=value
    thrifty()
    if(value){
      // Before the first picture in the headset, which should not have to wait for it.
      door.rotation.y=1.62
      shade=false
      drawShade()
      camera.position.set(0,0,0)
      camera.rotation.set(0,0,0)
    }else{
      const {x,z,yaw}=pose
      const [u,v]=path().nearest(x,z)
      select(null)
      pose={x:u,z:v,yaw,pitch:0}
      height=eye
      move()
      resize()
    }
  }
  // The simple blades of the model only show in the headset, where the lawn is left out.
  const simple=[]
  root.traverse(o=>{if(/^Gazon_Spriet/.test(o.name))simple.push(o)})
  function turf(value){for(const o of simple)o.visible=value}
  turf(false)
  let xrTick,prev=0,stirred=false
  const seenFrom=new T.Vector3()
  headset({renderer,scene,rig,camera,route:path,start:()=>pose,mode,message,moved({x,z,yaw}){
    pose={x,z,yaw,pitch:0}
    adapt()
    camera.getWorldPosition(corner)
    if(corner.distanceTo(seenFrom)<.12)return
    seenFrom.copy(corner)
    closeBy(corner.y)
  }}).then(tick=>xrTick=tick)
  // Follow the planned walk. The view turns along until you look around yourself.
  function follow(time){
    let left=walk.speed*time
    while(left>0&&walk.i<walk.points.length){
      const [x,z]=walk.points[walk.i],d=Math.hypot(x-pose.x,z-pose.z)
      if(d<=left){pose.x=x;pose.z=z;walk.i++;left-=d;continue}
      pose.x+=(x-pose.x)*left/d
      pose.z+=(z-pose.z)*left/d
      if(walk.look)walk.yaw=Math.atan2(pose.x-x,pose.z-z)
      left=0
    }
    const done=walk.i>=walk.points.length
    const yaw=done&&walk.end&&walk.look?walk.end.yaw:walk.yaw
    const pitch=walk.end&&done?walk.end.pitch:-.12
    if(walk.look&&yaw!==undefined){
      const turn=Math.atan2(Math.sin(yaw-pose.yaw),Math.cos(yaw-pose.yaw)),k=1-Math.exp(-time*4.2)
      pose.yaw+=turn*k
      pose.pitch+=(pitch-pose.pitch)*k
      if(done&&Math.abs(turn)>.012&&walk.end)return
    }
    if(!done)return
    if(walk.end?.sit)Object.assign(pose,{sit:walk.end.sit,out:walk.end.out})
    walk=null
    marker.visible=false
  }
  function closeBy(y=height){
    for(const plant of [blades,hedge,plot,foliage[species]])plant.near(pose.x,y,pose.z,spare())
    if(spare())twin.near(pose.x,y,pose.z)
  }
  function frame(t,view){
    const time=Math.min(.05,Math.max(0,(t-prev)/1000)),passed=t-prev
    prev=t
    if(immersive){
      xrTick?.(time,passed,view)
    }else{
      const [sx,sy]=stick()
      const f=Number(keys.has('ArrowUp')||keys.has('KeyW'))-Number(keys.has('ArrowDown')||keys.has('KeyS'))-sy
      const r=Number(keys.has('ArrowRight')||keys.has('KeyD'))-Number(keys.has('ArrowLeft')||keys.has('KeyA'))+sx
      if(f||r){
        rise()
        walk=null
        marker.visible=false
        const a=pose.yaw,c=Math.cos(a),s=Math.sin(a),k=1.45*time/Math.max(1,Math.hypot(f,r))
        const [x,z]=path().step(pose.x,pose.z,k*(r*c-f*s),-k*(r*s+f*c))
        pose.x=x;pose.z=z
        if(spot||seat)select(null)
        move()
      }else if(walk){
        follow(time)
        move()
      }
      const goal=pose.sit??eye
      if(Math.abs(goal-height)>.001){
        height+=(goal-height)*(1-Math.exp(-time*5))
        move()
      }
    }
    if(playing){
      if(playing.last)advance(Math.min(.1,(t-playing.last)/1000))
      if(playing)playing.last=t
    }
    // The garden door opens when you come near.
    const near=Math.hypot(rig.position.x-(L.fixed+L.middle)/2,rig.position.z)<1.7
    const angle=near||immersive?1.62:0
    if(Math.abs(door.rotation.y-angle)>.002){
      door.rotation.y+=(angle-door.rotation.y)*(1-Math.exp(-time*5))
      if(Math.abs(door.rotation.y-angle)<=.002)door.rotation.y=angle
      shade=true
      redraw()
    }
    // A slower phone gets a coarser picture while moving and a sharp one at rest.
    const busy=!!(playing||walk||keys.size||stick().some(Boolean)||drag&&drag.far>=8)
    // No wind while you look at the street side of the living room.
    const awake=windy&&air.blows&&(immersive||pose.z>-.3||Math.cos(pose.yaw)<.35)
    const blowing=awake&&wind.step(time)
    // The last picture after a gust shows everything back in place.
    if(!blowing){
      if(stirred){shade=true;redraw()}
      stirred=false
      air.still()
    }
    if(immersive)restore=0
    else if(busy){
      const lowest=Math.min(top,playing?.8:1)
      if(dirty&&passed<400){
        slow=slow*.9+.1*passed
        if(slow>(playing||pace>1.5?22:30)&&pace>lowest){pace=Math.max(lowest,pace-.25);slow=16}
      }
      const wanted=Math.max(pace,lowest)
      if(sharp!==wanted){sharp=wanted;resize()}
    }else if(blowing){
      restore=0
      const wanted=Math.min(pace,air.sharp)
      if(sharp!==wanted){sharp=wanted;resize()}
    }else if(sharp<best&&!dirty){
      if(!restore)restore=t
      if(t-restore>350){
        // Try a little more again next time.
        pace=Math.min(top,pace+.25)
        sharp=best;restore=0
        resize()
      }
    }
    if(busy)restore=0
    if(!dirty&&!immersive&&!(blowing&&air.due(t)))return
    dirty=false
    if(shade){shade=false;drawShade()}
    if(!immersive)closeBy()
    renderer.render(scene,camera)
    // While a day or year plays, the shadows are drawn for every picture already.
    if(blowing&&!immersive){
      stirred=true
      if(air.drew(t,!busy)&&!playing&&(!busy||slow<20))shade=true
      if(air.level>seen){
        seen=air.level
        try{localStorage.setItem(remembered,seen)}catch{/* Find out again next time. */}
      }
    }
  }
  resize()
  move()
  // Every viewpoint is within the plot. Use a world-space eye for the surrounding streets.
  houses.look(rig)
  show()
  await progress.step('indirect')
  const inGarden=[]
  for(const group of [root,layer.root])group.traverse(o=>{
    if(!o.isMesh||!o.material.isMeshStandardMaterial||o.userData.vine||/^(Haag|Woning_Rij)/.test(o.name))return
    outdoor.apply(o.material)
    if(!/^Gazon/.test(o.name))inGarden.push(o)
  })
  for(const o of plot.use(settings.garden)){
    outdoor.apply(o.material)
    inGarden.push(o)
  }
  for(const m of [...finish.materials,...stones.children.map(o=>o.material)])outdoor.apply(m)
  inGarden.push(...finish.group.children.filter(o=>!o.userData.leafy))
  outdoor.apply(blades.meshes[0].material,true)
  baked=await bake(renderer,{L,plan,garden:inGarden,room:room.group.children,casters:cast.casters(),
    outdoor:outdoor.uniforms,indoor:room.uniforms},progress.part,store)
  season()
  if(glasses){
    // The copy takes the place of the garden before anything goes to the graphics chip.
    turf(true)
    await twin.build(()=>progress.pass(.97))
    twin.show(true)
    thrifty()
  }else splitAll([root,room.group,layer.root,houses.group])
  await progress.step('colour')
  await compile(renderer,scene,camera,progress.part)
  await progress.step('picture')
  drawShade()
  shade=false
  await upload(renderer,scene,camera,done=>progress.part(done*.85))
  ready=true
  mirror()
  progress.part(.95)
  await paint()
  frame(0)
  await settled(renderer.getContext())
  await progress.finish()
  renderer.setAnimationLoop(frame)
  window.wandeling={freshLight:baked.fresh,
    // The picture for the headset on a normal screen, to compare and to count triangles.
    async headset(on){
      if(on){
        turf(true)
        blades.display(phase>1&&plan.shelter.valid,true)
        await twin.build()
      }
      mode(on)
      if(!on)return
      twin.show(true)
      camera.position.y=height
      camera.rotation.x=pose.pitch
      adapt()
      closeBy()
    },
    // For bake-light.mjs: the levels that were worked out here, not in advance.
    twin,phase:change,get pose(){return {...pose}},set pose(v){walk=null;pose=v;height=v.sit??eye;move()},get walking(){return !!walk},get seat(){return seat},seats:()=>path().seats,renderer,scene,door,cast,drawShade,air,
    wind(time,strength=1){windUniforms.windTime.value=time;windUniforms.gustB.value.set(0,4,strength,1);closeBy()},
    get vine(){return {species,age,size:grown??reach(age,date,species),share}},
    get light(){return {...settings,date,minutes,share,ray:ray.toArray()}}}
  if(!plan.pergola.valid||!plan.shelter.valid)warning='Een constructie past niet binnen je opgeslagen maten en is verborgen.'
  message(warning||(matchMedia('(pointer:coarse)').matches?'Sleep om te kijken · Tik op de grond om te lopen, op een stoel om te zitten':'Sleep om te kijken · Klik op de grond om te lopen, op een stoel om te zitten'))
  canvas.addEventListener('webglcontextlost',failure)
  stayCurrent($('#renew'),typeof DecompressionStream==='function'?['wandelen.bin',...glasses?[]:['bril.bin.gz']]:['wandelen.bin.gz','bril.bin.gz'])
}
start().catch(e=>{console.error(e);failure()})
