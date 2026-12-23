import * as T from 'three'
import data from './surroundings.json' with {type:'json'}

// The houses, garages and sheds you see around the garden. They follow the same
// surroundings.json as the shadows and renders. Fronts, rear windows and colours are simplified.
const colors={kader:0xe9e4d8,glas:0x46586a,staal:0x2c3338,hout:0x9c7750,dak:0x6d6b66,beton:0xb9b8b1}
const tint=Object.fromEntries(Object.entries(colors).map(([k,c])=>[k,new T.Color(c)]))
const ground={lawn:[0xe6ebe1,0x8b9a62],path:[0xd6dad1,0xb3b0a8]}

function brickMap(){
  if(typeof document==='undefined')return null
  // Four stretchers by sixteen courses. The tile covers 0,88 by 0,99 m.
  const c=document.createElement('canvas'),g=c.getContext('2d')
  c.width=c.height=256
  g.fillStyle='#b7aca0'
  g.fillRect(0,0,256,256)
  const shades=['#b05a41','#a5503a','#9c4a35','#b8644a','#934431']
  for(let j=0;j<16;j++)for(let i=-1;i<4;i++){
    g.fillStyle=shades[(i*7+j*11+((i*j)&3)+7)%5]
    g.fillRect(i*64+(j%2)*32+1.5,j*16+1.5,61,13)
    if(i<0&&j%2){
      g.fillRect(3*64+32+1.5,j*16+1.5,61,13)
    }
  }
  return repeating(c)
}
// Six courses of concrete tiles with their side laps, 1,8 by 2,1 m.
function tileMap(){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas'),g=c.getContext('2d')
  c.width=c.height=192
  g.fillStyle='#3a3d41'
  g.fillRect(0,0,192,192)
  for(let i=0;i<6;i++){
    g.fillStyle='#2f3235'
    g.fillRect(i*32,0,5,192)
    g.fillStyle='#212326'
    g.fillRect(0,i*32,192,5)
  }
  return repeating(c)
}
function repeating(c){
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=4
  return map
}

// Collects flat faces in one brick surface and one painted surface per building.
class Building{
  constructor(){
    this.brick=[]
    this.tiles=[]
    this.paint=[]
    this.boxes=[]
  }
  face(points,color){
    const [a,b,c]=points
    const n=new T.Vector3().crossVectors(new T.Vector3(...b).sub(new T.Vector3(...a)),new T.Vector3(...c).sub(new T.Vector3(...a))).normalize()
    for(let i=1;i<points.length-1;i++)for(const p of [a,points[i],points[i+1]]){
      if(color==='pan')this.tiles.push({p,n,uv:[(Math.abs(n.z)>.1?p[0]:p[2])/1.8,p[1]/1.3]})
      else if(color)this.paint.push({p,n,color:tint[color]})
      else this.brick.push({p,n,uv:[(Math.abs(n.x)>.7?p[2]:p[0])/.88,p[1]/.99]})
    }
  }
  box(x1,x2,z1,z2,y1,y2,color){
    const v=(x,y,z)=>[x?x2:x1,y?y2:y1,z?z2:z1]
    this.face([v(0,0,1),v(1,0,1),v(1,1,1),v(0,1,1)],color)
    this.face([v(1,0,0),v(0,0,0),v(0,1,0),v(1,1,0)],color)
    this.face([v(1,0,1),v(1,0,0),v(1,1,0),v(1,1,1)],color)
    this.face([v(0,0,0),v(0,0,1),v(0,1,1),v(0,1,0)],color)
    this.face([v(0,1,1),v(1,1,1),v(1,1,0),v(0,1,0)],color)
    this.face([v(0,0,0),v(1,0,0),v(1,0,1),v(0,0,1)],color)
  }
  solid(x1,x2,z1,z2,h){
    this.boxes.push(new T.Box3(new T.Vector3(x1,0,z1),new T.Vector3(x2,h,z2)))
  }
  extension(x1,x2,z1,z2,h,wall){
    this.solid(x1,x2,z1,z2,h)
    this.box(x1,x2,z1,z2,-.06,h-.1,wall)
    this.box(x1-.03,x2+.03,z1-.03,z2+.03,h-.1,h,wall?'staal':'kader')
    this.box(x1+.15,x2-.15,z1+.15,z2-.15,h,h+.005,'dak')
  }
  // Rear windows face the garden: side is -1 behind the garden and 1 next to it.
  window(x1,x2,y1,y2,z,side){
    const a=z+.02*side,b=z+.05*side,c=z+.06*side
    this.box(x1-.07,x2+.07,Math.min(a,b),Math.max(a,b),y1-.07,y2+.07,'kader')
    this.box(x1,x2,Math.min(b,c),Math.max(b,c),y1,y2,'glas')
  }
  house([x1,x2,z1,z2],[a1,a2,c1,c2],eave,ridge,alongX){
    this.solid(x1,x2,z1,z2,eave)
    this.solid(...(alongX?[a1,a2,c1+(c2-c1)*.25,c2-(c2-c1)*.25]:[a1+(a2-a1)*.25,a2-(a2-a1)*.25,c1,c2]),(eave+ridge)/2)
    this.box(x1,x2,z1,z2,-.06,eave)
    const thick=.16,at=(p,q,y)=>alongX?[p,y,q]:[q,y,p]
    const [p1,p2,q1,q2]=alongX?[a1,a2,c1,c2]:[c1,c2,a1,a2]
    const [w1,w2]=alongX?[x1,x2]:[z1,z2],middle=(q1+q2)/2
    const put=(points,color,flip)=>this.face((flip!==alongX)?points:[...points].reverse(),color)
    // Walls run up to the underside of the tiles.
    put([at(w1,q1,eave),at(w1,q2,eave),at(w1,middle,ridge-thick)],'',false)
    put([at(w2,q1,eave),at(w2,q2,eave),at(w2,middle,ridge-thick)],'',true)
    for(const [q,flip] of [[q1,true],[q2,false]]){
      put([at(p1,q,eave),at(p2,q,eave),at(p2,middle,ridge),at(p1,middle,ridge)],'pan',flip)
      put([at(p1,q,eave-thick),at(p2,q,eave-thick),at(p2,middle,ridge-thick),at(p1,middle,ridge-thick)],'kader',!flip)
      put([at(p1,q,eave-thick),at(p2,q,eave-thick),at(p2,q,eave),at(p1,q,eave)],'kader',flip)
      put([at(p1,q,eave-thick),at(p1,q,eave),at(p1,middle,ridge),at(p1,middle,ridge-thick)],'kader',flip)
      put([at(p2,q,eave-thick),at(p2,q,eave),at(p2,middle,ridge),at(p2,middle,ridge-thick)],'kader',!flip)
    }
  }
  mesh(brick,tiles){
    const group=new T.Group(),materials=[]
    for(const [list,source] of [[this.brick,brick],[this.tiles,tiles],[this.paint,new T.MeshStandardMaterial({vertexColors:true,roughness:.8})]]){
      if(!list.length)continue
      const g=new T.BufferGeometry(),set=(name,size,get)=>g.setAttribute(name,new T.Float32BufferAttribute(list.flatMap(get),size))
      set('position',3,v=>v.p)
      set('normal',3,v=>v.n.toArray())
      if(list!==this.paint)set('uv',2,v=>v.uv)
      else set('color',3,v=>v.color.toArray())
      const m=source.clone()
      materials.push(m)
      group.add(new T.Mesh(g,m))
    }
    group.userData={boxes:this.boxes,materials}
    return group
  }
}

export function neighborhood(b){
  const group=new T.Group(),{houses,extensions,gardenHouse,canopy,sheds,row,eave,ridge}=data
  const brick=new T.MeshStandardMaterial({map:brickMap(),color:0xc9b3aa,roughness:.95}),tiles=new T.MeshStandardMaterial({map:tileMap(),roughness:.75})
  const buildings=[],add=(make)=>{
    const part=new Building()
    make(part)
    const mesh=part.mesh(brick,tiles)
    buildings.push(mesh)
    group.add(mesh)
    return mesh
  }
  const upstairs=(part,x,z)=>{
    part.window(x-.74,x-.04,3.87,5.35,z,-1)
    part.window(x+.04,x+.74,3.87,5.35,z,-1)
  }
  for(const {walls,roof,ridge:axis} of houses)add(part=>{
    const [x1,x2,z1]=walls
    part.house(walls,roof,eave,ridge,axis==='x')
    if(axis==='z'){
      const x=(roof[0]+roof[1])/2
      for(const dx of [-1.35,1.35])upstairs(part,x+dx,z1)
      part.window(x-.30,x+.30,6.36,8.34,z1,-1)
    }else for(let i=0;i<Math.max(1,Math.round((x2-x1)/5.8));i++)for(const dx of [1.55,4.2])upstairs(part,x1+5.9*i+dx,z1)
  })
  for(const v of extensions)add(part=>part.extension(...v))
  for(const v of sheds)add(part=>part.extension(...v,'hout'))
  const behind=add(part=>part.extension(...gardenHouse,'staal')),front=gardenHouse[2]
  add(part=>{
    const [x1,x2,z1,z2,h]=canopy
    part.solid(x1,x2,z1,z2,h)
    part.box(x1,x2,z1,z2,h-.3,h,'kader')
    for(const x of [x1,x2-.14])for(const z of [z1,z2-.14])part.box(x,x+.14,z,z+.14,-.06,h-.3,'kader')
  })
  // The houses next door continue the roof and rear walls of our own.
  const rear=-b.extension
  add(part=>{
    const end=row.end,n=3,width=(end-b.W)/n
    part.house([b.W,end,rear-9.6,rear],[b.W+.12,end+.45,rear-10.05,rear+.45],b.gutter,b.ridge,true)
    for(let i=0;i<n;i++)for(const x of [.72,2.9,4.2])part.window(b.W+width*i+x,b.W+width*i+x+1.07,3.87,5.28,rear,1)
    let start=b.W+.03
    for(const [x,z] of row.extensions){
      part.extension(start,x,rear,z,b.H)
      start=x
    }
  })

  // A pale sheet below the studio views, grass and paving at eye level.
  const flat=([studio,outside])=>{
    const materials=[new T.MeshBasicMaterial({color:studio}),new T.MeshStandardMaterial({color:outside,roughness:1})]
    const m=new T.Mesh(new T.PlaneGeometry(1,1).rotateX(-Math.PI/2),materials[0])
    m.userData.materials=materials
    group.add(m)
    return m
  }
  const lawns=Array.from({length:4},()=>flat(ground.lawn)),paths=Array.from({length:2},()=>flat(ground.path))
  const lay=(m,x1,x2,z1,z2,y)=>{
    m.scale.set(x2-x1,1,z2-z1)
    m.position.set((x1+x2)/2,y,(z1+z2)/2)
  }
  const ray=new T.Ray(),hit=new T.Vector3(),dir=new T.Vector3()
  let plot=b
  return {
    group,
    fit(L){
      plot=L
      const [x1,x2,z1,z2]=[L.left-.05,L.X+.05,L.cut,L.D+.05]
      const r=95
      lay(lawns[0],-r,x1,-r,r,-.06)
      lay(lawns[1],x2,r,-r,r,-.06)
      lay(lawns[2],x1,x2,-r,z1,-.06)
      lay(lawns[3],x1,x2,z2,r,-.06)
      lay(paths[0],-1.9,x1,-20,34,-.05)
      lay(paths[1],x1,18.2,z2,Math.max(front,z2+1.2),-.05)
      behind.position.z=Math.max(0,L.D+.1-front)
    },
    // Buildings between the camera and the garden become see-through.
    look(camera){
      const ortho=camera.isOrthographicCamera
      for(const m of [...lawns,...paths])m.material=m.userData.materials[ortho?0:1]
      if(ortho)camera.getWorldDirection(dir).negate()
      for(const o of buildings){
        let blocked=0
        for(let i=0;i<5;i++)for(let j=0;j<5;j++){
          ray.origin.set(plot.left+(plot.X-plot.left)*(i+.5)/5,.1,plot.D*(j+.5)/5)
          const far=ortho?Infinity:ray.origin.distanceTo(camera.position)
          ray.direction.copy(ortho?dir:hit.copy(camera.position).sub(ray.origin).normalize())
          if(o.userData.boxes.some(v=>{
            const p=ray.intersectBox(v,hit)
            return p&&p.distanceTo(ray.origin)<far
          }))blocked++
        }
        const opacity=Math.max(.1,1-blocked/25*4)
        for(const m of o.userData.materials){
          if(m.transparent!==opacity<1){
            m.transparent=opacity<1
            m.depthWrite=!m.transparent
            m.needsUpdate=true
          }
          m.opacity=opacity
        }
      }
    }
  }
}
