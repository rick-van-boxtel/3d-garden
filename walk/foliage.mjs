import * as T from 'three'
import {grapeOutline} from '../vines.mjs'

// The centre and lobes match the triangle fan in vines.mjs. Give every leaf a
// stable offset for colouring, independent of how many leaves are currently drawn.
export function leafAttributes(geometry){
  const points=[[0,0],...grapeOutline],count=geometry.attributes.position.count
  const uv=new Float32Array(count*2),offset=new Float32Array(count)
  for(let i=0;i<count;i++){
    const [x,y]=points[i%points.length]
    uv[i*2]=.5+.49*x
    uv[i*2+1]=.5+.49*y
    offset[i]=(Math.floor(i/points.length)*.618034)%1
  }
  geometry.setAttribute('uv',new T.BufferAttribute(uv,2))
  geometry.setAttribute('ripeness',new T.BufferAttribute(offset,1))
}

function veinMap(){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=256
  const c=canvas.getContext('2d')
  c.translate(128,128)
  c.scale(125.44,-125.44)
  const wash=c.createRadialGradient(-.62,0,0,0,0,1.08)
  wash.addColorStop(0,'#f8ffdb')
  wash.addColorStop(.6,'#ddedc8')
  wash.addColorStop(1,'#b3c58f')
  c.fillStyle=wash
  c.fillRect(-2,-2,4,4)
  // Marbling breaks up flat patches at eye level.
  for(let i=1;i<=1800;i++){
    const x=2*((i*.75487766)%1)-1,y=2*((i*.56984029)%1)-1
    c.fillStyle=i%3?'#5774431c':'#faffd433'
    c.beginPath()
    c.arc(x,y,.006+.021*((i*.618034)%1),0,Math.PI*2)
    c.fill()
  }
  c.lineCap='round'
  function vein(x,y,dx,dy,width,depth){
    c.beginPath()
    c.moveTo(x,y)
    c.lineTo(x+dx,y+dy)
    if(depth>0){
      c.lineWidth=width*2.7
      c.strokeStyle='#49663570'
      c.stroke()
    }
    c.lineWidth=width
    c.strokeStyle=['#ffffff56','#ffffffaa','#ffffee'][depth]
    c.stroke()
    if(!depth)return
    for(let i=1;i<=5;i++){
      const t=i*.16
      for(const side of [-1,1]){
        const s=(1-.7*t)*.26
        vein(x+t*dx,y+t*dy,s*(dx-.76*side*dy),s*(dy+.76*side*dx),width*.44,depth-1)
      }
    }
  }
  for(const i of [1,2,4,6,8,10,11]){
    const [x,y]=grapeOutline[i]
    vein(-.85,0,x+.85,y,.014,2)
  }
  // Small teeth along each lobe, inside the existing leaf silhouette.
  c.globalCompositeOperation='destination-in'
  c.beginPath()
  for(const [i,[x,y]] of grapeOutline.entries()){
    const [u,v]=grapeOutline[(i+1)%grapeOutline.length]
    const n=Math.ceil(Math.hypot(u-x,v-y)*12)
    for(let j=0;j<n;j++){
      c.lineTo(x+(u-x)*j/n,y+(v-y)*j/n)
      c.lineTo(.96*(x+(u-x)*(j+.72)/n),.96*(y+(v-y)*(j+.72)/n))
    }
  }
  c.fillStyle='#fff'
  c.fill()
  return new T.CanvasTexture(canvas)
}

export function seasonalTint(date){
  const month=Number(date.slice(5,7)),day=Number(date.slice(8))
  const t=month+(day-1)/31
  return {fresh:1-T.MathUtils.smoothstep(t,5,7),gold:T.MathUtils.smoothstep(t,9.5,11.4)}
}

export function grapeLeaves(root){
  const mesh=root.children.find(o=>o.userData.vine&&o.geometry.attributes.color)
  if(!mesh)return ()=>{}
  leafAttributes(mesh.geometry)
  // Buds and grapes keep their own colours and the original shared material.
  const m=mesh.material=mesh.material.clone()
  m.map=veinMap()
  m.alphaTest=.4
  return seasons(m)
}

// The narrow leaflets of the wisteria need no veins. Every compound leaf changes
// colour as a whole, to a clear yellow.
export function wisteriaLeaves(mesh){
  const {index,attributes,userData}=mesh.geometry
  const offset=new Float32Array(attributes.position.count)
  for(const {rank,from,to} of userData.items){
    for(let i=from;i<to;i++)offset[index.array[i]]=.6+.4*((rank*997.13)%1)
  }
  mesh.geometry.setAttribute('ripeness',new T.BufferAttribute(offset,1))
  return seasons(mesh.material=mesh.material.clone())
}

function seasons(m){
  const fresh={value:0},gold={value:0}
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{fresh,gold})
    shader.vertexShader='uniform float fresh, gold; attribute float ripeness;\n'+shader.vertexShader.replace(
      '#include <color_vertex>',`#include <color_vertex>
      vColor.rgb*=mix(vec3(1.12,1.1,1.),vec3(1.85,1.55,1.12),fresh);
      vec3 amber=mix(vec3(.48,.086,.013),vec3(.95,.62,.06),ripeness);
      vColor.rgb=mix(vColor.rgb,amber,smoothstep(.55*ripeness,.45+.55*ripeness,gold));`)
    // One directional sun in the walk. Use its already shadowed light for the
    // warm transmission through the back of a leaf.
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',
      `#include <lights_fragment_begin>
      #if NUM_DIR_LIGHTS == 1
        float through=max(0.,-dot(geometryNormal,directLight.direction));
        reflectedLight.directDiffuse+=through*directLight.color*diffuseColor.rgb*vec3(.20,.15,.07);
      #endif`)
  }
  return date=>{
    const tint=seasonalTint(date)
    fresh.value=tint.fresh
    gold.value=tint.gold
  }
}

// Apply a subtle winter cast to both grass layers and the hedge. Start from
// the original colour every time so the calendar can run in either direction.
export function gardenColors(root,grass){
  const materials=new Set([grass])
  root.traverse(o=>{
    if(o.isMesh&&/^(Gazon_(Gras|Spriet)|Haag_Blad)/.test(o.name))materials.add(o.material)
  })
  const paints=[...materials].map(m=>{
    const summer=m.color.clone()
    const winter=summer.clone().multiply(/^Blad/.test(m.name)?
      new T.Color(1.58,.74,.72):new T.Color(1.19,.84,.93))
    return {m,summer,winter}
  })
  return date=>{
    const t=Number(date.slice(5,7))+(Number(date.slice(8))-1)/31
    const winter=1-T.MathUtils.smoothstep(t,3,5.5)+T.MathUtils.smoothstep(t,9.5,12)
    for(const {m,summer,winter:shade} of paints)m.color.lerpColors(summer,shade,winter)
  }
}
