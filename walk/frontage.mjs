import * as T from 'three'
import {recess} from './house-plan.mjs'
import {seeded,V} from './cloth.mjs'
import {bar,fittings,slab,soft,takeOut} from './shapes.mjs'

// What the photographs show around the frames: they stand back in the brickwork, on a dark
// strip, with pebbles in front of them up to the face of the wall. Sizes are estimates.

// The brickwork goes on past the last rainwater pipe, behind the fence of the neighbours.
// The measured width of the wall ends at that fence.
export const beyond=.33

// The frames of both doors move back, the lintels and all that hangs on the wall stay.
// Call after openHouse, which finds the leaf at its place in the model.
export function setBack(root,L,door){
  const spans=[[L.grey,L.greyEnd],[L.glass,L.end]]
  for(const o of root.children){
    if(!o.isMesh||!/^(Gevel_(Kader|Kit|Glas|Rand)|Garagedeur_)/.test(o.name))continue
    const p=o.geometry.attributes.position,garage=o.name.startsWith('Garagedeur')
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i)
      if(spans.some(([a,b])=>x>a-.013&&x<b+.013)&&(garage||z>-.14&&z<-.02&&y>.045&&y<L.doorTop+.001))p.setZ(i,z-recess)
    }
    o.geometry.boundingBox=o.geometry.boundingSphere=null
  }
  door.position.z-=recess
}

// What the frames of the living room look like up close: wide white posts, a sloping white
// rail with a metal bead below the fixed panes, and a set-back dark strip under all of it.
// Under the door that strip becomes a sill that sticks out, between a dark block below each
// post. Everything on the leaf turns with it. Call after setBack.
export const post=.090
export function threshold(root,L,door){
  for(const o of [...root.children])if(/^Gevel_(Beton|Staal)/.test(o.name)&&o.isMesh)
    takeOut(o,t=>t.every(([x,y,z])=>x>L.grey-.03&&x<L.end+.03&&y<.121&&z>-.25&&z<.05))
  // The white bottom rail of the model gives way to the dark strip, and its posts stop above it.
  for(const o of [...root.children]){
    if(!o.isMesh||!/^Gevel_Kader/.test(o.name))continue
    const inside=(x,z)=>x>L.glass-.01&&x<L.end+.01&&z>-.25&&z<-.05
    takeOut(o,t=>t.every(([x,y,z])=>inside(x,z)&&y<.1195))
    const p=o.geometry.attributes.position
    for(let i=0;i<p.count;i++)if(inside(p.getX(i),p.getZ(i))&&p.getY(i)<.1195)p.setY(i,.1195)
  }
  // F is the front of the frames. Outlines below are [distance to the front, height].
  const F=-.024-recess,at=list=>list.map(([z,y])=>[F+z,y])
  let white=null
  root.traverse(o=>{if(o.isMesh&&o.material.name==='Kader')white??=o.material})
  white??=new T.MeshStandardMaterial()
  white.color.setRGB(.845,.836,.79)
  const looks={Kader:white,Rand:[[.016,.018,.021],.6],Dorpel:[[.072,.079,.089],.48],Neut:[[.030,.033,.038],.5],Alu:[[.46,.48,.50],.38,.35],Groef:[[.22,.24,.26],.6],
    Chroom:[[.50,.52,.54],.28,.45],Zwart:[[.012,.013,.014],.5],Rubber:[[.010,.011,.012],.7],Rol:[[.82,.82,.80],.5],Sleuf:[[.50,.49,.45],.7]}
  const {add,rod,done}=fittings(root,'Pui',looks)
  const a=L.fixed,b=L.middle,mid=(L.glass+a)/2,gap=.008,head=L.doorTop-post
  add('Rand',slab(L.glass,L.end,0,.120,-.21,F-.003))
  const posts=[[L.glass,L.glass+post],[mid-post/2,mid+post/2],[a-gap-post,a-gap],[b+gap,b+gap+post],[L.end-post,L.end]]
  for(const [x,x1] of posts)add('Kader',soft(x,x1,.118,L.doorTop-.001,-.2,F+.002,.004))
  for(const [i,k] of [[0,1],[1,2],[3,4]]){
    const x=posts[i][1],x1=posts[k][0],g=.009
    add('Kader',bar(x-.002,x1+.002,at([[-.1,.118],[.007,.118],[.009,.121],[.009,.151],[.005,.156],[-.028,.171],[-.1,.171]])),
      soft(x-.002,x1+.002,head,L.doorTop-.001,-.2,F+.001,.004))
    add('Alu',bar(x,x1,at([[-.045,.171],[-.022,.171],[-.022,.175],[-.028,.200],[-.045,.200]])))
    // The black rubber around the glass.
    add('Rubber',slab(x,x1,.198,.210,F-.046,F-.029),slab(x,x1,head-g,head,F-.046,F-.024),slab(x,x+g,.2,head,F-.046,F-.024),slab(x1-g,x1,.2,head,F-.046,F-.024))
  }
  // The sill: ribs on the side of the room, a flat part that slopes outwards and a round nose.
  add('Dorpel',bar(a-gap,b+gap,at([[-.16,.03],[-.16,.118],[-.149,.118],[-.147,.108],[-.133,.108],[-.131,.118],[-.121,.118],[-.119,.108],[-.103,.108],[-.101,.118],[-.091,.118],
    [-.088,.1075],[-.010,.1025],[.004,.1005],[.011,.096],[.014,.088],[.014,.03]])))
  for(const z of [-.140,-.111])add('Groef',slab(a-gap,b+gap,.107,.1086,F+z-.005,F+z+.005))
  for(const [x,x1,s] of [[a-gap-post,a-gap,1],[b+gap,b+gap+post,-1]]){
    const inner=s>0?x1:x
    add('Neut',soft(x-.001,x1+.001,.0,.1185,-.24,F+.010,.004),slab(Math.min(inner,inner+s*(gap-.001)),Math.max(inner,inner+s*(gap-.001)),.09,.152,-.24,F+.004))
  }
  // The bolt that keeps the open door in place, on the rail of the pane next to it.
  const bolt=b+.262
  add('Zwart',bar(bolt-.036,bolt+.036,at([[-.01,.108],[.034,.108],[.040,.112],[.040,.148],[.010,.159],[-.01,.159]])))
  add('Alu',new T.CapsuleGeometry(.0135,.026,4,12).rotateZ(Math.PI/2).scale(1,1,.16).translate(bolt,.129,F+.040))
  rod('Chroom',V(bolt-.018,.129,F+.041),V(bolt-.018,.129,F+.0432),.004,10)
  rod('Zwart',V(bolt+.006,.129,F+.040),V(bolt+.006,.129,F+.056),.0125,20)
  add('Chroom',soft(bolt-.002,bolt+.014,.125,.133,F+.05,F+.086,.003))
  // The same sill below the garage door, with a block at the foot of both posts.
  const [g,h]=[L.grey+.053,L.greyEnd-.053]
  add('Dorpel',bar(g,h,at([[-.09,.0],[-.09,.119],[-.012,.119],[-.010,.113],[.014,.108],[.021,.102],[.022,.094],[.022,.0]])))
  for(const [x,x1] of [[L.grey,g],[h,L.greyEnd]])add('Neut',soft(x,x1,0,.136,-.2,F+.024,.005))
  done()

  // The leaf has wider stiles than in the model.
  const wide=L.middle-L.fixed,grow=.030
  door.traverse(o=>{
    if(!o.isMesh||!/_(Kader|Kit)/.test(o.name))return
    const p=o.geometry.attributes.position
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i)
      if(x<-wide+.085&&x>-wide+.055)p.setX(i,x+grow)
      else if(x>-.085&&x<-.055)p.setX(i,x-grow)
      if(y>L.doorTop-.145&&y<L.doorTop-.115)p.setY(i,y-grow)
    }
    o.geometry.boundingBox=o.geometry.boundingSphere=null
  })
  // Bottom rail of two boards, the lower one with a sloping top edge.
  const Z=-.036-recess,leaf=fittings(door,'Tuindeur',looks,[b,0,Z]),l=a+.064+grow,r=b-.064-grow
  const side=list=>list.map(([z,y])=>[Z+z,y])
  leaf.add('Kader',slab(a+.002,l,.111,.125,Z-.07,Z),slab(r,b-.002,.111,.125,Z-.07,Z),
    bar(l,r,side([[-.066,.111],[-.003,.111],[-.003,.197],[-.010,.206],[-.010,.212],[-.004,.214],[-.004,.322],[-.010,.330],[-.066,.330]])))
  leaf.add('Rubber',slab(l,r,.330,.341,Z-.036,Z-.014))
  // Two milled drain slots.
  for(const x of [l+.075,r-.075]){
    leaf.add('Sleuf',new T.CapsuleGeometry(.0085,.026,4,12).rotateZ(Math.PI/2).scale(1,1,.05).translate(x,.293,Z-.0038))
    leaf.add('Kader',new T.CapsuleGeometry(.0068,.026,4,12).rotateZ(Math.PI/2).scale(1,1,.05).translate(x,.2918,Z-.0034))
  }
  const clip=r-.130,y=.158
  leaf.add('Chroom',slab(clip-.020,clip+.020,y-.012,y+.027,Z-.003,Z+.001),bar(clip-.020,clip+.020,side([[0,y+.027],[.024,y+.006],[.024,y+.004],[0,y+.025]])))
  for(const s of [0,-1]){
    leaf.rod('Chroom',V(clip-.021,y+.002+s*.017,Z+.022),V(clip+.021,y+.002+s*.017,Z+.022),.0045,12)
    leaf.rod('Rol',V(clip-.010,y+.002+s*.017,Z+.022),V(clip+.010,y+.002+s*.017,Z+.022),.0080,14)
  }
  // Of the hinges only the knuckle shows, on the joint with the post.
  for(const h of [.315,2.10,2.31]){
    const m=Math.min(h,L.doorTop-.24+(h-2.31)),x=b+.002,z=Z+.013
    leaf.rod('Chroom',V(x,m-.045,z),V(x,m+.045,z),.0085,16)
    for(const s of [-1,1])leaf.rod('Zwart',V(x,m+s*.018-.001,z),V(x,m+s*.018+.001,z),.0088,16)
  }
  leaf.done()
  // Handle and plate are brushed steel, not black.
  door.traverse(o=>{
    if(!o.isMesh||o.material.name!=='Staal')return
    o.material=o.material.clone()
    o.material.name='Deurbeslag'
    o.material.color.setRGB(.45,.46,.47)
    o.material.metalness=.4
    o.material.roughness=.35
  })
}

// Stretch the parts of the wall behind the bricks along with it. Call after openHouse.
export function widen(root,L){
  for(const o of root.children){
    if(!o.isMesh||!/^Gevel_(Voeg|Dak|Kader|Metaal|Staal|Baksteen)/.test(o.name))continue
    const p=o.geometry.attributes.position
    for(let i=0;i<p.count;i++)if(p.getX(i)>L.W-.055&&(o.name!=='Gevel_Staal'||p.getY(i)>L.H-.2))p.setX(i,p.getX(i)+beyond)
  }
}

// The first row of tiles starts at the wall. It lay 8 cm away from it.
export function closeTerrace(root,L){
  const from=.08,to=.003
  for(const o of [...root.children]){
    if(!o.isMesh)continue
    if(/^Terras_(Licht|Beton|Kit\.?001)$/.test(o.name)){root.remove(o);continue}
    if(/^Terras_Metaal$/.test(o.name))takeOut(o,t=>t.every(([,,z])=>z<1))
    if(!/^Terras_(Keramiek\d|Voeg)$/.test(o.name))continue
    const p=o.geometry.attributes.position
    for(let i=0;i<p.count;i++)if(p.getZ(i)<L.tz1+.001)p.setZ(i,to+(p.getZ(i)-from)*(L.tz1-to)/(L.tz1-from))
  }
}

// White and cream pebbles between the frames and the tiles: a bed drawn as a picture with
// loose stones on top. Its own mesh, so the stored light does not have to know each stone.
export function pebbles(L){
  const random=seeded(4021),group=new T.Group(),spans=[[L.glass,L.end],[L.grey,L.greyEnd]],z0=-recess-.029,z1=.001
  const tones=['#f3f1ea','#ebe8de','#f6f4ee','#e3e0d4','#eeeae0','#dedbd0','#f0ebdc','#e6dfcc','#d2d0c8','#f4f1e8','#e9dccb','#eceadf','#d9dacb','#c9c7bf','#e3d0bb','#b9b6ae','#d3b190','#8f8d88','#55554f']
  const pick=()=>tones[Math.min(tones.length-1,Math.floor(tones.length*random()**1.35))]
  const canvas=document.createElement('canvas'),wide=1024,high=256,scale=wide/.44
  canvas.width=wide;canvas.height=high
  const c=canvas.getContext('2d')
  c.fillStyle='#4d483e'
  c.fillRect(0,0,wide,high)
  for(let i=0;i<1500;i++){
    const long=scale*(.005+.0060*random()),short=long*(.6+.35*random()),x=random()*wide,y=random()*high,a=random()*6.3,tone=pick()
    for(const dx of [-wide,0,wide])for(const dy of [-high,0,high]){
      if(x+dx<-40||x+dx>wide+40||y+dy<-40||y+dy>high+40)continue
      c.setTransform(Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),x+dx,y+dy)
      const g=c.createRadialGradient(0,0,short*.2,0,0,long*1.04)
      g.addColorStop(0,tone);g.addColorStop(.62,tone);g.addColorStop(1,'#5d574b')
      c.fillStyle=g
      c.beginPath()
      c.ellipse(0,0,long,short,0,0,7)
      c.fill()
    }
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=8
  const share=(g,n)=>{
    // Share of the open sky per phase, by eye: next to a wall, and below the pergola.
    const a=new Uint8Array(4*n),b=new Uint8Array(4*n)
    for(let i=0;i<n;i++){a.set([120,185,60,0],4*i);b.set([190,55,0,0],4*i)}
    g.setAttribute('bakeA',new T.BufferAttribute(a,4,true))
    g.setAttribute('bakeB',new T.BufferAttribute(b,4,true))
    return g
  }
  const add=(name,position,normal,index,extra,material)=>{
    const g=new T.BufferGeometry().setIndex(index)
    g.setAttribute('position',new T.Float32BufferAttribute(position,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
    for(const [key,a] of extra)g.setAttribute(key,a)
    const mesh=new T.Mesh(share(g,position.length/3),material)
    material.name=mesh.name=name
    mesh.receiveShadow=true
    group.add(mesh)
  }
  const position=[],normal=[],uv=[],index=[]
  for(const [x,x1] of spans){
    const n=position.length/3
    for(const [u,v] of [[x,z0],[x1,z0],[x,z1],[x1,z1]]){position.push(u,.046,v);normal.push(0,1,0);uv.push(u/.44,v/.11)}
    index.push(n,n+2,n+1,n+1,n+2,n+3)
  }
  add('Kiezelbed',position,normal,index,[['uv',new T.Float32BufferAttribute(uv,2)]],new T.MeshStandardMaterial({map,roughness:.85}))
  const p=[],q=[],order=[],tint=[],colour=new T.Color(),around=8
  const turn=new T.Quaternion(),lean=new T.Euler(),v=new T.Vector3(),m=new T.Vector3()
  for(const [x0,x1] of spans)for(let i=0;i<(x1-x0)*320;i++){
    const long=.0058+.0076*random()**1.7,half=[long,long*(.55+.25*random()),long*(.66+.3*random())]
    const at=[x0+.006+(x1-x0-.012)*random(),.0455+.006*random(),z0+.032+(z1-z0-.039)*random()]
    turn.setFromEuler(lean.set(.7*(random()-.5),6.3*random(),.7*(random()-.5),'YXZ'))
    colour.set(pick())
    const first=p.length/3
    // Upper half of an egg, the rest is never seen.
    for(let k=0;k<17;k++){
      const ring=k?(k<9?.62:1.62):0,b=(k-1)%8*Math.PI/4+(k>8?Math.PI/8:0)
      m.set(Math.sin(ring)*Math.cos(b),Math.cos(ring),Math.sin(ring)*Math.sin(b))
      v.set(m.x*half[0],m.y*half[1],m.z*half[2]).applyQuaternion(turn)
      p.push(v.x+at[0],v.y+at[1],v.z+at[2])
      v.set(m.x/half[0],m.y/half[1],m.z/half[2]).applyQuaternion(turn).normalize()
      q.push(v.x,v.y,v.z)
      const shade=k<9?1:.72
      tint.push(...[colour.r,colour.g,colour.b].map(w=>Math.round(255*w*shade)))
    }
    for(let k=0;k<around;k++){
      const j=(k+1)%around,a=first+1+k,b=first+1+j,s=first+9+k,t=first+9+j
      order.push(first,b,a,a,b,s,b,t,s)
    }
  }
  add('Kiezels',p,q,order,[['color',new T.BufferAttribute(new Uint8Array(tint),3,true)]],new T.MeshStandardMaterial({vertexColors:true,roughness:.7}))
  return group
}
