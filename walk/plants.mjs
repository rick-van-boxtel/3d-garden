import * as T from 'three'
import {directions} from './bake.mjs'
import {seasonalTint} from './foliage.mjs'
import {leafMaps,place,shapes} from './leaf-maps.mjs'
import {girth} from '../vines.mjs'
import {swaying,swayingShadow,windCode,windUniforms} from './wind.mjs'

// The climber and the ivy, drawn with one well shaped leaf that is repeated. Every leaf
// keeps the place, size and direction that vines.mjs or garden.glb gives it. Those simple
// leaves still decide the growth, the light figures and the shadow.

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
function broad(shape,centre,height,rings=[.42,.74,1]){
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

// sun points towards the sun, fresh and gold follow the calendar, amount is the share of
// the leaves that is drawn. unfold holds that share, its soft edge in spring and the age.
export const leafUniforms={sunRay:{value:new T.Vector3(0,1,0)}}
function foliage({maps,roughness,name='',calm=1,glow=1,offset=.03}){
  const uniforms={fresh:{value:0},gold:{value:0},amount:{value:1},unfold:{value:new T.Vector3(1,0,1e6)},thick:{value:1}}
  const m=new T.MeshStandardMaterial({side:T.DoubleSide,roughness,...maps})
  m.name=name
  if(maps){
    m.alphaTest=.5
    m.alphaToCoverage=true
    m.normalScale.set(.75,.75)
  }
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,uniforms,windUniforms,leafUniforms)
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
      ${windCode}
      uniform float fresh,gold,amount;
      uniform vec3 unfold,sunRay;
      attribute vec4 leafAt,leafAlong,leafAcross,leafTone;
      attribute float leafRank;
      varying vec4 vLeaf;
      vec3 along,across,upward;`)
      .replace('#include <beginnormal_vertex>',`
        along=leafAlong.xyz;across=leafAcross.xyz;
        float seed=leafAt.w,lu=length(along),lv=length(across),curl=.65+.8*fract(seed*7.13),bend=leafAcross.w;
        // The blade turns around its stalk: a slow nod and a quicker flutter in a gust.
        float g=gust(leafAt.xz)*${calm.toFixed(2)},beat=windTime*(1.7+1.6*seed)+seed*41.;
        float nod=g*(.10*sin(beat)+.05*sin(beat*2.3+1.)),roll=g*(.13*sin(beat*1.27+2.)+.05*sin(beat*3.1));
        upward=normalize(cross(across,along));
        along=along*cos(nod)+upward*lu*sin(nod);
        upward=normalize(cross(across,along));
        across=across*cos(roll)+upward*lv*sin(roll);
        upward=normalize(cross(across,along));
        vec3 objectNormal=normalize(along/(lu*lu)*(normal.x*curl+2.*position.x*bend*normal.z)+
          across/(lv*lv)*normal.y*curl+upward/lv*normal.z);`)
      .replace('#include <begin_vertex>',`
        // Young leaves are small, in spring and at the tip of a growing shoot.
        float size=clamp((unfold.z-leafTone.w)*7.+.25,0.,1.);
        if(unfold.y>0.)size*=clamp((unfold.x-leafRank)/unfold.y+.25,0.,1.);
        vec3 transformed=leafAt.xyz+sway(leafAt.xyz)*${calm.toFixed(2)}+
          size*(along*position.x+across*position.y+upward*lv*(position.z*curl-bend*position.x*position.x));
        vec3 tone=leafTone.rgb*mix(vec3(1.12,1.1,1.),vec3(1.85,1.55,1.12),fresh);
        vec3 amber=mix(vec3(.48,.086,.013),vec3(.95,.62,.06),seed);
        tone=mix(tone,amber,smoothstep(.55*seed,.45+.55*seed,gold));
        vLeaf=vec4(tone,exp(-leafAlong.w*amount));`)
      // The shadow is cast by the simple leaf. Look just above it, or a leaf would
      // throw spots on itself.
      .replace('#include <shadowmap_vertex>',`#ifdef USE_SHADOWMAP
        worldPosition.xyz+=sunRay*${offset.toFixed(3)};
        #endif
        #include <shadowmap_vertex>`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec4 vLeaf;')
      .replace('#include <map_fragment>',`#include <map_fragment>
        diffuseColor.rgb*=vLeaf.rgb;
        // The underside is paler and duller.
        if(!gl_FrontFacing)diffuseColor.rgb=mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(.3,.6,.1))*vec3(1.05,1.22,.74),.42);`)
      .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
        if(!gl_FrontFacing)roughnessFactor=.95;`)
      .replace('#include <lights_fragment_begin>',`#include <lights_fragment_begin>
      {
        float thin=${glow.toFixed(2)};
        #ifdef USE_NORMALMAP
          thin*=1.-.6*texture2D(normalMap,vNormalMapUv).a;
        #endif
        vec3 passed=diffuseColor.rgb*vec3(1.12,.95,.34)*thin*RECIPROCAL_PI;
        #if NUM_HEMI_LIGHTS > 0
          // Leaves in the heart of the plant see other leaves instead of the sky.
          vec3 out3=inverseTransformDirection(geometryNormal,viewMatrix);
          float up=.5+.5*out3.y,open=vLeaf.a;
          vec3 above=hemisphereLights[0].skyColor*mix(vec3(.13,.19,.05),vec3(1.),open);
          vec3 below=hemisphereLights[0].groundColor*mix(vec3(.20,.27,.09),vec3(.62),open);
          irradiance=mix(below,above,up);
          reflectedLight.indirectDiffuse+=mix(above,below,up)*passed*.75;
        #endif
        #if NUM_DIR_LIGHTS == 1
          // One sun. Its light is already shadowed here and shines through the back.
          reflectedLight.directDiffuse+=max(0.,-dot(geometryNormal,directLight.direction))*directLight.color*passed;
        #endif
      }`)
  }
  m.customProgramCacheKey=()=>['leaf',!!maps,calm,glow,offset].join()
  return {m,uniforms}
}

// --- Many leaves --------------------------------------------------------------------

const sizes={leafAt:4,leafAlong:4,leafAcross:4,leafTone:4,leafRank:1}
function repeated(shape,leaves,bounds){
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
// Takes over the leaves of the design layer. The mesh keeps the simple leaves as shadow.
export function climber(layer,mesh,species){
  const simple=mesh.geometry,kind=kinds[species]
  const items=simple.userData.items.filter(o=>o.frame)
  const leaves=items.map(({frame:f,rank,onset,color})=>({...frame(f),rank,onset,tone:color.toArray(),
    seed:kind.seed(rank),area:kind.area*f.size**2}))
  simple.computeBoundingSphere()
  const g=repeated(leafShapes[kind.shape](),leaves,simple.boundingSphere.clone())
  g.boundingSphere.radius+=.2
  const {m,uniforms}=foliage({...kind,maps:kind.maps&&leafMaps(kind.maps)})
  mesh.userData.shadow=simple
  mesh.geometry=g
  mesh.material=m
  const woods=layer.root.children.filter(o=>o.userData.vine&&o.userData.species===species&&o!==mesh)
  const inside=woods.map(o=>plain(o,uniforms))
  const cast=swayingShadow()
  for(const o of [mesh,...woods])o.userData.shadowMaterial=cast
  const attributes=Object.keys(sizes).map(name=>g.attributes[name]),full=attributes.map(a=>a.array.slice())
  let young=false
  // Follow what the design layer shows: the drawn share and the age of the plant.
  return (date,growth,reach)=>{
    const tint=seasonalTint(date),{shown=0}=simple.userData
    uniforms.fresh.value=tint.fresh
    uniforms.gold.value=tint.gold
    let n=0
    if(Number.isFinite(reach)){
      items.forEach(({rank,onset},i)=>{
        if(rank>=shown||onset>reach)return
        attributes.forEach((a,k)=>{for(let j=0;j<a.itemSize;j++)a.array[n*a.itemSize+j]=full[k][i*a.itemSize+j]})
        n++
      })
      young=true
      for(const a of attributes)a.needsUpdate=true
    }else{
      if(young){
        attributes.forEach((a,k)=>{a.array.set(full[k]);a.needsUpdate=true})
        young=false
      }
      while(n<items.length&&items[n].rank<shown)n++
    }
    g.instanceCount=n
    uniforms.amount.value=n/items.length
    const spring=date.slice(5)<'07-01'?.14*(1-growth):0
    uniforms.unfold.value.set(shown,spring,Number.isFinite(reach)?reach:1e6)
    uniforms.thick.value=girth(reach,species)
    for(const paint of inside)paint(tint)
  }
}

// The straight pieces of wood from design-layer.mjs as one smooth cane through the same
// points. `ring` holds the way from the heart to the bark, and when the piece grows.
function bent(simple){
  const {centre,radial,items}=simple.userData,at=(a,i)=>new T.Vector3().fromArray(a,3*i)
  const position=[],ring=[],normal=[],index=[],sides=6,cut=3
  for(let i=0;i<items.length;){
    const points=[at(centre,12*i)],radius=[],onset=[]
    do{
      points.push(at(centre,12*i+6))
      radius.push(at(radial,12*i).length())
      onset.push(items[i++].onset)
    }while(i<items.length&&at(centre,12*i).distanceTo(points.at(-1))<1e-5)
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
      }
    }
  }
  const g=new T.BufferGeometry().setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  g.setAttribute('ring',new T.Float32BufferAttribute(ring,4))
  return g
}

// Wood, grapes and flowers. They stand in the shade of the same leaves. This year's canes
// start green and turn brown towards winter.
function plain(o,{amount,unfold,thick}){
  const annual=!!o.userData.annual,wood=!o.geometry.attributes.color
  if(wood){
    o.userData.shadow=o.geometry
    o.geometry=bent(o.geometry)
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

export function ivy(root){
  const found=readIvy(root),group=new T.Group()
  if(!found)return {group,materials:[],near(){}}
  const {leaves,chains,hidden}=found
  // The light copy for the shadows keeps the original shapes.
  for(const o of hidden)o.visible=false
  const box=new T.Box3()
  for(const {at} of leaves)box.expandByPoint(new T.Vector3(...at))
  const {m}=foliage({maps:leafMaps(shapes.ivy),roughness:.42,name:'Blad',calm:.55,glow:.55,offset:.025})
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
    mesh.receiveShadow=true
    group.add(mesh)
  }
  // Twigs bend from point to point and taper towards the tip.
  const position=[],index=[],sides=5
  for(const chain of chains){
    if(chain.length<3)continue
    const curve=new T.CatmullRomCurve3(chain,false,'centripetal'),n=chain.length*3
    const frames=curve.computeFrenetFrames(n,false),first=position.length/3
    for(let i=0;i<=n;i++){
      const c=curve.getPointAt(i/n),r=.0062*(1-.72*i/n)
      for(let k=0;k<sides;k++){
        const a=2*Math.PI*k/sides
        position.push(...c.clone().addScaledVector(frames.normals[i],r*Math.cos(a)).addScaledVector(frames.binormals[i],r*Math.sin(a)).toArray())
        if(i===n)continue
        const p=first+i*sides+k,q=first+i*sides+(k+1)%sides
        index.push(p,q,p+sides,q,q+sides,p+sides)
      }
    }
  }
  const twigs=new T.BufferGeometry()
  twigs.setAttribute('position',new T.Float32BufferAttribute(position,3))
  twigs.setIndex(index)
  twigs.computeVertexNormals()
  const wood=new T.Mesh(twigs,new T.MeshStandardMaterial({color:0x4b3a29,roughness:.92}))
  wood.receiveShadow=true
  group.add(wood)
  const eye=new T.Vector3(),parts=group.children.filter(o=>o!==wood)
  return {group,materials:[m],near(x,y,z){
    eye.set(x,y,z)
    for(const {geometry:g} of parts)g.setIndex(g.boundingSphere.distanceToPoint(eye)>3.2?shape.userData.far:shape.index)
  }}
}
