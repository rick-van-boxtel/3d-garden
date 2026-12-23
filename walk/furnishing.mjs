import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {topMesh,soulac} from '../furniture.mjs'
import {V,joined,kit,mitred,pad,placed,rounded,seeded} from './cloth.mjs'

// Close-up versions of the outdoor furniture. Every outline, height and position is
// that of furniture.mjs, which the editor and the light study use.

const up=V(0,1,0)
function block(add,name,x,y,z,w,h,d,r=.004,tilt=0,turn=0){
  add(name,new RoundedBoxGeometry(w,h,d,r>.01?3:2,Math.min(r,w/2,h/2,d/2)*.999).rotateX(tilt).rotateY(turn).translate(x,y,z))
}

// Divide a table top into the face, with its long grain, and the two sawn ends.
export function endGrain(g){
  const {position:p,normal:n,uv}=g.attributes,rest=[],ends=[]
  for(let i=0;i<g.index.count;i+=3){
    const t=[0,1,2].map(k=>g.index.getX(i+k))
    ;(t.every(k=>Math.abs(n.getX(k))>.75*Math.hypot(n.getX(k),n.getZ(k))&&Math.abs(n.getY(k))<.99)?ends:rest).push(...t)
  }
  const cut=g.clone()
  for(let i=0;i<uv.count;i++)cut.attributes.uv.setXY(i,.5+p.getZ(i)/1.25,p.getY(i)/.06)
  g.setIndex(rest)
  cut.setIndex(ends)
  // Drop the vertices that the ends do not use.
  const small=cut.toNonIndexed()
  cut.dispose()
  return [g,small]
}

// A top made of separate slats, cut along an outline. `half(v)` is half the length of
// the top at a distance v from its centre line. The top face lies at y = 0.
export function slats(half,wide,count,gap,h,seed=1){
  const random=seeded(seed),pitch=wide/count,out=[],ease=.0016
  for(let i=0;i<count;i++){
    const a=-wide/2+i*pitch+(i?gap/2:0)+ease,b=-wide/2+(i+1)*pitch-(i<count-1?gap/2:0)-ease
    const right=[]
    for(let k=0;k<=8;k++){
      const v=a+(b-a)*k/8,x=half(v)-ease
      if(x>.004)right.push([x,v])
    }
    if(right.length<2)continue
    const shape=new T.Shape([...right,...right.slice().reverse().map(([x,v])=>[-x,v])].map(q=>new T.Vector2(...q)))
    const g=new T.ExtrudeGeometry(shape,{depth:h-2*ease,bevelSize:ease,bevelThickness:ease,bevelSegments:1})
      .rotateX(Math.PI/2).translate(0,-ease,0)
    const {position:p,normal:n,uv}=g.attributes,[u0,v0]=[random(),random()]
    for(let k=0;k<uv.count;k++)uv.setXY(k,u0+p.getX(k)/1.6,v0+(Math.abs(n.getY(k))>.6?p.getZ(k):p.getY(k)+p.getZ(k))/.8)
    out.push(g)
  }
  return out
}

function chair(rough){
  const {add,rod,tube,finish}=kit(rough)
  const seat=.392,span=1.95
  // The rail runs around the back, bends down in front and ends as the front legs.
  const low=t=>V(.228*Math.sin(span*t),seat,.222*Math.cos(span*t))
  const high=t=>V(.248*Math.sin(span*t),.815-.168*t*t,.253*Math.cos(span*t))
  const bend=s=>[V(s*.231,.634,-.133),V(s*.230,.611,-.162),V(s*.228,.565,-.177),V(s*.226,.40,-.187),V(s*.227,.012,-.226)]
  const rail=[...bend(-1).reverse(),...Array.from({length:21},(_,i)=>high(i/10-1)),...bend(1)]
  tube('Stel',rail,.0125,{steps:68,sides:8})
  // Seat frame, a deck below the cushion and the splayed rear legs.
  tube('Stel',Array.from({length:28},(_,i)=>{
    const a=i*Math.PI/14,c=Math.cos(a),s=Math.sin(a),k=(c**4+s**4)**-.25
    return V(.222*c*k,seat,.212*s*k)
  }),.0115,{closed:true,steps:56,sides:7})
  block(add,'Stel',0,seat+.004,0,.43,.010,.40,.004)
  for(const s of [-1,1]){
    rod('Stel',V(s*.188,seat,.177),V(s*.227,.012,.226),.0128,12,.0100)
    for(const z of [-1,1])rod('Rubber',V(s*.227,0,z*.226),V(s*.227,.017,z*.226),.0140,12)
    tube('Stel',[low(s*.43),low(s*.43).lerp(high(s*.43),.5).add(V(s*.004,0,.004)),high(s*.43)],.0085,{steps:4})
  }
  // Cord from rail to seat frame, tied around both, with six cross threads.
  const strands=33,at=i=>(2*i/(strands-1)-1)*.965
  const back=(t,f)=>{
    const p=low(t).lerp(high(t),f),bow=.007*Math.sin(Math.PI*f)
    return p.add(V(bow*Math.sin(span*t),0,bow*Math.cos(span*t)))
  }
  const ringed=(point,t,r)=>{
    if(rough)return
    const axis=point(Math.min(1,t+.01)).sub(point(Math.max(-1,t-.01))).normalize()
    add('Wikkel',new T.TorusGeometry(r,.0046,5,8)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,0,1),axis)).translate(...point(t).toArray()))
  }
  for(let i=0;i<strands;i++){
    const t=at(i)
    ringed(high,t,.0136)
    ringed(low,t,.0126)
    tube('Koord',[0,.33,.66,1].map(f=>back(t,f)),.0050,{steps:3,sides:6})
  }
  tube('Stel',Array.from({length:17},(_,i)=>low(i/8-1)),.0095,{steps:34,sides:7})
  for(let row=0;row<6;row++){
    const points=[]
    for(let i=0;i<strands;i++){
      const t=at(i),side=(i+row)%2?1:-1
      points.push(back(t,.53+row*.075).add(V(side*.0048*Math.sin(span*t),0,side*.0048*Math.cos(span*t))))
    }
    tube('Koord',points,.0036,{steps:3*strands-3,sides:5})
  }
  // The cushion lies within the round back and the arms, clear of the cord.
  const wide=.402,deep=.400
  const seatPad=pad(wide,.074,deep,{warp:rounded(wide,deep),r:.031,crown:.010,belly:.003,dent:.004,gather:.0013,seed:3,cell:rough?.08:.034,open:true})
  add('Zitstof',seatPad.geometry.translate(0,.441,-.006))
  if(!rough)for(const y of [.022,-.022])
    tube('Zitbies',seatPad.ring(y,.0016).map(p=>p.add(V(0,.441,-.006))),.0027,{closed:true,steps:72,sides:4})
  return finish()
}

function dining(table,rough){
  const {add,rod,finish}=kit(rough),{length,width,height,x,z}=table
  const floor=.05,top=floor+height
  const [face,ends]=endGrain(topMesh(length,width,.042,.085,.006))
  add('Blad',face.translate(x,top,z))
  add('Kopblad',ends.translate(x,top,z))
  for(const sign of [-1,1]){
    block(add,'Stel',x,top-.083,z+sign*.325,2.14,.080,.040,.005)
    const legX=x+sign*.665
    block(add,'Stel',legX,floor+.029,z,.095,.040,.76,.007)
    block(add,'Stel',legX,top-.0475,z,.150,.008,.824,.003)
    for(const side of [-1,1]){
      block(add,'Stel',legX,floor+.375,z+side*.315,.09,.67,.048,.007,side*.09)
      // Weld seam where the leg meets the foot.
      block(add,'Stel',legX,floor+.051,z+side*.344,.096,.007,.056,.0035,side*.09)
      rod('Rubber',V(legX,floor,z+side*.331),V(legX,floor+.012,z+side*.331),.021,18)
      for(const end of [-1,1]){
        const bolt=(dx,dy=0)=>V(legX+end*.057+dx,top-.0515-dy,z+side*.375)
        rod('Bout',bolt(0),bolt(0,.005),.0085,6)
        rod('Bout',bolt(0),bolt(0,.0015),.0125,16)
      }
    }
  }
  const one=chair(rough),random=seeded(77)
  for(const {x:cx,z:cz,sign:s} of table.chairs){
    // Nobody puts eight chairs back perfectly straight.
    const turn=(s<0?Math.PI:0)+random(-.022,.022)
    for(const {material,geometry} of one)
      add(material,geometry.clone().rotateY(turn).translate(cx,floor,cz))
  }
  one.forEach(({geometry})=>geometry.dispose())
  return finish()
}

// The seats lie side by side on the frame. The backs stand on the seats, and the ones
// that meet in the corner touch without passing through each other.
export function loungeCushions({wall,rear}){
  const {depth:d,width,side}=soulac,shelf=.245,lean=.191,list=[]
  let seed=20
  for(const alongX of [true,false]){
    const len=alongX?width:side,turn=alongX?0:Math.PI/2
    const at=(u,h,v)=>alongX?[wall-u,.05+h,rear-v]:[wall-v,.05+h,rear-u]
    for(let i=alongX?0:1;i<3;i++){
      const step=(len-shelf-d)/2,u=i?d+(i-.5)*step:d/2,w=(i?step:d)-.012
      list.push({kind:'zit',size:[w,.155,d-.016],at:at(u,.337,d/2),turn:[0,turn,0],
        options:{r:.040,crown:.012,belly:.002,dent:i?.010:.004,gather:.0018,creases:i?3:1,seed:seed++,open:true}})
    }
    const offset=alongX?.026:.262,pitch=(len-shelf-offset)/3
    for(let i=0;i<3;i++){
      const w=pitch-.012
      list.push({kind:'rug',size:[w,.150,.386],at:at(offset+(i+.5)*pitch,.614,.142),turn:[lean-Math.PI/2,turn,0],
        options:{r:.054,crown:.022,belly:.002,dent:.007,gather:.0020,creases:4,crease:.0045,seed:seed++,
          warp:!alongX&&!i?mitred(w,lean,-1):undefined}})
    }
  }
  return list
}

function lounge(layout,rough){
  const {wall,rear,coffeeX,coffeeZ}=layout
  const {add,rod,tube,finish}=kit(rough),cell=rough?.09:.025
  const {depth:d,width,side,diameter,tableHeight}=soulac,floor=.05,r=diameter/2
  for(const alongX of [true,false]){
    const len=alongX?width:side,turn=alongX?0:Math.PI/2,start=alongX?0:d,shelf=.245
    const at=(u,h,v)=>alongX?V(wall-u,floor+h,rear-v):V(wall-v,floor+h,rear-u)
    const box=(name,u,h,v,l,b,w,rad)=>block(add,name,...at(u,h,v).toArray(),l,b,w,rad,0,turn)
    box('Zand',(len+start-shelf)/2,.231,d/2,len-start-shelf,.056,d-.018,.020)
    for(const u of alongX?[.065,d+.04,1.43,len-shelf-.035]:[d+.04,1.43,len-shelf-.035]){
      for(const v of [.071,d-.071]){
        rod('Zand',at(u,.010,v),at(u,.215,v),.0185,18,.0215)
        // Collar where the leg enters the frame, and a glide below it.
        rod('Zand',at(u,.194,v),at(u,.205,v),.0245,18)
        rod('Rubber',at(u,0,v),at(u,.012,v),.0175,16)
      }
    }
    // Teak side table on two brackets, in three boards with rounded outer corners.
    const deck=at(len-shelf/2,.259,d/2),corner=.077
    const half=v=>{
      const over=Math.abs(v)-(shelf/2-corner)
      return over>0?d/2-corner+Math.sqrt(Math.max(0,corner*corner-over*over)):d/2
    }
    for(const g of slats(half,shelf,3,.005,.030,31+alongX))
      add('Latten',g.rotateY(turn+Math.PI/2).translate(...deck.toArray()))
    for(const v of [.115,d-.115])box('Zand',len-shelf,.212,v,.34,.026,.044,.006)
    // One bent tube carries the cushions of the back.
    const end=len-shelf-.045
    tube('Zand',[at(.085,.245,.097),at(.085,.52,.047),at(.087,.625,.031),at(.105,.664,.026),at(.16,.674,.025),at(.6,.674,.025),
      at(1.2,.674,.025),at(end-.075,.674,.025),at(end-.02,.664,.026),at(end-.002,.625,.031),at(end,.52,.047),at(end,.245,.097)],.0155,{steps:70,sides:10})
    rod('Zand',at(1.07,.245,.097),at(1.07,.672,.026),.013,12)
  }
  for(const {options,size,at:p,turn} of loungeCushions(layout)){
    const shape=pad(...size,{...options,cell}),matrix=placed(...p,turn)
    if(!rough)for(const y of [.052,-.052])
      tube('Bies',shape.ring(y,.0006).map(q=>q.applyMatrix4(matrix)),.0036,{closed:true,steps:80,sides:5})
    add('Stof',shape.geometry.applyMatrix4(matrix))
  }
  // Round teak table on a powder-coated base.
  const centre=(x,y,z)=>V(coffeeX+x,floor+y,coffeeZ+z)
  for(const g of slats(v=>Math.sqrt(Math.max(0,r*r-v*v)),diameter,13,.005,.022,9))
    add('Latten',g.translate(coffeeX,floor+tableHeight,coffeeZ))
  rod('Zand',centre(0,tableHeight-.050,0),centre(0,tableHeight-.0245,0),r-.012,72)
  rod('Groef',centre(0,tableHeight-.0245,0),centre(0,tableHeight-.0225,0),r-.014,48)
  for(let i=0;i<4;i++){
    const a=Math.PI/4+i*Math.PI/2,s=Math.sin(a),c=Math.cos(a)
    rod('Zand',centre(.281*s,.010,.281*c),centre(.266*s,tableHeight-.04,.266*c),.0185,18,.0235)
    rod('Rubber',centre(.281*s,0,.281*c),centre(.281*s,.012,.281*c),.0175,16)
  }
  return finish()
}

// Too small or too thin to matter in the shadow map.
const fine=new Set(['Bies','Zitbies','Wikkel','Bout','Kopblad','Groef'])
// While a day plays, the shadows are redrawn for every frame. One light mesh casts
// them for the entire set.
const withShadow=make=>layout=>{
  const pieces=make(layout,false),rough=make(layout,true).filter(({material})=>!fine.has(material))
  pieces[0].shadow=joined(rough.map(({geometry})=>geometry))
  return pieces
}
export const fineDining=withShadow(dining),fineLounge=withShadow(lounge)
