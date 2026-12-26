import * as T from 'three'
import {west,east,floor,ceiling,inner,front,kitchenWindow as K,recess} from './house-plan.mjs'
import {contacts,gardenContacts,gardenDirections,roomDirection} from './contact.mjs'
import {paint} from './loading.mjs'
import {settled} from './warm.mjs'

// How much of the sky, the window and the rest of the room does each point see?
// Computed on the graphics chip, from the shapes that are really there. That takes a phone
// several seconds, so licht.bin.gz holds the outcome for the garden as it is in the
// repository. A key made of all the shapes tells whether it still fits. After moving a
// chair or changing a measurement it does not, and the light is computed while loading.
// Every vertex keeps the answer, terrace, lawn and living room floor get a fine map.
// None of this feeds the daylight study: it only decides where the light in the
// picture falls.

const skyDirections=96,roomDirections=64,panePoints=144,streetPoints=32

// Even spread over the sphere, or over the upper half.
export function directions(n,half=false){
  return Array.from({length:n},(_,i)=>{
    const y=half?(i+.5)/n:1-2*(i+.5)/n,a=i*2.399963,r=Math.sqrt(1-y*y)
    return new T.Vector3(r*Math.cos(a),y,r*Math.sin(a))
  })
}

// Split long edges, so light can change along a wall. An edge is always halved in the
// middle, whatever triangle it belongs to, so neighbours keep fitting together. Triangles
// below the given area stay whole: legs, wires and book spines are too thin to matter.
export function subdivide(geometry,limit,area=0,skip=()=>false){
  const {index,attributes}=geometry,names=Object.keys(attributes),p=attributes.position
  const count=index?index.count:p.count,at=i=>index?index.getX(i):i
  const a=new T.Vector3(),b=new T.Vector3(),far=limit*limit
  const long=(i,j)=>a.fromBufferAttribute(p,i).distanceToSquared(b.fromBufferAttribute(p,j))>far
  const c=new T.Vector3()
  const large=v=>{
    a.fromBufferAttribute(p,v[0]);b.fromBufferAttribute(p,v[1]).sub(a);c.fromBufferAttribute(p,v[2]).sub(a)
    return b.cross(c).length()/2>area
  }
  let any=false
  for(let i=0;i<count&&!any;i+=3){
    const v=[at(i),at(i+1),at(i+2)]
    any=(long(v[0],v[1])||long(v[1],v[2])||long(v[2],v[0]))&&large(v)&&!skip(p,v)
  }
  if(!any)return geometry
  // Neighbours share the vertex halfway their common edge.
  const list=[],values=names.map(n=>{
    const {itemSize}=attributes[n],flat=[]
    for(let i=0;i<p.count;i++)for(let k=0;k<itemSize;k++)flat.push(attributes[n].getComponent(i,k))
    return [flat,itemSize]
  })
  const xyz=values[names.indexOf('position')][0],halves=new Map()
  let total=p.count
  const gap=(u,v)=>(xyz[3*u]-xyz[3*v])**2+(xyz[3*u+1]-xyz[3*v+1])**2+(xyz[3*u+2]-xyz[3*v+2])**2
  function middle(u,v){
    const key=Math.min(u,v)*2**26+Math.max(u,v)
    if(!halves.has(key)){
      for(const [flat,n] of values)for(let k=0;k<n;k++)flat.push((flat[n*u+k]+flat[n*v+k])/2)
      halves.set(key,total++)
    }
    return halves.get(key)
  }
  function add(u,v,w){
    const d=[gap(u,v),gap(v,w),gap(w,u)],most=Math.max(...d)
    if(most<=far){list.push(u,v,w);return}
    if(most===d[1])[u,v,w]=[v,w,u]
    else if(most===d[2])[u,v,w]=[w,u,v]
    const m=middle(u,v)
    add(u,m,w)
    add(m,v,w)
  }
  for(let i=0;i<count;i+=3){
    const v=[at(i),at(i+1),at(i+2)]
    if(!large(v)||skip(p,v))list.push(...v)
    else add(...v)
  }
  const out=new T.BufferGeometry().setIndex(list)
  names.forEach((name,k)=>out.setAttribute(name,new T.BufferAttribute(new Float32Array(values[k][0]),values[k][1])))
  out.userData=geometry.userData
  return out
}

// --- Small helpers for the graphics chip --------------------------------------------

const quad=new T.Mesh(new T.PlaneGeometry(2,2)),flatScene=new T.Scene().add(quad),flatCamera=new T.Camera()
quad.frustumCulled=false
const pass=(fragmentShader,uniforms,more={})=>new T.ShaderMaterial({uniforms,fragmentShader,glslVersion:T.GLSL3,
  vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',depthTest:false,depthWrite:false,...more})
// Draw without disturbing the target, clear colour or headset of the walk.
function draw(renderer,material,target){
  const before=renderer.getRenderTarget(),auto=renderer.autoClear,xr=renderer.xr.enabled
  quad.material=material
  renderer.autoClear=false
  renderer.xr.enabled=false
  renderer.setRenderTarget(target)
  renderer.render(flatScene,flatCamera)
  renderer.setRenderTarget(before)
  renderer.autoClear=auto
  renderer.xr.enabled=xr
}

function depthTarget(size){
  const depthTexture=new T.DepthTexture(size,size,T.UnsignedIntType)
  depthTexture.compareFunction=T.LessEqualCompare
  depthTexture.minFilter=depthTexture.magFilter=T.LinearFilter
  return new T.WebGLRenderTarget(size,size,{depthTexture})
}

// Points with a normal, laid out as a picture: xyz and the normal packed in one number.
const pack=n=>{
  const [x,y,z]=n.map(v=>Math.round(T.MathUtils.clamp(v*.5+.5,0,1)*255))
  return x+256*y+65536*z
}
class Points{
  constructor(data,width,height,deep){
    this.texture=new T.DataTexture(data,width,height,T.RGBAFormat,T.FloatType)
    this.texture.needsUpdate=true
    this.sums=new T.WebGLRenderTarget(width,height,{count:2,depthBuffer:false,
      type:deep?T.FloatType:T.HalfFloatType,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  }
  dispose(){this.texture.dispose();this.sums.dispose()}
}
const readPoint=`
  uniform highp sampler2D points;
  vec4 raw;
  void fetchPoint(out vec3 p,out vec3 n){
    raw=texelFetch(points,ivec2(gl_FragCoord.xy),0);
    p=raw.xyz;
    n=normalize(vec3(mod(raw.w,256.),mod(floor(raw.w/256.),256.),floor(raw.w/65536.))/127.5-1.);
  }`
const adding={blending:T.CustomBlending,blendEquation:T.AddEquation,blendSrc:T.OneFactor,blendDst:T.OneFactor,
  blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneFactor,transparent:true}
const precisions='precision highp float;precision highp int;precision highp sampler2DShadow;\n'

function gridPoints(x0,x1,z0,z1,y,width,height){
  const data=new Float32Array(width*height*4),up=pack([0,1,0])
  for(let j=0;j<height;j++)for(let i=0;i<width;i++)
    data.set([x0+(x1-x0)*(i+.5)/width,y,z0+(z1-z0)*(j+.5)/height,up],(j*width+i)*4)
  return data
}

// --- What the shaders of the walk use ----------------------------------------------

// Occlusion is stored, so a mesh without these values simply receives all light.
export function gardenLight(L,shelter){
  const uniforms={
    phase:{value:new T.Vector3(0,0,1)},through:{value:1},baked:{value:0},
    ground:{value:null},sunny:{value:null},
    canopyBounds:{value:new T.Vector4(shelter.x,shelter.z,shelter.width,shelter.depth)},
    canopyHeight:{value:shelter.clear+.05},
    plot:{value:new T.Vector4(L.left,0,1/(L.X-L.left),1/L.D)}
  }
  const head=`
    uniform vec3 phase;
    uniform vec4 plot,canopyBounds;
    uniform float canopyHeight;
    uniform float through,baked;
    uniform sampler2D ground,sunny;
    varying vec4 vOpen;
    // The sky that is left here, the sky above the ground nearby and the sunlight
    // that the ground nearby throws back.
    vec3 outdoors(vec3 n,vec3 sky,vec3 soil){
      vec2 uv=(vOpen.xyz.xz+n.xz*(.12+.35*vOpen.y)-plot.xy)*plot.zw,here=(vOpen.xz-plot.xy)*plot.zw;
      float up=.5+.5*n.y,high=log2(1.+max(0.,vOpen.y)*7.);
      float open=vOpen.w,contactLight=1.;
      #ifdef ON_GROUND
        bool lies=true;
      #else
        bool lies=vOpen.y<.075&&n.y>.5;
      #endif
      vec2 inset=vOpen.xz-canopyBounds.xy,wall=canopyBounds.zw-inset;
      float depth=min(inset.x,inset.y),back=min(wall.x,wall.y);
      bool inside=phase.z>.5&&depth>-.25&&back>0.&&vOpen.y<canopyHeight+.21;
      if(lies&&all(greaterThan(here,vec2(0.)))&&all(lessThan(here,vec2(1.)))){
        vec3 g=texture(ground,here).rgb;
        contactLight=1.-g.b*smoothstep(.5,.95,n.y);
        open=g.r+g.g*through;
        if(up>.97&&!inside)return contactLight*(sky*open+soil*(1.-open)*.62);
      }
      // The window frame, seen from the room, is lit by the room.
      if(n.z<-.5&&vOpen.z<.06&&vOpen.y<2.6)return (sky*up+soil*(1.-up))*.8;
      vec4 near=textureLod(sunny,uv,high);
      float below=near.a;
      vec3 light=sky*up*open+soil*((1.-up)*1.05*below+up*(1.-open)*.62);
      if(inside){
        // Two open sides admit cooler skylight. Deeper inside, a smaller
        // part of the sky is visible and the wood returns warmer light.
        float covered=smoothstep(-.25,.65,depth)*smoothstep(.0,.09,back)
          *(1.-smoothstep(canopyHeight+.12,canopyHeight+.21,vOpen.y));
        float rear=smoothstep(.15,2.85,depth);
        float facing=clamp(.5*n.y-.48*(n.x+n.z),0.,1.);
        vec3 fill=mix(vec3(.94,1.,1.12),vec3(1.,.86,.70),rear*(1.-facing));
        vec3 shelterSky=sky*fill*(.20+.62*facing)*(1.-.7*rear);
        // Preserve local contact shading from the visibility bake.
        float contact=mix(below,open,up);
        light=mix(light,light*vec3(.69,.64,.59)+shelterSky*(.18+.82*contact),covered);
      }
      // Surfaces that no longer see the sky look at the lit garden instead.
      return contactLight*light+near.rgb*(1.3*(1.-up)+.6*up*(1.-open))*(lies?0.:1.);
    }`
  function apply(material,flat=false){
    if(material.userData.outdoors)return
    material.userData.outdoors=true
    material.defines={...material.defines,SOLID:''}
    const before=material.onBeforeCompile,key=material.customProgramCacheKey()
    if(flat)material.defines={...material.defines,ON_GROUND:''}
    material.onBeforeCompile=(shader,renderer)=>{
      before.call(material,shader,renderer)
      Object.assign(shader.uniforms,uniforms)
      shader.vertexShader=`attribute vec4 bakeA,bakeB;
        uniform vec3 phase;
        uniform float through;
        varying vec4 vOpen;\n`+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
        vOpen=vec4((modelMatrix*vec4(transformed,1.)).xyz,
          dot(phase,1.-vec3(bakeA.xy,bakeB.x))+dot(phase.yz,vec2(bakeA.z,bakeB.y))*through);`)
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+head)
        .replace('#include <lights_fragment_begin>',`#include <lights_fragment_begin>
        #if NUM_HEMI_LIGHTS > 0
          if(baked>.5)irradiance=outdoors(inverseTransformDirection(geometryNormal,viewMatrix),
            hemisphereLights[0].skyColor,hemisphereLights[0].groundColor);
          #ifdef WOVEN
            float fuzz=1.-saturate(dot(normal,geometryViewDir));
            irradiance*=1.+.42*fuzz*fuzz;
          #endif
        #endif`)
    }
    material.customProgramCacheKey=()=>key+'|outdoors'+flat
    material.needsUpdate=true
  }
  return {uniforms,apply}
}

// --- Baking -------------------------------------------------------------------------

// The living room floor has its own map, the outside of the walls is never in view.
const unseen=(p,v)=>v.every(i=>p.getY(i)<floor+.03)||v.every(i=>p.getX(i)<west-.02)||v.every(i=>p.getX(i)>east+.02)||
  v.every(i=>p.getY(i)>ceiling+.004)||v.every(i=>p.getZ(i)<-front-.02)||v.every(i=>p.getZ(i)>-inner+.1)
const paving=(p,v)=>v.every(i=>p.getY(i)<.07)

// garden and room are lists of meshes. occluders come from the light copy of the model
// in shadows.mjs, layers holds the two structures as [name, meshes].
export async function bake(renderer,{L,plan,garden,room,casters,outdoor,indoor,pots=[]},report=()=>{},store={sources:[],save(){}}){
  const {extensions}=renderer
  if(!extensions.has('EXT_color_buffer_float'))return false
  const deep=extensions.has('EXT_float_blend')
  const made=[],keep=v=>{made.push(v);return v}
  const box=new T.Box3()
  const inPlot=new T.Box3(new T.Vector3(L.left-.6,-.1,-.8),new T.Vector3(L.X+.6,3.7,L.D+.6))

  // One long list of vertices per area.
  // Thin cloth and leaves have two sides, so for the room the back is measured as well.
  function gather(meshes,limit,area,skip,sides=1){
    const parts=[]
    for(const o of meshes){
      o.updateWorldMatrix(true,false)
      if(!inPlot.intersectsBox(box.setFromObject(o))&&meshes===garden)continue
      o.geometry=subdivide(o.geometry,limit,area,skip)
      parts.push(o)
    }
    const total=parts.reduce((n,o)=>n+o.geometry.attributes.position.count,0)
    const width=pointsWide,height=Math.max(1,Math.ceil(total*sides/width)),data=new Float32Array(width*height*4)
    const v=new T.Vector3(),n=new T.Vector3(),turn=new T.Matrix3()
    let i=0
    for(let side=1;side>=1-2*(sides-1);side-=2)for(const o of parts){
      const {position,normal}=o.geometry.attributes
      turn.getNormalMatrix(o.matrixWorld)
      for(let k=0;k<position.count;k++){
        v.fromBufferAttribute(position,k).applyMatrix4(o.matrixWorld)
        n.fromBufferAttribute(normal,k).applyMatrix3(turn).normalize().multiplyScalar(side)
        data[i++]=v.x;data[i++]=v.y;data[i++]=v.z;data[i++]=pack([n.x,n.y,n.z])
      }
    }
    return {parts,data,width,height,total}
  }
  const outside=gather(garden,.5,.03,paving)
  await paint()
  const inside=gather(room,.25,.008,unseen,2)
  await paint()
  const key=fingerprint(outside.data,inside.data,...[...casters.fixed,...casters.pergola,...casters.shelter,...room.filter(o=>o.castShadow)]
    .flatMap(o=>[(o.userData.shadow??o.geometry).attributes.position.array,o.matrixWorld.elements]))
  // Rebuild these short-range shadows from the current layout even on a
  // cache hit. The daylight cache only stores the original light channels.
  function prepare(answer){
    gardenContacts(answer.soil,soilSize,[L.left,L.X,0,L.D],{...casters,pergola:[...casters.pergola,...pots]},gardenDirections(L,plan))
    const mask=contacts(room,boardsSize,[west,east,-front,-inner],floor+.025,false,roomDirection(L))
    for(let i=0;i<mask.length;i++)answer.boards[0][4*i+3]=mask[i]
    return use(renderer,answer,outside,inside,outdoor,indoor)
  }
  for(const source of store.sources){
    const answer=recall(await source(),key,outside,inside)
    if(answer)return prepare(answer)
  }
  for(const area of [outside,inside])area.points=keep(new Points(area.data,area.width,area.height,deep))
  const soil=keep(new Points(gridPoints(L.left,L.X,0,L.D,.058,...soilSize),...soilSize,deep))
  const boards=keep(new Points(gridPoints(west,east,-front,-inner,floor+.019,...boardsSize),...boardsSize,deep))

  // Occluders. Everything is drawn from both sides, thin sheets included.
  const shape=o=>o.userData.shadow??o.geometry
  const solid=new T.MeshBasicMaterial({side:T.DoubleSide,colorWrite:false})
  const sceneOf=meshes=>{
    const scene=new T.Scene()
    for(const o of meshes){
      const copy=new T.Mesh(shape(o),solid)
      copy.matrixAutoUpdate=false
      copy.matrix.copy(o.matrixWorld)
      scene.add(copy)
    }
    return scene
  }
  const [fixed,pergola,shelter]=[casters.fixed,casters.pergola,casters.shelter].map(sceneOf)
  const standing=room.filter(o=>o.castShadow)
  const whole=sceneOf(standing),loose=new T.Scene()
  // The room without its shell: only what stands or hangs in it.
  for(const o of standing){
    const {attributes:{position:p},index}=shape(o),list=[],v=new T.Vector3()
    const near=[]
    for(let i=0;i<p.count;i++){
      v.fromBufferAttribute(p,i)
      near.push(v.x<west+.004||v.x>east-.004||v.y<floor+.004||v.y>ceiling-.004||v.z<-front+.004||v.z>-inner-.004)
    }
    const n=index?index.count:p.count
    for(let i=0;i<n;i+=3){
      const t=[0,1,2].map(k=>index?index.getX(i+k):i+k)
      if(!t.every(k=>near[k]))list.push(...t)
    }
    const g=new T.BufferGeometry().setAttribute('position',p).setIndex(list)
    loose.add(new T.Mesh(g,solid))
  }
  const maps=[0,1,2].map(()=>keep(depthTarget(1024)))
  function shoot(scene,camera,target){
    const before=renderer.getRenderTarget(),auto=renderer.shadowMap.needsUpdate
    renderer.shadowMap.needsUpdate=false
    renderer.setRenderTarget(target)
    renderer.clear()
    renderer.render(scene,camera)
    renderer.setRenderTarget(before)
    renderer.shadowMap.needsUpdate=auto
  }
  for(const p of [outside.points,inside.points,soil,boards]){
    const before=renderer.getRenderTarget(),color=renderer.getClearColor(new T.Color()),alpha=renderer.getClearAlpha()
    renderer.setRenderTarget(p.sums)
    renderer.setClearColor(0,0)
    renderer.clear()
    renderer.setRenderTarget(before)
    renderer.setClearColor(color,alpha)
  }
  // Parallel light from one direction, just wide enough for a box.
  const camera=new T.OrthographicCamera(),centre=new T.Vector3(),corner=new T.Vector3()
  function aim(d,area,reach){
    area.getCenter(centre)
    camera.up.set(0,Math.abs(d.y)>.95?0:1,Math.abs(d.y)>.95?1:0)
    camera.position.copy(centre).addScaledVector(d,reach)
    camera.lookAt(centre)
    camera.updateMatrixWorld()
    let x=0,y=0,z=0
    for(let i=0;i<8;i++){
      corner.set(i&1?area.min.x:area.max.x,i&2?area.min.y:area.max.y,i&4?area.min.z:area.max.z).applyMatrix4(camera.matrixWorldInverse)
      x=Math.max(x,Math.abs(corner.x));y=Math.max(y,Math.abs(corner.y));z=Math.max(z,-corner.z)
    }
    Object.assign(camera,{left:-x,right:x,bottom:-y,top:y,near:.1,far:z+.1})
    camera.updateProjectionMatrix()
    return z
  }
  const matrix=new T.Matrix4(),half=new T.Matrix4().set(.5,0,0,.5, 0,.5,0,.5, 0,0,.5,.5, 0,0,0,1)
  const toMap=c=>matrix.copy(half).multiply(c.projectionMatrix).multiply(c.matrixWorldInverse)
  const all=skyDirections+roomDirections+panePoints+streetPoints
  let done=0
  async function next(){
    if(++done%6)return
    await settled(renderer.getContext())
    report(done/all)
    await paint()
  }

  // Sky over the garden. Sky seen through the vine is kept apart, because the leaves
  // change from day to day. An overcast sky is brightest overhead.
  const canopy=plan.pergola.valid?plan.pergola:null
  const roof=canopy?box.setFromObject(sceneBounds(casters.pergola)).clone():new T.Box3(new T.Vector3(1,1,1),new T.Vector3(0,0,0))
  const sky=pass(precisions+readPoint+`
    layout(location=0) out vec4 a;layout(location=1) out vec4 b;
    uniform sampler2DShadow m0,m1,m2;
    uniform mat4 toMap;uniform vec3 d;uniform vec4 roof;uniform float top,slack;
    void main(){
      vec3 p,n;fetchPoint(p,n);
      float c=max(0.,dot(n,d))*(1.+2.*d.y)/3.;
      vec3 q=(toMap*vec4(p+n*.014,1.)).xyz-vec3(0.,0.,slack);
      float v0=1.,v1=1.,v2=1.;
      if(all(greaterThan(q.xy,vec2(0.)))&&all(lessThan(q.xy,vec2(1.)))){
        v0=texture(m0,q);v1=v0*texture(m1,q);v2=v1*texture(m2,q);
      }
      float t=(top-p.y)/d.y;
      vec2 h=p.xz+d.xz*t;
      float under=t>0.&&h.x>roof.x&&h.x<roof.y&&h.y>roof.z&&h.y<roof.w?1.:0.;
      a=c*vec4(v0,v1*(1.-under),v1*under,1.);
      b=c*vec4(v2*(1.-under),v2*under,0.,0.);
    }`,{points:{value:null},toMap:{value:matrix},d:{value:null},slack:{value:0},top:{value:roof.max.y},
    roof:{value:new T.Vector4(roof.min.x,roof.max.x,roof.min.z,roof.max.z)},
    m0:{value:maps[0].depthTexture},m1:{value:maps[1].depthTexture},m2:{value:maps[2].depthTexture}},adding)
  for(const d of directions(skyDirections,true)){
    const range=aim(d,inPlot,55)
    ;[fixed,pergola,shelter].forEach((scene,i)=>shoot(scene,camera,maps[i]))
    toMap(camera)
    sky.uniforms.d.value=d
    sky.uniforms.slack.value=.008/range
    for(const p of [outside.points,soil]){
      sky.uniforms.points.value=p.texture
      draw(renderer,sky,p.sums)
    }
    await next()
  }

  // Light that walls, ceiling and floor send back, held off by the furniture.
  const hall=new T.Box3(new T.Vector3(west,floor-.05,-front),new T.Vector3(east,ceiling,-inner))
  // Walls and ceiling carry few points. Look around a little there, or the shadow of a
  // single leaf would turn into a stain.
  const spread=`
    vec3 aside(vec3 p,vec3 n,int i){
      if(i==0)return vec3(0.);
      float a=float(i)*2.3999632,r=.10*sqrt(float(i)/8.);
      vec2 o=r*vec2(cos(a),sin(a));
      if(p.x<${(west+.004).toFixed(3)}||p.x>${(east-.004).toFixed(3)})return vec3(0.,o);
      if(p.y>${(ceiling-.004).toFixed(3)})return vec3(o.x,0.,o.y);
      if(p.z<${(-front+.004).toFixed(3)}||p.z>${(-inner-.004).toFixed(3)})return vec3(o,0.);
      // The dividing walls and the door to the hall.
      if(p.x>6.8&&p.z<-5.7)return abs(n.x)>.99?vec3(0.,o):abs(n.z)>.99?vec3(o,0.):vec3(0.);
      return vec3(0.);
    }`
  const around=pass(precisions+readPoint+spread+`
    layout(location=0) out vec4 a;layout(location=1) out vec4 b;
    uniform sampler2DShadow m0;uniform mat4 toMap;uniform vec3 d;uniform float slack;
    void main(){
      vec3 p,n;fetchPoint(p,n);
      float c=max(0.,dot(n,d))*(d.y>0.?1.:.6);
      vec3 q=(toMap*vec4(p+n*.007,1.)).xyz-vec3(0.,0.,slack);
      float v=0.,w=0.;
      for(int i=0;i<9;i++){
        vec3 s=aside(p,n,i);
        if(i>0&&s==vec3(0.))break;
        v+=texture(m0,q+mat3(toMap)*s);w+=1.;
      }
      a=vec4(0.);
      b=c*vec4(mix(.24,1.,v/w),1.,0.,0.);
    }`,{points:{value:null},toMap:{value:matrix},d:{value:null},slack:{value:0},m0:{value:maps[0].depthTexture}},adding)
  for(const d of directions(roomDirections)){
    const range=aim(d,hall,14)
    shoot(loose,camera,maps[0])
    toMap(camera)
    around.uniforms.d.value=d
    around.uniforms.slack.value=.004/range
    for(const p of [inside.points,boards]){
      around.uniforms.points.value=p.texture
      draw(renderer,around,p.sums)
    }
    await next()
  }

  // Light through both windows: from many places on the glass, does a point see it?
  // roomLight() knows how bright a clear view is, this only adds what stands in between.
  const opening=pass(precisions+readPoint+spread+`
    layout(location=0) out vec4 a;layout(location=1) out vec4 b;
    uniform sampler2DShadow m0;uniform mat4 toMap;uniform vec3 eye;uniform float side;uniform vec2 pick;
    void main(){
      vec3 p,n;fetchPoint(p,n);
      vec3 l=eye-p;
      float r=max(.02,dot(l,l));
      // A little past the horizon as well, the shading between two points may need it.
      float c=max(0.,dot(n,l)+.12*sqrt(r))*max(0.,l.z*side)/(r*r);
      // Start close enough to the receiving surface to see a low steel runner
      // on the rug. The boards grid is already above both floor finishes.
      float lift=p.y<${(floor+.03).toFixed(3)}&&n.y>.8?.001:.009;
      vec4 q=toMap*vec4(p+n*lift,1.);
      vec3 uv=q.xyz/q.w;
      // Too far aside for this picture: leave it to the other places on the glass.
      if(q.w<=0.||any(lessThan(uv.xy,vec2(0.)))||any(greaterThan(uv.xy,vec2(1.))))c=0.;
      c=min(c,8.);
      float v=0.,w=0.;
      if(c>0.)for(int i=0;i<9;i++){
        vec3 s=aside(p,n,i);
        if(i>0&&s==vec3(0.))break;
        vec4 k=q+toMap*vec4(s,0.);
        v+=textureProj(m0,k-vec4(0.,0.,.00005*k.w,0.));w+=1.;
      }
      v/=max(1.,w);
      a=c*vec4(v*pick.x,pick.x,v*pick.y,pick.y);
      b=vec4(0.);
    }`,{points:{value:null},toMap:{value:matrix},eye:{value:new T.Vector3()},side:{value:1},pick:{value:new T.Vector2()},
    m0:{value:maps[0].depthTexture}},adding)
  const look=new T.PerspectiveCamera(145,1,.03,14)
  const views=[
    {n:panePoints,x:[L.glass+.06,L.end-.06],y:[.15,L.doorTop-.09],z:-.125-recess,side:1,pick:[1,0]},
    {n:streetPoints,x:[K.x1,K.x2],y:[K.low,K.high],z:-front-.12,side:-1,pick:[0,1]}
  ]
  for(const {n,x,y,z,side,pick} of views)for(let i=0;i<n;i++){
    const at=[(i*.7548776662+.5)%1,(i*.5698402910+.5)%1]
    look.position.set(x[0]+(x[1]-x[0])*at[0],y[0]+(y[1]-y[0])*at[1],z)
    look.rotation.set(0,side>0?0:Math.PI,0)
    look.updateMatrixWorld()
    shoot(whole,look,maps[0])
    toMap(look)
    opening.uniforms.eye.value.copy(look.position)
    opening.uniforms.side.value=side
    opening.uniforms.pick.value.set(...pick)
    for(const p of [inside.points,boards]){
      opening.uniforms.points.value=p.texture
      draw(renderer,opening,p.sums)
    }
    await next()
  }

  // Turn the sums into shares and hand them to the meshes and the two maps.
  const shares={
    sky:'float s=max(1e-3,x.a);bool none=x.a<1e-3;a=none?vec4(1.,1.,0.,1.):vec4(x.rgb/s,1.);b=none?vec4(1.,0.,0.,1.):vec4(y.rg/s,0.,1.);',
    room:'a=vec4(x.g<1e-4?1.:x.r/x.g,x.a<1e-5?1.:x.b/x.a,y.g<1e-3?1.:y.r/y.g,1.);b=vec4(1.);'
  }
  function resolve(points,kind,options){
    const {width,height}=points.sums
    const target=new T.WebGLRenderTarget(width,height,{count:2,depthBuffer:false,...options})
    const material=pass(precisions+`layout(location=0) out vec4 a;layout(location=1) out vec4 b;uniform sampler2D s0,s1;
      void main(){ivec2 i=ivec2(gl_FragCoord.xy);vec4 x=texelFetch(s0,i,0),y=texelFetch(s1,i,0);${shares[kind]}}`,
      {s0:{value:points.sums.textures[0]},s1:{value:points.sums.textures[1]}})
    draw(renderer,material,target)
    material.dispose()
    return target
  }
  // Read the answers back, so that the next visit can start with them.
  function collect(points,kind){
    const target=resolve(points,kind,{minFilter:T.NearestFilter,magFilter:T.NearestFilter})
    const {width,height}=target,read=(kind==='sky'?[0,1]:[0]).map(i=>{
      const bytes=new Uint8Array(width*height*4)
      renderer.readRenderTargetPixels(target,0,0,width,height,bytes,undefined,i)
      return bytes
    })
    target.dispose()
    return read
  }
  const answer={key,outside:collect(outside.points,'sky'),inside:collect(inside.points,'room'),
    soil:collect(soil,'sky'),boards:collect(boards,'room')}
  for(const item of made)item.dispose()
  for(const o of loose.children)o.geometry.dispose()
  for(const m of [sky,around,opening,solid])m.dispose()
  report(1)
  const fresh=()=>record(answer,outside,inside)
  // Not worth a pause while loading.
  setTimeout(()=>store.save(fresh()),4000)
  return {...prepare(answer),fresh}
}

// Hand the answers to the meshes and the two maps.
function use(renderer,answer,outside,inside,outdoor,indoor){
  function deliver({parts,total},read,kind){
    let from=0
    for(const {geometry:g} of parts){
      const n=g.attributes.position.count
      const [a,b]=kind==='sky'?read.map(bytes=>bytes.slice(from*4,(from+n)*4)):
        [from,from+total].map(i=>read[0].slice(i*4,(i+n)*4))
      for(let i=0;i<a.length;i+=4){
        // Stored as what is missing, see gardenLight and roomLight.
        a[i]=255-a[i];a[i+1]=255-a[i+1]
        b[i]=255-b[i]
        if(kind==='room'){a[i+2]=255-a[i+2];b[i+1]=255-b[i+1];b[i+2]=255-b[i+2]}
      }
      g.setAttribute('bakeA',new T.BufferAttribute(a,4,true))
      g.setAttribute('bakeB',new T.BufferAttribute(b,4,true))
      from+=n
    }
  }
  deliver(outside,answer.outside,'sky')
  deliver(inside,answer.inside,'room')
  const texture=(bytes,[width,height],more)=>{
    const t=new T.DataTexture(bytes,width,height)
    Object.assign(t,more).needsUpdate=true
    return t
  }
  const smooth={minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true}
  indoor.boards.value=texture(answer.boards[0],boardsSize,{...smooth,anisotropy:4})
  indoor.baked.value=outdoor.baked.value=1
  const [open,through]=answer.soil.map(bytes=>texture(bytes,soilSize))
  // The map of the ground for the phase on screen: open sky and sky through the vine.
  const now=new T.WebGLRenderTarget(...soilSize,{depthBuffer:false,...smooth})
  const compose=pass(precisions+`out vec4 o;uniform sampler2D s0,s1;uniform vec3 phase;
    void main(){ivec2 i=ivec2(gl_FragCoord.xy);vec4 x=texelFetch(s0,i,0),y=texelFetch(s1,i,0);
      float occlusion=max(x.a,max((phase.y+phase.z)*y.b,phase.z*y.a));
      o=vec4(dot(phase,vec3(x.rg,y.r)),dot(phase.yz,vec2(x.b,y.g)),occlusion,1.);}`,
    {s0:{value:open},s1:{value:through},phase:outdoor.phase})
  outdoor.ground.value=now.texture
  return {phase(n){
    outdoor.phase.value.set(+(n===0),+(n===1),+(n===2))
    draw(renderer,compose,now)
  }}
}

// --- Keeping the answers ------------------------------------------------------------

const pointsWide=1024,soilSize=[1024,1024],boardsSize=[512,1024]
// Raise this number when the calculation above changes.
const method=4
// One number for all shapes, in tenths of a millimetre.
function fingerprint(...lists){
  let a=method,b=0x9e3779b9
  for(const list of lists){
    for(let i=0;i<list.length;i++){
      const v=Math.round(list[i]*1e4)|0
      a=Math.imul(a^v,0x01000193)
      b=Math.imul(b^v,0x85ebca6b)+(b<<13|b>>>19)|0
    }
    a=Math.imul(a^list.length,0x01000193)
  }
  return [a>>>0,b>>>0]
}
// Each colour channel is a plane of its own, in steps of 1/127, which nobody can see. The
// value stored is the difference with an estimate from the neighbours, less that same
// difference in the plane it resembles most. Gzip packs those small numbers far better.
const twin={1:0,2:null,3:1,4:2}
const coarse=v=>v>>1,full=v=>v*2+(v>>6)
function planes(outside,inside){
  const line=n=>[pointsWide,Math.ceil(n/pointsWide),n]
  const area=([w,h])=>[w,h,w*h]
  // Name, size, picture or list, and for every plane its picture and channel.
  const five=[[0,0],[0,1],[0,2],[1,0],[1,1]],three=five.slice(0,3)
  return [['outside',line(outside.total),false,five],['inside',line(2*inside.total),false,three],
    ['soil',area(soilSize),true,five],['boards',area(boardsSize),true,three]]
}
const guess=(p,i,w,flat)=>{
  const left=i%w?p[i-1]:0
  if(!flat||i<w)return left
  if(!(i%w))return p[i-w]
  const up=p[i-w],both=p[i-w-1],most=Math.max(left,up),least=Math.min(left,up)
  return both>=most?least:both<=least?most:left+up-both
}
const bulk=list=>16+list.reduce((n,[,[,,size],,parts])=>n+parts.length*size,0)
function record(answer,outside,inside){
  const list=planes(outside,inside),out=new Uint8Array(bulk(list)),head=new DataView(out.buffer)
  ;[...answer.key,outside.total,inside.total].forEach((v,i)=>head.setUint32(4*i,v,true))
  let at=16
  for(const [name,[w,,size],flat,parts] of list){
    const rests=[]
    parts.forEach(([k,c],j)=>{
      const p=new Uint8Array(size),rest=rests[j]=new Uint8Array(size),like=parts.length>3&&rests[twin[j]]
      for(let i=0;i<size;i++)p[i]=coarse(answer[name][k][4*i+c])
      for(let i=0;i<size;i++)rest[i]=p[i]-guess(p,i,w,flat)
      for(let i=0;i<size;i++)out[at++]=rest[i]-(like?like[i]:0)
    })
  }
  return out
}
function recall(bytes,key,outside,inside){
  const list=planes(outside,inside)
  if(bytes?.length!==bulk(list))return null
  const head=new DataView(bytes.buffer,bytes.byteOffset)
  if([...key,outside.total,inside.total].some((v,i)=>v!==head.getUint32(4*i,true)))return null
  const answer={key}
  let at=16
  for(const [name,[w,h,size],flat,parts] of list){
    const rests=[],to=answer[name]=[0,1].map(()=>new Uint8Array(w*h*4).fill(255))
    parts.forEach(([k,c],j)=>{
      const p=new Uint8Array(size),rest=rests[j]=new Uint8Array(size),like=parts.length>3&&rests[twin[j]]
      for(let i=0;i<size;i++){
        rest[i]=bytes[at++]+(like?like[i]:0)
        p[i]=rest[i]+guess(p,i,w,flat)
        to[k][4*i+c]=full(p[i])
      }
    })
  }
  return answer
}
const sceneBounds=meshes=>{
  const group=new T.Group()
  for(const o of meshes){
    const copy=new T.Mesh(o.geometry)
    copy.applyMatrix4(o.matrixWorld)
    group.add(copy)
  }
  return group
}

// --- Sunlight that bounces ----------------------------------------------------------

// Where the sun lands, it lights its surroundings. Follows the shadow map of the sun,
// so leaves, curtains and furniture count. Cheap enough to redo for every frame.
const grid=[8,4,14],spots=[24,14]
export function bounce(renderer,sun,L,outdoor,indoor){
  if(!renderer.extensions.has('EXT_color_buffer_float'))return ()=>{}
  const half={type:T.HalfFloatType,depthBuffer:false}
  const patch=new T.WebGLRenderTarget(64,64,{...half,minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,generateMipmaps:true})
  const hits=new T.WebGLRenderTarget(...spots,{...half,minFilter:T.NearestFilter,magFilter:T.NearestFilter})
  const probes=new T.WebGLRenderTarget(grid[0],grid[1]*grid[2],{...half,minFilter:T.LinearFilter,magFilter:T.LinearFilter})
  const shared={shadow:{value:null},toSun:{value:new T.Matrix4()},ray:{value:new T.Vector3()},light:{value:new T.Color()},span:{value:1}}
  const read=precisions+`
    #include <packing>
    uniform sampler2D shadow;uniform mat4 toSun;uniform vec3 ray,light;uniform float span;
    float depthAt(vec2 uv){return unpackRGBAToDepth(texture(shadow,uv));}\n`
  // Sunlight on the ground of the garden, in the colour that the ground gives it.
  const lawn=pass(read+`out vec4 o;uniform sampler2D ground;uniform vec4 plot,canopyBounds;uniform vec3 phase;uniform float edge,through;
    void main(){
      float lit=0.;
      for(int i=0;i<4;i++){
        vec2 at=(floor(gl_FragCoord.xy)+vec2(i&1,i>>1)*.5+.25)/64.;
        vec3 q=(toSun*vec4(plot.x+at.x/plot.z,.07,at.y/plot.w,1.)).xyz;
        lit+=step(q.z-.0006,depthAt(q.xy))*.25;
      }
      vec2 groundAt=plot.xy+gl_FragCoord.xy/64./plot.zw;
      vec2 local=groundAt-canopyBounds.xy;
      bool paving=phase.z>.5&&all(greaterThanEqual(local,vec2(0.)))&&all(lessThan(local,canopyBounds.zw));
      vec2 g=textureLod(ground,gl_FragCoord.xy/64.,3.).rg;
      o=vec4(light*max(0.,ray.y)*lit*mix(vec3(.36,.33,.28),vec3(.085,.13,.035),paving?0.:step(edge,groundAt.y)),g.r+g.g*through);
    }`,{...shared,canopyBounds:outdoor.canopyBounds,phase:outdoor.phase,ground:outdoor.ground,through:outdoor.through,plot:outdoor.plot,edge:{value:L.gz}})
  // Rays through the glass and the place in the room where each of them ends.
  const pane=indoor.pane
  const through=pass(read+`out vec4 o;uniform vec4 pane;
    void main(){
      vec2 at=gl_FragCoord.xy/vec2(${spots.map(n=>n+'.').join()});
      vec3 p=vec3(mix(pane.xy.x,pane.y,at.x),mix(pane.z,pane.w,at.y),-.2);
      vec3 q=(toSun*vec4(p,1.)).xyz;
      float d=depthAt(q.xy);
      float lit=ray.z>0.&&d>q.z-.0004&&d<1.?1.:0.;
      p-=ray*max(0.,(d-q.z)*span);
      if(p.z<${(-front).toFixed(2)}||p.y<0.)lit=0.;
      // The rug and the sofa return more light than the oak floor.
      float pale=p.y>${(floor+.012).toFixed(3)}?.62:.36;
      o=vec4(p,lit*pale*max(0.,ray.z)*(pane.y-pane.x)*(pane.w-pane.z)/${spots[0]*spots[1]}.);
    }`,{...shared,pane})
  const size=[east-west,ceiling-floor,front-inner]
  const gatherer=pass(precisions+`out vec4 o;uniform sampler2D hits;uniform vec3 ray;
    void main(){
      ivec2 i=ivec2(gl_FragCoord.xy);
      vec3 cell=(vec3(i.x,i.y/${grid[2]},i.y%${grid[2]})+.5)/vec3(${grid.join()});
      vec3 p=vec3(${west.toFixed(3)},${floor.toFixed(3)},${(-front).toFixed(3)})+cell*vec3(${size.map(v=>v.toFixed(3)).join()});
      o=vec4(0.);
      float all=0.;
      for(int y=0;y<${spots[1]};y++)for(int x=0;x<${spots[0]};x++){
        vec4 h=texelFetch(hits,ivec2(x,y),0);
        if(h.w<=0.)continue;
        vec3 n=h.y<${(floor+.05).toFixed(3)}?vec3(0.,1.,0.):normalize(ray+vec3(0.,.5,0.));
        vec3 l=h.xyz-p;
        float r=dot(l,l);
        l/=sqrt(r+1e-4);
        o+=vec4(l,1.)*h.w*.3183*max(0.,.12+.88*dot(-l,n))/(r+.22);
        all+=h.w;
      }
      // What bounces on from there spreads evenly over the room.
      o.w+=4.*all*.011;
    }`,{hits:{value:hits.texture},ray:shared.ray})
  outdoor.sunny.value=patch.texture
  indoor.probes.value=probes.texture
  return ()=>{
    const {map,camera,matrix}=sun.shadow
    if(!map)return
    shared.shadow.value=map.texture
    shared.toSun.value.copy(matrix)
    shared.ray.value.copy(sun.position).sub(sun.target.position).normalize()
    shared.light.value.copy(sun.color).multiplyScalar(sun.intensity)
    shared.span.value=camera.far-camera.near
    indoor.sunlight.value.copy(shared.light.value)
    draw(renderer,lawn,patch)
    draw(renderer,through,hits)
    draw(renderer,gatherer,probes)
  }
}
export const probeCode=`
  uniform sampler2D probes;
  uniform vec3 sunlight;
  vec4 layer(vec2 uv,float y){
    // Stay half a cell away from the next layer.
    return texture2D(probes,vec2(uv.x,(y+clamp(uv.y,${(.5/grid[2]).toFixed(4)},${(1-.5/grid[2]).toFixed(4)}))/${grid[1]}.));
  }
  vec3 bounced(vec3 p,vec3 n){
    vec3 c=(p-vec3(${west.toFixed(3)},${floor.toFixed(3)},${(-front).toFixed(3)}))/vec3(${[east-west,ceiling-floor,front-inner].map(v=>v.toFixed(3)).join()});
    float y=clamp(c.y*${grid[1]}.-.5,0.,${grid[1]-1}.),k=min(floor(y),${grid[1]-2}.);
    vec4 s=mix(layer(c.xz,k),layer(c.xz,k+1.),y-k);
    return sunlight*vec3(1.10,.98,.82)*max(0.,.25*s.w+.5*dot(s.xyz,n));
  }`
