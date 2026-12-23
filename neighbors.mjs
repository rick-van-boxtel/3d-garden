import * as T from 'three'
import data from './surroundings.json' with {type:'json'}
import seen from './neighborhood.json' with {type:'json'}

// The houses, sheds, fences and streets around the garden. Volumes follow the same
// surroundings.json as the shadows and renders, details follow neighborhood.json.
const colors={
  kader:0xe9e4d8,glas:0x3c4b5c,staal:0x2c3338,grijs:0x59626a,zink:0x9a9fa1,beton:0xb9b8b1,paal:0x55585a,
  paneel:0x141a26,cel:0x1f2b44,wit:0xe6e6e2,groen:0x4f6636,
  weg:0x86716a,stoep:0xb9b4aa,tegel:0xaaa59d,gras:0x7f9354,perk:0x6d5a48,vlonder:0x9a7050,
  // Tints of the brick, timber and gravel textures.
  grind:0xcabda3,rood:0xf4e4dc,bruin:0x9a8f8c,donker:0xc4b1a9,plank:0xc2b19b,delen:0xe8dcc6
}
const tint=Object.fromEntries(Object.entries(colors).map(([k,c])=>[k,new T.Color(c)]))
const surface={rood:'brick',bruin:'brick',donker:'brick',plank:'wood',delen:'wood',pan:'tiles',grind:'grit'}
const ground={lawn:[0xe6ebe1,0x8b9a62],path:[0xd6dad1,0x9d9891]}

function repeating(width,height,paint){
  if(typeof document==='undefined')return null
  const c=document.createElement('canvas')
  c.width=width
  c.height=height
  paint(c.getContext('2d'))
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.anisotropy=8
  return map
}
// Four stretchers by sixteen courses. The tile covers 0,88 by 0,99 m.
const brickMap=()=>repeating(256,256,g=>{
  g.fillStyle='#b7aca0'
  g.fillRect(0,0,256,256)
  const shades=['#93523f','#80483a','#8d5b49','#724539','#9a5f48','#654843']
  for(let j=0;j<16;j++)for(let i=-1;i<4;i++){
    g.fillStyle=shades[(i*7+j*11+((i*j)&3)+7)%6]
    g.fillRect(i*64+(j%2)*32+1.5,j*16+1.5,61,13)
    if(i<0&&j%2)g.fillRect(3*64+32+1.5,j*16+1.5,61,13)
  }
})
// Six courses of pantiles, each with a hollow, a roll and a shadow below the lap. 1,8 by 2,1 m.
const tileMap=()=>repeating(256,256,g=>{
  const wave=g.createLinearGradient(0,0,32,0)
  for(const [at,color] of [[0,'#24262a'],[.18,'#393c41'],[.5,'#44474d'],[.72,'#5b5f66'],[.88,'#3d4045'],[1,'#1c1e21']])wave.addColorStop(at,color)
  for(let i=0;i<8;i++){
    g.save()
    g.translate(i*32,0)
    g.fillStyle=wave
    g.fillRect(0,0,32,256)
    g.restore()
  }
  for(let j=0;j<6;j++){
    const y=j*256/6,lap=g.createLinearGradient(0,y,0,y+256/6)
    lap.addColorStop(0,'rgba(0,0,0,.55)')
    lap.addColorStop(.12,'rgba(0,0,0,.12)')
    lap.addColorStop(1,'rgba(255,255,255,.06)')
    g.fillStyle=lap
    g.fillRect(0,y,256,256/6)
  }
})
// Eight boards of 14,5 cm with narrow gaps, 1,28 m wide.
const woodMap=()=>repeating(256,128,g=>{
  g.fillStyle='#4a4038'
  g.fillRect(0,0,256,128)
  const shades=['#b9a78f','#ab9880','#c0ae97','#a6937b','#b4a28b']
  for(let i=0;i<8;i++){
    g.fillStyle=shades[(i*3)%5]
    g.fillRect(i*32+1.5,0,29,128)
    g.fillStyle='rgba(70,52,38,.18)'
    for(let k=0;k<3;k++)g.fillRect(i*32+5+k*8+(i*5+k*3)%4,0,1.4,128)
  }
})

// Light speckles for gravel and grass, 1,6 m wide. The pattern is fixed, not random.
const speckle=(g,size,range)=>{
  g.fillStyle='#d0d0d0'
  g.fillRect(0,0,256,256)
  let seed=7
  const next=()=>(seed=(seed*16807)%2147483647)/2147483647
  for(let i=0;i<256*256/size/size*1.4;i++){
    const light=Math.round(205-range+next()*range*1.25)
    g.fillStyle=`rgb(${light},${light},${light})`
    g.beginPath()
    g.ellipse(next()*256,next()*256,size*.6,size*.42,next()*3,0,7)
    g.fill()
  }
}
const gritMap=()=>repeating(256,256,g=>speckle(g,6,95))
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

// Collects flat faces per surface, so that a building takes a few draw calls.
class Building{
  constructor(){
    this.lists={brick:[],tiles:[],wood:[],grit:[],paint:[]}
    this.boxes=[]
  }
  face(points,color){
    const [a,b,c]=points
    const n=new T.Vector3().crossVectors(new T.Vector3(...b).sub(new T.Vector3(...a)),new T.Vector3(...c).sub(new T.Vector3(...a))).normalize()
    const kind=surface[color]||'paint'
    const uv=p=>{
      const along=Math.abs(n.x)>.7?p[2]:p[0]
      if(kind==='tiles')return [(Math.abs(n.z)>.1?p[0]:p[2])/1.8,p[1]/1.3]
      if(kind==='grit')return [p[0]/1.6,p[2]/1.6]
      if(kind==='brick')return [along/.88,p[1]/.99]
      return color==='delen'?[p[1]/1.28,along]:[along/1.28,p[1]]
    }
    for(let i=1;i<points.length-1;i++)for(const p of [a,points[i],points[i+1]])
      this.lists[kind].push({p,n,uv:kind==='paint'?null:uv(p),color:tint[color]})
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
  extension(x1,x2,z1,z2,h,wall='bruin',edge='kader',top='grind'){
    this.solid(x1,x2,z1,z2,h)
    this.box(x1,x2,z1,z2,-.06,h-.1,wall)
    // A raised trim around the roof covering.
    this.box(x1-.03,x2+.03,z1-.03,z2+.03,h-.1,h-.05,edge)
    for(const [a,b,c,d] of [[x1-.03,x2+.03,z1-.03,z1+.12],[x1-.03,x2+.03,z2-.12,z2+.03],[x1-.03,x1+.12,z1,z2],[x2-.12,x2+.03,z1,z2]])
      this.box(a,b,c,d,h-.05,h,edge)
    this.box(x1+.12,x2-.12,z1+.12,z2-.12,h-.05,h-.02,top)
  }
  // An opening in a wall across z (axis 'z') or x, on the side the wall faces (-1 or 1).
  opening(axis,wall,side,u1,u2,y1,y2,kind,n=1){
    const put=(a,b,c,d,near,far,color)=>{
      const p=wall+side*near,q=wall+side*far,low=Math.min(p,q),high=Math.max(p,q)
      if(axis==='z')this.box(a,b,low,high,c,d,color)
      else this.box(low,high,a,b,c,d,color)
    }
    if(kind==='garage'){
      put(u1-.06,u2+.06,y1,y2+.06,0,.03,'staal')
      const rows=5,h=(y2-y1)/rows
      for(let i=0;i<rows;i++)put(u1,u2,y1+h*i+.012,y1+h*(i+1)-.012,.03,.05,'grijs')
      return
    }
    if(kind==='rolluik'){
      put(u1-.05,u2+.05,y1,y2,0,.05,'staal')
      const rows=9,h=(y2-y1)/rows
      for(let i=0;i<rows;i++)put(u1,u2,y1+h*i+.01,y1+h*(i+1)-.01,.05,.06,'grijs')
      put(u1-.07,u2+.07,y2-.02,y2+.16,0,.19,'staal')
      put(u1-.05,u2+.05,y1-.06,y1,0,.09,'beton')
      return
    }
    put(u1-.03,u2+.03,y1-.03,y2+.03,0,.03,kind==='deur'?'staal':'kader')
    if(kind==='deur'){
      put(u1+.04,u2-.04,y1,y2-.04,.03,.05,'grijs')
      put((u1+u2)/2-.16,(u1+u2)/2+.16,y1+1.05,y2-.4,.05,.055,'glas')
      return
    }
    if(kind==='raam')put(u1-.05,u2+.05,y1-.09,y1-.03,0,.09,'beton')
    const width=(u2-u1)/n
    for(let i=0;i<n;i++){
      const a=u1+width*i+.045,b=u1+width*(i+1)-.045
      put(a,b,y1+.05,y2-.05,.03,.036,'glas')
      // Opening lights have a second frame, set slightly forward.
      if(i===(kind==='pui'?n-2:0)&&(n>1||kind==='pui')){
        for(const [c,d,e,f] of [[a,a+.05,y1+.05,y2-.05],[b-.05,b,y1+.05,y2-.05],[a,b,y1+.05,y1+(kind==='pui'?.2:.1)],[a,b,y2-.1,y2-.05]])
          put(c,d,e,f,.036,.05,'kader')
      }
    }
  }
  house([x1,x2,z1,z2],[a1,a2,c1,c2],eave,ridge,alongX,wall='donker',gutters=true){
    this.solid(x1,x2,z1,z2,eave)
    this.solid(...(alongX?[a1,a2,c1+(c2-c1)*.25,c2-(c2-c1)*.25]:[a1+(a2-a1)*.25,a2-(a2-a1)*.25,c1,c2]),(eave+ridge)/2)
    this.box(x1,x2,z1,z2,-.06,eave,wall)
    this.box(x1-.012,x2+.012,z1-.012,z2+.012,-.06,.32,'bruin')
    const thick=.16,at=(p,q,y)=>alongX?[p,y,q]:[q,y,p]
    const [p1,p2,q1,q2]=alongX?[a1,a2,c1,c2]:[c1,c2,a1,a2]
    const [w1,w2]=alongX?[x1,x2]:[z1,z2],middle=(q1+q2)/2
    const put=(points,color,flip)=>this.face((flip!==alongX)?points:[...points].reverse(),color)
    const bar=(p,q,r,s,y1,y2,color)=>alongX?this.box(p,q,r,s,y1,y2,color):this.box(r,s,p,q,y1,y2,color)
    // Walls run up to the underside of the tiles.
    put([at(w1,q1,eave),at(w1,q2,eave),at(w1,middle,ridge-thick)],wall,false)
    put([at(w2,q1,eave),at(w2,q2,eave),at(w2,middle,ridge-thick)],wall,true)
    // Where a roof runs into its neighbour, the gutter stops at the wall.
    const g1=p1<w1-1?w1:p1,g2=p2>w2+1?w2:p2
    for(const [q,flip] of [[q1,true],[q2,false]]){
      put([at(p1,q,eave),at(p2,q,eave),at(p2,middle,ridge),at(p1,middle,ridge)],'pan',flip)
      put([at(p1,q,eave-thick),at(p2,q,eave-thick),at(p2,middle,ridge-thick),at(p1,middle,ridge-thick)],'kader',!flip)
      put([at(p1,q,eave-thick),at(p2,q,eave-thick),at(p2,q,eave),at(p1,q,eave)],'kader',flip)
      put([at(p1,q,eave-thick),at(p1,q,eave),at(p1,middle,ridge),at(p1,middle,ridge-thick)],'kader',flip)
      put([at(p2,q,eave-thick),at(p2,q,eave),at(p2,middle,ridge),at(p2,middle,ridge-thick)],'kader',!flip)
      if(gutters)bar(g1,g2,Math.min(q,q+(flip?-.12:.12)),Math.max(q,q+(flip?-.12:.12)),eave-.13,eave-.02,'zink')
    }
    bar(p1,p2,middle-.1,middle+.1,ridge-.05,ridge+.045,'staal')
  }
  // A flat sheet on a roof whose ridge runs along x.
  sheet(x1,x2,z1,z2,slope,raise,color){
    this.face([[x1,slope(z2)+raise,z2],[x2,slope(z2)+raise,z2],[x2,slope(z1)+raise,z1],[x1,slope(z1)+raise,z1]],color)
  }
  panels([x1,x2,z1,z2],slope){
    const n=Math.max(1,Math.round((x2-x1)/1.08)),m=Math.max(1,Math.round((z2-z1)/1.33)),w=(x2-x1)/n,d=(z2-z1)/m
    this.sheet(x1,x2,z1,z2,slope,.07,'paneel')
    for(let i=0;i<n;i++)for(let j=0;j<m;j++)
      this.sheet(x1+w*i+.025,x1+w*(i+1)-.025,z1+d*j+.02,z1+d*(j+1)-.02,slope,.085,'cel')
  }
  skylight([x1,x2,z1,z2],slope){
    this.sheet(x1-.07,x2+.07,z1-.07,z2+.07,slope,.09,'staal')
    this.sheet(x1,x2,z1,z2,slope,.105,'glas')
  }
  // side is the direction of the street or garden the dormer looks at.
  dormer([x1,x2],front,top,panes,slope,middle){
    const side=Math.sign(front-middle)
    let back=front
    while(slope(back)<top-.2)back-=side*.05
    const low=slope(front)-.1
    this.box(x1,x2,Math.min(front,back),Math.max(front,back),low,top-.14,'staal')
    this.box(x1-.1,x2+.1,Math.min(front+side*.15,back),Math.max(front+side*.15,back),top-.14,top,'kader')
    this.opening('z',front,side,x1+.1,x2-.1,low+.35,top-.22,'raam',panes)
  }
  fence(x1,z1,x2,z2,h=1.95){
    const alongX=Math.abs(x2-x1)>Math.abs(z2-z1),from=alongX?x1:z1,to=alongX?x2:z2,line=alongX?z1:x1
    const bar=(a,b,half,y1,y2,color)=>alongX?this.box(a,b,line-half,line+half,y1,y2,color):this.box(line-half,line+half,a,b,y1,y2,color)
    bar(from,to,.025,-.06,.2,'paal')
    bar(from,to,.022,.2,h-.03,'plank')
    bar(from,to,.04,h-.03,h,'zink')
    const n=Math.max(1,Math.round((to-from)/1.86))
    for(let i=0;i<=n;i++){
      const p=from+(to-from)*i/n
      bar(p-.05,p+.05,.05,-.06,h+.04,'paal')
    }
  }
  mesh(sources){
    const group=new T.Group(),materials=[]
    for(const [name,list] of Object.entries(this.lists)){
      if(!list.length)continue
      const g=new T.BufferGeometry(),set=(attribute,size,get)=>g.setAttribute(attribute,new T.Float32BufferAttribute(list.flatMap(get),size))
      set('position',3,v=>v.p)
      set('normal',3,v=>v.n.toArray())
      if(name!=='paint')set('uv',2,v=>v.uv)
      if(name!=='tiles')set('color',3,v=>v.color.toArray())
      const m=sources[name].clone()
      materials.push(m)
      group.add(new T.Mesh(g,m))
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
  const sources={
    brick:new T.MeshStandardMaterial({map:brickMap(),vertexColors:true,roughness:.95}),
    tiles:new T.MeshStandardMaterial({map:tileMap(),roughness:.7}),
    wood:new T.MeshStandardMaterial({map:woodMap(),vertexColors:true,roughness:.95}),
    grit:new T.MeshStandardMaterial({map:gritMap(),vertexColors:true,roughness:1}),
    paint:new T.MeshStandardMaterial({vertexColors:true,roughness:.75})
  }
  const buildings=[],add=(make,parent=group,fades=true)=>{
    const part=new Building()
    make(part)
    const mesh=part.mesh(sources)
    if(fades)buildings.push(mesh)
    parent.add(mesh)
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
  houses.forEach(({walls,roof,ridge:axis},i)=>add(part=>{
    const [x1,x2,z1,z2]=walls
    part.house(walls,roof,eave,ridge,axis==='x')
    for(const [at,...v] of behind.rear)if(at===i)part.opening('z',z1,-1,...v)
    for(const [at,...v] of behind.front)if(at===i)part.opening('z',z2,1,...v)
    for(const [at,side,...v] of behind.gables)if(at===i)part.opening('x',side<0?x1:x2,side,...v,'raam',1)
    if(axis==='x')furnish(part,i,pitch(roof[2],roof[3],eave,ridge),(roof[2]+roof[3])/2)
  }))
  extensions.forEach((v,i)=>add(part=>{
    part.extension(...v)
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
  const terraced=(part,name,[x1,x2],shift,first)=>{
    const own=x=>x+origin+shift<x1
    part.house([x1,x2,street,rear],[x1+(first?.12:-.35),x2+.4,street-.45,rear+.45],b.gutter,b.ridge,true,'rood')
    const [g1,g2]=terrace.gable.x.map(x=>x+origin+shift)
    part.house([g1,g2,street-.3,rear-4.8],[g1-.42,g2+.42,street-.72,rear-4.8],b.gutter,b.ridge-.03,false,'rood',false)
    for(const [a,c,...v] of terrace.gable.openings)part.opening('z',street-.3,-1,a+origin+shift,c+origin+shift,...v)
    for(const [a,c,...v] of terrace.front)if(!own(a))part.opening('z',street,-1,a+origin+shift,c+origin+shift,...v)
    for(const [,a,c,...v] of [...terrace.rear,...(first?[]:terrace.rearFirst.slice(0,2))])part.opening('z',rear,1,a+origin+shift,c+origin+shift,...v)
    for(const x of terrace.pipes)part.box(x+origin+shift-.04,x+origin+shift+.04,rear,rear+.1,b.H,b.gutter-.2,'wit')
    for(const x of terrace.vents)if(!own(x))part.box(x+origin+shift-.14,x+origin+shift+.14,rear-5.35,rear-5.05,9.7,10.42,'staal')
    furnish(part,name,slope,rear-4.8)
  }
  const patio=(part,x1,x2,z,shift,first)=>{
    for(const [,a,c,...v] of [...terrace.rearGround,...(first?[]:terrace.rearFirst.slice(2))]){
      const from=a+origin+shift,to=c+origin+shift,middle=(from+to)/2
      if(middle>x1&&middle<x2)part.opening('z',z,1,Math.max(from,x1+.15),Math.min(to,x2-.15),...v)
    }
  }
  add(part=>{
    terraced(part,'row',[b.W,row.end],terrace.shift[0],true)
    let start=b.W+.03
    for(const [x,z] of row.extensions){
      const corner=z===0
      part.extension(start,x,rear,z,b.H,corner?'bruin':'rood')
      patio(part,start,x,z,terrace.shift[0],true)
      start=x
    }
    part.extension(...row.garage,b.H)
    part.opening('z',row.garage[2],-1,row.garage[0]+.4,row.garage[1]-.35,.05,2.35,'garage')
  })
  add(part=>{
    const [x1,x2]=nextRow.walls,shift=terrace.shift[1]
    terraced(part,'nextRow',[x1,x2],shift,false)
    patio(part,38.91,44.4,rear,shift,false)
    nextRow.extensions.forEach((v,i)=>{
      part.extension(...v,b.H,i===2?'rood':'bruin')
      patio(part,v[0],v[1],v[3],shift,false)
      if(v[2]<rear)part.opening('z',v[2],-1,v[0]+.5,v[1]-.5,.05,2.35,'garage')
    })
  })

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
