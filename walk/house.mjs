import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {topMesh} from '../furniture.mjs'
import {board,joined,kit,pad,pillow,seeded,weave,loops} from './cloth.mjs'
import {sofa,pillows} from './sofa.mjs'
import {probeCode} from './bake.mjs'
import {west,east,floor,ceiling,inner,front,kitchenWindow as K,pieces,recess} from './house-plan.mjs'

// --- Openings in the existing shell -------------------------------------------------

// Keep the part of selected triangles above a height. All attributes are interpolated.
function clipBelow(mesh,height,selected){
  const source=mesh.geometry.index?mesh.geometry.toNonIndexed():mesh.geometry
  const names=Object.keys(source.attributes),p=source.attributes.position
  const out=Object.fromEntries(names.map(n=>[n,[]]))
  const read=i=>names.map(n=>{
    const a=source.attributes[n]
    return Array.from({length:a.itemSize},(_,k)=>a.getComponent(i,k))
  })
  const at=names.indexOf('position')
  let changed=false
  for(let i=0;i<p.count;i+=3){
    const low=Math.min(p.getY(i),p.getY(i+1),p.getY(i+2))
    let points=[i,i+1,i+2].map(read)
    if(low<height-1e-4&&selected(points.map(v=>v[at]))){
      changed=true
      const kept=[]
      points.forEach((a,j)=>{
        const b=points[(j+1)%3],ya=a[at][1]-height,yb=b[at][1]-height
        if(ya>=0)kept.push(a)
        if(ya>=0!==yb>=0){
          const t=ya/(ya-yb)
          kept.push(a.map((v,n)=>v.map((x,k)=>x+(b[n][k]-x)*t)))
        }
      })
      points=kept
    }
    for(let j=2;j<points.length;j++)for(const v of [points[0],points[j-1],points[j]])
      v.forEach((values,n)=>out[names[n]].push(...values))
  }
  if(!changed)return
  const g=new T.BufferGeometry()
  for(const n of names)g.setAttribute(n,new T.Float32BufferAttribute(out[n],source.attributes[n].itemSize))
  mesh.geometry=g
}

// Move the triangles for which `test` holds to a new mesh with the same material.
function split(mesh,test){
  const {index,attributes:{position:p}}=mesh.geometry,rest=[],taken=[]
  const order=index?Array.from(index.array):Array.from({length:p.count},(_,i)=>i)
  for(let i=0;i<order.length;i+=3){
    const v=order.slice(i,i+3)
    ;(test(v.map(k=>[p.getX(k),p.getY(k),p.getZ(k)]))?taken:rest).push(...v)
  }
  if(!taken.length)return null
  const g=mesh.geometry.clone()
  g.setIndex(taken)
  const part=new T.Mesh(g.toNonIndexed(),mesh.material)
  part.name=mesh.name
  mesh.geometry.setIndex(rest)
  return part
}

// The export has solid blocks behind the facade and one mesh for all frames.
// Call after the measurements are applied and before the materials are replaced.
export function openHouse(root,L){
  const every=(points,test)=>points.every(test)
  const door=new T.Group(),panes=[],garage=[],meshes=[]
  root.traverse(o=>{if(o.isMesh)meshes.push(o)})
  // Hinges on the right, seen from the garden. The leaf turns towards the terrace.
  const hinge=[L.middle,0,-.036]
  door.position.set(...hinge)
  for(const o of meshes){
    if(/^(Woning|Gevel)_(Baksteen|Rood)/.test(o.name)){
      // Six large faces of a plain block, never the separate bricks.
      const corner=([x,,z])=>(Math.abs(x)<.002||Math.abs(x-L.W)<.002||Math.abs(x-L.sideX)<.002)&&
        [L.cut,-.136,-L.extension].some(v=>Math.abs(z-v)<.002)
      const size=v=>Math.max(...v)-Math.min(...v)
      split(o,t=>every(t,corner)&&(size(t.map(v=>v[2]))>.5||size(t.map(v=>v[0]))>1))
    }
    if(!o.name.startsWith('Gevel'))continue
    if(/_(Kader|Kit|Glas|Staal|Metaal)/.test(o.name)){
      const leaf=split(o,t=>every(t,([x,y,z])=>x>L.fixed-.001&&x<L.middle+.012&&
        y>.1195&&y<L.doorTop-.0595&&z>-.115&&z<.06)&&!every(t,([,y])=>y<.1205&&o.name.includes('Staal')))
      if(leaf){
        leaf.geometry.translate(...hinge.map(v=>-v))
        door.add(leaf)
      }
    }
    if(o.name.includes('Glas')){
      const other=split(o,t=>every(t,([x])=>x<L.greyEnd))
      if(other){garage.push(other);o.parent.add(other)}
      panes.push(o)
    }
  }
  root.add(door)
  panes.push(...door.children.filter(o=>o.name.includes('Glas')))
  return {door,panes}
}

// The upper floors come from neighbors.mjs. Its walls continue down to the ground.
export function openUpper(root,L){
  const rear=-L.extension,wall=t=>t.every(([x,,z])=>Math.abs(z-rear)<.16&&x>L.sideX-.05&&x<L.W+.3)
  // The kitchen window is painted on the street front. Take it out to look through.
  const street=-12,pane=t=>t.every(([x,y,z])=>x>K.x1-.3&&x<K.x2+.3&&y>.7&&y<2.9&&Math.abs(z-street)<.4)
  root.traverse(o=>{
    if(!o.isMesh||o.name!=='Woning_Rij')return
    clipBelow(o,L.H-.1,wall)
    split(o,pane)
  })
}

// --- Daylight in the room -----------------------------------------------------------

// Daylight enters through two rectangles. Each point receives the exact form factor
// of the glazing (Lambert's polygon formula) plus a little light from the walls.
// bake.mjs adds what furniture and curtains hold back. Direct sun stays with the
// shadow map of the scene, bounce() in bake.mjs adds the light it throws around.
export function roomLight(L){
  const uniforms={
    garden:{value:new T.Color(1,1,1)},street:{value:new T.Color(1,1,1)},
    adapt:{value:1},baked:{value:0},boards:{value:null},probes:{value:null},sunlight:{value:new T.Color(0,0,0)},
    pane:{value:new T.Vector4(L.glass+.06,L.end-.06,.15,L.doorTop-.09)},
  }
  const code=`
    uniform vec3 garden,street;
    uniform float adapt,baked;
    uniform vec4 pane;
    uniform sampler2D boards;
    varying vec3 vRoom,vSeen,vBehind;
    ${probeCode}
    float edge(vec3 a,vec3 b,vec3 n){
      vec3 c=cross(a,b);
      return acos(clamp(dot(a,b),-.9999,.9999))*dot(n,c/max(1e-4,length(c)));
    }
    float opening(vec3 p,vec3 n,vec4 r,float z,float side){
      vec3 a=normalize(vec3(r.x,r.z,z)-p),b=normalize(vec3(r.y,r.z,z)-p);
      vec3 c=normalize(vec3(r.y,r.w,z)-p),d=normalize(vec3(r.x,r.w,z)-p);
      return max(0.,side*(edge(a,b,n)+edge(b,c,n)+edge(c,d,n)+edge(d,a,n))*.1591549);
    }
    vec3 daylight(vec3 p,vec3 n,out float paneVisibility){
      // Share of the garden window, the kitchen window and the room itself in sight.
      vec3 seen=gl_FrontFacing?vSeen:vBehind;
      float contactLight=1.;
      if(baked>.5&&p.y<${(floor+.03).toFixed(3)}&&n.y>.8){
        vec2 at=(p.xz-vec2(${west.toFixed(3)},${(-front).toFixed(3)}))/vec2(${(east-west).toFixed(3)},${(front-inner).toFixed(3)});
        // By eye: a bit deeper below furniture, or the feet seem to float.
        vec4 board=texture2D(boards,at);
        seen=pow(board.rgb,vec3(1.5));
        contactLight=1.-board.a;
      }
      paneVisibility=seen.x*contactLight;
      // What stands in the way sends a little of its own light back.
      vec2 view=mix(vec2(.16),vec2(1.),seen.xy);
      float d=-p.z;
      vec3 q=vec3(p.xy,min(p.z,-.16));
      // The dividing walls keep the kitchen window out of the seating area.
      float open=smoothstep(5.5,8.5,d);
      // The oak floor is a broad, warm secondary light near the glazing.
      // Keep the window side of cushions cooler than the shaded side.
      vec3 floorLight=vec3(.5*(pane.x+pane.y),.1,-1.45)-p;
      float oak=max(0.,dot(n,floorLight))*max(0.,-floorLight.y)/(2.8+dot(floorLight,floorLight));
      vec3 bounce=vec3(1.04,.98,.91);
      vec3 sky=vec3(.98,1.04,1.13);
      vec3 light=garden*(sky*9.*view.x*opening(q,n,pane,-.1,SIDE_GARDEN)+seen.z*bounce*(1.3*exp(-d*.15)+.12));
      light+=garden*seen.z*vec3(1.08,.73,.45)*oak;
      light+=street*open*(7.*opening(q,n,vec4(${K.x1.toFixed(2)},${K.x2.toFixed(2)},${K.low.toFixed(2)},${K.high.toFixed(2)}),${(-front-.18).toFixed(2)},SIDE_STREET)*view.y+.55*seen.z*bounce);
      // Corners where walls, floor and ceiling meet stay slightly darker.
      vec3 near=min(p-vec3(${west.toFixed(3)},${floor.toFixed(2)},-20.),vec3(${east.toFixed(3)},${ceiling.toFixed(2)},${(-inner).toFixed(2)})-p);
      vec3 corner=mix(vec3(1.),.66+.34*smoothstep(0.,.55,near),1.-abs(n));
      // Furniture and curtains now hold light back. Lift the whole, so the room keeps the
      // average brightness it had. The same factor for every date, phase and plant.
      return 1.36*contactLight*(light*corner.x*corner.y+(baked>.5?.74*seen.z*bounced(p,n):vec3(0.)))*adapt;
    }`.replace('SIDE_GARDEN','1.').replace('SIDE_STREET','-1.')
  function apply(material){
    material.defines={...material.defines,SOLID:''}
    material.onBeforeCompile=shader=>{
      Object.assign(shader.uniforms,uniforms)
      shader.vertexShader='attribute vec4 bakeA,bakeB;\nvarying vec3 vRoom,vSeen,vBehind;\n'+shader.vertexShader.replace('#include <project_vertex>',
        '#include <project_vertex>\nvRoom=(modelMatrix*vec4(transformed,1.)).xyz;\nvSeen=1.-bakeA.xyz;\nvBehind=1.-bakeB.xyz;')
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+code)
        .replace('#include <lights_fragment_begin>',
          `#include <lights_fragment_begin>
          vec3 roomNormal=inverseTransformDirection(normal,viewMatrix);
          float paneVisibility;
          irradiance=daylight(vRoom,roomNormal,paneVisibility);
          #ifdef WOVEN
            float fuzz=1.-saturate(dot(normal,geometryViewDir));
            irradiance*=1.+.42*fuzz*fuzz;
          #endif
          #ifdef OAK_FLOOR
            // A broad reflection of the glazing in satin oak. Fade under
            // furniture and towards the back, without a second camera.
            vec3 reflected=reflect(normalize(vRoom-cameraPosition),roomNormal);
            float reach=(-.1-vRoom.z)/max(.01,reflected.z);
            vec2 hit=vRoom.xy+reflected.xy*reach;
            vec2 delta=abs(hit-.5*(pane.xz+pane.yw))-.5*(pane.yw-pane.xz);
            float edgeWidth=.18+.19*reach;
            vec2 glow=1.-smoothstep(vec2(-edgeWidth),vec2(edgeWidth),delta);
            reflectedLight.indirectSpecular+=garden*(.09+.18*pow(saturate(1.-abs(reflected.y)),3.))
              *paneVisibility*glow.x*glow.y*smoothstep(.12,.6,reflected.z)*adapt*baked;
          #endif`)
    }
    material.customProgramCacheKey=()=>'daylight'
    return material
  }
  return {uniforms,apply}
}

// --- Finishes and furniture ---------------------------------------------------------

// Colours of the furnished Blender room (model/interior/room.py).
const colors={
  Muur:'c9bfb2',Behang:'b3a496',Plafond:'f1efe9',Naadje:'c9c4bb',Plint:'efebe3',Gordijn:'b3a596',
  Linnen:'e0d9cc',Bies:'c1b4a4',Wol:'ddd2c2',Mos:'8b8568',Tricot:'a57e65',Taupe:'998877',Boucle:'a99886',
  Naad:'776358',Vilt:'574a43',Ivoor:'e8dcc6',Klei:'aa6450',Boek:'8a968e',Inkt:'2c393c',Oker:'cb9d61',
  Olijf:'5b6b32',Bladgroen:'3b5c34',Donker:'2a4a35',Rotan:'bd9871',Lak:'2a2a27',Scherm:'12161c',
  Messing:'987147',Front:'d9d6cc',Blad:'4b4742',Staal:'a7aeaf',Garage:'2a2c2c',
  Zoom:'cdc5b7',Franje:'a87f68'
}
const glossy=new Set(['Lak','Scherm','Messing','Staal'])
const textured=new Set(['Vloer','Noten','Kleed'])
// 'S:' marks a woven fabric and 'B:' boucle, both followed by a colour from the list.

export function rugTexture(){
  const c=document.createElement('canvas')
  c.width=932;c.height=1024
  const g=c.getContext('2d'),r=seeded(8)
  g.fillStyle='#e0d5c5'
  g.fillRect(0,0,932,1024)
  g.strokeStyle='#c39d8c'
  const line=(points,w)=>{
    g.lineWidth=w
    g.beginPath()
    points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y))
    g.closePath()
    g.stroke()
  }
  for(const [i,w] of [[18,5],[53,5],[60,3]])line([[i,i],[932-i,i],[932-i,1024-i],[i,1024-i]],w)
  for(let i=0;i<5;i++)for(let j=0;j<5;j++){
    const x=146+160*i,y=160+176*j
    line([[x-74,y],[x,y-84],[x+74,y],[x,y+84]],5)
  }
  for(let i=0;i<22;i++)for(const y of [36,988])line([[40+i*40-14,y],[40+i*40,y-10],[40+i*40+14,y],[40+i*40,y+10]],4)
  // Woven threads.
  for(let y=0;y<1024;y+=3){
    g.fillStyle=`rgba(${r()<.5?'70,50,30':'255,250,240'},${r(.03,.12)})`
    g.fillRect(0,y,932,1.5)
  }
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

export function interior(L,textures,cloth){
  const {add,rod,tube,finish}=kit(),r=seeded(3317),rough=[]
  function block(name,x,y,z,w,h,d,round=.004,turn=0){
    const g=round?new RoundedBoxGeometry(w,h,d,1,round):new T.BoxGeometry(w,h,d)
    add(name,g.rotateY(turn).translate(x,y,z))
  }
  const pick=list=>list[Math.min(list.length-1,Math.floor(r()*list.length))]
  const P=floor,V=(x,d,h)=>new T.Vector3(x,P+h,-d)
  // Centre x, distance into the room, height above the floor, then size x, d, h.
  const B=(m,x,d,h,w,l,t,rad=.003)=>block(m,x,P+h,-d,w,t,l,rad)
  const span=(m,x1,x2,d1,d2,y1,y2)=>block(m,(x1+x2)/2,(y1+y2)/2,-(d1+d2)/2,x2-x1,y2-y1,d2-d1,0)
  const line=(m,a,b,rad=.012,n=8)=>rod(m,V(...a),V(...b),rad,n)
  const disc=(m,x,d,h,rad,t,n=36)=>line(m,[x,d,h-t/2],[x,d,h+t/2],rad,n)
  // `size` is the width and length of the cloth in metres.
  function surface(m,nu,nv,at,size=[1,1]){
    const g=new T.PlaneGeometry(1,1,nu,nv),{position:p,uv}=g.attributes
    for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
      const k=j*(nu+1)+i
      p.setXYZ(k,...at(i/nu,j/nv).toArray())
      uv.setXY(k,i/nu*size[0],j/nv*size[1])
    }
    g.computeVertexNormals()
    add(m,g)
    if(m[1]===':')rough.push(g)
  }
  let seed=100
  // Centre, size and turn like B, with the seams that `lines` lists as heights.
  // A simpler copy, `light`, casts the shadow.
  function soft(m,shape,light,x,d,h,[ax,ay,az]=[0,0,0],lines=[],seam='S:Zoom',width=.0032){
    const matrix=new T.Matrix4().makeRotationZ(az)
      .multiply(new T.Matrix4().makeRotationY(ay)).multiply(new T.Matrix4().makeRotationX(ax)).setPosition(V(x,d,h))
    for(const y of lines)tube(seam,shape.ring(y,.0008).map(p=>p.applyMatrix4(matrix)),width,{closed:true,steps:80,sides:4})
    add(m,shape.geometry.applyMatrix4(matrix))
    rough.push(light.geometry.applyMatrix4(matrix))
  }
  function cushion(m,x,d,h,w,l,t,turn,options={},lines=[],seam,width){
    const [shape,light]=[.036,.12].map(cell=>pad(w,t,l,{...options,cell,seed}))
    seed++
    soft(m,shape,light,x,d,h,turn,lines,seam,width)
  }
  // A piece of solid wood with the grain along its longest side.
  const wood=(x,d,h,w,l,t)=>{
    for(const g of board(w,t,l,{ease:.004,grain:1.8,vertical:false,offset:[r(),r()]}))add('Noten',g.translate(...V(x,d,h).toArray()))
  }
  // Turned or thrown shape from a list of [radius, height].
  const turned=(m,x,d,h,profile,n=36)=>add(m,new T.LatheGeometry(profile.map(q=>new T.Vector2(...q)),n).translate(...V(x,d,h).toArray()))

  // Shell. The outer skin also stops sunlight that would otherwise pass the brickwork.
  // A low measured roof edge leaves less room above the ceiling.
  const above=Math.max(ceiling+.01,Math.min(ceiling+.18,L.H-.13)),top=Math.min(ceiling+.08,above),back=12
  for(const [a,b,y] of [[west-.18,L.glass,0],[L.glass,L.end,L.doorTop],[L.end,east+.18,0]])
    span('Muur',a,b,.132,inner,y,top)
  span('Muur',east,east+.18,.132,back,0,top)
  span('Behang',west-.18,west,.132,back,0,top)
  span('Plafond',west-.18,east+.18,.132,back,ceiling,above)
  for(const d of [1.22,2.42,3.62,4.82,6.02,7.22])span('Naadje',west,east,d-.003,d+.003,ceiling-.002,ceiling)
  span('Muur',8.3,east,5.75,7.76,P,top)
  span('Muur',6.82,east,7.76,back,P,top)
  for(const [a,b,c,d] of [[west,K.x1,P,top],[K.x2,6.82,P,top],[K.x1,K.x2,P,K.low],[K.x1,K.x2,K.high,top]])
    span('Muur',a,b,front,back,c,d)
  // Behind the garage door, so the opaque glass has nothing bright behind it.
  span('Garage',.02,west-.2,.14+recess,.2+recess,0,top)
  for(const x of [west,east-.014])span('Plint',x,x+.014,inner,x===west?8.15:5.75,P,P+.088)
  for(const [a,b] of [[west,L.glass],[L.end,east]])span('Plint',a,b,inner,inner+.016,P,P+.088)
  span('Plint',8.286,8.3,5.75,7.76,P,P+.088)
  span('Plint',8.286,east,5.736,5.75,P,P+.088)
  // White lining of the reveal.
  for(const x of [L.glass,L.end-.021])span('Plint',x,x+.021,.115,inner,P,L.doorTop)
  span('Plint',L.glass,L.end,.115,inner,L.doorTop-.017,L.doorTop)
  for(const [a,b] of [[L.glass-.05,L.glass],[L.end,L.end+.05]])span('Plint',a,b,inner,inner+.014,P,L.doorTop+.05)
  span('Plint',L.glass-.05,L.end+.05,inner,inner+.014,L.doorTop,L.doorTop+.05)
  // Closed door to the hall. Position and kitchen units are an assumption.
  span('Plint',7.04,8.02,7.735,7.76,P,P+2.36)
  span('Front',7.09,7.97,7.715,7.74,P+.01,P+2.31)
  line('Staal',[7.17,7.70,1.04],[7.29,7.70,1.04],.01)
  // Window frame at the street side.
  for(const x of [K.x1,(K.x1+K.x2)/2-.03,K.x2-.06])span('Plint',x,x+.06,front+.05,front+.14,K.low,K.high)
  for(const y of [K.low,K.high-.06])span('Plint',K.x1,K.x2,front+.05,front+.14,y,y+.06)
  span('Plint',K.x1-.03,K.x2+.03,front-.10,front+.05,K.low-.03,K.low)

  // Oak boards. A darker sheet below shows as the joint.
  span('Vilt',west,east,.11,front,P-.05,P-.004)
  for(let i=0;i<27;i++){
    let d=.12
    const x=west+.2*i
    while(d<front){
      const to=Math.min(front,d+(d===.12?r(.39,2.1):2.24)),w=Math.min(.2,east-x)-.0016
      const g=new T.PlaneGeometry(w,to-d-.0016).rotateX(-Math.PI/2).translate(x+w/2,P,-(d+to)/2)
      const {uv,position}=g.attributes,u0=r(),v0=r()
      for(let k=0;k<uv.count;k++)uv.setXY(k,u0+position.getZ(k)/2.7,v0+position.getX(k)/1.35)
      const tone=r(.86,1.1),flat=g.toNonIndexed()
      flat.setAttribute('color',new T.Float32BufferAttribute(Array(18).fill(tone),3))
      add('Vloer',flat)
      d=to
    }
  }

  // Curtains in soft waves.
  span('Plint',west+.04,east-.04,.49,.55,ceiling-.024,ceiling)
  for(const [x0,x1] of [[west+.03,L.glass-.10],[L.end+.10,east-.03]])
    surface('S:Gordijn',120,6,(t,v)=>{
      const phase=14*Math.PI*t+.16*Math.sin(13*t+3*v)
      return V(x0+(x1-x0)*t+(.5-t)*.044*v,.54-(.055-.018*v)*Math.sin(phase)-.012*Math.sin(2*phase),
        .016+(ceiling-P-.045)*v)
    },[(x1-x0)*1.6/weave,2.55/weave])

  // Low modular sofa with a chaise.
  for(const x of [4.67,5.53,6.42])for(const d of x<6?[1.06,1.83,3.55]:[1.06,1.83])
    line('Lak',[x+.045*(x-5.5),d+.04*(d-2),0],[x,d,.156],.018)
  for(const {x,d,h,w,l,t,turn,options,lines} of sofa)cushion('S:Linnen',x,d,h,w,l,t,turn,options,lines)
  for(const [m,x,d,h,s,a] of pillows){
    const [shape,light]=[18,8].map(steps=>pillow(s*1.06,s*1.06,.20,{seed,steps,tile:m[0]==='B'?loops:weave}))
    seed++
    soft(m,shape,light,x,d,h,a,[0],m,.0030)
  }
  // Throw over the open end of the seat, with a fringe.
  const drape=(u,v)=>{
    const drop=Math.max(0,v-.5),fold=.012*Math.sin(34*u+3*v)+.005*Math.sin(71*u+9*v)
    return V(6.03+.48*u+.02*Math.sin(9*v+5*u),1.41+Math.min(v,.5)*1.08+(drop?.036+fold:0),
      .538+(drop?0:Math.abs(fold))-.64*drop)
  }
  surface('S:Tricot',56,32,drape,[.48/weave,1/weave])
  for(let i=0;i<=44;i++){
    const p=drape(i/44,1)
    rod('Franje',p,p.clone().add(new T.Vector3(r(-.006,.006),-.055,r(-.006,.006))),.0022,5,.0034)
  }

  // Rug, nested tables, magazines and a bowl.
  const rug=new T.BoxGeometry(2.33,.016,2.56)
  add('Kleed',rug.translate(...V(6.024,2.882,.008).toArray()))
  for(let i=0;i<=116;i++)for(const s of [-1,1]){
    const x=4.865+2.318*i/116
    line('Wol',[x,2.882+s*1.278,.009],[x+r(-.007,.007),2.882+s*r(1.325,1.338),.004],.0034,5)
  }
  // The two round tops and their heights stay in the original envelopes.
  // Estimated square steel sections, with crossed runners resting on the rug.
  for(const [x,d,rad,h] of [[6.171,2.64,.397,.454],[6.6,3.008,.282,.367]]){
    const steel=.018,reach=.85*rad,bottom=.016,under=h-.013
    add('Noten',topMesh(2*rad,2*rad,.026,rad,.007).translate(...V(x,d,h+.013).toArray()))
    for(const axis of [0,1]){
      const angle=.10+axis*Math.PI/2
      const bar=(offset,height,width,thickness)=>block('Lak',x+offset*Math.cos(angle),
        P+height,-d-offset*Math.sin(angle),width,thickness,steel,.0013,angle)
      // Split one rail at the crossing to avoid coplanar faces.
      for(const y of [bottom+steel/2,under-steel/2]){
        if(axis===0)bar(0,y,2*reach+steel,steel)
        else for(const sign of [-1,1])bar(sign*(reach+steel)/2,y,reach,steel)
      }
      for(const sign of [-1,1])bar(sign*reach,(bottom+under)/2,steel,under-bottom-2*steel)
    }
    disc('Staal',x,d,bottom+steel+.0007,.005,.0014,12)
  }
  B('Boek',6.21,2.554,.483,.255,.19,.031)
  B('Ivoor',6.20,2.56,.505,.245,.178,.018)
  turned('Klei',6.05,2.79,.467,[[0,0],[.040,0],[.044,.006],[.070,.026],[.084,.055],[.081,.057],[.066,.030],[.040,.012],[0,.009]],44)

  // Swivel chair with a bent shell.
  const cx=6.86,cd=3.985,turn=-24*Math.PI/180
  rod('Staal',V(cx,cd,.10),V(cx,cd,.40),.021,24)
  rod('Lak',V(cx,cd,.085),V(cx,cd,.165),.040,24,.030)
  rod('Lak',V(cx,cd,.355),V(cx,cd,.385),.085,28,.13)
  for(let i=0;i<5;i++){
    const a=1.257*i,c=Math.cos(a),s=Math.sin(a)
    rod('Lak',V(cx+.41*c,cd+.41*s,.030),V(cx,cd,.125),.0125,14,.023)
    line('Vilt',[cx+.405*c,cd+.405*s,.014],[cx+.405*c,cd+.405*s,.026],.017,16)
  }
  cushion('B:Boucle',cx-.014,cd-.055,.459,.64,.60,.15,[0,-turn,0],{r:.060,crown:.022,belly:.008,dent:.012,gather:.002,creases:2,tile:loops},[.040],'Naad',.0034)
  const shell=(u,v,out)=>{
    const a=1.79*u,rad=.35+.054*v+.037*Math.sin(Math.PI*v)+out
    const x=rad*Math.sin(a),d=rad*.86*Math.cos(a)
    return V(cx+x*Math.cos(turn)-d*Math.sin(turn),cd+x*Math.sin(turn)+d*Math.cos(turn),.36+v*(.66-.37*Math.abs(u)**2.4))
  }
  // Rounded front edges: the padding thins out towards both ends.
  surface('B:Boucle',64,28,(i,j)=>{
    const angle=2*Math.PI*j,u=i*2-1,thick=.044*Math.sqrt(Math.max(0,1-Math.abs(u)**14))
    return shell(u*.99,.5-.5*Math.cos(angle),thick*Math.sin(angle))
  },[1.25/loops,1.35/loops])
  tube('Naad',Array.from({length:33},(_,i)=>shell((i/16-1)*.985,1,0)),.0042,{steps:80})

  // Television and floating unit.
  B('Lak',9.099,2.58,.271,.451,2.575,.392,.01)
  for(const d of [1.73,2.58,3.43])B('Inkt',8.866,d,.268,.02,.842,.363)
  B('Lak',9.13,2.64,1.016,.052,1.58,.904,.008)
  B('Scherm',9.1,2.64,1.016,.012,1.549,.871)
  for(const d of [2.05,3.23])line('Lak',[9.14,d,.59],[9.009,d,.47],.016)
  // Shelving with books.
  B('Lak',4.0,3.075,.505,.10,2.82,.92)
  for(let i=0;i<6;i++)B('Lak',4.16,1.68+.558*i,.50,.391,.025,.92)
  for(const h of [.08,.493,.947])B('Lak',4.16,3.08,h,.40,2.82,.03)
  for(let i=0;i<5;i++){
    let d=1.71+.558*i
    B('Inkt',4.352,d+.245,.284,.02,.54,.365)
    disc('Messing',4.366,d+.247,.394,.012,.02,10)
    for(let k=0;k<11;k++){
      const t=r(.012,.053),height=r(.21,.392)
      if(d+t>2.21+.558*i)break
      B(pick(['Boek','Klei','Inkt','Oker','Ivoor','Vilt','Taupe']),4.193,d+t/2,.511+height/2,.263,t,height,0)
      d+=t+.004
    }
  }
  // Scratching post.
  disc('Wol',4.298,1.198,.061,.335,.12)
  for(const [x,d,h] of [[4.16,1.11,1.61],[4.39,1.31,1.12],[4.14,1.4,.74]]){
    disc('Rotan',x,d,h/2,.054,h,14)
    disc('Taupe',x,d,h,.22,.075)
  }

  function plant(x,d,h,s,m){
    turned(m,x,d,h,[[0,0],[.118,0],[.126,.008],[.156,.285],[.163,.290],[.163,.318],[.150,.318],[.146,.300]].map(q=>q.map(v=>v*s)),32)
    disc('Vilt',x,d,h+s*.303,.145*s,.01*s)
    for(let j=0;j<16;j++){
      const a=2.4*j,z=h+s*r(.51,1.19),l=s*r(.23,.44),w=l*r(.22,.38)
      const xx=x+s*Math.cos(a)*r(.08,.27),dd=d+s*Math.sin(a)*r(.08,.27)
      line('Olijf',[x,d,h+.26*s],[xx,dd,z],s*.005,5)
      surface(pick(['Olijf','Bladgroen','Donker']),4,9,(u,v)=>{
        const b=u*2-1,side=w*b*Math.max(0,Math.sin(Math.PI*v))**.66
        return V(xx+l*Math.cos(a)*v+side*Math.sin(a),dd+l*Math.sin(a)*v-side*Math.cos(a),
          z+l*(.36*Math.sin(3*v)-v*.37)-Math.abs(side)*.29)
      })
    }
  }
  plant(8.831,.994,0,1.14,'Taupe')
  plant(8.455,1.25,0,.68,'Ivoor')
  plant(4.182,2.57,.96,.637,'Klei')
  plant(4.152,3.245,.96,.39,'Ivoor')
  plant(9.074,3.54,.47,.45,'Klei')

  // Dining table, two chairs, pendant and ceiling spots.
  add('Noten',topMesh(2.19,1.055,.045,.09,.012).rotateY(Math.PI/2).translate(...V(4.937,5.91,.766).toArray()))
  for(const x of [4.66,5.18])wood(x,5.875,.676,.026,1.30,.088)
  for(const d of [5.369,6.23]){
    cushion('S:Taupe',5.66,d,.74,.45,.50,.10,[0,0,Math.PI/2-.14],{r:.040,crown:.010,belly:.004,gather:.0016,creases:2},[.018],'Naad',.0026)
    cushion('S:Taupe',5.426,d,.461,.48,.50,.10,[0,0,0],{r:.040,crown:.014,belly:.005,dent:.006,gather:.0016,creases:2},[.018],'Naad',.0026)
    for(const j of [-1,1]){
      for(const i of [-1,1])rod('Lak',V(5.43+.20*i,d+.207*j,.006),V(5.43+.164*i,d+.17*j,.43),.0095,14,.0135)
      for(const i of [-1,1])line('Vilt',[5.43+.20*i,d+.207*j,0],[5.43+.20*i,d+.207*j,.008],.011,12)
      // The back rests on two bent tubes.
      tube('Lak',[V(5.50,d+.17*j,.405),V(5.62,d+.17*j,.405),V(5.675,d+.17*j,.425),V(5.692,d+.17*j,.48),V(5.712,d+.17*j,.62)],.0095,{steps:18})
    }
    line('Lak',[5.43,d-.17,.405],[5.43,d+.17,.405],.0095)
  }
  for(const x of [4.62,5.22])for(const d of [5.18,6.57])wood(x,d,.3605,.087,.11,.721)
  line('Lak',[4.98,5.91,1.93],[4.98,5.91,2.62],.005,6)
  for(let i=0;i<36;i++){
    const a=i*Math.PI/18,at=[[.09,2.0],[.325,1.72],[.326,1.60]].map(([l,h])=>[4.98+l*Math.cos(a),5.91+l*Math.sin(a),h])
    line('Rotan',at[0],at[1],.006,5)
    line('Rotan',at[1],at[2],.006,5)
  }
  for(const h of [1.60,1.66,1.72])tube('Rotan',Array.from({length:24},(_,i)=>
    V(4.98+.326*Math.cos(i*Math.PI/12),5.91+.326*Math.sin(i*Math.PI/12),h)),.007,{closed:true})
  B('Lak',6.635,3.45,2.589,.29,.105,.052)
  for(const x of [6.54,6.73])disc('Lak',x,3.45,2.49,.051,.154,20)
  for(const x of [4.93,8.35])disc('Plint',x,1.70,2.602,.10,.034,32)
  B('Vilt',7.1,.62,.006,.82,.456,.012)

  // Kitchen along the outer wall and below the window. Units are an assumption.
  const [k1,k2,k3,k4]=pieces.aanrecht,[s1,s2,s3,s4]=pieces.spoelbak
  span('Lak',k1,k2-.06,k3+.01,k4,P,P+.10)
  span('Lak',k2,s2,s3+.06,s4,P,P+.10)
  span('Front',k1,k2-.02,k3+1.2,k4,P+.10,P+.87)
  span('Front',k2-.02,s2,s3+.02,s4,P+.10,P+.87)
  span('Blad',k1,k2,k3+1.2,k4,P+.87,P+.91)
  span('Blad',k2,s2,s3,s4,P+.87,P+.91)
  // Tall units hold the fridge and oven.
  for(const i of [0,1]){
    span('Front',k1,k2-.02,k3+.6*i+.002,k3+.6*i+.598,P+.10,P+2.2)
    span('Lak',k2-.021,k2-.019,k3+.6*i,k3+.6*i+.003,P+.1,P+2.2)
  }
  span('Scherm',k2-.02,k2-.012,k3+.63,k3+1.17,P+1.0,P+1.55)
  line('Staal',[k2+.012,k3+.66,1.60],[k2+.012,k3+1.14,1.60],.008)
  line('Staal',[k2+.012,k3+.55,.9],[k2+.012,k3+.55,1.4],.008)
  for(let d=k3+1.8;d<s3;d+=.6)span('Lak',k2-.021,k2-.019,d,d+.004,P+.1,P+.87)
  for(let x=k2+.56;x<s2;x+=.6)span('Lak',x,x+.004,s3+.0185,s3+.0205,P+.1,P+.87)
  for(const h of [.52,.80]){
    span('Lak',k2-.021,k2-.0185,k3+1.2,s3,P+h,P+h+.006)
    span('Lak',k2,s2,s3+.0185,s3+.021,P+h,P+h+.006)
  }
  span('Scherm',k1+.07,k2-.07,9.75,10.35,P+.91,P+.916)
  tube('Staal',[V(5.32,s4-.12,.91),V(5.32,s4-.12,1.18),V(5.32,s4-.18,1.24),V(5.32,s4-.28,1.22),V(5.32,s4-.29,1.17)],.012)

  return assemble(finish(),textures,L,cloth,joined(rough))
}

function assemble(parts,textures,L,cloth,shadow){
  const group=new T.Group(),light=roomLight(L),plain={soft:[],gloss:[],woven:[],loops:[]}
  group.name='Begane_grond'
  const mesh=(geometry,material)=>{
    const m=new T.Mesh(geometry,light.apply(material))
    m.castShadow=m.receiveShadow=true
    group.add(m)
    return m
  }
  for(const {material:name,geometry} of parts){
    if(textured.has(name))continue
    const c=new T.Color('#'+colors[name.split(':').at(-1)]),data=new Float32Array(geometry.attributes.position.count*3)
    for(let i=0;i<data.length;i+=3)c.toArray(data,i)
    geometry.setAttribute('color',new T.BufferAttribute(data,3))
    ;plain[name[1]===':'?{S:'woven',B:'loops'}[name[0]]:glossy.has(name)?'gloss':'soft'].push(geometry)
  }
  // A few draw calls hold every plain part, which keeps the room light on a phone.
  mesh(mergeGeometries(plain.soft),new T.MeshStandardMaterial({vertexColors:true,roughness:.9,side:T.DoubleSide}))
  mesh(mergeGeometries(plain.gloss),new T.MeshStandardMaterial({vertexColors:true,roughness:.35,metalness:.2}))
  const fabric=(map,normalMap,scale)=>new T.MeshStandardMaterial({vertexColors:true,color:new T.Color().setScalar(1.28),defines:{WOVEN:''},
    map,normalMap,normalScale:new T.Vector2(scale,-scale),roughness:.96,side:T.DoubleSide})
  mesh(mergeGeometries(plain.woven),fabric(cloth['weef-tint'],cloth.weef,.8)).userData.shadow=shadow
  mesh(mergeGeometries(plain.loops),fabric(cloth['boucle-tint'],cloth.boucle,1.1)).castShadow=false
  const pile=cloth.boucle.clone()
  pile.repeat.set(9,10)
  for(const {material:name,geometry} of parts){
    if(name==='Vloer')mesh(geometry,new T.MeshStandardMaterial({map:textures.floor,vertexColors:true,color:0xd9dcd6,roughness:.55,defines:{OAK_FLOOR:''}}))
    if(name==='Noten')mesh(geometry,new T.MeshStandardMaterial({map:textures.floor,color:0x8f7f72,roughness:.5}))
    if(name==='Kleed')mesh(geometry,new T.MeshStandardMaterial({map:rugTexture(),normalMap:pile,normalScale:new T.Vector2(.7,-.7),roughness:1}))
  }
  return {group,uniforms:light.uniforms}
}
