// The finish of pergola and shelter: one Mediterranean whole with the white vegetable beds.
// Only surfaces change. Every beam, post and floor keeps the outline of design.mjs, so the
// light study and the strength calculation still hold. New is a low screen at the end of
// the dining table, which hides the vegetable beds from the terrace. Metres in the garden
// frame, x along the facade and z towards the rear.
export const looks={
  stuc:{timber:'warm',wall:'stuc',title:'Hout en stuc'},
  hout:{timber:'warm',wall:'hout',title:'Alles hout'},
  zwart:{timber:'zwart',wall:'hout',title:'Zwart en hout'}
}
// What lies under the shelter, with the stepping stones that lead to it. A deck in the
// lawn would rot and get slippery, so there the path is laid in brick.
export const floors={
  terracotta:{floor:'terracotta',path:'terracotta',title:'Terracotta'},
  klinkers:{floor:'klinkers',path:'klinkers',title:'Klinkers'},
  vlonder:{floor:'vlonder',path:'klinkers',title:'Vlonder'},
  tegels:{floor:null,path:null,title:'Tegels'}
}
export const screens={
  muur:{height:1.10,title:'Muurtje'},
  latten:{height:1.80,title:'Latten'},
  open:{height:0,title:'Geen'}
}
export const defaults={look:'stuc',floor:'terracotta',screen:'muur'}

// Stands on the terrace, on the line of the pergola. Both ends stay open: towards the
// house to walk to the grey door, at the lawn for the drain and the post with the climber.
export function screenPlan(L,plan,sets,kind){
  const {height}=screens[kind],{pergola:p}=plan,{dining:d}=sets
  const x0=p.x-.09,x1=x0+.16,z0=L.tz+1.17,z1=L.tz1-.03
  const valid=height>0&&p.valid&&z1-z0>=1.2&&x0-L.greyEnd>=.4&&(!d.fits||d.x-d.length/2-x1>=.1)
  return {x0,x1,z0,z1,height,valid,boxes:valid?[[x0,x1,z0,z1]]:[]}
}
// Smooth render in front of the boards of both walls, between the posts.
export function renderedWalls({x,z,width,depth,clear}){
  const right=x+width,back=z+depth,post=.12,board=.109,thick=.0105,top=clear+.05
  return [[x+post,right-board,back-board-thick,back-board,.05,top],
    [right-board-thick,right-board,z+post,back-board-thick,.05,top]]
}
