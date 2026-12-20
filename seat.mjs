import {direction} from './solar.mjs'

// A ray from a seated face to the nominal leaf plane. Positive X is right
// on the drawing when looking from the garden towards the rear facade.
export const canopyHeight=p=>p.height+.03
export function seatRay(position,bearing,p,seat){
  const [dx,dy,dz]=direction(position,bearing)
  if(dy<=0)return null
  const rise=canopyHeight(p)-1.20
  const x=p.width/2+rise*dx/dy,z=seat+rise*dz/dy
  const hit=x>=0&&x<=p.width&&z>=p.wallGap&&z<=p.depth
  return {x,z,hit}
}

export function seatTrack(day,bearing,p,seat){
  const path=[]
  let inside=false
  for(let m=540;m<=1020;m+=3){
    const q=seatRay(day.position(m),bearing,p,seat)
    if(q?.hit)path.push({move:!inside,...q})
    inside=!!q?.hit
  }
  return path
}
