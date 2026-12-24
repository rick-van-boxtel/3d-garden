import * as T from 'three'
import {floors,looks,screenPlan} from '../style-plan.mjs'
import {V,board,kit,seeded} from './cloth.mjs'
import {flags,patches} from './paving.mjs'

// Draws the choices of style-plan.mjs over the design layer. Everything is made while
// loading, so the soft light of bake.mjs knows it, and a choice only shows and hides.

// A thin slab whose picture starts at its own corner, or `from` there, so tiles are not cut.
function slab([x,x1,z,z1],patch,[u,v]=[0,0]){
  const y=.03,y1=.05,g=new T.BoxGeometry(x1-x,y1-y,z1-z).translate((x+x1)/2,(y+y1)/2,(z+z1)/2)
  const {position:p,normal:n,uv}=g.attributes
  for(let i=0;i<p.count;i++){
    const drop=y1-p.getY(i)
    uv.setXY(i,(u+p.getX(i)-x+Math.abs(n.getX(i))*drop)/patch,(v+p.getZ(i)-z+Math.abs(n.getZ(i))*drop)/patch)
  }
  return g
}
function planks({add},random){
  return (x,x1,y,y1,z,z1)=>{
    const [sides,ends]=board(x1-x,y1-y,z1-z,{ease:.0025,offset:[random(),random()]}),at=[(x+x1)/2,(y+y1)/2,(z+z1)/2]
    add('Plank'+Math.floor(random(0,2.999)),sides.translate(...at))
    add('Kops',ends.translate(...at))
  }
}
// The same laths as the screen around the compost, a little closer together.
function lattice({x0,x1,z0,z1,height}){
  const parts=kit(),plank=planks(parts,seeded(413)),w=.07,x=(x0+x1)/2,top=height+.05
  for(const z of [z0+w/2,(z0+z1)/2,z1-w/2])plank(x-w/2,x+w/2,.05,top,z-w/2,z+w/2)
  for(let y=.09;y<top-.06;y+=.067)plank(x+w/2,x+w/2+.018,y,y+.045,z0,z1)
  plank(x-w/2-.01,x+w/2+.028,top,top+.028,z0-.01,z1+.01)
  return parts.finish()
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
function lavender(x,z,seed){
  const random=seeded(seed),base=V(x,.05+potHeight-.04,z),centre=base.clone().add(V(0,.14,0))
  const green=leafage(centre,.36),bloom=leafage(centre,.4)
  for(let i=0;i<620;i++){
    const d=sprig(random,1.25),long=random(.26,.40)*(.72+.38*d.y),from=base.clone().add(V(d.x*.16+random(-.05,.05),0,d.z*.16+random(-.05,.05)))
    const side=V(d.y,-d.x,d.z).cross(d).normalize()
    for(let k=1;k<=9;k++){
      const turn=side.clone().applyAxisAngle(d,k*2.4),at=from.clone().addScaledVector(d,long*k/9)
      const along=d.clone().multiplyScalar(.7).add(turn).normalize()
      green.leaf(at,along.clone().multiplyScalar(random(.036,.054)),d.clone().cross(turn).normalize().multiplyScalar(.0046),pick(random,['#7f9276','#8b9c80','#70856a','#98a68b']))
    }
    if(i%3)continue
    // A bare stalk with a spike of flowers on top.
    const top=from.clone().addScaledVector(d,long),up=d.clone().add(V(0,.7,0)).normalize(),stalk=random(.14,.22)
    bloom.leaf(top,up.clone().multiplyScalar(stalk),side.clone().multiplyScalar(.0014),'#8a9a72')
    for(let k=0;k<14;k++){
      const turn=side.clone().applyAxisAngle(up,k*2.4),at=top.clone().addScaledVector(up,stalk*(.72+.034*k))
      bloom.leaf(at,turn.clone().add(up).multiplyScalar(.0085),up.clone().cross(turn).multiplyScalar(.0045),pick(random,['#7a63a8','#8a74b8','#6a5597','#9a86c4']),1.1)
    }
  }
  return {green:green.geometry(),bloom:bloom.geometry()}
}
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
// Lavender, an olive tree and lavender again, in light pots.
function pots({x0,x1,z0,z1}){
  const parts=kit(),x=(x0+x1)/2,r=(x1-x0)/2,places=[0,.5,1].map(t=>z0+r+t*(z1-z0-2*r))
  const h=potHeight,outline=[[0,0],[.70,0],[.74,.02],[.96,h-.055],[1,h-.05],[1,h-.006],[.985,h],[.90,h],[.885,h-.008],[.87,h-.05]].map(([u,y])=>new T.Vector2(u*r,y))
  for(const z of places){
    parts.add('Pot',new T.LatheGeometry(outline,44).translate(x,.05,z))
    parts.add('Onder',new T.CircleGeometry(r*.88,28).rotateX(-Math.PI/2).translate(x,.05+h-.045,z))
  }
  const [one,two]=[places[0],places[2]].map((z,i)=>lavender(x,z,421+i)),tree=olive(x,places[1],424,parts)
  return [...parts.finish(),...[one.green,two.green,tree].map(geometry=>({material:'Loof',geometry})),
    ...[one.bloom,two.bloom].map(geometry=>({material:'Loof',geometry,bloom:true}))]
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
  const made={floor:{},path:{},screen:{}}
  function put(list,parts,shadow){
    for(const {material,geometry,bloom} of parts){
      const mesh=new T.Mesh(geometry,materials[material])
      mesh.receiveShadow=true
      mesh.castShadow=!!shadow&&material!=='Kops'
      // Leaves get no light of their own from bake.mjs, they are shaded by their colour.
      mesh.userData={leafy:material==='Loof',bloom}
      group.add(mesh)
      list.push(mesh)
    }
    return list
  }
  if(s.valid){
    const area=[s.x,s.x+s.width,s.z,s.z+s.depth],steps=s.steps.map(t=>t.slice(1,5))
    for(const kind of Object.keys(patches)){
      const {size,plain:from}=patches[kind]
      made.floor[kind]=put([],[{material:kind,geometry:slab(area,size)}])
      // Each stepping stone is one piece, cut from a part of the picture without joints.
      if(from)made.path[kind]=put([],steps.map((t,i)=>({material:kind,geometry:slab(t,size,from[i%from.length])})))
    }
  }
  for(const [kind,build] of [['potten',pots],['latten',lattice]]){
    const place=screenPlan(L,plan,sets,kind)
    if(place.valid)made.screen[kind]=put([],build(place),true)
  }
  const stones=layer.root.children.filter(o=>o.userData.design==='shelter'&&o.userData.stone)
  // Call this after layer.display, which shows the tiles again.
  function show({look,floor,screen},pergola,shelter,date){
    const {timber}=looks[look],ground=floors[floor],visible=new Set(),day=date.slice(5)
    const on=list=>{for(const o of list??[])if(!o.userData.bloom||day>='06-10'&&day<='08-25')visible.add(o)}
    if(shelter){
      on(made.floor[ground.floor])
      on(made.path[ground.path])
      if(pergola)on(made.screen[screen])
    }
    for(const o of group.children)o.visible=visible.has(o)
    if(ground.floor)for(const o of stones)o.visible=false
    // Large meshes are drawn in blocks, see split.mjs.
    for(const frame of frames)frame.traverse(o=>{if(o.isMesh)o.material=timber==='warm'?warm:black})
  }
  return {group,show,materials:[warm,black,...Object.values(materials)].filter(Boolean)}
}
