import * as T from 'three'
import {edgeCode,pathEdges} from './step.mjs'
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

// Short blades painted from above, under the longer 3D blades. A picture gets
// calmer with the distance instead of flickering, so only the nearest blades have to be real.
export function turf(ground,edges,random2=random(97)){
  const canvas=document.createElement('canvas'),size=canvas.width=canvas.height=1024,k=size/square,c=canvas.getContext('2d')
  const part=v=>Math.round(255*(v<=.0031308?12.92*v:1.055*v**(1/2.4)-.055))
  const paint=(a,b,t,tone)=>`rgb(${a.map((v,i)=>part(Math.min(1,(v+(b[i]-v)*t)*tone))).join()})`
  const root=[.034,.052,.014],tip=[.155,.259,.055],dry=[.32,.292,.11]
  c.fillStyle=paint(root,tip,.06,1)
  c.fillRect(0,0,size,size)
  const count=Math.round(square*square*perSquare)
  // Tuft by tuft, the lowest first: that leaves the shade between them.
  for(let i=0;i<count*9;i++){
    const up=.14+.76*(i/count/9)**1.45,u=random2()*size,v=random2()*size,lush=.6+.75*random2()
    for(let j=0;j<blades/2;j++){
      const a=random2()*2*Math.PI,r=.02*k*Math.sqrt(random2()),x=u+r*Math.cos(a),y=v+r*Math.sin(a),out=a+random2()-.5
      const long=(.013+.029*random2())*k,wide=(.00085+.0011*random2())*k,tone=lush*(.7+.6*random2())
      const dx=Math.cos(out)*long,dy=Math.sin(out)*long,sx=-Math.sin(out)*wide,sy=Math.cos(out)*wide
      c.fillStyle=paint(root,random2()<1/blades?dry:tip,up,tone)
      // Over the edge it goes on at the other side.
      for(const p of u<60?[0,size]:u>size-60?[0,-size]:[0])for(const q of v<60?[0,size]:v>size-60?[0,-size]:[0]){
        c.beginPath();c.moveTo(x+p-sx,y+q-sy);c.lineTo(x+p+sx,y+q+sy);c.quadraticCurveTo(x+p+dx*.6+sx*2,y+q+dy*.6+sy*2,x+p+dx,y+q+dy)
        c.quadraticCurveTo(x+p+dx*.6,y+q+dy*.6,x+p-sx,y+q-sy);c.fill()
      }
    }
  }
  const map=new T.CanvasTexture(canvas)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  const m=new T.MeshStandardMaterial({map,roughness:1,name:'Gras'})
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,edges)
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec2 vTurf;')
      .replace('#include <project_vertex>',`#include <project_vertex>
        vTurf=(modelMatrix*vec4(transformed,1.)).xz;vMapUv=vTurf/${square.toFixed(3)};`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vTurf;\n'+edgeCode)
      .replace('#include <map_fragment>',`#include <map_fragment>
        // The patches of the real blades.
        float patchy=${patches('vTurf')};
        float fringe=1.-smoothstep(.0,.046,clearance(vTurf));
        diffuseColor.rgb*=mix(vec3(.74,.85,.77),vec3(1.20,1.15,1.14),patchy);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.69,.54,.48),fringe);`)
  }
  m.customProgramCacheKey=()=>'turf'
  ground.material=m
}
// Where the lawn grows a little higher, darker or lusher.
const patches=p=>`(.5+.28*sin(${p}.x*2.1+.6*${p}.y)*cos(1.7*${p}.y-.4*${p}.x)+.22*sin(${p}.y*5.3+${p}.x*3.7))`

// Share of the tufts that is drawn at a distance. The shader lets the last ones sink away.
export const kept=distance=>Math.max(.34,Math.min(1,1.22-.13*distance))

// In a headset the real blades stop a few steps away.
const close=distance=>Math.max(0,Math.min(1,(3.9-distance)/1.9))

export function lawn(L,shelter,glasses=false){
  const rand=random(275),shape=tuft(),cells=[new Map(),new Map()]
  const {map,area,covered}=pathEdges(shelter.steps)
  const [a,b,c,d]=shelter.cutouts[0]
  const edges={
    paving:{value:0},pathArea:{value:area},pathMap:{value:map},
    lawnBox:{value:new T.Vector4(L.gx,L.gz,L.gx1,L.gz1)},
    deckBox:{value:new T.Vector4(a,c,b,d)}
  }
  const count=Math.min(24000,Math.round((L.gx1-L.gx)*(L.gz1-L.gz)*perSquare))
  for(let i=0;i<count;i++){
    const x=L.gx+rand()*(L.gx1-L.gx),z=L.gz+rand()*(L.gz1-L.gz)
    // Only skip whole cells where every root is under paving in both finishes.
    const hidden=(x>a+.035&&x<b-.035&&z>c+.035&&z<d-.035)||covered(x,z)
    const key=Math.floor((x-L.gx)/square)+'/'+Math.floor((z-L.gz)/square),cell=cells[+hidden]
    if(!cell.has(key))cell.set(key,[])
    // Smaller patches break up the repeating tuft without adding any vertices.
    const growth=Math.sin(14*x+9*z+Math.sin(z*16))*Math.cos(17*z-5*x)
    cell.get(key).push(x,z,rand()*2*Math.PI,.77+.5*rand()+.23*growth)
  }
  const m=new T.MeshLambertMaterial({side:T.DoubleSide})
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,windUniforms,edges)
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
      ${windCode}
      ${edgeCode}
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
        float far=distance(cameraPosition,vec3(place.x,.05,place.y)),keep=${glasses?'clamp((3.9-far)/1.9,0.,1.)':'clamp(1.22-.13*far,.34,1.)'};
        float patchy=${patches('place')};
        vec2 rootAt=place.xy+spin*position.xz;
        float freeSpace=clearance(rootAt);
        float verge=1.-smoothstep(0.,.068,freeSpace);
        float high=place.w*(.042+.018*patchy)*(1.-smoothstep(keep-.08,keep+.02,order));
        high*=1.-verge*(.23+.16*tint.z);
        vec2 bend=tip*high*.68;
        float g=gust(place.xy);
        bend+=t*t*g*vec2(.0125+.0040*sin(windTime*3.2-place.x*4.+place.y*3.),.0032*sin(windTime*2.7+place.y*5.));
        // Short roots stop at the edge, with only the flexible tips reaching over it.
        bend*=min(1.,(max(0.,freeSpace)+.009)/max(.001,length(bend)));
        vec2 at=rootAt+edge*clamp(far*.51,1.,2.55)+bend;
        vec3 transformed=freeSpace<.001?vec3(rootAt.x,.043,rootAt.y):vec3(at.x,.043+position.y*high,at.y);
        vBlade=vec4(t,tint.y*(.67+.27*patchy+.2*place.w),min(1.,tint.z+.3*verge),patchy);`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vBlade;')
      .replace('#include <map_fragment>',`#include <map_fragment>
        vec3 root=vec3(.033,.06,.015),top=mix(vec3(.096,.209,.042),vec3(.209,.321,.068),vBlade.w);
        top=mix(top,vec3(.36,.36,.12),vBlade.z*.5);
        diffuseColor.rgb*=mix(root,top,smoothstep(-.05,.85,vBlade.x))*vBlade.y;`)
      // These normals describe the canopy, so both faces should point skyward.
      .replace('#include <normal_fragment_begin>',`#include <normal_fragment_begin>
        normal*=faceDirection;`)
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
      tiles.push({mesh,box,n,hidden:!!hidden,shown:true})
    }
  })
  const eye=new T.Vector3()
  return {edges,meshes:tiles.map(o=>o.mesh),tiles,
    display(design,floor){
      edges.paving.value=!design?0:floor==='natuursteen'?2:1
      for(const o of tiles)o.mesh.visible=o.shown=!(o.hidden&&design)
    },
    near(x,y,z){
      eye.set(x,y,z)
      for(const {mesh,box,n,shown} of tiles){
        const g=mesh.geometry,distance=box.distanceToPoint(eye),share=glasses?close(distance):kept(distance)
        mesh.visible=shown&&share>0
        g.instanceCount=Math.ceil(n*Math.min(1,share+.02))
        g.setIndex(distance>(glasses?1.9:3)?shape.userData.far:shape.index)
      }
    }
  }
}
