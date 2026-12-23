import * as T from 'three'
import data from './surroundings.json' with {type:'json'}
import seen from './neighborhood.json' with {type:'json'}

// The houses, sheds, fences and streets around the garden. Volumes follow the same
// surroundings.json as the shadows and renders, details follow neighborhood.json.
const colors={
  kader:0xe9e4d8,glas:0x44535c,staal:0x2c3338,grijs:0x59626a,zink:0x8d9294,alu:0xb4b7b6,beton:0xb9b8b1,paal:0x55585a,
  paneel:0x141a26,cel:0x1c2740,wit:0xe6e6e2,groen:0xffffff,pan:0x343638,lamel:0x5a636b,deur:0x59626a,
  weg:0x86716a,stoep:0xb9b4aa,tegel:0xaaa59d,gras:0x7f9354,perk:0x6d5a48,vlonder:0x9a7050,
  // Tints of the brick, timber and gravel textures.
  grind:0xffffff,rood:0xffffff,bruin:0xffffff,donker:0xf2ded6,plank:0xf6ecdc,delen:0xffffff,lat:0xffffff
}
const tint=Object.fromEntries(Object.entries(colors).map(([k,c])=>[k,new T.Color(c)]))
const surface={rood:'red',bruin:'brown',donker:'brown',plank:'wood',delen:'wood',dak:'tiles',grind:'grit',lat:'board',glas:'glass',cel:'glass',lamel:'slats',groen:'leaves'}
const ground={lawn:[0xe6ebe1,0x8b9a62],path:[0xd6dad1,0x9d9891]}
// Sizes follow the model of our own house: bricks of 22 by 6,25 cm and pantiles of 25,5 by 32 cm.
const pantile=.255,course={wide:8*pantile,long:8*.32}
// Boards of 14,5 cm with the five tones of our own fence.
const board={wide:.145,tones:[[.749,.641,.526],[.894,.765,.628],[1,.872,.715],[1,.961,.788],[1,1,.891]].map(v=>new T.Color(...v))}

function repeating(width,height,paint,data=false){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=width
  c.height=height
  paint(c.getContext('2d'))
  const map=new T.CanvasTexture(c)
  if(!data)map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=8
  return map
}
// The patterns are fixed, not random.
const series=seed=>()=>{
  seed=seed+0x6d2b79f5|0
  let t=Math.imul(seed^seed>>>15,1|seed)
  t=t+Math.imul(t^t>>>7,61|t)^t
  return ((t^t>>>14)>>>0)/4294967296
}
// Sixteen stretchers by 64 courses, 3,52 by 4 m, so that no repeat is visible in a facade.
const brickMap=(joint,shades,seed)=>repeating(1024,1024,g=>{
  const next=series(seed)
  g.fillStyle=joint
  g.fillRect(0,0,1024,1024)
  for(let j=0;j<64;j++)for(let i=0;i<16;i++){
    const color=shades[Math.floor(next()**1.7*shades.length)],marks=Array.from({length:4},()=>[next()*50,next()*9,4+next()*14,1.5+next()*3,next()])
    for(const x of i===15&&j%2?[i*64+32,-32]:[i*64+j%2*32]){
      g.fillStyle=color
      g.fillRect(x+1.3,j*16+1.4,61.4,13.4)
      for(const [u,v,w,h,k] of marks){
        g.fillStyle=k<.5?'rgba(30,18,14,.12)':'rgba(255,228,205,.08)'
        g.fillRect(x+2+u,j*16+2+v,Math.min(w,60-u),h)
      }
    }
  }
})
// Height of a pantile across its width, and the rise to the lap over the next course.
const roll=[0,.015,.04,.05,.029,.011,0,0,0]
const tileHeight=(x,y)=>{
  const k=(x-Math.floor(x))*8,i=Math.floor(k),t=k-i
  return roll[i]+(roll[(i+1)%9]-roll[i])*t*t*(3-2*t)+(y-Math.floor(y))*.028
}
const tileMap=()=>repeating(512,512,g=>{
  const image=g.createImageData(512,512)
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){
    const down=y/64%1,tile=Math.floor(x/64)*5+Math.floor(y/64)*3
    // The gutter of a tile and the strip below a lap catch less light.
    let light=.72+tileHeight(x/64,0)*7+(tile*7%5-2)*.018
    light*=down<.16?.34+down*4.1:1
    if(down>.96)light*=1.25
    const i=(y*512+x)*4
    image.data.set([52*light,54*light,57*light,255],i)
  }
  g.putImageData(image,0,0)
})
const tileRelief=()=>repeating(512,512,g=>{
  const image=g.createImageData(512,512),n=new T.Vector3()
  for(let y=0;y<512;y++)for(let x=0;x<512;x++){
    const d=.25/64,across=(tileHeight(x/64+d,0)-tileHeight(x/64-d,0))/(2*d*.255)
    n.set(-across,y%64>61?-1.6:.028/.32,1).normalize()
    image.data.set([(n.x+1)*127.5,(n.y+1)*127.5,(n.z+1)*127.5,255],(y*512+x)*4)
  }
  g.putImageData(image,0,0)
},true)
// Eight boards, 1,56 m wide and 2 m long.
const woodMap=()=>repeating(512,512,g=>{
  const next=series(11),shades=['#a98c69','#9b7f5e','#b39672','#94795a','#a58763','#bb9f7b','#8f7354','#ad906c']
  g.fillStyle='#33291f'
  g.fillRect(0,0,512,512)
  for(let i=0;i<8;i++){
    g.save()
    g.beginPath()
    g.rect(i*64+3,0,58,512)
    g.clip()
    g.fillStyle=shades[i]
    g.fillRect(i*64,0,64,512)
    for(let k=0;k<16;k++){
      g.fillStyle=k%3?`rgba(70,48,30,${.06+next()*.14})`:`rgba(255,236,208,${.05+next()*.1})`
      g.fillRect(i*64+next()*62,0,1+next()*3,512)
    }
    for(let k=0;k<4;k++){
      g.fillStyle='rgba(72,46,28,.55)'
      g.beginPath()
      g.ellipse(i*64+10+next()*44,16+next()*480,2+next()*2.5,3+next()*3.5,0,0,7)
      g.fill()
    }
    g.restore()
  }
})
// Shutter slats of 5,5 cm, eight per tile.
const slatMap=()=>repeating(8,128,g=>{
  for(let j=0;j<8;j++){
    const shine=g.createLinearGradient(0,j*16,0,j*16+16)
    for(const [at,color] of [[0,'#777'],[.15,'#e6e6e6'],[.55,'#fff'],[.86,'#b5b5b5'],[.9,'#444'],[1,'#444']])shine.addColorStop(at,color)
    g.fillStyle=shine
    g.fillRect(0,j*16,8,16)
  }
})
// Dense foliage, 1 m wide.
const leafMap=()=>repeating(512,512,g=>{
  const next=series(23),greens=['#2f4a24','#3d5c2c','#4a6d33','#5b7f3d','#6f9549','#36532a']
  g.fillStyle='#1c2c17'
  g.fillRect(0,0,512,512)
  for(let i=0;i<2600;i++){
    const x=next()*512,y=next()*512,r=6+next()*7,turn=next()*3
    g.fillStyle=greens[Math.min(5,Math.floor(i/2600*4+next()*2.4))]
    for(const dx of [0,512])for(const dy of [0,512]){
      g.beginPath()
      g.ellipse(x+(x<256?dx:-dx),y+(y<256?dy:-dy),r,r*.55,turn,0,7)
      g.fill()
    }
  }
})

// Light speckles for gravel and grass, 1,6 m wide.
const speckle=(g,size,range)=>{
  g.fillStyle='#d0d0d0'
  g.fillRect(0,0,256,256)
  const next=series(7)
  for(let i=0;i<256*256/size/size*1.4;i++){
    const light=Math.round(205-range+next()*range*1.25)
    g.fillStyle=`rgb(${light},${light},${light})`
    g.beginPath()
    g.ellipse(next()*256,next()*256,size*.6,size*.42,next()*3,0,7)
    g.fill()
  }
}
const gritMap=()=>repeating(256,256,g=>speckle(g,4,70))
const grassMap=()=>repeating(256,256,g=>speckle(g,3,60))
// Paving of 30 by 30 cm, 1,2 m wide.
const pavingMap=()=>repeating(256,256,g=>{
  g.fillStyle='#a9a9a9'
  g.fillRect(0,0,256,256)
  for(let j=0;j<4;j++)for(let i=-1;i<4;i++){
    const light=225+((i+5)*13+j*29)%5*6
    g.fillStyle=`rgb(${light},${light},${light})`
    g.fillRect(i*64+(j%2)*32+1,j*64+1,62,62)
    if(i<0&&j%2)g.fillRect(3*64+32+1,j*64+1,62,62)
  }
})

// Parts of [from,to] that none of the given intervals cover.
function rest(from,to,taken){
  const out=[]
  for(const [a,b] of [...taken].sort((p,q)=>p[0]-q[0])){
    if(a>from+.01)out.push([from,Math.min(a,to)])
    from=Math.max(from,b)
  }
  if(from<to-.01)out.push([from,to])
  return out.filter(([a,b])=>b>a)
}
// The part of a polygon of [u,y] points below the line through (u1,t1) and (u2,t2).
function below(points,u1,t1,u2,t2){
  const over=([u,y])=>y-(t1+(t2-t1)*(u-u1)/(u2-u1)),out=[]
  points.forEach((p,i)=>{
    const q=points[(i+1)%points.length],a=over(p),b=over(q)
    if(a<=1e-6)out.push(p)
    if((a>1e-6)!==(b>1e-6)&&Math.abs(a)>1e-6&&Math.abs(b)>1e-6){
      const t=a/(a-b)
      out.push([p[0]+(q[0]-p[0])*t,p[1]+(q[1]-p[1])*t])
    }
  })
  return out
}
const recess=.12

// Collects flat faces per surface, so that a building takes a few draw calls.
class Building{
  constructor(){
    this.lists={red:[],brown:[],tiles:[],board:[],wood:[],grit:[],slats:[],leaves:[],glass:[],paint:[]}
    this.boxes=[]
    this.walls=[]
    this.holes=[]
    this.pans=[]
  }
  // out points away from the building, shade darkens a point from 1 to 0.
  face(points,color,{out,uv,shade,tone}={}){
    const v=points.map(p=>new T.Vector3(...p)),n=new T.Vector3().crossVectors(v[1].clone().sub(v[0]),v[2].clone().sub(v[0])).normalize()
    if(out&&n.dot(new T.Vector3(...out))<0){
      n.negate()
      points=[...points].reverse()
    }
    const kind=surface[color]||'paint'
    const place=uv||(p=>{
      const along=Math.abs(n.x)>.7?p[2]+1.3:p[0]
      if(kind==='grit')return [p[0]/1.28,p[2]/1.28]
      if(kind==='leaves')return Math.abs(n.y)>.7?[p[0],p[2]]:[along,p[1]]
      if(kind==='board')return [(along+p[1]*.03)/1.45,p[1]/1.45]
      if(kind==='slats')return [along,p[1]/.44]
      if(kind==='wood')return color==='delen'?[p[1]/1.2,along/2]:[along/1.56,p[1]/2]
      return [along/3.52,p[1]/4]
    })
    for(let i=1;i<points.length-1;i++)for(const p of [points[0],points[i],points[i+1]])
      this.lists[kind].push({p,n,uv:kind==='paint'||kind==='glass'?null:place(p),color:tone||tint[color],light:shade?shade(p):1})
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
  // A closed profile of [q,y] points between two positions along x, z or y.
  beam(axis,from,to,profile,color){
    const at=(s,[q,y])=>axis==='x'?[s,y,q]:axis==='z'?[q,y,s]:[q,s,y]
    const middle=profile.reduce((m,p)=>[m[0]+p[0]/profile.length,m[1]+p[1]/profile.length],[0,0])
    const way=(q,y)=>axis==='x'?[0,y,q]:axis==='z'?[q,y,0]:[q,0,y],end=axis==='x'?[1,0,0]:axis==='z'?[0,0,1]:[0,1,0]
    profile.forEach((p,i)=>{
      const q=profile[(i+1)%profile.length]
      this.face([at(from,p),at(to,p),at(to,q),at(from,q)],color,{out:way((p[0]+q[0])/2-middle[0],(p[1]+q[1])/2-middle[1])})
    })
    this.face(profile.map(p=>at(from,p)),color,{out:end.map(v=>-v)})
    this.face(profile.map(p=>at(to,p)),color,{out:end})
  }
  pipe(x,z,y1,y2,r,color){
    this.beam('y',y1,y2,Array.from({length:8},(_,i)=>[x+r*Math.cos(i*Math.PI/4),z+r*Math.sin(i*Math.PI/4)]),color)
  }
  solid(x1,x2,z1,z2,h){
    this.boxes.push(new T.Box3(new T.Vector3(x1,0,z1),new T.Vector3(x2,h,z2)))
  }
  // A wall across z (axis 'z') or x. The top is a height, or a function with a bend.
  wall(axis,plane,side,u1,u2,y1,top,color,{bend,eave}={}){
    this.walls.push({axis,plane,side,u1,u2,y1,top,color,bend,eave})
  }
  raise({axis,plane,side,u1,u2,y1,top,color,bend,eave}){
    const at=(u,y,deep=0)=>axis==='z'?[u,y,plane-side*deep]:[plane-side*deep,y,u]
    const out=axis==='z'?[0,0,side]:[side,0,0],height=typeof top==='number'?()=>top:top
    const holes=this.holes.filter(h=>h.axis===axis&&h.side===side&&Math.abs(h.plane-plane)<.01&&h.u1>u1-.01&&h.u2<u2+.01&&h.y2<Math.max(height(h.u1),height(h.u2)))
    const sorted=list=>[...new Set(list)].sort((a,b)=>a-b)
    const us=sorted([u1,u2,...(bend?[bend]:[]),...holes.flatMap(h=>[h.u1,h.u2])]),high=Math.max(...us.map(height))
    const ys=sorted([y1,high,...holes.flatMap(h=>[h.y1,h.y2]),...(y1<.4?[.4]:[]),...(eave?[eave-.7,eave-.25]:[])]).filter(y=>y>=y1&&y<=high)
    // Soft shade below the eaves and at the foot of the wall.
    const shade=p=>{
      const y=p[1]
      let light=y1<.4&&y<.4?.78+.22*Math.max(0,y)/.4:1
      if(eave)light*=y>eave-.25?.62:y>eave-.7?1-.38*(y-eave+.7)/.45:1
      return light
    }
    for(let i=1;i<us.length;i++)for(let j=1;j<ys.length;j++){
      const [a,b,c,d]=[us[i-1],us[i],ys[j-1],ys[j]],u=(a+b)/2,y=(c+d)/2
      if(holes.some(h=>u>h.u1&&u<h.u2&&y>h.y1&&y<h.y2))continue
      const part=below([[a,c],[b,c],[b,d],[a,d]],a,height(a),b,height(b))
      if(part.length>2)this.face(part.map(p=>at(...p)),color,{out,shade})
    }
    for(const h of holes){
      h.used=true
      const dark=k=>({out:k,shade:()=>.55}),{u1:a,u2:b,y1:c,y2:d}=h,across=axis==='z'?[1,0,0]:[0,0,1]
      this.face([at(a,c),at(a,d),at(a,d,recess),at(a,c,recess)],color,dark(across))
      this.face([at(b,c),at(b,d),at(b,d,recess),at(b,c,recess)],color,dark(across.map(v=>-v)))
      this.face([at(a,d),at(b,d),at(b,d,recess),at(a,d,recess)],color,dark([0,-1,0]))
      this.face([at(a,c),at(b,c),at(b,c,recess),at(a,c,recess)],color,dark([0,1,0]))
    }
  }
  // mates are extensions with the same roof, which need no trim in between.
  extension(x1,x2,z1,z2,h,wall='bruin',edge='kader',top='grind',mates=[]){
    this.solid(x1,x2,z1,z2,h)
    for(const [axis,plane,side,a,b] of [['z',z1,-1,x1,x2],['z',z2,1,x1,x2],['x',x1,-1,z1,z2],['x',x2,1,z1,z2]])
      this.wall(axis,plane,side,a,b,-.06,h-.08,wall,{eave:h-.02})
    this.box(x1,x2,z1,z2,h-.12,h-.046,top)
    const near=.08,meets=(p,q)=>Math.abs(p-q)<near
    const taken=[
      mates.filter(m=>meets(m[3],z1)||m[2]<z1-near&&m[3]>z1+near).map(m=>[m[0]-.03,m[1]+.03]),
      mates.filter(m=>meets(m[2],z2)||m[2]<z2-near&&m[3]>z2+near).map(m=>[m[0]-.03,m[1]+.03]),
      mates.filter(m=>meets(m[1],x1)).map(m=>[m[2],m[3]]),
      mates.filter(m=>meets(m[0],x2)).map(m=>[m[2],m[3]])
    ]
    const strip=(a,b,c,d)=>{
      this.box(a,b,c,d,h-.13,h-.015,edge)
      this.box(a-.008,b+.008,c-.008,d+.008,h-.015,h,edge==='kader'?'alu':edge)
    }
    for(const [a,b] of rest(x1-.03,x2+.03,taken[0]))strip(a,b,z1-.03,z1+.05)
    for(const [a,b] of rest(x1-.03,x2+.03,taken[1]))strip(a,b,z2-.05,z2+.03)
    for(const [a,b] of rest(z1+.05,z2-.05,taken[2]))strip(x1-.03,x1+.05,a,b)
    for(const [a,b] of rest(z1+.05,z2-.05,taken[3]))strip(x2-.05,x2+.03,a,b)
  }
  // An opening in a wall across z (axis 'z') or x, on the side the wall faces (-1 or 1).
  opening(axis,plane,side,u1,u2,y1,y2,kind,n=1){
    // On a wall that cannot be cut, the frame stands in front.
    if(this.closed)plane+=side*(recess+.015)
    const put=(a,b,c,d,near,far,color)=>{
      const p=plane+side*near,q=plane+side*far,low=Math.min(p,q),high=Math.max(p,q)
      if(axis==='z')this.box(a,b,low,high,c,d,color)
      else this.box(low,high,a,b,c,d,color)
    }
    const ring=(a,b,c,d,size,near,far,color)=>{
      put(a,a+size,c,d,near,far,color)
      put(b-size,b,c,d,near,far,color)
      put(a+size,b-size,c,c+size,near,far,color)
      put(a+size,b-size,d-size,d,near,far,color)
    }
    const pane=(a,b,c,d,deep)=>{
      const at=(u,y)=>axis==='z'?[u,y,plane-side*deep]:[plane-side*deep,y,u],out=axis==='z'?[0,0,side]:[side,0,0]
      put(a,b,c,d,-recess-.01,-deep-.006,'staal')
      this.face([at(a+.012,c+.012),at(b-.012,c+.012),at(b-.012,d-.012),at(a+.012,d-.012)],'glas',{out,shade:()=>1})
    }
    // Shutters hang in front of the wall.
    if(kind==='rolluik'){
      put(u1,u2,y1,y2,0,.03,'lamel')
      put(u1-.05,u1,y1,y2,0,.055,'staal')
      put(u2,u2+.05,y1,y2,0,.055,'staal')
      put(u1,u2,y1,y1+.05,.03,.045,'staal')
      this.beam(axis==='z'?'x':'z',u1-.07,u2+.07,[[0,.17],[.09,.17],[.19,.06],[.19,-.01],[0,-.01]].map(([q,y])=>[plane+side*q,y2+y]),'staal')
      put(u1-.05,u2+.05,y1-.06,y1,0,.09,'beton')
      return
    }
    if(!this.closed)this.holes.push({axis,plane,side,u1,u2,y1,y2})
    if(kind==='garage'){
      ring(u1,u2,y1,y2,.05,-recess,-.05,'staal')
      const rows=5,h=(y2-y1-.1)/rows
      put(u1+.05,u2-.05,y1+.05,y2-.05,-recess-.01,-.1,'staal')
      for(let i=0;i<rows;i++)put(u1+.05,u2-.05,y1+.05+h*i+.008,y1+.05+h*(i+1)-.008,-.1,-.08,'grijs')
      return
    }
    if(kind==='deur'){
      ring(u1,u2,y1,y2,.06,-recess,-.05,'kader')
      put(u1+.06,u2-.06,y1+.06,y2-.06,-recess-.01,-.075,'deur')
      const m=(u1+u2)/2
      put(m-.17,m+.17,y1+1.03,y2-.36,-.075,-.068,'staal')
      put(m-.14,m+.14,y1+1.06,y2-.39,-.068,-.064,'glas')
      put(u2-.17,u2-.13,y1+.95,y1+1.2,-.075,-.03,'zink')
      put(u1-.03,u2+.03,y1-.08,y1+.02,-.05,.08,'beton')
      return
    }
    ring(u1,u2,y1,y2,.06,-recess,-.045,'kader')
    if(kind==='raam')put(u1-.03,u2+.03,y1-.07,y1+.008,-recess,.05,'beton')
    // Tall windows are divided by transoms.
    if(y2-y1>3)for(const t of [.38,.72])put(u1+.06,u2-.06,y1+(y2-y1)*t-.03,y1+(y2-y1)*t+.03,-recess,-.045,'kader')
    const width=(u2-u1-.06)/n
    for(let i=0;i<n;i++){
      const a=u1+.03+width*i+.03,b=u1+.03+width*(i+1)-.03
      if(i)put(a-.06,a,y1+.06,y2-.06,-recess,-.045,'kader')
      // Opening lights have a second frame, set slightly forward.
      const turns=i===(kind==='pui'?n-2:0)&&(n>1||kind==='pui'),size=turns?.065:0
      if(turns)ring(a-.012,b+.012,y1+.05,y2-.05,.065,-.09,-.03,'kader')
      pane(a+size,b-size,y1+.06+size*.8,y2-.06-size*.8,.085)
      if(turns)put(b-.04,b-.02,(y1+y2)/2-.1,(y1+y2)/2+.03,-.03,-.005,kind==='pui'?'staal':'zink')
    }
  }
  // joint is the neighbouring roof that this one runs into: [end, position of the valley at the eaves].
  // gaps are parts of the eaves at the high side that lie inside a neighbour.
  house([x1,x2,z1,z2],[a1,a2,c1,c2],eave,ridge,alongX,{wall='donker',verge='kader',gutters=true,joint,gaps=[[],[]],relief=[true,true],open=[false,false],near=false}={}){
    this.solid(x1,x2,z1,z2,eave)
    this.solid(...(alongX?[a1,a2,c1+(c2-c1)*.25,c2-(c2-c1)*.25]:[a1+(a2-a1)*.25,a2-(a2-a1)*.25,c1,c2]),(eave+ridge)/2)
    const thick=.16,at=(p,q,y)=>alongX?[p,y,q]:[q,y,p],along=alongX?'x':'z'
    const [p1,p2,q1,q2]=alongX?[a1,a2,c1,c2]:[c1,c2,a1,a2]
    const [w1,w2,v1,v2]=alongX?[x1,x2,z1,z2]:[z1,z2,x1,x2],middle=(q1+q2)/2
    const steep=(ridge-eave)/((q2-q1)/2),top=q=>ridge-steep*Math.abs(q-middle),flat=eave-thick
    const [side,gable]=alongX?['z','x']:['x','z']
    this.wall(side,v1,-1,w1,w2,-.06,flat,wall,{eave:flat})
    this.wall(side,v2,1,w1,w2,-.06,flat,wall,{eave:flat})
    // Gables run up to the underside of the tiles. An end inside the neighbour has none.
    if(joint?.[0]!==1&&!open[0])this.wall(gable,w1,-1,v1,v2,-.06,q=>top(q)-thick,wall,{bend:middle})
    if(joint?.[0]!==2&&!open[1])this.wall(gable,w2,1,v1,v2,-.06,q=>top(q)-thick,wall,{bend:middle})
    // Ends of the roof at the eaves. The valley runs from there to the end of the ridge.
    const e1=joint?.[0]===1?joint[1]:p1,e2=joint?.[0]===2?joint[1]:p2
    const slant=Math.hypot(1,steep),uv=p=>{
      const [q,s]=alongX?[p[2],p[0]]:[p[0],p[2]]
      return [s/course.wide,-Math.abs(q-middle)*slant/course.long]
    }
    for(const [k,q,v] of [[0,q1,v1],[1,q2,v2]]){
      const way=k?1:-1,outward=alongX?[0,1,way]:[way,1,0],under=outward.map(n=>-n),level=alongX?[0,0,way]:[way,0,0]
      this.face([at(e1,q,eave),at(e2,q,eave),at(p2,middle,ridge),at(p1,middle,ridge)].map(p=>relief[k]?[p[0],p[1]-.06,p[2]]:p),relief[k]?'pan':'dak',{out:outward,uv,shade:()=>relief[k]?.5:1})
      if(relief[k])this.pans.push({at,p1,p2,q,middle,eave,ridge,e1,e2,out:outward,near})
      this.face([at(e1,q,flat),at(e2,q,flat),at(p2,middle,ridge-thick),at(p1,middle,ridge-thick)],'kader',{out:under,shade:()=>.6})
      for(const [a,b] of rest(e1,e2,gaps[k])){
        // Boxed eaves with a half-round gutter in front.
        this.face([at(a,q,flat),at(b,q,flat),at(b,q,eave-(relief[k]?.06:0)),at(a,q,eave-(relief[k]?.06:0))],'kader',{out:level})
        this.face([at(a,q,flat),at(b,q,flat),at(b,v,flat),at(a,v,flat)],'kader',{out:[0,-1,0],shade:()=>.7})
        for(const [p,end] of [[a,-1],[b,1]])if(!(open[0]&&p===p1||open[1]&&p===p2))this.face([at(p,q,flat),at(p,v,flat),at(p,v,top(v)-.03),at(p,q,eave-.03)],'kader',{out:alongX?[end,0,0]:[0,0,end]})
        // The eaves are closed towards the wall as well, where they pass a gable.
        for(const [f,t] of [[a,w1],[w2,b]])if(t-f>.05)this.face([at(f,v,flat),at(t,v,flat),at(t,v,top(v)-.02),at(f,v,top(v)-.02)],'kader',{out:level.map(n=>-n),shade:()=>.6})
        if(gutters)this.beam(along,a,b,Array.from({length:7},(_,i)=>[q+way*(.07-.075*Math.cos(i*Math.PI/6)),eave-.015-.095*Math.sin(i*Math.PI/6)]),'zink')
      }
      // A board along the gable with the edge of every course of tiles above it.
      for(const [p,end,edge] of [[p1,-1,joint?.[0]!==1&&!open[0]],[p2,1,joint?.[0]!==2&&!open[1]]]){
        if(!edge)continue
        const face=alongX?[end,0,0]:[0,0,end],o=p+end*.035
        const slab=(near,far,low,high,color,from,to)=>{
          const h=(s,y)=>[q+(middle-q)*s,eave+(ridge-eave)*s+y],[a,b,c,d]=[h(from,low),h(to,low),h(to,high),h(from,high)]
          this.face([a,b,c,d].map(v=>at(far,...v)),color,{out:face})
          this.face([a,b].flatMap((v,i)=>i?[at(far,...v),at(near,...v)]:[at(near,...v),at(far,...v)]),color,{out:under})
          this.face([d,c].flatMap((v,i)=>i?[at(far,...v),at(near,...v)]:[at(near,...v),at(far,...v)]),color,{out:outward})
        }
        slab(p-end*.02,p,-thick,-.02,verge,0,1)
        const rows=Math.round(Math.hypot(q-middle,ridge-eave)/.32)
        for(let i=0;i<rows;i++){
          const [s,t]=[i/rows,(i+1)/rows],h=(w,y)=>[q+(middle-q)*w,eave+(ridge-eave)*w+y]
          // Every tile lies a little higher at its lower edge.
          const [a,b,c,d]=[h(s,-.055),h(t,-.055),h(t,.035),h(s,.062)]
          this.face([a,b,c,d].map(v=>at(o,...v)),'pan',{out:face})
          this.face([at(p-end*.1,...d),at(o,...d),at(o,...c),at(p-end*.1,...c)],'pan',{out:outward})
          this.face([at(p-end*.1,...a),at(o,...a),at(o,...d),at(p-end*.1,...d)],'pan',{out:level})
        }
      }
    }
    const r1=joint?.[0]===1||open[0]?p1:p1-.04,r2=joint?.[0]===2||open[1]?p2:p2+.04
    this.beam(along,r1,r2,[[-.13,-.11],[-.1,-.02],[-.045,.02],[.045,.02],[.1,-.02],[.13,-.11]].map(([q,y])=>[middle+q,ridge+y]),'pan')
  }
  // A flat sheet on a roof whose ridge runs along x, with its edges.
  sheet(x1,x2,z1,z2,slope,raise,color){
    const at=(x,z,y)=>[x,slope(z)+y,z]
    this.face([at(x1,z2,raise),at(x2,z2,raise),at(x2,z1,raise),at(x1,z1,raise)],color,{out:[0,1,0]})
    for(const [a,b,out] of [[[x1,z1],[x2,z1],[0,0,-1]],[[x1,z2],[x2,z2],[0,0,1]],[[x1,z1],[x1,z2],[-1,0,0]],[[x2,z1],[x2,z2],[1,0,0]]])
      this.face([at(...a,0),at(...b,0),at(...b,raise),at(...a,raise)],color==='cel'||color==='glas'?'staal':color,{out})
  }
  panels([x1,x2,z1,z2],slope){
    const n=Math.max(1,Math.round((x2-x1)/1.08)),m=Math.max(1,Math.round((z2-z1)/1.33)),w=(x2-x1)/n,d=(z2-z1)/m
    this.sheet(x1,x2,z1,z2,slope,.1,'paneel')
    for(let i=0;i<n;i++)for(let j=0;j<m;j++)
      this.sheet(x1+w*i+.016,x1+w*(i+1)-.016,z1+d*j+.013,z1+d*(j+1)-.013,slope,.115,'cel')
  }
  skylight([x1,x2,z1,z2],slope){
    this.sheet(x1-.08,x2+.08,z1-.07,z2+.07,slope,.09,'staal')
    this.sheet(x1,x2,z1,z2,slope,.1,'glas')
  }
  // side is the direction of the street or garden the dormer looks at.
  dormer([x1,x2],front,top,panes,slope,middle){
    const side=Math.sign(front-middle)
    let back=front
    while(slope(back)<top-.1)back-=side*.05
    const low=slope(front)-.05,near=Math.min(front,back),far=Math.max(front,back)
    this.wall('z',front,side,x1,x2,low,top-.2,'staal')
    this.wall('x',x1,-1,near,far,low,top-.2,'staal')
    this.wall('x',x2,1,near,far,low,top-.2,'staal')
    this.box(x1-.12,x2+.12,Math.min(front+side*.18,back),Math.max(front+side*.18,back),top-.2,top-.02,'kader')
    this.box(x1-.13,x2+.13,Math.min(front+side*.19,back),Math.max(front+side*.19,back),top-.02,top,'zink')
    this.opening('z',front,side,x1+.06,x2-.06,low+.3,top-.24,'raam',panes)
  }
  // Boards on both sides of the rails, each covering a gap on the other side.
  fence(x1,z1,x2,z2,h=1.95){
    const alongX=Math.abs(x2-x1)>Math.abs(z2-z1),from=alongX?x1:z1,to=alongX?x2:z2,line=alongX?z1:x1
    const bar=(a,b,half,y1,y2,color)=>alongX?this.box(a,b,line-half,line+half,y1,y2,color):this.box(line-half,line+half,a,b,y1,y2,color)
    const n=Math.max(1,Math.round((to-from)/1.99)),span=(to-from)/n
    for(let i=0;i<=n;i++){
      const p=from+span*i
      bar(p-.05,p+.05,.05,-.06,h+.022,'paal')
      const top=[[-.05,-.05],[.05,-.05],[.05,.05],[-.05,.05]].map(([a,b])=>alongX?[p+a,h+.022,line+b]:[line+a,h+.022,p+b]),peak=alongX?[p,h+.08,line]:[line,h+.08,p]
      top.forEach((v,j)=>this.face([v,top[(j+1)%4],peak],'paal',{out:[(v[0]+top[(j+1)%4][0])/2-peak[0],.5,(v[2]+top[(j+1)%4][2])/2-peak[2]]}))
      if(i===n)break
      const a=p+.05,b=p+span-.05
      bar(a,b,.027,-.06,.154,'paal')
      bar(a,b,.044,h-.03,h,'zink')
      for(const y of [.29,h-.21])bar(a,b,.015,y,y+.078,'lat')
      const count=Math.max(2,Math.round((b-a+.05)/(board.wide+.05))),pitch=(b-a-board.wide)/(count-1)
      for(const side of [0,1])for(let j=0;j<count-side;j++){
        const u=a+pitch*(j+side/2),way=side?1:-1,near=line+way*.0155,far=line+way*.0345,k=(i*7+j*3+side*5)%11
        const at=(p,y,w)=>alongX?[p,y,w]:[w,y,p],out=alongX?[0,0,way]:[way,0,0],rim=alongX?[1,0,0]:[0,0,1]
        const [low,high]=[.152,h-.032],tone=board.tones[k%5],e=u+board.wide
        this.face([at(u,low,far),at(e,low,far),at(e,high,far),at(u,high,far)],'lat',{out,tone})
        this.face([at(u,low,near),at(e,low,near),at(e,high,near),at(u,high,near)],'lat',{out:out.map(v=>-v),tone,shade:()=>.6})
        for(const [p,d] of [[u,-1],[e,1]])this.face([at(p,low,near),at(p,low,far),at(p,high,far),at(p,high,near)],'lat',{out:rim.map(v=>v*d),tone,shade:()=>.8})
      }
    }
  }
  // A pipe between two points.
  tube(p,q,r,color){
    const a=new T.Vector3(...p),b=new T.Vector3(...q),way=b.clone().sub(a).normalize()
    const u=new T.Vector3(1,0,0).cross(way)
    if(u.length()<.1)u.set(0,0,1)
    u.normalize()
    const v=way.clone().cross(u),ring=o=>Array.from({length:8},(_,i)=>o.clone().addScaledVector(u,r*Math.cos(i*Math.PI/4)).addScaledVector(v,r*Math.sin(i*Math.PI/4)).toArray())
    const [c,d]=[ring(a),ring(b)]
    c.forEach((_,i)=>{
      const j=(i+1)%8,m=(i+.5)*Math.PI/4
      this.face([c[i],c[j],d[j],d[i]],color,{out:u.clone().multiplyScalar(Math.cos(m)).addScaledVector(v,Math.sin(m)).toArray()})
    })
  }
  // Real pantiles with the profile of our own roof. Every course laps over the one below.
  roofing(){
    const fine=[[0,-.036],[.125,-.021],[.25,.004],[.375,.014],[.5,-.007],[.625,-.025],[.75,-.036],[1,-.036]]
    const far=[[0,-.036],[.19,-.01],[.375,.014],[.58,-.02],[.75,-.036],[1,-.036]]
    const grids=this.pans.map(v=>{
      const across=Math.round((v.p2-v.p1)/pantile)
      return {...v,shape:v.near?fine:far,across,wide:(v.p2-v.p1)/across,rows:Math.round(Math.hypot(v.q-v.middle,v.ridge-v.eave)/.32)}
    })
    const size=grids.reduce((sum,v)=>sum+v.across*v.rows*v.shape.length*4,0)
    const position=new Float32Array(size*3),normal=new Float32Array(size*3),color=new Float32Array(size*3),index=new Uint32Array(size*3)
    let o=0,count=0
    for(const {at,p1,p2,q,middle,eave,ridge,e1,e2,out,shape,across,wide,rows} of grids){
      const n=shape.length,zero=new T.Vector3(...at(0,0,0)),way=new T.Vector3(...at(1,0,0)).sub(zero),side=new T.Vector3(...at(0,1,0)).sub(zero)
      const slope=side.clone().multiplyScalar(q-middle).setY(eave-ridge),up=new T.Vector3().crossVectors(slope,way).normalize()
      const flip=up.dot(new T.Vector3(...out))<0
      if(flip)up.negate()
      const down=slope.clone().normalize()
      const bend=shape.map((_,k)=>{
        const [a,b]=[shape[Math.max(0,k-1)],shape[Math.min(n-1,k+1)]]
        return up.clone().addScaledVector(way,-(b[1]-a[1])/((b[0]-a[0])*wide)).normalize()
      })
      for(let j=0;j<rows;j++){
        const s=j/rows,t=(j+1)/rows
        // Tiles beyond the valley lie inside the neighbouring roof.
        const low=p1+(e1-p1)*t-(j<rows-1?wide:0),high=p2+(e2-p2)*t+(j<rows-1?wide:0)
        const lines=[[s,0,.5,0],[t,.028,1.12,0],[t,.028,.5,1],[t,-.05,.3,1]]
        for(let i=0;i<across;i++){
          const x=p1+wide*i
          if(x+wide/2<low||x+wide/2>high)continue
          const shade=1+((i*5+j*3)%7-3)*.018,first=o
          for(let m=0;m<4;m++){
            const [f,lift,light,face]=lines[m],across=middle+(q-middle)*f,height=ridge+(eave-ridge)*f+lift
            for(let k=0;k<n;k++,o++){
              const along=x+wide*shape[k][0],v=face?down:bend[k],c=o*3
              position[c]=way.x*along+side.x*across
              position[c+1]=height+(lift<0?0:shape[k][1])
              position[c+2]=way.z*along+side.z*across
              normal[c]=v.x
              normal[c+1]=v.y
              normal[c+2]=v.z
              color[c]=tint.pan.r*shade*light
              color[c+1]=tint.pan.g*shade*light
              color[c+2]=tint.pan.b*shade*light
            }
          }
          for(const m of [0,2*n])for(let k=0;k<n-1;k++){
            const a=first+m+k,b=a+1,d=a+n,c=d+1
            for(const v of flip?[a,b,c,a,c,d]:[a,c,b,a,d,c])index[count++]=v
          }
        }
      }
    }
    const g=new T.BufferGeometry()
    for(const [name,list] of [['position',position],['normal',normal],['color',color]])g.setAttribute(name,new T.BufferAttribute(list.slice(0,o*3),3))
    g.setIndex(new T.BufferAttribute(index.slice(0,count),1))
    return g
  }
  mesh(sources){
    for(const wall of this.walls)this.raise(wall)
    const lost=this.holes.find(h=>!h.used)
    if(lost)throw Error(`Opening outside its wall: ${JSON.stringify(lost)}`)
    const group=new T.Group(),materials=[]
    for(const [name,list] of Object.entries(this.lists)){
      if(!list.length)continue
      const g=new T.BufferGeometry(),set=(attribute,size,get)=>{
        const values=new Float32Array(list.length*size)
        list.forEach((v,i)=>values.set(get(v),i*size))
        g.setAttribute(attribute,new T.BufferAttribute(values,size))
      }
      set('position',3,v=>v.p)
      set('normal',3,v=>[v.n.x,v.n.y,v.n.z])
      if(name!=='paint'&&name!=='glass')set('uv',2,v=>v.uv)
      if(name!=='tiles')set('color',3,v=>[v.color.r*v.light,v.color.g*v.light,v.color.b*v.light])
      const m=sources[name].clone()
      m.userData.surface=name
      materials.push(m)
      group.add(new T.Mesh(g,m))
    }
    if(this.pans.length){
      const m=sources.pans.clone()
      materials.push(m)
      group.add(new T.Mesh(this.roofing(),m))
    }
    group.userData={boxes:this.boxes,materials}
    return group
  }
}

// Streets, terraces and lawns, with a pale version for the studio views.
function streets(){
  const sheet=new T.Color(ground.lawn[0]),soft=['gras','perk'],group={studio:new T.Group(),outside:new T.Group()}
  for(const [green,width,map] of [[true,1.6,grassMap()],[false,1.2,pavingMap()]]){
    const at=[],uv=[],color=[],pale=[]
    seen.ground.layers.forEach((layer,i)=>{
      const y=-.05+i*.01
      for(const [x1,x2,z1,z2,material] of layer){
        if(soft.includes(material)!==green)continue
        const light=tint[material].clone().lerp(sheet,.62)
        for(const [x,z] of [[x1,z2],[x2,z2],[x2,z1],[x1,z2],[x2,z1],[x1,z1]]){
          at.push(x,y,z)
          uv.push(x/width,z/width)
          color.push(...tint[material].toArray())
          pale.push(...light.toArray())
        }
      }
    })
    const add=(parent,list,material)=>{
      const g=new T.BufferGeometry()
      g.setAttribute('position',new T.Float32BufferAttribute(at,3))
      g.setAttribute('normal',new T.Float32BufferAttribute(at.map((_,k)=>k%3===1?1:0),3))
      g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
      g.setAttribute('color',new T.Float32BufferAttribute(list,3))
      parent.add(new T.Mesh(g,material))
    }
    add(group.studio,pale,new T.MeshBasicMaterial({vertexColors:true}))
    add(group.outside,color,new T.MeshStandardMaterial({map,vertexColors:true,roughness:1}))
  }
  return group
}

export function neighborhood(b){
  const group=new T.Group(),{houses,extensions,gardenHouse,canopy,sheds,outbuildings,row,nextRow,eave,ridge}=data
  const relief=(map,bumpScale,roughness=.9)=>new T.MeshStandardMaterial({map,bumpMap:map,bumpScale,vertexColors:true,roughness})
  const sources={
    red:relief(brickMap('#6a5c53',['#834a3a','#7a4437','#8c5140','#733f33','#925846','#6b3d33','#7f4f42','#9a6350'],5),.008),
    brown:relief(brickMap('#5f554e',['#5f483f','#574238','#685046','#4d3a33','#6f554a','#5a453d','#765d52','#83695d'],9),.008),
    pans:new T.MeshStandardMaterial({vertexColors:true,roughness:.55}),
    board:new T.MeshStandardMaterial({vertexColors:true,roughness:.8}),
    tiles:new T.MeshStandardMaterial({map:tileMap(),normalMap:tileRelief(),roughness:.7}),
    wood:relief(woodMap(),.012),
    grit:relief(gritMap(),.02),
    slats:relief(slatMap(),.006,.6),
    leaves:relief(leafMap(),.05),
    glass:new T.MeshStandardMaterial({vertexColors:true,roughness:.12,metalness:.24}),
    paint:new T.MeshStandardMaterial({vertexColors:true,roughness:.75})
  }
  const buildings=[],add=(make,parent=group,fades=true)=>{
    const part=new Building()
    make(part)
    const mesh=part.mesh(sources)
    if(fades)buildings.push(mesh)
    parent?.add(mesh)
    return mesh
  }
  // Height of a roof with its ridge along x.
  const pitch=(z1,z2,low,high)=>z=>high-(high-low)*Math.abs(z-(z1+z2)/2)/((z2-z1)/2)
  const furnish=(part,on,slope,middle)=>{
    for(const v of seen.panels)if(v.on===on)for(const r of v.z)part.panels(r,slope)
    for(const v of seen.skylights)if(v.on===on)for(const r of v.z)part.skylight(r,slope)
    for(const v of seen.dormers)if(v.on===on)part.dormer(v.x,v.front,v.top,v.panes,slope,middle)
  }

  // Five houses behind the garden.
  const {behind}=seen
  const pairs=houses.map((h,i)=>[h,i]).reduce((all,v)=>{
    const last=all.at(-1)
    if(last?.at(-1)[0].walls[1]===v[0].walls[0])last.push(v)
    else all.push([v])
    return all
  },[])
  // Houses under one roof fade together.
  for(const pair of pairs)add(part=>pair.forEach(([{walls,roof,ridge:axis},i])=>{
    const [x1,x2,z1,z2]=walls
    // Two houses share an L-shaped roof: one runs into the other along a valley.
    const mate=houses.find(h=>h.ridge!==axis&&(h.walls[0]===x2||h.walls[1]===x1)),after=mate&&mate.walls[0]===x2
    const joint=mate&&axis==='x'&&(after?[2,mate.roof[0]]:[1,mate.roof[1]])
    const inside=mate&&axis==='z'?[mate.roof.slice(2)]:[]
    part.house(walls,roof,eave,ridge,axis==='x',{joint,gaps:after?[[],inside]:[inside,[]],relief:[true,axis==='z']})
    for(const [at,...v] of behind.rear)if(at===i)part.opening('z',z1,-1,...v)
    for(const [at,...v] of behind.front)if(at===i)part.opening('z',z2,1,...v)
    for(const [at,side,...v] of behind.gables)if(at===i)part.opening('x',side<0?x1:x2,side,...v,'raam',1)
    if(axis==='x')furnish(part,i,pitch(roof[2],roof[3],eave,ridge),(roof[2]+roof[3])/2)
  }))
  extensions.forEach((v,i)=>add(part=>{
    part.extension(...v,'donker','kader','grind',extensions.filter(m=>m!==v))
    for(const [at,a,c] of behind.ground)if(at===i)part.opening('z',v[2],-1,a,c,.08,2.5,'pui',4)
    for(const [at,a,c] of behind.garages)if(at===i)part.opening('z',v[3],1,a,c,.05,2.35,'garage')
  }))
  for(const v of sheds)add(part=>part.extension(...v,'delen','kader','grijs'))
  add(part=>{for(const v of outbuildings)part.extension(...v,'delen','kader','wit')})
  const back=add(part=>part.extension(...gardenHouse,'staal','staal','grijs')),front=gardenHouse[2]
  add(part=>{
    const [x1,x2,z1,z2,h]=canopy
    part.solid(x1,x2,z1,z2,h)
    part.box(x1,x2,z1,z2,h-.3,h-.02,'kader')
    part.box(x1+.12,x2-.12,z1+.12,z2-.12,h-.02,h,'grijs')
    for(const x of [x1,x2-.14])for(const z of [z1,z2-.14])part.box(x,x+.14,z,z+.14,-.06,h-.3,'kader')
  })
  add(part=>{
    for(const [x1,x2,z1,z2] of seen.pergola)part.box(x1,x2,z1,z2,2.42,2.58,'wit')
    for(const [x,z] of [[44.82,4.05],[49.3,4.05],[49.75,5.37],[47.02,5.37]])part.box(x-.06,x+.06,z-.06,z+.06,-.06,2.42,'wit')
  })

  // Our own row continues next door. A second row of the same design stands beside it.
  const rear=-b.extension,street=rear-9.6,{terrace}=seen
  const slope=pitch(rear-10.05,rear+.45,b.gutter,b.ridge),origin=b.sideX-.13
  // The roof changes from our own house to the neighbours between two tiles.
  const seam=b.sideX-.46+25*pantile
  // The gravel runs on over the garages and extensions of the whole row, our own included.
  const gravel=[[0,b.sideX,-b.garage,0],[0,b.W,rear,0],row.garage,...nextRow.extensions]
  row.extensions.reduce((from,[x,z])=>{
    gravel.push([from,x,rear,z])
    return x
  },b.W)
  const terraced=(part,name,[x1,x2],shift,first)=>{
    const own=x=>x+origin+shift<x1
    part.house([x1,x2,street,rear],[first?seam:x1-.35,x2+.35,street-.45,rear+.45],b.gutter,b.ridge,true,{wall:'rood',verge:'pan',relief:[first,true],open:[first,false],near:first})
    const [g1,g2]=terrace.gable.x.map(x=>x+origin+shift)
    part.house([g1,g2,street-.3,rear-4.8],[g1-.42,g2+.42,street-.72,rear-4.8],b.gutter,b.ridge-.03,false,{wall:'rood',verge:'pan',joint:[2,street-.45]})
    for(const [a,c,...v] of terrace.gable.openings)part.opening('z',street-.3,-1,a+origin+shift,c+origin+shift,...v)
    for(const [a,c,...v] of terrace.front)if(!own(a))part.opening('z',street,-1,a+origin+shift,c+origin+shift,...v)
    for(const [,a,c,...v] of [...terrace.rear,...(first?[]:terrace.rearFirst.slice(0,2))])part.opening('z',rear,1,a+origin+shift,c+origin+shift,...v)
    for(const x of terrace.pipes)downpipe(part,x+origin+shift)
    for(const x of terrace.vents)if(!own(x))part.pipe(x+origin+shift,rear-5.2,9.7,10.42,.1,'staal')
    furnish(part,name,slope,rear-4.8)
  }
  // From the gutter back to the wall and down to the flat roof.
  const downpipe=(part,x)=>{
    part.tube([x,b.H-.05,rear+.06],[x,b.gutter-.5,rear+.06],.04,'wit')
    part.tube([x,b.gutter-.5,rear+.06],[x,b.gutter-.09,rear+.5],.04,'wit')
  }
  const patio=(part,x1,x2,z,shift,first)=>{
    for(const [,a,c,...v] of [...terrace.rearGround,...(first?[]:terrace.rearFirst.slice(2))]){
      const from=a+origin+shift,to=c+origin+shift,middle=(from+to)/2
      if(middle>x1&&middle<x2)part.opening('z',z,1,Math.max(from,x1+.15),Math.min(to,x2-.15),...v)
    }
  }
  add(part=>{
    terraced(part,'row',[b.W,row.end],terrace.shift[0],true)
    let start=b.W
    for(const [x,z] of row.extensions){
      const corner=z===0
      part.extension(start,x,rear,z,b.H,corner?'bruin':'rood','kader','grind',gravel)
      patio(part,start,x,z,terrace.shift[0],true)
      start=x
    }
    part.extension(...row.garage,b.H,'bruin','kader','grind',gravel)
    part.opening('z',row.garage[2],-1,row.garage[0]+.4,row.garage[1]-.35,.05,2.35,'garage')
  })
  add(part=>{
    const [x1,x2]=nextRow.walls,shift=terrace.shift[1]
    terraced(part,'nextRow',[x1,x2],shift,false)
    patio(part,38.91,44.4,rear,shift,false)
    nextRow.extensions.forEach((v,i)=>{
      part.extension(...v,b.H,i===2?'rood':'bruin','kader','grind',gravel)
      patio(part,v[0],v[1],v[3],shift,false)
      if(v[2]<rear)part.opening('z',v[2],-1,v[0]+.5,v[1]-.5,.05,2.35,'garage')
    })
  })

  // The upper floors of our own house, built like the rest of the row.
  const home=add(part=>{
    part.house([b.sideX,b.W,street,rear],[b.sideX-.46,seam,street-.45,rear+.45],b.gutter,b.ridge,true,{wall:'rood',verge:'pan',open:[false,true],near:true})
    for(const [a,c,...v] of terrace.front)if(c+origin<b.W)part.opening('z',street,-1,a+origin,c+origin,...v)
    for(const [,a,c,...v] of terrace.rearFirst.slice(0,2))part.opening('z',rear,1,a+origin,c+origin,...v)
    for(const [z,low,high] of terrace.flank)part.opening('x',b.sideX,-1,z-.32,z+.32,low,high,'raam',1)
    downpipe(part,b.W-.04)
  },null,false)
  // The rear of the garage in the model is a plain box.
  add(part=>{
    part.closed=true
    part.wall('z',-b.garage-.012,-1,0,b.sideX,-.06,b.H-.08,'bruin',{eave:b.H-.02})
    part.opening('z',-b.garage-.012,-1,.45,b.sideX-.4,.05,2.35,'garage')
  },home,false)
  // So is the side of the extension that stands out beyond the neighbours.
  const [,step]=row.extensions[0],flank=add(part=>{
    part.wall('x',b.W+.004,1,step-.03,-.022,-.06,b.H-.08,'bruin',{eave:b.H-.02})
    part.box(b.W-.032,b.W+.032,step-.03,b.cut,b.H-.074,b.H,'kader')
  },home,false)
  flank.userData.layer='Gevel'

  // Fences and the hedge. The line behind our own garden follows its depth.
  const line=new T.Group()
  group.add(line)
  add(part=>{for(const [x1,x2] of seen.fences.rear)part.fence(x1,b.D,x2,b.D)},line,false)
  add(part=>{
    for(const v of seen.fences.wood)part.fence(...v)
    for(const [x1,z1,x2,z2] of seen.fences.hedge)part.box(x1-.16,x2+.16,z1,z2,-.06,1.8,'groen')
  },group,false)

  const roads=streets()
  group.add(roads.studio,roads.outside)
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
    // Replaces the upper floors in the model and takes its gravel and wood.
    attach(model){
      const maps={},old=[]
      model.traverse(o=>{
        if(!o.isMesh)return
        if(o.material.name==='Dak')maps.grit=o.material.map
        if(o.material.name==='Hout2')maps.board=o.material.map
        if(!o.name.startsWith('Woning'))return
        if(/_(Rood|Voeg|Verdieping|Glas|Kit|Pan|Kader\.?00)/.test(o.name)){old.push(o);return}
        // Frames and sills of the upper windows share a mesh with the edge of the flat roof.
        const {index,attributes:{position}}=o.geometry
        const high=i=>position.getY(i)>b.H+.1,kept=[]
        // The edge between our gravel and that of the neighbours.
        const inner=i=>position.getX(i)>b.W-.06&&position.getZ(i)>rear-.05&&position.getY(i)>b.H-.1
        const edge=/_(Kader|Staal)/.test(o.name)
        for(let i=0;i<index.count;i+=3){
          const v=[0,1,2].map(k=>index.getX(i+k))
          if(!v.some(high)&&!(edge&&v.every(inner)))kept.push(...v)
        }
        o.geometry.setIndex(kept)
      })
      for(const o of old)o.removeFromParent()
      home.traverse(o=>{
        if(!o.isMesh)return
        o.name='Woning_Rij'
        o.userData.layer=o.parent.userData.layer||'Woning'
        o.castShadow=true
      })
      model.add(home)
      for(const root of [group,home])root.traverse(o=>{
        const map=maps[o.material?.userData.surface]
        if(!map)return
        o.material.map=o.material.bumpMap=map
        o.material.bumpScale=.02
        o.material.needsUpdate=true
      })
    },
    fit(L){
      plot=L
      const [x1,x2,z1,z2]=[L.left-.05,L.X+.05,L.cut,L.D+.05]
      const r=95
      lay(lawns[0],-r,x1,-r,r,-.06)
      lay(lawns[1],x2,r,-r,r,-.06)
      lay(lawns[2],x1,x2,-r,z1,-.06)
      lay(lawns[3],x1,x2,z2,r,-.06)
      // The alley: behind our own garden, and past the two deeper gardens.
      const alley=Math.max(front+.05,z2+1.2)
      lay(paths[0],-.3,22,z2,alley,-.045)
      lay(paths[1],38,62,z2,alley,-.045)
      back.position.z=Math.max(0,L.D+.1-front)
      line.position.z=L.D-b.D
    },
    // Buildings between the camera and the garden become see-through.
    look(camera){
      const ortho=!!camera.isOrthographicCamera
      for(const m of [...lawns,...paths])m.material=m.userData.materials[ortho?0:1]
      roads.studio.visible=ortho
      roads.outside.visible=!ortho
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
