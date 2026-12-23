// The vegetable garden on the strip along the ivy: three beds, two compost bins opposite
// the wheelie bins and a screen that hides both from the path. A blackberry grows on the
// long side of that screen and a kiwi berry against the wall. The beds stand halfway
// between the two, with as much room on the side of the ivy.
// The racks of the first two beds stand across the strip, on the south side of the bed.
// The climbers then keep the hot afternoon sun off the lettuce, which a rack along the
// path or along the ivy hardly does. The strawberries want sun, so there the rack stays
// at the back. Metres in
// the garden frame, x along the facade and z towards the rear. The strip itself has not
// been measured yet, so everything follows from layout.json.
export const bed={width:1.1,height:.29,gap:.60,around:.73,edge:.285}
export const compost={size:.75,height:.90,screen:1.20,strip:.20,aisle:.90}
// Looks to choose from: the material of the beds with the thickness of their sides, and
// what lies on the paths. It runs on under the ivy up to the fence, so it has no edge.
export const styles={
  'stuc-schors':{bed:'Stuc',wall:.12,path:'schors',title:'Stuc en schors'},
  stuc:{bed:'Stuc',wall:.12,path:'split',title:'Stuc en split'},
  hout:{bed:'Plank',wall:.028,path:'schors',title:'Hout en schors'}
}
export const rack=1.90

export function vegetablePlot(L,style='stuc-schors'){
  const {wall}=styles[style]
  // Three wheelie bins against the rear fence. In front of them is room to turn one.
  const containers=[0,1,2].map(i=>({x:L.px-.415-i*.58,z:L.D-.35,width:.55,depth:.62}))
  const front=containers[0].z-containers[0].depth/2,end=front-compost.aisle
  const x1=L.tx-bed.edge,x0=x1-bed.width,aisle=x0-L.left
  const compostRight=L.px-.135
  const bins=[0,1].map(i=>{
    const right=compostRight-i*(compost.size+.04)
    return {x0:right-compost.size,x1:right,z0:end-.02-compost.size,z1:end-.02}
  })
  const screen={x0:bins[1].x0-.06,x1:L.px-.055,z:bins[0].z0-.11,end}
  // The same screen goes on beside the wheelie bins, up to the rear fence.
  const hide={x:screen.x1,z0:front-.03,z1:L.D-.12}
  // What the blackberry takes up along the long side of the screen.
  const strip={x0:screen.x0,x1:screen.x1,z0:screen.z-compost.strip,z1:screen.z}
  const beds=[]
  const length=Math.min(bed.width,(screen.z-2*bed.around-2*bed.gap)/3)
  let z=(screen.z-3*length-2*bed.gap)/2
  for(const kind of ['bonen','tomaten','komkommers']){
    beds.push({kind,across:kind!=='komkommers',wall,x0,x1,z0:z,z1:z+length})
    z+=length+bed.gap
  }
  // The grey door opens outwards and has its hinges on this side. A stop at `angle`
  // keeps it off the strip, so a climber on a rack of its own fits against the wall.
  const hinge=L.grey+.06,leaf=L.greyEnd-L.grey-.12,angle=105*Math.PI/180
  const door={hinge,leaf,angle,x:hinge+leaf*Math.cos(angle),z:leaf*Math.sin(angle)}
  // The rack runs from the corner of the house to the side of the beds near the door.
  const trellis={x0:.04,x1,z:.12,height:2.10}
  // Room for the narrow path behind the beds and for the last bed.
  const valid=aisle>=.7&&length>=.8&&bins[1].x0>L.left+.35
  // Area of the paths, beside the terrace up to `turn` and beside the brick path after it.
  const ground={x0:L.left+.02,x1:L.px+.004,terrace:L.tx+.004,z0:.02,turn:L.tz1,z1:L.D-1.35}
  return {beds,ground,bins,screen,hide,strip,trellis,door,containers,aisle,valid,
    // Obstacles for walking, as [x, x, z, z].
    boxes:valid?[...beds.map(b=>[b.x0,b.x1,b.z0,b.z1]),[strip.x0,strip.x1,strip.z0,screen.end],[hide.x-.06,hide.x+.02,hide.z0,hide.z1],
      [trellis.x0,trellis.x1,0,trellis.z+.12],
      ...containers.map(({x,z,width:w,depth:d})=>[x-w/2,x+w/2,z-d/2,z+d/2])]:[]}
}

// Size of the crops through the year, as [month, value]. 5.5 is the middle of May. An
// average year of an outdoor garden in the Netherlands, estimated and not measured.
const years={
  bonen:{size:[[5.3,0],[5.6,.06],[7.5,1],[9.6,1],[10.1,0]],fruit:[[7.2,0],[7.8,1],[9.5,1],[10,0]],gold:[[8.8,0],[9.9,1]]},
  tomaten:{size:[[5.4,0],[5.45,.14],[6.6,.6],[8,1],[10.2,1],[10.5,0]],fruit:[[6.7,0],[7.6,1],[10.2,1],[10.5,0]],
    ripe:[[7.3,0],[9.5,1]],gold:[[9.4,0],[10.4,.7]]},
  komkommers:{size:[[5.5,0],[5.6,.10],[7.5,1],[9.6,1],[10,0]],fruit:[[7,0],[7.6,1],[9.4,1],[9.8,0]],gold:[[8.8,0],[9.9,.8]]},
  sla:{size:[[4.2,1],[10.6,1],[11,0]]},
  kruiden:{size:[[1,.5],[3.3,.5],[5.8,1],[10.5,1],[12.5,.5]]},
  wortel:{size:[[4.4,0],[4.7,.10],[7.2,1],[10.6,1],[11,0]]},
  biet:{size:[[4.5,0],[4.8,.10],[7.1,1],[10.4,1],[10.8,0]]},
  aardbeien:{size:[[1,.42],[3.3,.45],[5.3,.95],[10,1],[12.3,.42]],flower:[[4.6,0],[4.9,1],[5.5,1],[6,0]],
    fruit:[[5.5,0],[5.9,1],[6.8,1],[7.2,0]],ripe:[[5.7,0],[6.5,1]],gold:[[10,0],[11.6,.45]]},
  kiwibes:{size:[[4,0],[5.4,1],[10.5,1],[11.6,0]],flower:[[5.9,0],[6.2,1],[6.7,1],[7,0]],
    fruit:[[6.9,0],[8,1],[10,1],[10.4,0]],ripe:[[8.4,0],[9.8,1]],gold:[[9.9,0],[11.2,.9]]},
  braam:{size:[[1,.12],[3.4,.12],[5.3,1],[10.9,1],[12.2,.12]],flower:[[5.7,0],[6,1],[6.7,1],[7.1,0]],
    fruit:[[6.8,0],[7.3,1],[9,1],[9.5,0]],ripe:[[7.4,0],[8.6,1]],gold:[[10.3,0],[11.6,.8]]}
}
export const crops=Object.keys(years)
export const monthOf=date=>Number(date.slice(5,7))+(Number(date.slice(8))-1)/31
function between(points,t){
  if(!points)return 0
  if(t<=points[0][0])return points[0][1]
  for(let i=1;i<points.length;i++){
    const [a,p]=points[i-1],[b,q]=points[i]
    if(t<=b)return p+(q-p)*(t-a)/(b-a)
  }
  return points.at(-1)[1]
}
export function season(crop,date){
  const t=monthOf(date),{size,fruit,flower,ripe,gold}=years[crop]
  return {size:between(size,t),fruit:between(fruit,t),flower:between(flower,t),ripe:between(ripe,t),gold:between(gold,t)}
}
// Lettuce is sown again and again: each head grows for two months and is then cut.
export function head(i,date){
  const t=monthOf(date)-3.6-(i%4)*.55
  if(t<0||t>6.4)return 0
  return Math.min(1,.10+(t%2.1)/1.7)
}
