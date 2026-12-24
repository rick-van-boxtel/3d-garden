import {soulac} from '../furniture.mjs'
import {loungeCushions} from './furnishing.mjs'
import {places} from './sofa.mjs'
import * as house from './house-plan.mjs'

// Every chair and every seat cushion, as a place to sit. Each has the shape that you can
// point at, in boxes [x1,x2,y1,y2,z1,z2], and the view once you sit there.
const ground=.05

// Look ahead from the seat, but turn the head towards `target` by at most `most` radians.
function view(x,z,[fx,fz],[tx,tz],most){
  const ahead=Math.atan2(-fx,-fz),wanted=Math.atan2(x-tx,z-tz)
  const turn=Math.atan2(Math.sin(wanted-ahead),Math.cos(wanted-ahead))
  return ahead+Math.max(-most,Math.min(most,turn))
}
// `back` lists the sides with a back rest, as directions [x,z] of length one.
function place(label,[x1,x2,z1,z2],{low,top,high,thick,back,eyes,shift=0,target,most=.7,pitch=-.08,leave=0}){
  const boxes=[[x1,x2,low,top,z1,z2]]
  for(const [x,z] of back)boxes.push([x>0?x2-thick:x1,x<0?x1+thick:x2,low,high,z>0?z2-thick:z1,z<0?z1+thick:z2])
  const length=Math.hypot(...back.reduce(([a,b],[c,d])=>[a+c,b+d],[0,0]))
  const ahead=[0,1].map(k=>-back.reduce((n,b)=>n+b[k],0)/length)
  const [x,z]=[(x1+x2)/2,(z1+z2)/2].map((v,k)=>v+shift*ahead[k])
  // From a sofa you get up towards the front, never over the back. `out` is where to look
  // for a free place to stand. At a table that is behind or beside the chair.
  const out=[x+leave*ahead[0],z+leave*ahead[1]]
  return {label,boxes,top,out,pose:{x,z,yaw:view(x,z,ahead,target,most),pitch,sit:eyes}}
}

function chairs(L,plan,{dining:d}){
  const corner=[plan.shelter.x+.6,plan.shelter.z+1.2],door=[(L.fixed+L.middle)/2,0]
  // The four chairs along the house look into the garden, the others at the house.
  return d.chairs.map(({x,z,sign})=>place('Aan tafel',[x-.25,x+.25,z-.26,z+.26],{
    low:ground+.10,top:ground+.488,high:ground+.83,thick:.10,back:[[0,sign]],eyes:1.22,shift:-.02,
    target:sign<0?corner:door,pitch:sign<0?-.06:0
  }))
}
function lounge({dining:d,lounge:b}){
  return loungeCushions(b).filter(c=>c.kind==='zit').map(({size:[w,h,l],at:[x,y,z],turn},i)=>{
    const [u,v]=turn[1]?[l,w]:[w,l]
    // The first cushion lies in the corner, with a back on both sides.
    const back=i?[turn[1]?[1,0]:[0,1]]:[[1,0],[0,1]]
    return place('Lounge',[x-u/2,x+u/2,z-v/2,z+v/2],{low:ground+.10,top:y+h/2,high:ground+soulac.height,thick:.25,
      back,eyes:1.17,shift:.06,target:[d.x+.2,0],pitch:-.03,leave:.7})
  })
}
function indoors(L){
  const target=[L.middle+.1,0],{floor}=house
  const sofa=places.map(({x,d,h,w,l,t})=>{
    const back=[]
    if(x<5.7)back.push([-1,0])
    if(d<1.9)back.push([0,1])
    return place('Op de bank',[x-w/2,x+w/2,-d-l/2,-d+l/2],{low:floor+.13,top:floor+h+t/2,high:floor+.96,thick:.27,
      back,eyes:1.17,shift:.06,target,most:1.05,pitch:-.07,leave:.7})
  })
  const table=[5.369,6.23].map(d=>place('Eettafel',[5.18,5.72,-d-.25,-d+.25],{low:floor+.05,top:floor+.511,high:floor+.98,
    thick:.12,back:[[1,0]],eyes:1.22,shift:-.05,target,most:1.5}))
  const angle=-24*Math.PI/180,[x,d]=[6.86,3.985]
  const swivel=place('Fauteuil',[x-.36,x+.36,-d-.34,-d+.34],{low:floor+.10,top:floor+.534,high:floor+1.0,thick:.14,
    back:[[-Math.sin(angle),-Math.cos(angle)]],eyes:1.20,target,most:1.05})
  // The bent shell stands around the seat, also at the sides.
  swivel.boxes=[[x-.36,x+.36,floor+.10,floor+.55,-d-.34,-d+.34],[x-.38,x+.38,floor+.36,floor+.95,-d-.36,-d-.05]]
  return [...sofa,...table,swivel]
}

// Distance along the ray to a box, or Infinity. A ray that starts inside does not hit.
function hit([o,d],box){
  let near=-Infinity,far=Infinity
  for(let k=0;k<3;k++){
    const a=box[2*k],b=box[2*k+1]
    if(!d[k]){if(o[k]<a||o[k]>b)return Infinity;continue}
    const t=(a-o[k])/d[k],u=(b-o[k])/d[k]
    near=Math.max(near,Math.min(t,u))
    far=Math.min(far,Math.max(t,u))
  }
  return near<=far&&near>0?near:Infinity
}

export function seats(L,plan,sets,{table,couch,shelter}){
  const {dining:d,lounge:b}=sets,s=plan.shelter
  const list=[...indoors(L),...(table?chairs(L,plan,sets):[]),...(couch?lounge(sets):[])]
  // What can stand between the eyes and a seat: walls and table tops.
  const solid=house.walls.map(([x1,x2,d1,d2])=>[x1,x2,0,house.ceiling,-d2,-d1])
  const kast=house.pieces.kast
  solid.push([kast[0],kast[1],0,house.floor+.93,-kast[3],-kast[2]],[4.41,5.465,house.floor+.72,house.floor+.766,-7.005,-4.815])
  if(table)solid.push([d.x-d.length/2,d.x+d.length/2,ground+d.height-.05,ground+d.height,d.z-d.width/2,d.z+d.width/2])
  if(couch){
    const r=soulac.diameter/2*.9
    solid.push([b.coffeeX-r,b.coffeeX+r,ground,ground+soulac.tableHeight,b.coffeeZ-r,b.coffeeZ+r])
  }
  if(shelter)solid.push([s.x+2.88,s.x+3,0,s.height,s.z,s.z+3],[s.x,s.x+3,0,s.height,s.z+2.88,s.z+3])
  // The seat that a ray from the eyes meets first, in world space.
  function pick(o,direction){
    const ray=[o,direction]
    let best=null,least=Math.min(...solid.map(box=>hit(ray,box)))
    // Only the glazing lets the ray through the rear wall.
    const wall=(-.12-o[2])/direction[2]
    if(wall>0){
      const x=o[0]+direction[0]*wall,y=o[1]+direction[1]*wall
      if(x<L.glass||x>L.end||y>L.doorTop)least=Math.min(least,wall)
    }
    for(const seat of list)for(const box of seat.boxes){
      const t=hit(ray,box)
      if(t<least){least=t;best=seat}
    }
    return best
  }
  return {list,pick}
}
