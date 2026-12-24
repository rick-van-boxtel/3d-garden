import {mitred} from './cloth.mjs'

// Sofa in the living room. Centre x, distance into the room and height above the
// floor, then size, turn and the heights of the seams. Nothing passes through
// anything else: the frame stands around the seats, the back cushions stand on the
// seats and lean on the frame, and the loose cushions lean on those.
const between=(x1,x2,d1,d2,h1,h2)=>({x:(x1+x2)/2,d:(d1+d2)/2,h:(h1+h2)/2,w:x2-x1,l:d2-d1,t:h2-h1,turn:[0,0,0]})
const gap=.004,left=4.824,front=1.158,lean=.2
const frame={r:.058,crown:.006,belly:.002,gather:.0016}
const base={r:.024,crown:0,belly:.001,gather:.0005,open:true}
const seat={r:.050,crown:.014,belly:.002,dent:.012,gather:.0020,creases:4,crease:.004,open:true}
const back={r:.066,crown:.030,belly:.002,dent:.012,gather:.0030,creases:5,crease:.006}

export const sofa=[
  // Back along the window, back along the shelves and the arm at the end.
  {...between(4.555,6.575,.938,front-gap,.13,.86),options:frame,lines:[.31]},
  {...between(4.555,left-gap,front+gap,3.526,.13,.84),options:frame,lines:[.30]},
  {...between(4.555,5.640,3.534,3.790,.13,.75),options:frame,lines:[.255]},
  {...between(left+gap,6.575,front+gap,1.941,.13,.330),options:base,lines:[]},
  {...between(left+gap,5.620,1.949,3.526,.13,.330),options:base,lines:[]},
  ...[[left+gap,5.616,front+gap,1.941],[5.624,6.575,front+gap,1.941],[left+gap,5.616,1.949,2.733],[left+gap,5.616,2.741,3.526]]
    .map(b=>({...between(...b,.332,.506),options:seat,lines:[.052,-.052]})),
  ...[5.268,6.134].map(x=>({x,d:1.290,h:.770,w:.856,l:.5,t:.18,turn:[Math.PI/2-lean,0,0],options:back,lines:[.054,-.054]})),
  ...[1.812,2.497,3.182].map((d,i)=>({x:4.956,d,h:.770,w:.5,l:.676,t:.18,turn:[0,0,-Math.PI/2+lean],
    options:back,lines:[.054,-.054]}))
]
// The four seat cushions, to sit on. See seats.mjs.
export const places=sofa.filter(p=>p.options===seat)
// Finish, centre, size and turn.
export const pillows=[
  ['S:Taupe',5.56,1.497,.772,.50,[1.22,.06,0]],
  ['S:Tricot',5.171,2.20,.770,.48,[.03,-.06,-1.22]],
  ['B:Ivoor',5.184,2.71,.728,.42,[-.03,.04,-1.16]],
  ['S:Mos',5.182,3.20,.735,.42,[.02,-.05,-1.20]]
]
