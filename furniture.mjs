// Furniture coordinates are Y-up, in metres. Blender uses the same meshes.
import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

export const finishes={
  Zand:'d7c8b0',Kussen:'c3b19f',Rug:'cdbcae',Bies:'aa9987',Zitting:'eee5d3',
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
  const z=(L.tz+L.tz1)/2
  const chairs=[]
  for(const sign of [-1,1])for(const offset of [-.90,-.30,.30,.90]){
    chairs.push({x:x+offset,z:z+sign*(.67+(pulled ? .30 : 0)),sign})
  }
  // Round the curved back rail outwards to the nearest centimetre.
  const front=chairs[0].z-.27,back=chairs[4].z+.27
  const right=x+length/2,left=x-length/2
  const fits=p.valid&&left>=p.x&&right<=p.x+p.width&&front>=L.tz&&back<=L.tz1
  const wall=s.x+s.width-.17,rear=s.z+s.depth-.17
  return {
    dining:{x,z,length,width,height,chairs,front,back,doorGap:L.fixed-right,grassGap:L.tz1-back,wallGap:front,fits},
    lounge:{wall,rear,coffeeX:wall-1.42,coffeeZ:rear-1.42,
      fits:s.valid&&Math.max(soulac.width,soulac.side)<=s.width-.29,
      gap:1.42-soulac.depth-soulac.diameter/2}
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
const timber=i=>'Eik'+[2,3,1,3,2,4][i%6]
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
    const curve=new T.CatmullRomCurve3(points,closed)
    add(name,new T.TubeGeometry(curve,Math.max(14,points.length*2),r,6,closed))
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

export function diningSet(table){
  const {block,rod,tube,finish}=batch()
  const {length,width,height,x,z}=table
  const floor=.05,top=floor+height
  for(let i=0;i<8;i++){
    block(timber(i),x,top-.021,z-width/2+(i+.5)*width/8,length,.042,width/8-.004,.007)
  }
  for(const sign of [-1,1]){
    block('Stel',x,top-.083,z+sign*.325,2.14,.085,.044)
    const legX=x+sign*.665
    block('Stel',legX,floor+.022,z,.095,.044,.76,.006)
    for(const side of [-1,1]){
      const angle=side*.09
      block('Stel',legX,floor+.37,z+side*.315,.09,.69,.048,.006,0,angle)
    }
  }
  for(const {x:cx,z:cz,sign:s} of table.chairs){
    const point=(u,y,v)=>V(cx+u,floor+y,cz+s*v)
    block('Stel',cx,floor+.39,cz,.47,.045,.45,.022)
    block('Zitting',cx,floor+.441,cz-.008*s,.466,.079,.445,.038)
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
  }
  return finish()
}

export function loungeSet({wall,rear,coffeeX,coffeeZ}){
  const {block,rod,tube,finish}=batch()
  const {depth:d,width,side,diameter,tableHeight}=soulac
  const floor=.05,r=diameter/2
  // Both runs share one square corner cushion. Short slatted shelves cap the free ends.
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
    for(let k=0;k<8;k++){
      const v=(k+.5)*d/8
      const extra=shelf-.09+.09*Math.sqrt(1-(2*v/d-1)**2)
      box(timber(k),len-shelf+extra/2,.241,v,extra,.035,d/8-.004,.006)
    }
    for(let i=alongX?0:1;i<3;i++){
      const step=(len-shelf-d)/2
      const u=i?d+(i-.5)*step:d/2,sz=i?step:d
      box('Kussen',u,.337,d/2,sz-.008,.155,d-.018,.061)
      // Slightly inset piping follows the rounded seat edges.
      const seam=[]
      for(let j=0;j<4;j++)for(let k=0;k<=4;k++){
        const a=(j+k/4)*Math.PI/2
        seam.push(at(u+(j===0||j===3?1:-1)*(sz/2-.078)+.065*Math.cos(a),
          .381,d/2+(j<2?1:-1)*(d/2-.083)+.065*Math.sin(a)))
      }
      tube('Bies',seam,.0027,true)
    }
    for(const u of [.18,1.07,len-shelf-.08])rod('Zand',at(u,.245,.097),at(u,.676,.025),.015)
    rod('Zand',at(.10,.674,.025),at(len-shelf-.04,.674,.025),.016)
    const offset=alongX ? .026 : .222
    const pitch=(len-shelf-offset)/3
    for(let i=0;i<3;i++){
      const u=offset+(i+.5)*pitch
      box('Rug',u,soulac.height-.223,.137,pitch-.009,.448,.165,.072,.191)
    }
  }
  // 75 cm circular slatted top and four sand-coloured legs.
  const center=(x,y,z)=>V(coffeeX+x,floor+y,coffeeZ+z)
  rod('Zand',center(0,tableHeight-.049,0),center(0,tableHeight-.022,0),r,72)
  for(let i=0;i<4;i++){
    const a=Math.PI/4+i*Math.PI/2
    rod('Zand',center(.281*Math.sin(a),.0014,.281*Math.cos(a)),center(.266*Math.sin(a),tableHeight-.04,.266*Math.cos(a)),.024,14)
  }
  for(let i=0;i<15;i++){
    const z=(i-7)*.0495
    const half=Math.sqrt((r-.005)**2-(Math.abs(z)+.013)**2)
    block(timber(i),coffeeX,floor+tableHeight-.011,coffeeZ+z,2*half,.022,.046,.006)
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
