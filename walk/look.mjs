import * as T from 'three'
import {looks,olivePlan} from '../style-plan.mjs'
import {V,kit,seeded} from './cloth.mjs'
import {outline} from './step.mjs'
import {flags,patches} from './paving.mjs'

// Draws the choices of style-plan.mjs over the design layer. Everything is made while
// loading, so the soft light of bake.mjs knows it, and a choice only shows and hides.

function boulder([x,x1,z,z1],patch,index){
  const shape=new T.Shape(outline([x,x1,z,z1],index)),seed=431+index
  const bevel=.004
  const g=new T.ExtrudeGeometry(shape,{depth:.02-bevel,bevelThickness:bevel,bevelSize:bevel,bevelOffset:-bevel,bevelSegments:2,curveSegments:1})
    .rotateX(-Math.PI/2).translate((x+x1)/2,.03,(z+z1)/2),{position:p,uv}=g.attributes
  for(let i=0;i<p.count;i++)uv.setXY(i,(p.getX(i)+seed*.37)/patch,(p.getZ(i)+p.getY(i))/patch)
  return g
}
// A thin slab whose picture starts at its own corner, so tiles are not cut.
function slab([x,x1,z,z1],patch){
  const y=.03,y1=.05,g=new T.BoxGeometry(x1-x,y1-y,z1-z).translate((x+x1)/2,(y+y1)/2,(z+z1)/2)
  const {position:p,normal:n,uv}=g.attributes
  for(let i=0;i<p.count;i++){
    const drop=y1-p.getY(i)
    uv.setXY(i,(p.getX(i)-x+Math.abs(n.getX(i))*drop)/patch,(p.getZ(i)-z+Math.abs(n.getZ(i))*drop)/patch)
  }
  return g
}
// Many small leaves as one mesh. A leaf is two triangles, darker inside the plant, and
// all of them are lit as one round shape instead of as loose flakes.
function leafage(centre,radius){
  const position=[],normal=[],color=[],index=[],n=new T.Vector3(),c=new T.Color()
  function leaf(at,along,across,tone,light=1){
    const first=position.length/3
    for(const [u,v] of [[0,0],[.45,1],[1,0],[.45,-1]]){
      const p=at.clone().addScaledVector(along,u).addScaledVector(across,v)
      n.copy(p).sub(centre)
      const deep=Math.min(1,n.length()/radius)
      n.normalize().add(V(0,.55,0)).normalize()
      c.set(tone).multiplyScalar((.42+.62*deep)*light)
      position.push(...p.toArray());normal.push(...n.toArray());color.push(c.r,c.g,c.b)
    }
    index.push(first,first+1,first+2,first,first+2,first+3)
  }
  function geometry(){
    const g=new T.BufferGeometry().setIndex(index)
    for(const [name,array] of [['position',position],['normal',normal],['color',color]])g.setAttribute(name,new T.Float32BufferAttribute(array,3))
    return g
  }
  return {leaf,geometry}
}
const pick=(random,list)=>list[Math.floor(random(0,list.length-.001))]
function sprig(random,spread){
  const a=random(0,2*Math.PI),t=spread*Math.sqrt(random(0,1))
  return V(Math.sin(t)*Math.cos(a),Math.cos(t),Math.sin(t)*Math.sin(a))
}
const potHeight=.46
function olive(x,z,seed,{tube}){
  const random=seeded(seed),foot=V(x,.05+potHeight-.06,z),fork=V(x+.015,1.02,z-.02),centre=V(x,1.42,z)
  tube('Stam',[foot,V(x+.02,.68,z+.015),V(x-.012,.86,z),fork],.021,{steps:14,sides:9})
  const green=leafage(centre,.42)
  for(let i=0;i<58;i++){
    const d=sprig(random,2.1),long=random(.26,.44)
    // Branches start at the fork and end on a loose ball.
    const end=centre.clone().add(V(d.x*long*.92,d.y*long,d.z*long*.92)),mid=fork.clone().lerp(end,.5).add(V(0,.05,0))
    const curve=new T.CatmullRomCurve3([fork,mid,end])
    if(i<16)tube('Stam',[fork,mid,end],.0055,{steps:8,sides:5})
    for(let k=0;k<40;k++){
      const t=.34+.66*k/39,at=curve.getPoint(t),axis=curve.getTangent(t),turn=V(random(-1,1),random(-1,1),random(-1,1)).cross(axis).normalize()
      at.addScaledVector(turn,random(0,.05))
      const along=axis.multiplyScalar(.6).add(turn).normalize()
      green.leaf(at,along.clone().multiplyScalar(random(.045,.068)),along.cross(V(random(-1,1),1,random(-1,1))).normalize().multiplyScalar(.0078),
        pick(random,['#5f7050','#6d7e5b','#566848','#8f9c82','#7a8968']))
    }
  }
  return green.geometry()
}
function pottedOlive({x,z,radius:r}){
  const parts=kit(),h=potHeight
  const outline=[[0,0],[.70,0],[.74,.02],[.96,h-.055],[1,h-.05],[1,h-.006],[.985,h],[.90,h],[.885,h-.008],[.87,h-.05]].map(([u,y])=>new T.Vector2(u*r,y))
  parts.add('Pot',new T.LatheGeometry(outline,44).translate(x,.05,z))
  parts.add('Onder',new T.CircleGeometry(r*.88,28).rotateX(-Math.PI/2).translate(x,.05+h-.045,z))
  const geometry=olive(x,z,424,parts)
  return [...parts.finish(),{material:'Loof',geometry}]
}

// The ends of a heavy beam share a draw call with the long faces, also
// when switched to black stain. The cuts show rings instead of lengthwise grain.
function endGrain(material,kops,black){
  material.vertexColors=true
  material.onBeforeCompile=shader=>{
    shader.uniforms.endMap={value:kops}
    shader.vertexShader=shader.vertexShader.replace('#include <common>',
      '#include <common>\nattribute float sawn; varying float vSawn;')
      .replace('#include <begin_vertex>','#include <begin_vertex>\nvSawn=sawn;')
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>',
      '#include <common>\nuniform sampler2D endMap; varying float vSawn;')
      .replace('#include <normal_fragment_maps>',`if(vSawn<.5){
        #include <normal_fragment_maps>
      }`)
      .replace('#include <map_fragment>',`if(vSawn>.5){
        vec3 rings=texture2D(endMap,vMapUv).rgb;
        diffuseColor.rgb*=${black?'vec3(rings.r)':'rings'};
      }else{
        #include <map_fragment>
      }`)
  }
  material.customProgramCacheKey=()=>black?'stained-frame':'warm-frame'
}

export function finishes(L,plan,sets,layer,textures,cloth){
  const group=new T.Group(),{douglas,nerf,mat,korrel}=textures,{shelter:s}=plan
  const plain=(color,roughness,more)=>new T.MeshStandardMaterial({color,roughness,...more})
  const wood=rgb=>{
    const m=plain(0xffffff,.92,{map:douglas,normalMap:nerf,roughnessMap:mat,normalScale:new T.Vector2(.6,-.6)})
    m.color.setRGB(...rgb)
    return m
  }
  const materials={Plank0:wood([.80,.68,.54]),Plank1:wood([.90,.77,.61]),Plank2:wood([.98,.85,.68]),
    Kops:plain(0xcdb79a,.9,{map:cloth.kops}),Onder:plain(0x2a221c,.95),
    Pot:plain(0xddd5c6,.9,{normalMap:korrel,normalScale:new T.Vector2(.4,-.4)}),Stam:plain(0x7b7162,.95),
    Loof:plain(0xffffff,.8,{vertexColors:true,side:T.DoubleSide}),
    ...Object.fromEntries(Object.keys(patches).map(kind=>[kind,plain(0xffffff,.8,{...flags(kind),normalScale:new T.Vector2(.6,.6)})]))}
  // The heavy timber in the same warm wood as the laths, just a little deeper.
  const warm=wood([.96,.72,.47]),frames=layer.root.children.filter(o=>o.userData.finish==='Frame')
  const black=frames[0]?.material
  endGrain(warm,cloth.kops,false)
  if(black)endGrain(black,cloth.kops,true)
  const made={floor:{},path:{},tree:[]}
  function put(list,parts,shadow){
    for(const {material,geometry} of parts){
      const mesh=new T.Mesh(geometry,materials[material])
      mesh.receiveShadow=true
      mesh.castShadow=!!shadow&&material!=='Kops'
      // Leaves get no light of their own from bake.mjs, they are shaded by their colour.
      mesh.userData.leafy=material==='Loof'
      group.add(mesh)
      list.push(mesh)
    }
    return list
  }
  if(s.valid){
    const area=[s.x,s.x+s.width,s.z,s.z+s.depth],steps=s.steps.map(t=>t.slice(1,5))
    for(const kind of ['natuursteen','travertijn']){
      made.floor[kind]=put([],[{material:kind,geometry:slab(area,patches[kind])}])
      // Each stepping stone is one piece. For travertine that is a part of the picture
      // without joints.
      made.path[kind]=put([],steps.map((t,i)=>kind==='travertijn'?
        {material:kind,geometry:slab(t,patches[kind])}:{material:'stapsteen',geometry:boulder(t,patches.stapsteen,i)}))
    }
  }
  const tree=olivePlan(L,plan,sets)
  if(tree.valid)put(made.tree,pottedOlive(tree),true)
  const stones=layer.root.children.filter(o=>o.userData.design==='shelter'&&o.userData.stone)
  // Call this after layer.display, which shows the tiles of the editor.
  function show({look,floor},pergola,shelter){
    const {timber}=looks[look],visible=new Set([...pergola?made.tree:[],...shelter?[...made.floor[floor],...made.path[floor]]:[]])
    for(const o of group.children)o.visible=visible.has(o)
    for(const o of stones)o.visible=false
    // Large meshes are drawn in blocks, see split.mjs.
    for(const frame of frames)frame.traverse(o=>{if(o.isMesh)o.material=timber==='warm'?warm:black})
  }
  return {group,show,materials:[warm,black,...Object.values(materials)].filter(Boolean)}
}
