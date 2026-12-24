import * as T from 'three'
import {MeshoptSimplifier as Simplifier} from 'meshoptimizer/simplifier'
import {directions} from './bake.mjs'
import {seasonalTint} from './foliage.mjs'
import {leafMaps,place,shapes} from './leaf-maps.mjs'
import {girth} from '../vines.mjs'
import {sphereOf} from './split.mjs'
import {swaying,swayingShadow,windCode,windUniforms} from './wind.mjs'

// The climber and the ivy, drawn with one well shaped leaf that is repeated. Every leaf
// keeps the place, size and direction that vines.mjs or garden.glb gives it. Those simple
// leaves still decide the growth and the light figures.

// --- Shape of a single leaf ---------------------------------------------------------

function shaped(points,index,height,uv){
  const g=new T.BufferGeometry(),e=1e-3
  g.setAttribute('position',new T.Float32BufferAttribute(points.flatMap(([u,v])=>[u,v,height(u,v)]),3))
  g.setAttribute('normal',new T.Float32BufferAttribute(points.flatMap(([u,v])=>
    new T.Vector3(height(u-e,v)-height(u+e,v),height(u,v-e)-height(u,v+e),2*e).normalize().toArray()),3))
  g.setAttribute('uv',new T.Float32BufferAttribute(points.flatMap(uv),2))
  // Counted so that the upper side is the front.
  const list=[]
  for(let i=0;i<index.length;i+=3){
    const [a,b,c]=index.slice(i,i+3),[p,q,r]=[a,b,c].map(k=>points[k])
    const turn=(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0])
    if(Math.abs(turn)>1e-9)list.push(...(turn>0?[a,c,b]:[a,b,c]))
  }
  return g.setIndex(list)
}
// Rings around the place where the main veins meet.
// `far` is a plainer set of triangles over the same points, for a leaf at a distance.
export function broad(shape,centre,height,rings=[.42,.74,1]){
  const {hull}=shape,edge=[...hull,...hull.slice(1).reverse().map(([u,v])=>[u,-v])],n=edge.length
  const points=[[centre,0]],index=[],far=[],outer=(rings.length-1)*n+1
  for(const r of rings)for(const [u,v] of edge)points.push([centre+(u-centre)*r,v*r])
  for(let i=0;i<n;i++){
    const j=(i+1)%n
    index.push(0,1+i,1+j)
    far.push(0,outer+j,outer+i)
    for(let k=0;k<rings.length-1;k++)index.push(1+k*n+i,1+(k+1)*n+i,1+k*n+j,1+k*n+j,1+(k+1)*n+i,1+(k+1)*n+j)
  }
  const g=shaped(points,index,height,([u,v])=>place(shape,u,v))
  g.userData.far=new T.BufferAttribute(new Uint16Array(far),1)
  return g
}
const soft=v=>Math.sqrt(v*v+.012)-.11
export const leafShapes={
  // Ribs run to the lobes, so the edge waves up and down between them.
  grape:()=>broad(shapes.grape,.5,(u,v)=>{
    const a=Math.atan2(v,u-.46),r=Math.hypot(v,u-.46)
    return -.24*soft(v)-.07*Math.max(0,u-1)**2+.045*r*Math.cos(a*5.2)
  }),
  ivy:()=>broad(shapes.ivy,.4,(u,v)=>-.16*soft(v)-.10*Math.max(0,u-.6)**2+.03*Math.hypot(v,u-.2)*Math.cos(Math.atan2(v,u-.2)*4),[.55,1]),
  // Thirteen pointed leaflets along a stalk, each folded along its own midrib.
  wisteria(){
    const points=[[0,.006],[0,-.006],[.86,.004],[.86,-.004]],index=[0,1,2,1,3,2],lift=[0,0,0,0]
    const blade=(u,v,du,dv)=>{
      const length=Math.hypot(du,dv),first=points.length,x=du/length,y=dv/length,w=.165*length
      points.push([u,v]);lift.push(0)
      for(const [t,b] of [[.16,.62],[.42,1],[.72,.70]])for(const s of [-1,0,1]){
        points.push([u+x*t*length-y*s*b*w,v+y*t*length+x*s*b*w])
        lift.push((s?.035:0)*b*length*4-.10*t*t*length)
      }
      points.push([u+du,v+dv]);lift.push(-.16*length)
      index.push(first,first+1,first+2,first,first+2,first+3)
      for(const k of [1,4])for(const s of [0,1]){
        const a=first+k+s
        index.push(a,a+3,a+1,a+1,a+3,a+4)
      }
      index.push(first+7,first+10,first+8,first+8,first+10,first+9)
    }
    for(let i=0;i<6;i++){
      const u=.12+.128*i
      for(const s of [-1,1])blade(u+.012*s,0,.13+.018*i,s*(.29-.018*i))
    }
    blade(.84,0,.29,0)
    const g=shaped(points,index,()=>0,()=>[0,0]),{position}=g.attributes
    for(let i=0;i<lift.length;i++)position.setZ(i,lift[i])
    // Flat normals follow from the folded leaflets.
    g.computeVertexNormals()
    for(let a=g.attributes.normal.array,i=0;i<a.length;i++)a[i]*=-1
    return g
  }
}

// --- Shade between the leaves -------------------------------------------------------

// How much foliage lies between each leaf and the sky, on average over many directions.
// The value belongs to the full plant, the walk scales it with the leaves that are there.
export function depths(leaves,cell=.07){
  const boxes=new Map(),key=(x,y,z)=>(Math.floor(x/cell)+2048)*2**24+(Math.floor(y/cell)+2048)*2**12+Math.floor(z/cell)+2048
  for(const {at:[x,y,z],area} of leaves){
    const k=key(x,y,z)
    boxes.set(k,(boxes.get(k)??0)+area/cell**2*.5)
  }
  const ways=directions(12,true).concat(directions(8).filter(d=>d.y<=0))
  return leaves.map(({at:[x,y,z]})=>{
    let open=0,all=0
    for(const d of ways){
      let sum=0
      for(let s=1;s<=7;s++)sum+=boxes.get(key(x+d.x*cell*s,y+d.y*cell*s,z+d.z*cell*s))??0
      const weight=.6+Math.max(0,d.y)
      open+=weight*Math.exp(-sum)
      all+=weight
    }
    return Math.min(3,-Math.log(open/all))
  })
}

// --- Material -----------------------------------------------------------------------

// amount is the share of the leaves that is drawn. unfold holds that share, its soft edge
// in spring and the age. fresh and gold follow the calendar.
export const leafUniforms={sunRay:{value:new T.Vector3(0,1,0)}}
const placed=calm=>`
  ${windCode}
  uniform vec3 unfold;
  attribute vec4 leafAt,leafAlong,leafAcross,leafTone;
  attribute float leafRank;
  vec3 leafNormal,leafPlace;
  void leaf(vec3 p,vec3 n){
    vec3 along=leafAlong.xyz,across=leafAcross.xyz;
    float seed=leafAt.w,lu=length(along),lv=length(across),curl=.6+1.*fract(seed*7.13),bend=leafAcross.w;
    // The blade turns around its stalk. A gust lifts it and lets it flutter.
    float g=gust(leafAt.xz)*${calm.toFixed(2)},beat=windTime*(2.6+2.2*seed)+seed*41.;
    float nod=g*(.16*sin(beat)+.08*sin(beat*2.1+1.)+.10),roll=g*(.20*sin(beat*1.27+2.)+.07*sin(beat*2.7));
    vec3 upward=normalize(cross(across,along));
    along=along*cos(nod)+upward*lu*sin(nod);
    upward=normalize(cross(across,along));
    across=across*cos(roll)+upward*lv*sin(roll);
    upward=normalize(cross(across,along));
    leafNormal=normalize(along/(lu*lu)*(n.x*curl+2.*p.x*bend*n.z)+across/(lv*lv)*n.y*curl+upward/lv*n.z);
    // Young leaves are small, in spring and at the tip of a growing shoot.
    float size=clamp((unfold.z-leafTone.w)*7.+.25,0.,1.);
    if(unfold.y>0.)size*=clamp((unfold.x-leafRank)/unfold.y+.25,0.,1.);
    leafPlace=leafAt.xyz+${calm<1?'':'sway(leafAt.xyz)+'}size*(along*p.x+across*p.y+upward*lv*(p.z*curl-bend*p.x*p.x));
  }`
// Every other leaf uses the second outline of its plant.
const variant=`#include <uv_vertex>
  #ifdef USE_MAP
    float half2=step(.5,fract(leafAt.w*3.71));
    vMapUv.x=(vMapUv.x+half2)*.5;
  #endif
  #ifdef USE_NORMALMAP
    vNormalMapUv.x=(vNormalMapUv.x+half2)*.5;
  #endif`

export function foliage({maps,roughness,name='',calm=1,glow=1,spots=false}){
  const uniforms={cold:{value:0},fresh:{value:0},gold:{value:0},amount:{value:1},unfold:{value:new T.Vector3(1,0,1e6)},thick:{value:1}}
  const m=new T.MeshStandardMaterial({side:T.DoubleSide,roughness,...maps})
  m.name=name
  m.defines={...m.defines,...spots&&{SPOTS:''}}
  if(maps){
    m.alphaTest=.5
    m.alphaToCoverage=true
    // The edge covers part of a pixel. Keep the picture itself opaque there, or the light
    // page behind the canvas shines through as a glowing rim.
    Object.assign(m,{blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.ZeroFactor,
      blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor})
    m.normalScale.set(.75,.75)
  }
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms,windUniforms,leafUniforms)
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
      ${placed(calm)}
      uniform float fresh,gold,amount;
      uniform vec3 sunRay;
      varying vec4 vLeaf;`)
      .replace('#include <uv_vertex>',variant)
      .replace('#include <beginnormal_vertex>','leaf(position,normal);vec3 objectNormal=leafNormal;')
      .replace('#include <begin_vertex>',`
        float seed=leafAt.w,sort=fract(seed*17.3)-.5,warm=fract(seed*29.7)-.5;
        vec3 transformed=leafPlace;
        // No two leaves have quite the same green.
        vec3 tone=leafTone.rgb*(1.+.34*sort)*vec3(1.+.26*warm,1.,1.-.3*warm)*mix(vec3(1.02,1.12,1.05),vec3(1.75,1.55,1.15),fresh);
        vec3 amber=mix(vec3(.48,.086,.013),vec3(.95,.62,.06),seed);
        tone=mix(tone,amber,smoothstep(.55*seed,.45+.55*seed,gold));
        vLeaf=vec4(tone,exp(-leafAlong.w*amount));`)
      // The leaf casts its own shadow. Look just above it, not at the leaf itself.
      .replace('#include <shadowmap_vertex>',`#ifdef USE_SHADOWMAP
        worldPosition.xyz+=sunRay*.016;
        #endif
        #include <shadowmap_vertex>`)
    // The part of the pixel on either side of the edge, a little wider than one pixel. The
    // standard one only counts the inside, so small leaves shrink and flicker.
    shader.fragmentShader=shader.fragmentShader.replace('#include <alphatest_fragment>',`#ifdef USE_ALPHATEST
        diffuseColor.a=clamp((diffuseColor.a-alphaTest)/max(1.6*fwidth(diffuseColor.a),1e-4)+.5,0.,1.);
        if(diffuseColor.a<=0.)discard;
      #endif`)
      .replace('#include <common>','#include <common>\nvarying vec4 vLeaf;uniform float cold;')
      .replace('#include <map_fragment>',`#include <map_fragment>
        diffuseColor.rgb*=vLeaf.rgb;
        #ifdef SPOTS
          // Frost turns many leaves bronze to wine red from the edge inwards. The veins stay
          // pale green.
          {
            float chance=fract(vLeaf.g*91.7+vLeaf.r*57.3),vein=smoothstep(.60,.84,sampledDiffuseColor.g);
            vec2 leafUv=vec2(fract(vMapUv.x*2.),vMapUv.y);
            float edge=smoothstep(.10,.46,distance(leafUv,vec2(.30,.5))+.10*chance);
            float bronze=cold*smoothstep(.22,.75,chance)*(.35+.65*edge)*(1.-.75*vein);
            vec3 red=mix(vec3(.105,.034,.020),vec3(.150,.062,.024),fract(chance*17.));
            diffuseColor.rgb=mix(diffuseColor.rgb,red*(.55+sampledDiffuseColor.g),bronze);
          }
          // A yellow leaf keeps some green near the stalk and gets brown spots.
          if(vLeaf.r>vLeaf.g*1.2){
            vec2 at=vec2(fract(vMapUv.x*2.),vMapUv.y);
            diffuseColor.rgb=mix(vec3(.16,.19,.03),diffuseColor.rgb,smoothstep(.05,.42,distance(at,vec2(.22,.42))));
            float spot=min(distance(at,vec2(.38,.62)),min(distance(at,vec2(.52,.44))*1.5,distance(at,vec2(.30,.33))*1.8));
            diffuseColor.rgb=mix(vec3(.07,.028,.012),diffuseColor.rgb,smoothstep(.022,.045,spot));
          }
        #endif
        // The underside is paler and duller.
        if(!gl_FrontFacing)diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.3,.6,.1))*vec3(.98,1.22,.80),.42);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        if(!gl_FrontFacing)roughnessFactor=.95;`)
      .replace('#include <lights_fragment_begin>',`#include <lights_fragment_begin>
      {
        float thin=${glow.toFixed(2)};
        #ifdef USE_NORMALMAP
          thin*=1.-.6*texture2D(normalMap,vNormalMapUv).a;
        #endif
        vec3 passed=diffuseColor.rgb*vec3(1.02,1.02,.30)*thin*RECIPROCAL_PI;
        #if NUM_HEMI_LIGHTS > 0
          // Leaves in the heart of the plant see other leaves instead of the sky.
          vec3 out3=inverseTransformDirection(geometryNormal,viewMatrix);
          float up=.5+.5*out3.y,open=vLeaf.a;
          vec3 above=hemisphereLights[0].skyColor*mix(vec3(.10,.16,.04),vec3(1.),open);
          vec3 below=hemisphereLights[0].groundColor*mix(vec3(.16,.23,.07),vec3(.58),open);
          irradiance=mix(below,above,up);
          reflectedLight.indirectDiffuse+=mix(above,below,up)*passed*.75;
          // The waxy upper side mirrors a little of the sky, most at a glancing angle.
          if(gl_FrontFacing){
            float glance=pow(1.-saturate(dot(geometryNormal,geometryViewDir)),4.);
            vec3 mirrored=inverseTransformDirection(reflect(-geometryViewDir,geometryNormal),viewMatrix);
            reflectedLight.indirectSpecular+=hemisphereLights[0].skyColor*vec3(.80,.92,1.05)*open*open*
              smoothstep(-.1,.6,mirrored.y)*(.022+.20*glance)*(1.25-roughnessFactor);
          }
        #endif
        #if NUM_DIR_LIGHTS == 1
          // One sun. Its light is already shadowed here and shines through the back.
          reflectedLight.directDiffuse+=max(0.,-dot(geometryNormal,directLight.direction))*directLight.color*passed;
        #endif
      }`)
  }
  m.customProgramCacheKey=()=>['leaf',!!maps,calm,glow,spots].join()
  // The same leaf in the shadow map of the sun, with its outline and in the same wind.
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking})
  depth.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms,windUniforms)
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+placed(calm))
      .replace('#include <uv_vertex>',variant)
      .replace('#include <begin_vertex>','leaf(position,vec3(0.,0.,1.));vec3 transformed=leafPlace;')
  }
  depth.customProgramCacheKey=()=>['leaf shadow',!!maps,calm].join()
  const picture=new T.MeshBasicMaterial({side:T.DoubleSide,map:maps?.map??null,alphaTest:maps?.5:0})
  return {m,uniforms,cast:o=>Object.assign(o.userData,{shadowMaterial:depth,shadowPicture:picture})}
}

// --- Many leaves --------------------------------------------------------------------

const sizes={leafAt:4,leafAlong:4,leafAcross:4,leafTone:4,leafRank:1}
export function repeated(shape,leaves,bounds){
  const g=new T.InstancedBufferGeometry()
  g.index=shape.index
  Object.assign(g.attributes,shape.attributes)
  const depth=depths(leaves)
  for(const [name,n] of Object.entries(sizes))g.setAttribute(name,new T.InstancedBufferAttribute(new Float32Array(leaves.length*n),n))
  const {leafAt,leafAlong,leafAcross,leafTone,leafRank}=g.attributes
  leaves.forEach((o,i)=>{
    leafAt.setXYZW(i,...o.at,o.seed)
    leafAlong.setXYZW(i,...o.along,depth[i])
    leafAcross.setXYZW(i,...o.across,o.bend??0)
    leafTone.setXYZW(i,...o.tone,o.onset??0)
    leafRank.setX(i,o.rank??0)
  })
  g.instanceCount=leaves.length
  g.boundingSphere=bounds
  return g
}
// The same leaves with a plainer shape, for the shadow. Shares all numbers.
export function plainer(g,far){
  const copy=new T.InstancedBufferGeometry()
  copy.index=far??g.index
  Object.assign(copy.attributes,g.attributes)
  copy.boundingSphere=g.boundingSphere
  copy.instanceCount=g.instanceCount
  return copy
}

// For the shadow of a nearly flat leaf the picture alone gives the outline, on two triangles.
export function sheet(g,shape){
  const copy=plainer(g,new T.BufferAttribute(new Uint16Array([0,1,2,2,1,3]),1))
  const us=shape.hull.map(([u])=>u),high=Math.max(...shape.hull.map(([,v])=>v))
  const corners=[Math.min(...us),Math.max(...us)].flatMap(u=>[[u,-high],[u,high]])
  copy.setAttribute('position',new T.Float32BufferAttribute(corners.flatMap(([u,v])=>[u,v,0]),3))
  copy.setAttribute('normal',new T.Float32BufferAttribute(corners.flatMap(()=>[0,0,1]),3))
  copy.setAttribute('uv',new T.Float32BufferAttribute(corners.flatMap(([u,v])=>place(shape,u,v)),2))
  return copy
}

// Frame of one leaf of vines.mjs, in the axes of the walk.
export function frame({at:[x,z,y],a,tilt,drop,size}){
  const c=Math.cos(a),s=Math.sin(a),across=[-s*size,0,c*size]
  if(drop!==undefined)return {at:[x,y,z],along:[size*c*Math.cos(drop),0,size*s*Math.cos(drop)],across,bend:.72*Math.sin(drop)}
  const k=Math.cos(tilt),far=size*(1-k)
  return {at:[x+c*far,y,z+s*far],along:[size*c*k,size*Math.sin(tilt),size*s*k],across,bend:0}
}

const kinds={
  druif:{shape:'grape',maps:shapes.grape,roughness:.62,glow:1,area:2.4,seed:rank=>(rank*997.13)%1},
  // Wisteria turns a clear yellow as a whole.
  blauweregen:{shape:'wisteria',roughness:.7,glow:1.1,area:.9,seed:rank=>.6+.4*((rank*997.13)%1)}
}
// Takes over the leaves of the design layer. Its simple leaves stay the bookkeeping: they
// decide which leaves there are and what the light study counts.
export function climber(layer,mesh,species){
  const simple=mesh.geometry,kind=kinds[species]
  const items=simple.userData.items.filter(o=>o.frame)
  const leaves=items.map(({frame:f,rank,onset,color})=>({...frame(f),rank,onset,tone:color.toArray(),
    seed:kind.seed(rank),area:kind.area*f.size**2}))
  simple.computeBoundingSphere()
  const shape=leafShapes[kind.shape](),g=repeated(shape,leaves,simple.boundingSphere.clone()),low=plainer(g,shape.userData.far)
  g.boundingSphere.radius+=.2
  const {m,uniforms,cast}=foliage({...kind,maps:kind.maps&&leafMaps(kind.maps)})
  cast(mesh)
  mesh.userData.shadow=low
  mesh.geometry=g
  mesh.material=m
  const woods=layer.root.children.filter(o=>o.userData.vine&&o.userData.species===species&&o!==mesh)
  const inside=woods.map(o=>plain(o,uniforms,species==='druif'?items:[]))
  const hanging=swayingShadow()
  for(const o of woods)o.userData.shadowMaterial=hanging
  // In view, the leaves and the wood are drawn in bays, so those behind you cost nothing.
  // The shadow uses the whole plant.
  const bays=bayed(mesh,items),canes=woods.filter(o=>o.geometry.userData.far),pieces=canes.flatMap(o=>pieced(o))
  // A headset draws every piece twice, so it gets a few large ones.
  let large
  const sets=[{g,list:items.map((_,i)=>i)},...bays].map(({g,list})=>{
    const attributes=Object.keys(sizes).map(name=>g.attributes[name])
    return {g,list,attributes,full:attributes.map(a=>a.array.slice())}
  })
  let young=false
  // Follow what the design layer shows: the drawn share and the age of the plant.
  function show(date,growth,reach){
    const tint=seasonalTint(date),{shown=0}=simple.userData,partly=Number.isFinite(reach)
    uniforms.fresh.value=tint.fresh
    uniforms.gold.value=tint.gold
    for(const {g,list,attributes,full} of sets){
      let n=0
      if(partly){
        list.forEach((at,i)=>{
          const {rank,onset}=items[at]
          if(rank>=shown||onset>reach)return
          attributes.forEach((a,k)=>{for(let j=0;j<a.itemSize;j++)a.array[n*a.itemSize+j]=full[k][i*a.itemSize+j]})
          n++
        })
        for(const a of attributes)a.needsUpdate=true
      }else{
        if(young)attributes.forEach((a,k)=>{a.array.set(full[k]);a.needsUpdate=true})
        while(n<list.length&&items[list[n]].rank<shown)n++
      }
      g.instanceCount=n
    }
    young=partly
    low.instanceCount=g.instanceCount
    uniforms.amount.value=g.instanceCount/items.length
    const spring=date.slice(5)<'07-01'?.14*(1-growth):0
    uniforms.unfold.value.set(shown,spring,partly?reach:1e6)
    uniforms.thick.value=girth(reach,species)
    for(const paint of inside)paint(tint)
  }
  const eye=new T.Vector3()
  // From a distance a leaf needs no relief and a cane fewer rings.
  show.near=(x,y,z,headset)=>{
    const near=headset?1.8:3
    eye.set(x,y,z)
    for(const {g} of bays)g.setIndex(shape.userData.far&&g.boundingSphere.distanceToPoint(eye)>near?shape.userData.far:shape.index)
    if(headset&&!large){
      large=canes.flatMap(o=>pieced(o,2.5))
      Simplifier.ready.then(()=>{for(const o of large)o.plainer=[[5,slim(o,.004)],[2,slim(o,.0018)]]})
    }
    for(const o of pieces)o.part.visible=!headset
    for(const o of large??[])o.part.visible=!!headset
    for(const {geometry:g,close,far,plainer} of headset?large:pieces){
      const distance=g.boundingSphere.distanceToPoint(eye)
      g.setIndex(plainer?.find(([from])=>distance>from)?.[1]??(headset||distance>near?far:close))
    }
  }
  return show
}
// The leaves of a climber per square metre.
function bayed(mesh,items){
  const cells=new Map(),whole=mesh.geometry
  items.forEach(({frame:{at:[x,z]}},i)=>{
    const key=Math.floor(x)+'/'+Math.floor(z)
    if(!cells.has(key))cells.set(key,[])
    cells.get(key).push(i)
  })
  mesh.layers.disableAll()
  return Array.from(cells.values(),list=>{
    const g=new T.InstancedBufferGeometry(),box=new T.Box3(),spot=new T.Vector3()
    g.index=whole.index
    Object.assign(g.attributes,whole.attributes)
    for(const [name,n] of Object.entries(sizes)){
      const from=whole.attributes[name].array,own=new Float32Array(list.length*n)
      list.forEach((i,k)=>{for(let j=0;j<n;j++)own[k*n+j]=from[i*n+j]})
      g.setAttribute(name,new T.InstancedBufferAttribute(own,n))
    }
    for(const i of list)box.expandByPoint(spot.fromBufferAttribute(whole.attributes.leafAt,i))
    g.boundingSphere=box.getBoundingSphere(new T.Sphere())
    // Half a leaf, and room for the wind.
    g.boundingSphere.radius+=.45
    const part=new T.Mesh(g,mesh.material)
    part.userData.vine=true
    part.receiveShadow=mesh.receiveShadow
    mesh.add(part)
    return {g,list}
  })
}
// Canes from some steps away, `error` metres off at most. The bark is what counts, and that
// is the heart in `position` plus the way outwards in `ring`.
export function slim({geometry:g,far},error){
  const {position,ring}=g.attributes,to=new Map(),from=[],bark=[]
  const index=Uint32Array.from(far.array,i=>{
    if(!to.has(i)){
      to.set(i,from.length)
      from.push(i)
      bark.push(position.getX(i)+ring.getX(i),position.getY(i)+ring.getY(i),position.getZ(i)+ring.getZ(i))
    }
    return to.get(i)
  })
  const [short]=Simplifier.simplify(index,new Float32Array(bark),3,0,error,['ErrorAbsolute'])
  return new T.BufferAttribute(short.map(i=>from[i]),1)
}
// The same for the canes. Every block has all rings of `bent` and only the main ones.
function pieced(o,cell=1){
  const {geometry:g}=o,{position}=g.attributes,close=g.index.array,{far,own:[n,m]}=g.userData,cells=new Map()
  for(let i=0;i*n<close.length;i++){
    const p=close[i*n],key=[position.getX(p),position.getY(p),position.getZ(p)].map(v=>Math.floor(v/cell)).join()
    if(!cells.has(key))cells.set(key,[])
    cells.get(key).push(i)
  }
  o.layers.disableAll()
  return Array.from(cells.values(),list=>{
    const take=(from,n)=>{
      const own=new Uint32Array(list.length*n)
      list.forEach((i,k)=>own.set(from.subarray(i*n,i*n+n),k*n))
      return new T.BufferAttribute(own,1)
    }
    const geometry=new T.BufferGeometry(),near=take(close,n)
    Object.assign(geometry.attributes,g.attributes)
    geometry.setIndex(near)
    geometry.boundingSphere=sphereOf(position,near.array,.35)
    const part=new T.Mesh(geometry,o.material)
    part.userData.vine=true
    part.receiveShadow=o.receiveShadow
    o.add(part)
    return {part,geometry,close:near,far:take(far,m)}
  })
}

// The straight pieces of wood from design-layer.mjs as one smooth cane through the same
// points. `ring` holds the way from the heart to the bark, and when the piece grows.
// `extra` holds loose curves in the same form: tendrils of the grape.
function bent(simple,extra=[]){
  const {centre,radial,items}=simple.userData,at=(a,i)=>new T.Vector3().fromArray(a,3*i)
  const position=[],ring=[],normal=[],index=[],far=[],sides=6,cut=3,canes=[...extra]
  for(let i=0;i<items.length;){
    const points=[at(centre,12*i)],radius=[],onset=[]
    do{
      points.push(at(centre,12*i+6))
      radius.push(at(radial,12*i).length())
      onset.push(items[i++].onset)
    }while(i<items.length&&at(centre,12*i).distanceTo(points.at(-1))<1e-5)
    canes.push({points,radius,onset})
  }
  for(const {points,radius,onset} of canes){
    const n=points.length-1,ends=[points[0].clone().multiplyScalar(2).sub(points[1]),...points,points[n].clone().multiplyScalar(2).sub(points[n-1])]
    const side=new T.Vector3(1,0,0),first=position.length/3
    for(let k=0;k<=n*cut;k++){
      const j=Math.min(n-1,Math.floor(k/cut)),t=k/cut-j,[a,b,c,d]=ends.slice(j,j+4)
      const spot=axis=>0.5*(2*b[axis]+(c[axis]-a[axis])*t+(2*a[axis]-5*b[axis]+4*c[axis]-d[axis])*t*t+(3*b[axis]-a[axis]-3*c[axis]+d[axis])*t**3)
      const slope=axis=>.5*(c[axis]-a[axis]+2*(2*a[axis]-5*b[axis]+4*c[axis]-d[axis])*t+3*(3*b[axis]-a[axis]-3*c[axis]+d[axis])*t*t)
      const axis=new T.Vector3(slope('x'),slope('y'),slope('z')).normalize()
      if(Math.abs(axis.dot(side))>.95)side.set(axis.y,axis.z,axis.x)
      // Carry the first side along, so the bark does not twist.
      side.addScaledVector(axis,-axis.dot(side)).normalize()
      const other=axis.clone().cross(side),r=T.MathUtils.lerp(radius[j],radius[Math.min(n-1,j+1)],t)
      for(let s=0;s<sides;s++){
        const w=side.clone().multiplyScalar(Math.cos(s*2*Math.PI/sides)).addScaledVector(other,Math.sin(s*2*Math.PI/sides))
        position.push(spot('x'),spot('y'),spot('z'))
        normal.push(w.x,w.y,w.z)
        ring.push(w.x*r,w.y*r,w.z*r,onset[j])
        if(k===n*cut)continue
        const p=first+k*sides+s,q=first+k*sides+(s+1)%sides
        index.push(p,q,p+sides,q,q+sides,p+sides)
        // From a distance only the points where the straight pieces met.
        const on=cut*sides
        if(k%cut===0)far.push(p,q,p+on,q,q+on,p+on)
      }
    }
  }
  const g=new T.BufferGeometry().setIndex(new T.BufferAttribute(new Uint32Array(index),1))
  // Both lists follow the pieces: so many numbers belong to one of them.
  g.userData={far:new Uint32Array(far),own:[6*sides*cut,6*sides]}
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setAttribute('ring',new T.Float32BufferAttribute(ring,4))
  return g
}

// Curly tendrils opposite some of the leaves, in the open air below and beside the canes.
function tendrils(items){
  const out=[]
  items.forEach(({frame:f,onset},i)=>{
    if(i%14)return
    const [x,z,y]=f.at,turn=f.a+Math.PI,long=.07+.07*((i*.618)%1),points=[]
    for(let k=0;k<=16;k++){
      const t=k/16,coil=Math.max(0,t-.45)/.55,r=.012*(1-.5*coil)*Math.min(1,coil*4),a=coil*15
      points.push(new T.Vector3(x+Math.cos(turn)*long*t+r*Math.cos(a),y-long*.8*t*t+r*Math.sin(a),z+Math.sin(turn)*long*t+r*Math.sin(a*.7)))
    }
    out.push({points,radius:points.slice(1).map((_,k)=>.0014*(1-.5*k/16)),onset:points.slice(1).map(()=>onset)})
  })
  return out
}

// Wood, grapes and flowers. They stand in the shade of the same leaves. This year's canes
// start green and turn brown towards winter.
function plain(o,{amount,unfold,thick},starts=null){
  const annual=!!o.userData.annual,wood=!o.geometry.attributes.color
  if(wood){
    o.userData.shadow=o.geometry
    o.geometry=bent(o.geometry,annual?tendrils(starts):[])
  }
  const m=swaying(o.material.clone()),before=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.onBeforeCompile=(shader,renderer)=>{
    before.call(m,shader,renderer)
    Object.assign(shader.uniforms,{amount,unfold,thick})
    shader.vertexShader='varying vec3 vWood;\n'+(wood?'attribute vec4 ring;uniform vec3 unfold;uniform float thick;\n':'')+
      shader.vertexShader.replace('#include <project_vertex>',`vWood=position;
        ${wood?'transformed+=ring.xyz*(ring.w<=unfold.z?thick:0.);':''}
        #include <project_vertex>`)
    shader.fragmentShader=`varying vec3 vWood;uniform float amount;
      float grain(vec3 p){
        vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        #define H(v) fract(sin(dot(v,vec3(12.99,78.23,37.72)))*43758.5)
        return mix(mix(mix(H(i),H(i+vec3(1,0,0)),f.x),mix(H(i+vec3(0,1,0)),H(i+vec3(1,1,0)),f.x),f.y),
          mix(mix(H(i+vec3(0,0,1)),H(i+vec3(1,0,1)),f.x),mix(H(i+vec3(0,1,1)),H(i+vec3(1,1,1)),f.x),f.y),f.z);
      }\n`+shader.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
        ${wood?'diffuseColor.rgb*=.62+.55*grain(vWood*vec3(170.,26.,170.))+.25*grain(vWood*vec3(40.,60.,40.));':''}`)
      .replace('#include <lights_fragment_begin>','#include <lights_fragment_begin>\n irradiance*=1.-.45*amount;')
  }
  m.customProgramCacheKey=()=>key+'|plain'+wood
  o.material=m
  const brown=m.color.clone(),green=new T.Color(0x7d8a45)
  return ({fresh,gold})=>{if(annual)m.color.lerpColors(green,brown,Math.max(gold,.35*(1-fresh)))}
}

// --- The ivy on the fence -----------------------------------------------------------

// garden.glb stores each leaf as 14 points and each twig as two rings of 15. Read them
// back, so saved measurements keep working. Returns null when the model looks different.
export function readIvy(root){
  const leaves=[],chains=[],hidden=[],v=new T.Vector3()
  let fits=true
  root.updateMatrixWorld(true)
  root.traverse(o=>{
    if(!o.isMesh||!/^Haag_(Blad|Tak)/.test(o.name))return
    const p=o.geometry.attributes.position,twig=o.name.startsWith('Haag_Tak'),n=twig?30:14
    if(p.count%n){fits=false;return}
    hidden.push(o)
    if(!twig)o.userData.replaced=true
    const get=i=>v.fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld).clone()
    for(let i=0;i<p.count;i+=n){
      if(twig){
        const [from,to]=[0,15].map(k=>{
          const sum=new T.Vector3()
          for(let j=0;j<15;j++)sum.add(get(i+k+j))
          return sum.divideScalar(15)
        })
        const last=chains.at(-1)
        if(last&&last.at(-1).distanceTo(from)<.02)last.push(to)
        else chains.push([from,to])
        continue
      }
      const at=get(i),tip=get(i+5),a=get(i+2),b=get(i+8)
      const along=tip.sub(at).divideScalar(1.52),across=b.sub(a).divideScalar(2),{r,g,b:blue}=o.material.color
      // The upper side faces up, or towards the garden.
      if(across.clone().cross(along).dot(v.set(.5,1,0))<0)across.negate()
      const seed=(leaves.length*.618034)%1,light=.8+.4*((leaves.length*.754877)%1)
      leaves.push({at:at.toArray(),along:along.toArray(),across:across.toArray(),seed,
        tone:[r*light,g*light,blue*light],area:1.8*along.length()*across.length()})
    }
  })
  return fits&&leaves.length?{leaves,chains,hidden}:null
}

// Colours of ivy by age: old leaves are a dark blue green, young ones a fresh light green.
// Here and there an old leaf turns yellow before it drops.
const ages=['9fc64c','82ac43','61893c','4b723b','3d6140','355546'].map(hex=>new T.Color('#'+hex))
const yellow=new T.Color('#e0a31e')
function ivyTone(age,chance,light){
  // The picture of the leaf is darker, so its pale veins stand out.
  light*=1.7
  const k=Math.min(4.999,Math.max(0,age)*5),i=Math.floor(k)
  const c=chance<.012&&age>.4?yellow:ages[i].clone().lerp(ages[i+1],k-i)
  return [c.r*light,c.g*light,c.b*light]
}
const random=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)

// The leaves of garden.glb point in all directions and are all alike. Real ivy turns its
// leaves to the light, away from the fence, with the tip down, in many sizes.
function settle(leaves){
  const rand=random(29),out=new T.Vector3(),along=new T.Vector3(),across=new T.Vector3()
  for(const leaf of leaves){
    along.fromArray(leaf.along)
    across.fromArray(leaf.across)
    const size=.48+.75*rand()**1.5,u=along.length()*size,v=across.length()*size
    out.crossVectors(across,along).normalize().multiplyScalar(.55)
    out.x+=(rand()<.72?1:-1)*.95
    out.y+=.3
    out.normalize()
    along.normalize().multiplyScalar(.7).y-=.8
    along.addScaledVector(out,-along.dot(out)).normalize()
    across.crossVectors(along,out).normalize()
    leaf.along=along.multiplyScalar(u).toArray()
    leaf.across=across.multiplyScalar(v).toArray()
    leaf.area*=size*size
    leaf.tone=ivyTone(.55*size+.6*rand()-.1,rand(),.9+.35*rand())
  }
}
// Near the house the fence is overgrown up to the top, halfway you look through it and the
// last bay is fuller again. Extra stems fill it in like that.
function climbers(curves){
  const rand=random(5),box=new T.Box3(),out=[]
  for(const curve of curves)for(const p of curve.points)box.expandByPoint(p)
  const {min,max}=box,x=(min.x+max.x)/2
  // How full the fence is, from the house to the back.
  const full=[1,1,1,.96,.88,.76,.64,.66,.84,.92],high=max.y-min.y,deep=max.z-min.z
  for(let z=min.z+.05;z<max.z-.04;z+=.05+.06*rand()){
    const at=(z-min.z)/deep*(full.length-1),i=Math.min(full.length-2,Math.floor(at)),there=full[i]+(full[i+1]-full[i])*(at-i)
    if(rand()>there)continue
    const top=min.y+high*(.74+.26*rand()**.6),points=[]
    let sway=z
    for(let y=min.y;y<top;y+=.16){
      points.push(new T.Vector3(x+.035*(rand()-.5),y,sway))
      sway+=.09*(rand()-.5)
    }
    const stem=new T.CatmullRomCurve3(points,false,'centripetal')
    stem.climbs=true
    out.push(stem)
  }
  return out
}

// Loose young shoots that stick out above the fence and into the garden.
function runners(curves){
  const rand=random(77),out=[]
  for(const curve of curves){
    const n=1+Math.floor(rand()*2.4)
    for(let i=0;i<n;i++){
      const t=i?.45+.5*rand():.97,p=curve.getPointAt(t),long=.12+.26*rand()*rand()
      const x=rand()<.75?.35+.6*rand():-.3-.4*rand(),z=(rand()-.5)*1.5,points=[p]
      // First away from the fence, then bending down under its own weight.
      for(let k=1;k<=4;k++){
        const s=k/4*long
        points.push(new T.Vector3(p.x+x*s*.8,p.y+s*(.75-1.5*s)+.008*(rand()-.5),p.z+z*s+.012*(rand()-.5)))
      }
      const shoot=new T.CatmullRomCurve3(points,false,'centripetal')
      shoot.young=true
      out.push(shoot)
    }
  }
  return out
}
// Ivy on a fence lies over its own stems like roof tiles. The leaves of garden.glb leave
// the stems bare, so add small ones along them, facing the light on both sides.
function cover(curves){
  const rand=random(511),leaves=[]
  const out=new T.Vector3(),along=new T.Vector3(),across=new T.Vector3()
  for(const curve of curves){
    // The old leaves already fill the lower half, so new stems carry theirs higher up.
    const {young}=curve,length=curve.getLength(),n=Math.max(3,Math.round(length/(young?.036:.040)))
    for(let i=1;i<=n;i++){
      const even=young?i/n:(i-rand()*.6)/n,t=curve.climbs?even**.6:even,p=curve.getPointAt(t),side=young?(i%2?1:-1):rand()<.68?1:-1
      if(young)out.set(.7+.3*rand(),.5+.4*rand(),side*.6).normalize()
      else out.set(side*(.8+.3*rand()),.12+.5*rand(),(rand()-.5)*1.1).normalize()
      // The tip hangs down, turned a little to either side.
      along.set((rand()-.5)*.3,young?-.7:-1,young?side*(.6+.6*rand()):(rand()-.5)*1.5)
      along.addScaledVector(out,-along.dot(out)).normalize()
      across.crossVectors(along,out).normalize()
      // Leaves get smaller and lighter towards the young end of the shoot.
      const big=rand(),s=young?(.021+.008*big)*(1-.6*t):(.017+.034*big*big)*(curve.climbs?1.08-.25*t:1-.35*t),reach=young?.012:.018+.034*rand()
      p.addScaledVector(out,reach)
      p.y+=young?0:.01
      const age=young?.32*(1-t)+.12*rand():.02+.95*rand()-.4*t*t*rand()
      leaves.push({at:p.toArray(),along:along.clone().multiplyScalar(s).toArray(),across:across.clone().multiplyScalar(s*.86).toArray(),
        seed:rand(),tone:ivyTone(age,rand(),.85+.3*rand()),area:1.8*s*s*.86})
    }
  }
  return leaves
}
// A thin stalk from every leaf to the nearest stem.
function petioles(leaves,curves){
  const cells=new Map(),cell=.12,key=(y,z)=>Math.floor(y/cell)*1000+Math.floor(z/cell)
  for(const curve of curves)for(const p of curve.getSpacedPoints(curve.points.length*8)){
    const k=key(p.y,p.z)
    if(!cells.has(k))cells.set(k,[])
    cells.get(k).push(p)
  }
  const position=[],index=[],a=new T.Vector3(),b=new T.Vector3(),mid=new T.Vector3(),wide=new T.Vector3()
  for(const {at,along} of leaves){
    a.fromArray(at).addScaledVector(b.fromArray(along),.17)
    let best=null,near=.013
    for(let j=-1;j<=1;j++)for(let i=-1;i<=1;i++)for(const p of cells.get(key(a.y+j*cell,a.z+i*cell))??[]){
      const d=p.distanceToSquared(a)
      if(d<near){near=d;best=p}
    }
    if(!best)continue
    mid.copy(a).add(best).multiplyScalar(.5).y+=.012
    wide.copy(a).sub(best).cross(b.set(1,.3,0)).normalize().multiplyScalar(.0011)
    const k=position.length/3
    for(const p of [best,mid,a])for(const s of [-1,1])position.push(p.x+s*wide.x,p.y+s*wide.y,p.z+s*wide.z)
    index.push(k,k+1,k+2,k+2,k+1,k+3,k+2,k+3,k+4,k+4,k+3,k+5)
  }
  const g=new T.BufferGeometry().setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.computeVertexNormals()
  return g
}

export function ivy(root){
  const found=readIvy(root),group=new T.Group()
  if(!found)return {group,hidden:[],materials:[],cold:{value:0},near(){}}
  const {leaves,chains,hidden}=found
  const curves=chains.filter(c=>c.length>2).map(c=>new T.CatmullRomCurve3(c,false,'centripetal'))
  settle(leaves)
  curves.push(...climbers(curves))
  curves.push(...runners(curves))
  leaves.push(...cover(curves))
  // The light copy for the shadows keeps the original shapes.
  for(const o of hidden)o.visible=false
  const box=new T.Box3()
  for(const {at} of leaves)box.expandByPoint(new T.Vector3(...at))
  const {m,cast,uniforms}=foliage({maps:leafMaps(shapes.ivy),roughness:.5,name:'Blad',calm:.6,glow:.45,spots:true})
  // Ivy has smooth leaves.
  m.normalScale.set(.35,.35)
  const stem=new T.MeshStandardMaterial({color:0x92604f,roughness:.8,side:T.DoubleSide}),parts=[]
  // Bays of the fence, so the graphics chip can skip those out of view.
  const bays=4,step=(box.max.z-box.min.z)/bays+1e-6,shape=leafShapes.ivy()
  for(let i=0;i<bays;i++){
    const part=leaves.filter(o=>Math.floor((o.at[2]-box.min.z)/step)===i)
    if(!part.length)continue
    const ball=new T.Box3()
    for(const {at} of part)ball.expandByPoint(new T.Vector3(...at))
    const sphere=ball.getBoundingSphere(new T.Sphere())
    sphere.radius+=.15
    const mesh=new T.Mesh(repeated(shape,part,sphere),m)
    mesh.castShadow=mesh.receiveShadow=true
    cast(mesh)
    mesh.userData.shadow=sheet(mesh.geometry,shapes.ivy)
    // The stalks are two millimetres thick. Nobody sees them from further away.
    const stalks=new T.Mesh(petioles(part,curves),stem)
    stalks.receiveShadow=true
    stalks.userData.near=true
    parts.push({mesh,stalks})
    group.add(mesh,stalks)
  }
  // Twigs bend from point to point and taper towards the tip.
  const position=[],index=[],colour=[]
  const bark=new T.Color('#87705a'),soft=new T.Color('#8a5f49'),mixed=new T.Color()
  for(const curve of curves){
    const n=curve.points.length*2,sides=curve.young?3:5
    const frames=curve.computeFrenetFrames(n,false),first=position.length/3
    for(let i=0;i<=n;i++){
      const c=curve.getPointAt(i/n),r=curve.young?.0021*(1-.6*i/n):.0085*(1-.76*i/n)
      // Old wood is grey brown, the young end is reddish.
      mixed.copy(bark).lerp(soft,curve.young?.75+.25*i/n:(i/n)**3*.7)
      for(let k=0;k<sides;k++){
        const a=2*Math.PI*k/sides
        colour.push(mixed.r,mixed.g,mixed.b)
        position.push(...c.clone().addScaledVector(frames.normals[i],r*Math.cos(a)).addScaledVector(frames.binormals[i],r*Math.sin(a)).toArray())
        if(i===n)continue
        const p=first+i*sides+k,q=first+i*sides+(k+1)%sides
        index.push(p,q,p+sides,q,q+sides,p+sides)
      }
    }
  }
  const twigs=new T.BufferGeometry()
  twigs.setAttribute('position',new T.Float32BufferAttribute(position,3))
  twigs.setAttribute('color',new T.Float32BufferAttribute(colour,3))
  twigs.setIndex(index)
  twigs.computeVertexNormals()
  const wood=new T.Mesh(twigs,new T.MeshStandardMaterial({vertexColors:true,roughness:.92}))
  wood.castShadow=wood.receiveShadow=true
  group.add(wood)
  const eye=new T.Vector3()
  // A headset draws everything twice. There the picture on two triangles takes over sooner.
  for(const o of parts){
    o.shape=o.mesh.geometry
    o.flat=sheet(o.shape,shapes.ivy)
  }
  return {group,hidden,materials:[m],cold:uniforms.cold,near(x,y,z,headset){
    eye.set(x,y,z)
    for(const {mesh,stalks,shape:g,flat} of parts){
      const far=g.boundingSphere.distanceToPoint(eye)
      mesh.geometry=headset&&far>1.5?flat:g
      g.setIndex(far>(headset?0:2.6)?shape.userData.far:shape.index)
      stalks.visible=far<(headset?.3:3.5)
    }
  }}
}
