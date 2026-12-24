import * as T from 'three'
import {recess} from './house-plan.mjs'
import {seeded,V} from './cloth.mjs'
import {fittings,slab,soft,takeOut} from './shapes.mjs'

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

// Dark strip and sill below the living room frames, and the small parts on the door.
// Everything on the leaf turns with it. Call after openHouse.
export function threshold(root,L,door){
  for(const o of [...root.children])if(/^Gevel_(Beton|Staal)/.test(o.name)&&o.isMesh)
    takeOut(o,t=>t.every(([x,y,z])=>x>L.grey-.03&&x<L.end+.03&&y<.121&&z>-.25&&z<.05))
  const face=-.024-recess
  const looks={Rand:[[.018,.020,.023],.62],Dorpel:[[.040,.045,.052],.5],Wit:[[.80,.79,.76],.5],Alu:[[.46,.48,.50],.38,.35],
    Chroom:[[.50,.52,.54],.28,.45],Zwart:[[.012,.013,.014],.5],Rol:[[.82,.82,.80],.5],Sleuf:[[.16,.16,.15],.8]}
  const {add,rod,done}=fittings(root,'Pui',looks)
  const a=L.fixed,b=L.middle
  add('Rand',slab(L.glass,L.end,0,.108,-.21,face+.002),slab(L.grey,L.greyEnd,0,.084,-.21,face+.002))
  // The bottom rail of the fixed panes: white with a sloping edge, and a metal bead on top.
  for(const [x,x1] of [[L.glass,a-.022],[b+.022,L.end]]){
    add('Wit',soft(x,x1,.108,.160,face-.05,face+.018,.006))
    add('Alu',slab(x+.05,x1-.045,.160,.180,face-.05,face+.004))
  }
  // The sill below the door sticks out, with a dark block at the foot of both posts.
  add('Dorpel',soft(a-.022,b+.022,.058,.108,-.2,face+.050,.010))
  for(const x of [a-.024,b-.004])add('Dorpel',soft(x,x+.028,.05,.150,-.2,face+.030,.004))
  // The bolt that keeps the open door in place, on the frame of the pane next to it.
  const bolt=b+.33
  add('Zwart',soft(bolt-.036,bolt+.036,.092,.140,face,face+.050,.005))
  add('Alu',soft(bolt-.022,bolt+.022,.100,.132,face+.048,face+.052,.0018))
  rod('Zwart',V(bolt+.005,.116,face+.050),V(bolt+.005,.116,face+.062),.013,16)
  add('Alu',soft(bolt-.001,bolt+.011,.108,.124,face+.060,face+.092,.003))
  done()

  // The leaf: a high bottom rail with a groove, two drain slots, and the clip for the bolt.
  const leaf=fittings(door,'Tuindeur',looks,[b,0,-.036-recess]),front=-.036-recess,l=a+.066,r=b-.066
  leaf.add('Wit',slab(l-.004,r+.004,.120,.330,front-.066,front-.003),slab(l-.004,r+.004,.120,.196,front-.01,front-.001),slab(l-.004,r+.004,.204,.330,front-.01,front-.0005))
  leaf.add('Zwart',slab(l-.004,r+.004,.330,.339,front-.036,front-.008))
  for(const x of [l+.075,r-.075]){
    leaf.add('Sleuf',new T.CapsuleGeometry(.0065,.024,4,10).rotateZ(Math.PI/2).scale(1,1,.16).translate(x,.292,front-.0004))
  }
  const clip=r-.130,y=.158
  leaf.add('Chroom',slab(clip-.022,clip+.022,y-.026,y+.026,front,front+.0025),
    slab(clip-.022,clip+.022,y+.0235,y+.026,front,front+.026),slab(clip-.022,clip+.022,y-.026,y-.0235,front,front+.026))
  for(const s of [-1,1]){
    leaf.rod('Chroom',V(clip-.030,y+s*.014,front+.030),V(clip+.030,y+s*.014,front+.030),.0042,10)
    leaf.rod('Rol',V(clip-.014,y+s*.014,front+.030),V(clip+.014,y+s*.014,front+.030),.0082,12)
  }
  for(const h of [.30,2.10,2.31]){
    const top=Math.min(h,L.doorTop-.24+(h-2.31))
    leaf.rod('Chroom',V(b-.006,top-.046,front+.010),V(b-.006,top+.046,front+.010),.0085,12)
    leaf.add('Chroom',slab(b-.030,b+.012,top-.044,top+.044,front,front+.003))
  }
  for(const o of leaf.done())o.geometry.computeBoundingSphere()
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
  const random=seeded(4021),group=new T.Group(),spans=[[L.glass,L.end],[L.grey,L.greyEnd]],z0=-recess-.026,z1=.001
  const tones=['#e9e4d6','#ded8c8','#f1ede2','#d3ccba','#cfcabd','#e6dfcb','#dcd2b8','#c2bfb4','#d9cfc2','#efe9da','#b7b6a4','#d8bfa6','#c89f7d','#a9a396','#8c8a83','#b98d6b','#55534f']
  const pick=()=>tones[Math.min(tones.length-1,Math.floor(tones.length*random()**1.35))]
  const canvas=document.createElement('canvas'),wide=1024,high=256,scale=wide/.44
  canvas.width=wide;canvas.height=high
  const c=canvas.getContext('2d')
  c.fillStyle='#4d483e'
  c.fillRect(0,0,wide,high)
  for(let i=0;i<1500;i++){
    const long=scale*(.004+.0050*random()),short=long*(.6+.35*random()),x=random()*wide,y=random()*high,a=random()*6.3,tone=pick()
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
  for(const [x0,x1] of spans)for(let i=0;i<(x1-x0)*340;i++){
    const long=.0052+.0058*random()**1.6,half=[long,long*(.55+.25*random()),long*(.66+.3*random())]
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
