import * as T from 'three'
import {floors,looks,renderedWalls,screenPlan} from '../style-plan.mjs'
import {board,kit,seeded} from './cloth.mjs'
import {clay,patch} from './paving.mjs'

// Draws the choices of style-plan.mjs over the design layer. Everything is made while
// loading, so the soft light of bake.mjs knows it, and a choice only shows and hides.

// A thin slab whose picture starts at its own corner, so tiles are not cut.
function slab([x,x1,z,z1]){
  const y=.03,y1=.05,g=new T.BoxGeometry(x1-x,y1-y,z1-z).translate((x+x1)/2,(y+y1)/2,(z+z1)/2)
  const {position:p,normal:n,uv}=g.attributes
  for(let i=0;i<p.count;i++){
    const drop=y1-p.getY(i)
    uv.setXY(i,(p.getX(i)-x+Math.abs(n.getX(i))*drop)/patch,(p.getZ(i)-z+Math.abs(n.getZ(i))*drop)/patch)
  }
  return g
}
// Render, in even steps: bake.mjs splits longer edges, which can leave hairline cracks.
function render(x,x1,y,y1,z,z1){
  const steps=[x1-x,y1-y,z1-z].map(size=>Math.ceil(size/.34))
  const g=new T.BoxGeometry(x1-x,y1-y,z1-z,...steps).translate((x+x1)/2,(y+y1)/2,(z+z1)/2),{position:p,normal:n,uv}=g.attributes
  for(let i=0;i<p.count;i++)uv.setXY(i,(Math.abs(n.getX(i))>.5?p.getZ(i):p.getX(i))/1.15,(Math.abs(n.getY(i))>.5?p.getZ(i):p.getY(i))/1.15)
  return g
}
function planks({add},random){
  return (x,x1,y,y1,z,z1)=>{
    const [sides,ends]=board(x1-x,y1-y,z1-z,{ease:.0025,offset:[random(),random()]}),at=[(x+x1)/2,(y+y1)/2,(z+z1)/2]
    add('Plank'+Math.floor(random(0,2.999)),sides.translate(...at))
    add('Kops',ends.translate(...at))
  }
}
function deck({x,z,width,depth}){
  const parts=kit(),plank=planks(parts,seeded(411)),n=21,step=depth/n
  parts.add('Onder',new T.BoxGeometry(width-.01,.004,depth-.01).translate(x+width/2,.032,z+depth/2))
  for(let i=0;i<n;i++){
    // Two lengths per row, with the seams in turn.
    const seam=x+width*(i%2?.6:.4),a=z+i*step+.003,b=z+(i+1)*step-.003
    plank(x,seam-.0015,.034,.05,a,b)
    plank(seam+.0015,x+width,.034,.05,a,b)
    for(const u of [x+.05,seam-.03,seam+.03,x+width-.05])for(const v of [a+.028,b-.028])
      parts.add('Schroef',new T.CircleGeometry(.0042,8).rotateX(-Math.PI/2).translate(u,.0508,v))
  }
  return parts.finish()
}
function lowWall({x0,x1,z0,z1,height}){
  const parts=kit(),plank=planks(parts,seeded(412)),cap=.045
  parts.add('Stuc',render(x0,x1,.045,height+.05-cap,z0,z1))
  plank(x0-.02,x1+.02,height+.05-cap,height+.05,z0-.02,z1+.02)
  return parts.finish()
}
// The same laths as the screen around the compost, a little closer together.
function lattice({x0,x1,z0,z1,height}){
  const parts=kit(),plank=planks(parts,seeded(413)),w=.07,x=(x0+x1)/2,top=height+.05
  for(const z of [z0+w/2,(z0+z1)/2,z1-w/2])plank(x-w/2,x+w/2,.05,top,z-w/2,z+w/2)
  for(let y=.09;y<top-.06;y+=.067)plank(x+w/2,x+w/2+.018,y,y+.045,z0,z1)
  plank(x-w/2-.01,x+w/2+.028,top,top+.028,z0-.01,z1+.01)
  return parts.finish()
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
    Kops:plain(0xcdb79a,.9,{map:cloth.kops}),Schroef:plain(0xaeb2b0,.4,{metalness:.7}),Onder:plain(0x2a221c,.95),
    Stuc:plain(0xf0ebe0,.95,{normalMap:korrel,normalScale:new T.Vector2(.5,-.5)}),
    ...Object.fromEntries(['terracotta','klinkers'].map(kind=>[kind,plain(0xffffff,.86,{...clay(kind),normalScale:new T.Vector2(.8,.8)})]))}
  // The heavy timber in the same warm wood as the laths, just a little deeper.
  const warm=wood([.96,.72,.47]),frames=layer.root.children.filter(o=>o.userData.finish==='Frame')
  const black=frames[0]?.material
  const made={walls:[],floor:{},path:{},screen:{}}
  function put(list,parts,shadow){
    for(const {material,geometry} of parts){
      const mesh=new T.Mesh(geometry,materials[material])
      mesh.receiveShadow=true
      mesh.castShadow=!!shadow&&material!=='Kops'
      group.add(mesh)
      list.push(mesh)
    }
    return list
  }
  if(s.valid){
    for(const [x,x1,z,z1,y,y1] of renderedWalls(s))put(made.walls,[{material:'Stuc',geometry:render(x,x1,y,y1,z,z1)}])
    const area=[s.x,s.x+s.width,s.z,s.z+s.depth],steps=s.steps.map(t=>t.slice(1,5))
    for(const kind of ['terracotta','klinkers']){
      made.floor[kind]=put([],[{material:kind,geometry:slab(area)}])
      made.path[kind]=put([],steps.map(t=>({material:kind,geometry:slab(t)})))
    }
    made.floor.vlonder=put([],deck(s))
  }
  for(const [kind,build] of [['muur',lowWall],['latten',lattice]]){
    const place=screenPlan(L,plan,sets,kind)
    if(place.valid)made.screen[kind]=put([],build(place),true)
  }
  const stones=layer.root.children.filter(o=>o.userData.design==='shelter'&&o.userData.stone)
  // The boards of both walls and their sawn ends. The shell behind them keeps casting the shadow.
  const boards=layer.root.children.filter(({userData:u})=>u.design==='shelter'&&!u.roof&&(/^Eik/.test(u.finish)||u.fitting))
  // Call this after layer.display, which shows the tiles and boards again.
  function show({look,floor,screen},pergola,shelter){
    const {timber,wall}=looks[look],ground=floors[floor],visible=new Set()
    const on=list=>{for(const o of list??[])visible.add(o)}
    if(shelter){
      if(wall==='stuc'){
        on(made.walls)
        for(const o of boards)o.visible=false
      }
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
