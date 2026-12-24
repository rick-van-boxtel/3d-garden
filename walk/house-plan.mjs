// Ground floor in the garden frame. Same room as model/room.py, used by the light study.
// Distances into the house count from the rear wall: z = -d.
export const west=3.935,east=9.335,floor=.10,ceiling=2.72,inner=.35,front=11.65
// How far the frames of both garden doors stand back in the brickwork, more than in the
// model. Read from photographs.
export const recess=.075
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

// Share of sky light that remains with pergola and with pergola and shelter, for the
// share of leaves on the vine. All values come from the runs in model/light/room.json
// (`sky`), which cover a young, an expected and a dense vine on five dates.
const measured={druif:[
  [[0,.77],[.143,.57],[.239,.50],[.375,.41],[.548,.33],[.626,.30],[.913,.25]],
  [[0,.76],[.080,.64],[.143,.57],[.209,.52],[.239,.49],[.304,.45],[.375,.40],[.548,.32],[.626,.30],[.913,.25]]
],
// The wisteria was run with an expected vine on five dates, and a dense one with the shelter.
blauweregen:[
  [[0,.77],[.203,.56],[.399,.45],[.575,.39],[.958,.30]],
  [[0,.76],[.203,.56],[.338,.48],[.399,.45],[.575,.38],[.665,.36],[.958,.29]]
]}
// Bare canes before the winter pruning were not measured. Estimated from the slope above.
const bareCanes=.04
export function skylight(phase,{leaves,canes},species='druif'){
  if(!phase)return 1
  const points=measured[species][phase-1].map(([x,y])=>[x,x||!canes?y:y-bareCanes])
  const i=points.findIndex(([x])=>x>=leaves)
  if(i<0)return points.at(-1)[1]
  if(!i)return points[0][1]
  const [[x,y],[u,v]]=[points[i-1],points[i]]
  return y+(v-y)*(leaves-x)/(u-x)
}
