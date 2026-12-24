import {steppingStones} from './design.mjs'

// The finish of pergola and shelter, as one whole with the light terrace and the vegetable
// beds. Only surfaces change. Every beam, post and floor keeps the outline of design.mjs,
// so the light study and the strength calculation still hold. Metres in the garden frame,
// x along the facade and z towards the rear.
export const looks={
  hout:{timber:'warm',title:'Warm hout'},
  zwart:{timber:'zwart',title:'Zwart en hout'}
}
// What lies under the shelter, with the stepping stones that lead to it and the strip
// along the terrace.
export const floors={
  natuursteen:{title:'Natuursteen'},
  travertijn:{title:'Travertijn'}
}
export const strips={met:{title:'Met'},zonder:{title:'Zonder'}}
export const defaults={look:'hout',floor:'natuursteen',strip:'met'}

// Paving behind the drain, over the full width of the lawn, so chairs at that side do not
// slide into the grass. The posts of the pergola come up through it, with open soil for the
// climbers. Fewer stepping stones fit in what remains of the lawn before the shelter.
export function stripPlan(L,plan){
  const {pergola:p,shelter:s}=plan,z=L.gz,z1=L.gz+.60,gap=s.z-z1
  const steps=steppingStones(gap).centres.map(c=>[s.pathX-.3,s.pathX+.3,z1+c-.2,z1+c+.2])
  const soil=[[p.posts[0][0]+.105,.17],[p.posts[1][0]-.005,.26]].map(([x,r])=>[x,p.posts[0][1]+.02,r,.12])
  return {area:[L.gx,L.gx1,z,z1],steps,soil,valid:p.valid&&s.valid&&gap>=.5}
}

// The olive tree in its pot stands next to the post, at the lawn side of the terrace. The
// way from the glass doors to the grey door and the gate stays clear of it.
export function olivePlan(L,plan,sets){
  const {pergola:p}=plan,{dining:d}=sets,radius=.23
  const x=L.px1+.055+radius,z=L.tz1-.36
  return {x,z,radius,valid:p.valid&&(!d.fits||d.x-d.length/2-x-radius>=.1)}
}
