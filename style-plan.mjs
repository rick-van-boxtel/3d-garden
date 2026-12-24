// The finish of pergola and shelter, as one whole with the light terrace and the vegetable
// beds. Only surfaces change. Every beam, post and floor keeps the outline of design.mjs,
// so the light study and the strength calculation still hold. Metres in the garden frame,
// x along the facade and z towards the rear.
export const looks={
  hout:{timber:'warm',title:'Warm hout'},
  zwart:{timber:'zwart',title:'Zwart en hout'}
}
// What lies under the shelter, with the stepping stones that lead to it.
export const floors={
  travertijn:{drawn:true,title:'Travertijn'},
  natuursteen:{drawn:true,title:'Natuursteen'},
  tegels:{drawn:false,title:'Als terras'}
}
export const defaults={look:'hout',floor:'travertijn'}

// The olive tree in its pot stands next to the post, at the lawn side of the terrace. The
// way from the glass doors to the grey door and the gate stays clear of it.
export function olivePlan(L,plan,sets){
  const {pergola:p}=plan,{dining:d}=sets,radius=.23
  const x=L.px1+.055+radius,z=L.tz1-.36
  return {x,z,radius,valid:p.valid&&(!d.fits||d.x-d.length/2-x-radius>=.1)}
}
