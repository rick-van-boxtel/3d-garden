import * as T from 'three'
import {windCode,windUniforms} from './wind.mjs'

// The lawn: one tuft of curved blades, repeated and turned. Tufts are split at the paving,
// so switching a phase never rebuilds them, and into squares, so what is out of view or
// far away costs little. Blades far away are fewer but wider.
const blades=12,perSquare=520,square=1.3

function random(seed){
  return ()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
}
function tuft(){
  const rand=random(41),centre=[],side=[],lean=[],index=[],plain=[],tint=[]
  for(let j=0;j<blades;j++){
    const a=rand()*2*Math.PI,r=.034*Math.sqrt(rand()),x=r*Math.cos(a),z=r*Math.sin(a)
    const turn=rand()*2*Math.PI,out=rand()<.8?a+rand()-.5:turn,far=.25+.75*rand(),high=.55+.45*rand()
    const wide=.0015+.0013*rand(),tone=.62+.76*rand(),dry=j===7?1:0
    for(const [t,w,s] of [[0,1,-1],[0,1,1],[.55,.8,-1],[.55,.8,1],[1,0,0]]){
      centre.push(x,t*high*(1-.12*far*t),z)
      side.push(Math.cos(turn)*w*s*wide,0,Math.sin(turn)*w*s*wide)
      lean.push(Math.cos(out)*far*t*t,Math.sin(out)*far*t*t)
      tint.push(t,tone,dry)
    }
    const k=5*j
    index.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4)
    // At a distance the bend in a blade is smaller than a pixel.
    plain.push(k,k+1,k+4)
  }
  const g=new T.BufferGeometry().setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(centre,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(side,3))
  g.setAttribute('lean',new T.Float32BufferAttribute(lean,2))
  g.setAttribute('tint',new T.Float32BufferAttribute(tint,3))
  g.userData.far=new T.BufferAttribute(new Uint16Array(plain),1)
  return g
}

// Share of the tufts that is drawn at a distance. The shader lets the last ones sink away.
export const kept=distance=>Math.max(.34,Math.min(1,1.22-.13*distance))

// `strip` is the paving along the terrace, from style-plan.mjs. Where it lies, the stepping
// stones have other places.
export function lawn(L,shelter,strip){
  const rand=random(275),shape=tuft(),cells=Array.from({length:8},()=>new Map())
  const count=Math.min(24000,Math.round((L.gx1-L.gx)*(L.gz1-L.gz)*perSquare))
  for(let i=0;i<count;i++){
    const x=L.gx+.012+rand()*(L.gx1-L.gx-.024),z=L.gz+.012+rand()*(L.gz1-L.gz-.024)
    const under=list=>+list.some(([a,b,c,d])=>x>a-.03&&x<b+.03&&z>c-.03&&z<d+.03)
    // Which paving hides it: 1 shelter and steps, 2 strip, 4 shelter and steps with a strip.
    const hidden=under(shelter.cutouts)+(strip?.valid?2*under([strip.area])+4*under([shelter.cutouts[0],...strip.steps]):0)
    const key=Math.floor((x-L.gx)/square)+'/'+Math.floor((z-L.gz)/square),cell=cells[hidden]
    if(!cell.has(key))cell.set(key,[])
    cell.get(key).push(x,z,rand()*2*Math.PI,.75+.5*rand())
  }
  const m=new T.MeshLambertMaterial({side:T.DoubleSide})
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,windUniforms)
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
      ${windCode}
      attribute vec4 place;
      attribute vec3 tint;
      attribute vec2 lean;
      attribute float order;
      varying vec4 vBlade;`)
      .replace('#include <beginnormal_vertex>',`
        float ct=cos(place.z),st=sin(place.z),t=tint.x;
        mat2 spin=mat2(ct,st,-st,ct);
        vec2 edge=spin*normal.xz,tip=spin*lean;
        // Mostly upright, or the lawn would sparkle.
        vec3 objectNormal=normalize(vec3(tip.x*.55,1.,tip.y*.55));`)
      .replace('#include <begin_vertex>',`
        float far=distance(cameraPosition,vec3(place.x,.05,place.y)),keep=clamp(1.22-.13*far,.34,1.);
        // Patches where it grows a little higher, darker or lusher.
        float patchy=.5+.28*sin(place.x*2.1+.6*place.y)*cos(1.7*place.y-.4*place.x)+.22*sin(place.y*5.3+place.x*3.7);
        float high=place.w*(.037+.016*patchy)*smoothstep(keep+.02,keep-.08,order);
        vec2 at=place.xy+spin*position.xz+edge*max(1.,far*.42)/sqrt(keep)+tip*high*.75;
        float g=gust(place.xy);
        at+=t*t*g*vec2(.0125+.0040*sin(windTime*3.2-place.x*4.+place.y*3.),.0032*sin(windTime*2.7+place.y*5.));
        vec3 transformed=vec3(at.x,.043+position.y*high,at.y);
        vBlade=vec4(t,tint.y*(.86+.28*patchy),tint.z,patchy);`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vBlade;')
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec3 root=vec3(.020,.036,.009),top=mix(vec3(.128,.232,.036),vec3(.225,.318,.066),vBlade.w);
        top=mix(top,vec3(.36,.36,.12),vBlade.z*.5);
        diffuseColor.rgb*=mix(root,top,smoothstep(-.05,.85,vBlade.x))*vBlade.y;`)
      .replace('#include <lights_fragment_begin>',`#include <lights_fragment_begin>
        #if NUM_DIR_LIGHTS == 1
          // Against the sun the tips light up.
          float against=pow(max(0.,-dot(geometryViewDir,directLight.direction)),3.);
          reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(.9,.85,.3)*against*vBlade.x*.35;
        #endif`)
  }
  m.customProgramCacheKey=()=>'lawn'
  const tiles=[]
  cells.forEach((cell,hidden)=>{
    for(const list of cell.values()){
      const g=new T.InstancedBufferGeometry(),n=list.length/4
      g.index=shape.index
      Object.assign(g.attributes,shape.attributes)
      g.setAttribute('place',new T.InstancedBufferAttribute(new Float32Array(list),4))
      g.setAttribute('order',new T.InstancedBufferAttribute(Float32Array.from({length:n},(_,i)=>(i+.5)/n),1))
      g.instanceCount=n
      const box=new T.Box3()
      for(let i=0;i<list.length;i+=4)box.expandByPoint(new T.Vector3(list[i],.05,list[i+1]))
      g.boundingSphere=box.getBoundingSphere(new T.Sphere())
      g.boundingSphere.radius+=.1
      const mesh=new T.Mesh(g,m)
      mesh.receiveShadow=true
      tiles.push({mesh,box,n,hidden})
    }
  })
  const eye=new T.Vector3()
  return {meshes:tiles.map(o=>o.mesh),tiles,
    display(design,xr,paved=false){
      const covered=(paved?2:0)+(design?paved?4:1:0)
      for(const {mesh,hidden} of tiles)mesh.visible=!xr&&!(hidden&covered)
    },
    near(x,y,z){
      eye.set(x,y,z)
      for(const {mesh:{geometry:g},box,n} of tiles){
        const distance=box.distanceToPoint(eye)
        g.instanceCount=Math.ceil(n*Math.min(1,kept(distance)+.02))
        g.setIndex(distance>3?shape.userData.far:shape.index)
      }
    }
  }
}
