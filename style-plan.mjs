// The finish of pergola and shelter, as one whole with the light terrace and the vegetable
// beds. Only surfaces change. Every beam, post and floor keeps the outline of design.mjs,
// so the light study and the strength calculation still hold. An optional screen at the
// end of the dining table hides part of the vegetable beds from the terrace. Metres in the
// garden frame, x along the facade and z towards the rear.
export const looks={
  hout:{timber:'warm',title:'Warm hout'},
  zwart:{timber:'zwart',title:'Zwart en hout'}
}
// What lies under the shelter, with the stepping stones that lead to it. A pattern in the
// lawn is too busy, so there the path is plain travertine.
export const floors={
  tegels:{floor:null,path:null,title:'Als terras'},
  travertijn:{floor:'travertijn',path:'travertijn',title:'Travertijn'},
  zand:{floor:'zand',path:'zand',title:'Zand'},
  patroon:{floor:'patroon',path:'travertijn',title:'Patroon'}
}
export const screens={
  open:{height:0,title:'Open'},
  potten:{height:1.80,depth:.46,title:'Potten'},
  latten:{height:1.80,depth:.16,title:'Latten'}
}
export const defaults={look:'hout',floor:'tegels',screen:'open'}

// Stands on the terrace, on the line of the pergola. Both ends stay open: towards the
// house to walk to the grey door, at the lawn for the drain and the post with the climber.
export function screenPlan(L,plan,sets,kind){
  const {height,depth=0}=screens[kind],{pergola:p}=plan,{dining:d}=sets
  const x1=p.x+.07,x0=x1-depth,z0=L.tz+1.17,z1=L.tz1-.03
  const valid=height>0&&p.valid&&z1-z0>=1.2&&x0-L.tx>=1.2&&(!d.fits||d.x-d.length/2-x1>=.1)
  return {x0,x1,z0,z1,height,valid,boxes:valid?[[x0,x1,z0,z1]]:[]}
}
