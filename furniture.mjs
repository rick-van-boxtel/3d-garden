// Furniture coordinates are Y-up, in metres. Blender uses the same meshes.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const finishes={
  Meubelhout:'c59568',Groef:'75472d',Zand:'d7c8b0',Kussen:'c3b19f',Rug:'cdbcae',Bies:'a48e79',Zitting:'eee5d3',
  Kiezel:'888077',Aarde:'493b32',Blad0:'33532b',Blad1:'547334',Blad2:'819544',Blad3:'aaba55',
  Pluim:'e0c397',Bloei0:'f6f2d5',Bloei1:'d6df9e',Bloei2:'f3efeb',
  Messing:'b18a51',Koord:'73705a',Stel:'363e36',Rubber:'393632',Ivoor:'e2d5be'
}
export const styles={
  zwart:{title:'Zwart & eiken',note:'Donkere staanders met eiken latten en verticale planken.'},
  hout:{title:'Warm hout',note:'Houten balken met korte schuine schoren onder de hoeken.'},
  zand:{title:'Zand',note:'Een licht frame met zandkleurige latten en fijne houten ribben op de wanden.'}
}
export const soulac={width:2.43,side:2.43,depth:.715,height:.81,diameter:.75,tableHeight:.315}
export function placement(L,plan,pulled=false){
  const p=plan.pergola,s=plan.shelter
  const length=2.40,width=.95,height=.76
  // Keep the doorway and its full outward sweep clear. Four seats per long edge.
  const x=Math.min(p.x+p.width/2,L.fixed-.20-length/2)
  // Towards the lawn, so there is room to walk along the house. A chair that is pulled
  // out reaches exactly to the grass, over the grating of the drain.
  const z=L.gz-1.24
  const chairs=[]
  for(const sign of [-1,1])for(const offset of [-.90,-.30,.30,.90]){
    chairs.push({x:x+offset,z:z+sign*(.67+(pulled ? .30 : 0)),sign})
  }
  // Round the curved back rail outwards to the nearest centimetre.
  const front=chairs[0].z-.27,back=chairs[4].z+.27
  const right=x+length/2,left=x-length/2
  const fits=p.valid&&left>=p.x&&right<=p.x+p.width&&front>=L.tz&&back<=(pulled?L.gz:L.tz1)+1e-6
  const wall=s.x+s.width-.17,rear=s.z+s.depth-.17
  return {
    dining:{x,z,length,width,height,chairs,front,back,doorGap:L.fixed-right,grassGap:L.gz-back,wallGap:front,fits},
    lounge:{wall,rear,coffeeX:wall-1.42,coffeeZ:rear-1.42,
      fits:s.valid&&Math.max(soulac.width,soulac.side)<=s.width-.29,
      gap:1.42-soulac.depth-soulac.diameter/2}
  }
}

// Camera offsets relative to the table centres so the shot follows edited dimensions.
export function detailCameras({dining:d,lounge:s}){
  return {
    'tafel-detail':[[d.x+2.015,d.z+1.96,1.62],[d.x+.235,d.z-.01,.68],38],
    'lounge-detail':[[s.coffeeX-.935,s.coffeeZ-1.99,1.30],[s.coffeeX+.11,s.coffeeZ+.31,.40],40]
  }
}

// Material changes leave all bearing lines and the clearances to the fence intact.
export function styledParts(item,key,style){
  return item.parts.map(part=>{
    let [m]=part
    if(m==='Frame'&&style==='hout')m='Eik3'
    if(style==='zand'&&(m==='Frame'||(key==='pergola'&&m.startsWith('Eik'))))m='Ivoor'
    return [m,...part.slice(1)]
  })
}

const V=(...xyz)=>new T.Vector3(...xyz)
const vertical=V(0,1,0)
export function batch(){
  const groups=new Map()
  function add(name,g){
    if(!groups.has(name))groups.set(name,[])
    if(g.index){const flat=g.toNonIndexed();g.dispose();g=flat}
    if(name.startsWith('Eik')){
      const {uv,position:p,normal:n}=g.attributes
      for(let i=0;i<p.count;i++)uv.setXY(i,(Math.abs(n.getX(i))>.85?p.getZ(i):p.getX(i))/1.75,
        (Math.abs(n.getY(i))>.85?p.getZ(i):p.getY(i))/1.75)
    }
    groups.get(name).push(g)
  }
  function block(name,x,y,z,w,h,d,r=.004,turn=0,tilt=0){
    const g=r?new RoundedBoxGeometry(w,h,d,r>.025?3:1,r):new T.BoxGeometry(w,h,d)
    add(name,g.rotateX(tilt).rotateY(turn).translate(x,y,z))
  }
  function rod(name,a,b,r,n=10){
    const axis=b.clone().sub(a),center=a.clone().lerp(b,.5)
    add(name,new T.CylinderGeometry(r,r,axis.length(),n)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(vertical,axis.normalize()))
      .translate(...center.toArray()))
  }
  function tube(name,points,r,closed=false){
    // Extra points on straight runs stop the spline bulging between corners.
    if(closed)points=points.flatMap((p,i)=>{
      const next=points[(i+1)%points.length]
      return p.distanceTo(next)>.11?[p,p.clone().lerp(next,.08),p.clone().lerp(next,.92)]:[p]
    })
    const curve=new T.CatmullRomCurve3(points,closed)
    add(name,new T.TubeGeometry(curve,Math.max(closed?176:14,points.length*2),r,6,closed))
  }
  function finish(){
    return Array.from(groups,([material,parts])=>{
      const geometry=mergeGeometries(parts)
      parts.forEach(g=>g.dispose())
      return {material,geometry}
    })
  }
  return {add,block,rod,tube,finish}
}

// Sweep a small roundover around the entire outline. The flat face and the
// rolled edge share a tangent and one grain coordinate system (2.5 × 1.25 m).
export function topMesh(w,d,h,r,edge){
  const round=w===d&&r===w/2
  const steps=round?32:10,count=4*steps
  const positions=[],normals=[],uv=[],indices=[]
  function vertex(x,y,z,nx,ny,nz){
    positions.push(x,y,z)
    normals.push(nx,ny,nz)
    uv.push(.5+x/2.5,.5+(z-y)/1.25)
  }
  vertex(0,0,0,0,1,0)
  vertex(0,-h,0,0,-1,0)
  // Two quarter circles separated by a straight vertical edge.
  for(let row=0;row<8;row++){
    const angle=(row%4+(row<4?0:3))*Math.PI/6
    const a=Math.sin(angle),b=Math.cos(angle)
    const radius=r-edge+edge*a,y=(row<4?-edge:edge-h)+edge*b
    for(let i=0;i<count;i++){
      const corner=Math.floor(i/steps)
      const theta=(corner+(i%steps)/(round?steps:steps-1))*Math.PI/2
      const u=Math.cos(theta),v=Math.sin(theta)
      vertex((corner===0||corner===3?1:-1)*(w/2-r)+radius*u,y,(corner<2?1:-1)*(d/2-r)+radius*v,a*u,b,a*v)
      const k=2+row*count+i,next=2+row*count+(i+1)%count
      if(row===0)indices.push(0,next,k)
      else indices.push(k-count,next-count,k,k,next-count,next)
      if(row===7)indices.push(1,k,next)
    }
  }
  const g=new T.BufferGeometry()
  for(const [name,array,size] of [['position',positions,3],['normal',normals,3],['uv',uv,2]]){
    g.setAttribute(name,new T.Float32BufferAttribute(array,size))
  }
  return g.setIndex(indices)
}

// Slight crown on the seat, easing into the piping. Rotate after deformation.
export function upholstered(w,h,d,r,bulge){
  // Subdivide the entire face, including the flat centre of a rounded box.
  const g=new T.BoxGeometry(w,h,d,16,6,16)
  const inside=V(w/2-r,h/2-r,d/2-r)
  const lower=inside.clone().negate()
  const {position:p,normal:n}=g.attributes
  for(let i=0;i<p.count;i++){
    const sample=V().fromBufferAttribute(p,i)
    const core=sample.clone().clamp(lower,inside)
    const normal=sample.sub(core).normalize()
    const pos=core.addScaledVector(normal,r)
    p.setXYZ(i,pos.x,pos.y,pos.z)
    n.setXYZ(i,normal.x,normal.y,normal.z)
    const u=pos.x*2/w,v=pos.z*2/d
    const a=Math.max(0,1-u*u),b=Math.max(0,1-v*v),up=Math.max(0,n.getY(i))
    p.setY(i,p.getY(i)+bulge*a*b*up)
    const norm=V(n.getX(i)+4*bulge*u*b*up/w,n.getY(i),n.getZ(i)+4*bulge*v*a*up/d).normalize()
    n.setXYZ(i,norm.x,norm.y,norm.z)
  }
  return g
}

// Section through the cushion's rounded corner at the height of the welt.
// Keep the thread tangent to the fabric all the way around each bend.
function piping(w,h,d,r,lift,place){
  const radius=Math.sqrt(r*r-Math.max(0,lift-h/2+r)**2)
  const points=[]
  for(let i=0;i<4;i++)for(let j=0;j<=5;j++){
    const a=(i+j/5)*Math.PI/2
    const u=(i===0||i===3?1:-1)*(w/2-r)+radius*Math.cos(a)
    const v=(i<2?1:-1)*(d/2-r)+radius*Math.sin(a)
    points.push(place(u,lift,v))
  }
  return points
}

export function diningSet(table){
  const {add,block,rod,tube,finish}=batch()
  const {length,width,height,x,z}=table
  const floor=.05,top=floor+height
  add('Meubelhout',topMesh(length,width,.042,.085,.006).translate(x,top,z))
  for(const sign of [-1,1]){
    block('Stel',x,top-.083,z+sign*.325,2.14,.085,.044)
    const legX=x+sign*.665
    block('Stel',legX,floor+.027,z,.095,.040,.76,.006)
    block('Stel',legX,top-.055,z,.118,.026,.824,.003)
    for(const side of [-1,1]){
      const angle=side*.09
      block('Rubber',legX,floor+.004,z+side*.331,.078,.008,.072,.003)
      for(const end of [-1,1]){
        const bolt=dx=>V(legX+sign*dx,top-.09,z+side*.325+end*.012)
        rod('Kiezel',bolt(.045),bolt(.049),.006,6)
      }
      block('Stel',legX,floor+.37,z+side*.315,.09,.69,.048,.006,0,angle)
    }
  }
  for(const {x:cx,z:cz,sign:s} of table.chairs){
    const point=(u,y,v)=>V(cx+u,floor+y,cz+s*v)
    block('Stel',cx,floor+.39,cz,.47,.045,.45,.022)
    add('Zitting',upholstered(.466,.079,.445,.038,.009).translate(cx,floor+.441,cz-.008*s))
    const welt=piping(.466,.079,.445,.038,.008,(u,y,v)=>point(u,.441+y,v-.008))
    tube('Bies',welt,.0028,true)
    for(const u of [-1,1])for(const v of [-1,1]){
      rod('Stel',point(u*.227,.01,v*.226),point(u*.188,.395,v*.177),.014)
      rod('Rubber',point(u*.227,0,v*.226),point(u*.227,.016,v*.226),.015)
    }
    // A continuous curved top rail, narrow woven cords and an open low arm.
    const wrap=(t,high)=>{
      const a=t*1.95
      return point(Math.sin(a)*(high ? .248 : .23),high ? .815-.168*t*t : .393,Math.cos(a)*(high?.253:.224))
    }
    for(const high of [false,true])tube('Stel',Array.from({length:15},(_,i)=>wrap(i/7-1,high)),.013)
    for(let i=-16;i<=16;i++)rod(i%16===0?'Stel':'Koord',wrap(i/16,false),wrap(i/16,true),i%16===0?.012:.006,7)
    // Six fine wefts alternate over and under the vertical cords.
    for(let row=0;row<6;row++){
      const points=[]
      for(let i=-16;i<=16;i++){
        const t=i/16,offset=((i+row)%2?.008:-.008)
        points.push(wrap(t,false).lerp(wrap(t,true),.56+row*.073)
          .add(V(Math.sin(t*1.95)*offset,0,s*Math.cos(t*1.95)*offset)))
      }
      tube('Koord',points,.0035)
    }
  }
  return finish()
}

export function loungeSet({wall,rear,coffeeX,coffeeZ}){
  const {add,block,rod,tube,finish}=batch()
  const {depth:d,width,side,diameter,tableHeight}=soulac
  const floor=.05,r=diameter/2
  // Both runs share one square corner cushion. Rounded shelves cap the free ends.
  for(const alongX of [true,false]){
    const len=alongX?width:side
    const turn=alongX?0:Math.PI/2
    const at=(u,h,v)=>alongX?V(wall-u,floor+h,rear-v):V(wall-v,floor+h,rear-u)
    const box=(name,u,h,v,l,b,w,rad=.012,tilt=0)=>block(name,...at(u,h,v).toArray(),l,b,w,rad,turn,tilt)
    const start=alongX?0:d
    const shelf=.245
    box('Zand',(len+start-shelf)/2,.231,d/2,len-start-shelf,.06,d-.018,.022)
    for(const u of (alongX?[.065,d+.04,1.43,len-shelf-.035]:[d+.04,1.43,len-shelf-.035])){
      for(const v of [.071,d-.071]){
        rod('Zand',at(u,.009,v),at(u,.22,v),.021,12)
        rod('Rubber',at(u,0,v),at(u,.012,v),.020,12)
      }
    }
    const deck=at(len-shelf/2,.259,d/2)
    add('Meubelhout',topMesh(d,shelf,.035,.077,.004).rotateY(turn+Math.PI/2).translate(...deck.toArray()))
    for(const v of [.115,d-.115])box('Zand',len-shelf,.211,v,.34,.028,.044,.006)
    for(const u of [.071,.147]){
      rod('Groef',at(len-u,.2584,.018),at(len-u,.2584,d-.018),.0014,6)
    }
    for(let i=alongX?0:1;i<3;i++){
      const step=(len-shelf-d)/2
      const u=i?d+(i-.5)*step:d/2,sz=i?step:d
      add('Kussen',upholstered(sz-.008,.155,d-.018,.061,.014)
        .rotateY(turn).translate(...at(u,.337,d/2).toArray()))
      const seam=piping(sz-.008,.155,d-.018,.061,.044,(x,y,z)=>at(u+x,.337+y,d/2+z))
      tube('Bies',seam,.0035,true)
    }
    for(const u of [.18,1.07,len-shelf-.08])rod('Zand',at(u,.245,.097),at(u,.676,.025),.015)
    rod('Zand',at(.10,.674,.025),at(len-shelf-.04,.674,.025),.016)
    const offset=alongX ? .026 : .222
    const pitch=(len-shelf-offset)/3
    for(let i=0;i<3;i++){
      const u=offset+(i+.5)*pitch
      const centre=at(u,soulac.height-.223,.137)
      const position=p=>p.applyAxisAngle(V(1,0,0),.191).applyAxisAngle(vertical,turn).add(centre)
      add('Rug',upholstered(pitch-.009,.165,.448,.072,.024)
        .rotateX(.191-Math.PI/2).rotateY(turn).translate(...centre.toArray()))
      const seam=piping(pitch-.009,.165,.448,.072,.052,(x,y,z)=>position(V(x,z,-y)))
      tube('Bies',seam,.0035,true)
    }
  }
  // 75 cm circular top and four sand-coloured legs.
  const center=(x,y,z)=>V(coffeeX+x,floor+y,coffeeZ+z)
  rod('Zand',center(0,tableHeight-.049,0),center(0,tableHeight-.022,0),r-.005,96)
  for(let i=0;i<4;i++){
    const a=Math.PI/4+i*Math.PI/2
    rod('Zand',center(.281*Math.sin(a),.0014,.281*Math.cos(a)),center(.266*Math.sin(a),tableHeight-.04,.266*Math.cos(a)),.024,14)
  }
  add('Meubelhout',topMesh(diameter,diameter,.022,r,.004).translate(coffeeX,floor+tableHeight,coffeeZ))
  // Recessed-looking hairlines follow the chords, without stepped board ends.
  for(let i=-6;i<=6;i++){
    const z=i*.052,half=Math.sqrt((r-.005)**2-z*z)
    block('Groef',coffeeX,floor+tableHeight-.0004,coffeeZ+z,2*half,.001,.0024,0)
  }
  return finish()
}

export function accents(item,key,style){
  const {block,add,finish}=batch()
  const isHouse=key==='pergola'
  if(style==='hout'){
    const y=item.clear+.05
    for(const [x,z] of item.posts){
      const dir=x<item.x+item.width/2?1:-1
      if(!isHouse&&z>item.z+1)continue
      add('Eik2',new T.BoxGeometry(.535,.093,.092).rotateZ(dir*Math.PI/4).translate(x+dir*.223,y-.187,z))
    }
  }
  if(style==='zand'&&!isHouse){
    const right=item.x+3,back=item.z+3
    for(let i=0;i<46;i++){
      const a=.15+.06*i
      block('Eik4',item.x+a,1.20,back-.126,.032,2.29,.032,0)
      block('Eik4',right-.126,1.20,item.z+a,.032,2.29,.032,0)
    }
  }
  return finish()
}
