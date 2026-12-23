// Ground floor in the garden frame. Same room as model/room.py, used by the light study.
// Distances into the house count from the rear wall: z = -d.
export const west=3.935,east=9.335,floor=.10,ceiling=2.72,inner=.35,front=11.65
// Kitchen window at the street side, shared with model/interior/room.py.
export const kitchenWindow={x1:4.62,x2:6.02,low:1.20,high:2.60}

// [x1, x2, d1, d2, label]. Walls first, then furniture that you walk around.
export const walls=[[8.30,east,5.75,7.76],[6.82,east,7.76,12]]
export const pieces={
  bank:[4.55,6.58,.93,1.95],chaise:[4.55,5.65,1.95,3.80],
  tafels:[5.774,6.88,2.243,3.29],stoel:[6.45,7.27,3.58,4.40],
  tv:[8.87,east,1.29,3.87],planten:[8.28,9.14,.70,1.45],
  kast:[west,4.38,1.66,4.49],krabpaal:[west,4.64,.86,1.54],
  eettafel:[4.40,5.72,4.81,7.01],
  aanrecht:[west,4.56,8.15,front],spoelbak:[4.56,6.30,11.03,front]
}
export const boxes=[...walls,...Object.values(pieces)].map(([a,b,c,d])=>[a,b,-d,-c])

// Share of sky light that remains per phase: now, pergola, pergola and shelter.
// Expected foliage, from model/light/room.json (`sky`), checked in walk.test.mjs.
export const skylight={
  '2026-03-21':[1,.77,.76],'2026-05-15':[1,.57,.57],'2026-06-21':[1,.33,.32],
  '2026-10-21':[1,.41,.40],'2026-12-21':[1,.77,.76]
}
