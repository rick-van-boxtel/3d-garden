export const grapeOutline=[[-.85,0],[-1,.55],[-.3,.96],[-.15,.62],[.42,.83],[.33,.42],[1,0],[.33,-.42],[.42,-.83],[-.15,-.62],[-.3,-.96],[-1,-.55]]

// A mature deciduous climber trained along the front beam and over the rafters.
// Use a fixed seed so summer and winter show the same underlying branches.
export function vines(p,species='druif'){
  const wisteria=species==='blauweregen'
  let seed=873
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const between=(a,b)=>a+(b-a)*rand()
  const {sin,cos,PI}=Math, stems=[]
  let leaves=[]
  // Winter pruning removes this year's canes. The trunk and one arm in four stay.
  let annual=false
  // One pinnate wisteria leaf. The leaflets along its central stalk open together.
  function compound([x,z,y],vertical){
    const a=between(0,2*PI),len=between(.23,.36),drop=vertical?between(.5,1.05):between(.12,.68)
    const c=cos(a),s=sin(a),rank=rand(),tone=Math.floor(rand()*7)
    const point=(u,v,lift=0)=>[x+len*(c*u*cos(drop)-s*v),z+len*(s*u*cos(drop)+c*v),y+len*(lift-u*u*sin(drop)*.72)]
    const blade=(u,v,du,dv)=>{
      const coords=[[0,0],[.28,.052],[.56,.061],[.8,.042],[1,0],[.8,-.042],[.56,-.061],[.28,-.052]]
      const verts=[point(u+du*.48,v+dv*.48,.023)]
      for(const [t,b] of coords)verts.push(point(u+du*t-dv*b*3,v+dv*t+du*b*3,-.05*t*t))
      leaves.push([tone,rank,verts,annual])
    }
    const stalk=[point(.45,0)]
    for(const [u,v] of [[0,0],[.3,.005],[.55,.005],[.82,0],[.55,-.005],[.3,-.005]])stalk.push(point(u,v))
    // The walk draws the whole leaf in one go, from this frame. See walk/plants.mjs.
    leaves.push([tone,rank,stalk,annual,{at:[x,z,y],a,drop,size:len}])
    for(let i=0;i<5;i++){
      const u=.13+.145*i
      for(const side of [-1,1])blade(u,0,.15+.019*i,side*(.29-.021*i))
    }
    blade(.81,0,.31,0)
  }
  function leaf(origin,vertical=false){
    if(wisteria)return compound(origin,vertical)
    const [x,z,y]=origin
    const a=rand()*2*PI, tilt=vertical?between(-1.45,-.55):between(-.86,.8)
    const size=between(.062,.116)
    const center=[x+cos(a)*size,z+sin(a)*size,y+size*sin(tilt)]
    const vertices=[center]
    for(const [u,v] of grapeOutline){
      const t=size*cos(tilt)*u
      vertices.push([center[0]+t*cos(a)-v*size*sin(a),center[1]+t*sin(a)+v*size*cos(a),
        center[2]+size*(u*sin(tilt)-.24*Math.abs(v)+between(-.09,.09))])
    }
    leaves.push([Math.floor(rand()*7),rand(),vertices,annual,{at:origin,a,tilt,size}])
  }
  function line(n,point,r,foliage=0,vertical=false){
    let prev=point(0)
    for(let i=1;i<=n;i++){
      const t=i/n,next=point(t)
      stems.push([prev,next,r*(1-.63*t),annual])
      if(!wisteria||i%2)for(let j=0;j<foliage;j++)leaf(next,vertical)
      prev=next
    }
    return prev
  }
  const h=p.height+.05,d=p.depth
  for(const [i,[x,z]] of p.posts.entries()){
    const s=i===0?1:-1
    const base=x+s*.13
    const tip=wisteria
      ?line(86,t=>[x+.115*cos(22*t),z+.115*sin(22*t),.046+t*(h-.012)],.038,1,true)
      :line(36,t=>[base+s*.025*sin(16*t),z+.025*cos(21*t),.046+t*(h-.012)],.024,2,true)
    annual=true
    for(let j=0;j<10;j++){
      const y=.42+j*.23
      const ax=wisteria?x+.115*cos(22*y/h):base+s*.025*sin(16*y/h)
      const az=wisteria?z+.115*sin(22*y/h):z
      line(6,t=>[ax+.09*sin(t*4+j)-.09*sin(j),az+.09*sin(t*5),y+t*.39],.006,2,true)
    }
    annual=false
    const half=Math.abs(p.x+p.width/2-tip[0])
    line(30,t=>[tip[0]+s*t*half,tip[1]+.045*sin(t*22),tip[2]+.025*sin(t*18)],.021,3)
    const arms=Math.round(half/.117)
    for(let j=0;j<arms;j++){
      annual=j%4!==0
      const start=tip[0]+s*half*j/arms
      const end=between(.24,.56),phase=between(0,6)
      const wave=t=>.09*sin(t*13+phase)+.055*cos(t*22+phase)
      line(31,t=>[start+wave(t)*t+s*t*between(-.08,.08),
        d-.11-t*(d-.11-end),h+.046+wave(t)*.43+between(-.02,.04)],.009,2)
      if(j%2===0){
        annual=true
        const length=between(.22,.62)
        line(8,t=>[start+.055*sin(t*7+phase),d-.11+.18*Math.min(1,t*5)+.04*sin(8*t),
          h+.03-length*t*t],.006,2,true)
      }
    }
  }
  annual=false
  // The first leaves open on the wood that remains after pruning. Renumber the
  // ranks so that a leaf fraction still equals the share of leaves on the plant.
  // All parts of one wisteria leaf share a rank and stay together.
  const order=([,rank,,cane])=>cane?firstCane+(1-firstCane)*rank:rank
  const ranks=[...new Set(leaves.map(order))].sort((a,b)=>a-b)
  const position=new Map(ranks.map((rank,i)=>[rank,(i+.5)/ranks.length]))
  leaves=leaves.map(leaf=>[leaf[0],position.get(order(leaf)),leaf[2],leaf[4]])
  // Tapered hanging flower clusters or bunches of grapes on the trained arms.
  const clusters=[],buds=[]
  const slats=p.parts.filter(part=>part[0].startsWith('Eik'))
  const inside=wisteria?116:38,outside=wisteria?36:14
  for(let i=0;i<inside+outside;i++){
    const slot=i%(slats.length-1)
    const front=i>=inside
    const x=front?p.x+.11+(i-inside+.5)*(p.width-.22)/outside+between(-.033,.033):(slats[slot][2]+slats[slot+1][1])/2+between(-.06,.06)
    const z=front?d+between(.04,.12):i<slats.length-1?d-.21:between(.48,d-.24)
    const len=front?(wisteria?between(.39,.66):between(.32,.44)):wisteria?between(.30,.58):between(.22,.35)
    const drift=between(-.045,.045),rank=rand()
    const stemY=h+.045
    const start=clusters.length
    if(front)clusters.push([0,rank,[[x,z-.08,stemY],[x-.006,z,stemY],[x-.006,d-.12,stemY],[x+.006,d-.12,stemY],[x+.006,z,stemY]]])
    for(let k=0;k<4;k++){
      const t=k/4,b=t+.25
      clusters.push([0,rank,[ [x+t*drift,z,stemY-len*t],[x+t*drift-.004,z,stemY-len*t],
        [x+b*drift-.004,z,stemY-len*b],[x+b*drift+.004,z,stemY-len*b],[x+t*drift+.004,z,stemY-len*t] ]])
    }
    if(!wisteria)buds.push(...clusters.slice(start))
    for(let j=0;j<(wisteria?46:57);j++){
      const t=j/(wisteria?45:56),a=j*2.4+i,dx=cos(a),dz=sin(a)
      const offset=(wisteria ? .029 : .045)*(1-.9*t)
      const cx=x+drift*t+dx*offset,cz=z+dz*offset,cy=stemY-len*(.32+.68*t)
      const r=wisteria ? (front ? .045 : .034)*(1-.5*t):between(.012,.017)
      const shade=1+Math.floor(rand()*4)
      if(wisteria){
        const petals=[[0,0,0],[.45,-.66,.25],[.96,-.73,.27],[1.24,0,.35],[.96,.73,.27],[.45,.66,.25],[.66,.5,-.69],[.85,0,-.96],[.66,-.5,-.69]]
        clusters.push([shade,rank,[[.72,0,-.18],...petals].map(([u,v,f])=>[cx+r*(dx*u-dz*v),cz+r*(dz*u+dx*v),cy+r*f])])
      }else{
        // Small, greenish inflorescences precede the ripening berries.
        if(j%2===0){
          const ax=x+drift*t,cz0=z+dz*offset*.8
          buds.push([5+j%3,rank,[[cx,cz0,cy+.005],[cx-.006,cz0,cy],[cx,cz0+.006,cy],[cx+.006,cz0,cy],[cx,cz0-.006,cy]]])
          buds.push([0,rank,[[ax, z,cy+.03],[cx-.002,cz0,cy],[cx+.002,cz0,cy],[ax+.002,z,cy+.045],[ax-.002,z,cy+.045]]])
        }
        const ring=Array.from({length:6},(_,k)=>[cx+r*cos(k*PI/3),cz+r*sin(k*PI/3),cy])
        for(const sign of [-1,1])clusters.push([shade,rank,[[cx,cz,cy+r*sign],...ring]])
      }
    }
  }
  return {stems,leaves,clusters,buds,colors:wisteria?['648038','8961be','b79adc','d5bef5','9873cd']:['71883e','4c385f','453454','776688','372547','a2b636','ddd980','98b55a']}
}

// Share of the leaves of a dense, hardly pruned plant (about 3 m² of leaf per m²
// of roof). Tended overhead vines measure about 1.75, so 60% is the expected case.
// A young plant needs about five years to get there.
export const covers={jong:1/3,verwacht:.6,vol:1}
// Days after an early, warm spring. Bud break differs by about two weeks per year.
export const springs={vroeg:0,gemiddeld:7,laat:14}
// Canes sprout from the pruned wood once the first leaves are out.
const firstCane=.1

// Illustrative canopy development, not a local phenology forecast.
// growth is the share of the season's own maximum, leaves that of a dense plant.
export function stage(date,species='druif',cover='verwacht',spring='gemiddeld'){
  const w=species==='blauweregen'
  const curve=(values,day)=>{
    const month=day.getUTCMonth(),d=day.getUTCDate()
    const length=month===5?20:new Date(Date.UTC(2026,month+1,0)).getUTCDate()
    const t=Math.min(1,(d-1)/length)
    return values[month]*(1-t)+values[month+1]*t
  }
  const month=Number(date.slice(5,7)),day=Number(date.slice(8))
  const today=new Date(Date.UTC(2026,month-1,day))
  // A late spring delays leafing only. Leaf fall follows the calendar.
  const shifted=month>=4&&month<=7?new Date(today-86400000*springs[spring]):today
  const growth=curve(w?[0,0,0,0,.18,.88,1,1,1,1,.48,0,0]:[0,0,0,0,.09,.75,1,1,1,1,.42,0,0],shifted)
  const leaves=growth*covers[cover]
  // Pruned from mid-December until the new shoots grow.
  const canes=month===12?day<15:month>4||growth>firstCane
  const clusters=curve([0,0,0,0,0,0,0,.6,1,0,0,0,0],today)
  // Illustrative peak in mid-May, with some early and late flowers.
  if(w){
    const fromMay=month===4?day-31:month===5?day-1:month===6?day+30:90
    return {growth,leaves,canes,buds:0,clusters:Math.max(0,Math.min(1,(fromMay+9)/19,(41-fromMay)/22))}
  }
  const buds=month===6?Math.min(1,day/10,(31-day)/10):0
  return {growth,leaves,canes,clusters,buds}
}
export const leafFraction=(date,species)=>stage(date,species).leaves
export const sampleDates=['04-15','05-15','06-21','08-15']

// How a newly planted climber fills the pergola, as an illustration. First the stem
// climbs the post, then it follows the front beam. The spring after, that wood sends
// arms over the roof. How long this takes follows from the metres a shoot adds per year.
// One average course per plant, between the sources.
// - Grape: 2.7 m once established. Mean shoot length of a season was 2.66 m or more in a
//   vineyard study of older vines (Borghezan et al. 2012), with peaks of about 4 cm per
//   day and an end at ripening. Young vines are slower: extension services expect about
//   1.6 m in the first year, a German supplier 2 to 4 m.
// - Wisteria: slow while it roots, then 2.5 m. Nurseries give 0.5 to 1.5 m, Ohio State
//   up to 3 m under optimum conditions once established. The split per year is estimated.
//   First flowers after 3 to 4 years (RHS) or 5 to 10 (Ohio State), so in year 6 here.
// start is the height in metres after planting. crop is the share of grapes or flowers.
export const growth={
  druif:{start:.2,metres:[1.8,2.3,2.7],crop:[0,0,.12,.6,1],full:5},
  blauweregen:{start:.8,metres:[.5,1,1.5,2.5],crop:[0,0,0,0,0,.3,1],full:7}
}
export const lastYear=7
// The moment, in years after planting, that a shoot from year `from` is `length` long.
function moment(species,from,length){
  const {metres}=growth[species]
  for(let year=from;;year++){
    const pace=metres[Math.min(year,metres.length-1)]
    if(length<=pace)return year+Math.max(0,length)/pace
    length-=pace
  }
}
export function harvest(reach,species='druif'){
  const {crop,full}=growth[species]
  return reach>=full?1:crop[Math.max(0,Math.ceil(reach)-1)]
}
// Years of growth completed on a date. Shoots lengthen from May until September, slowly
// at first and at most about 3.3 cm per day for the grape. Infinity is the mature plant.
export function reach(year,date,species='druif'){
  if(year>=growth[species].full)return Infinity
  const day=(Date.parse(date)-Date.parse(date.slice(0,4)+'-05-01'))/86400000
  const t=Math.max(0,Math.min(1,day/123))
  return year-1+t*t*(3-2*t)
}
// The moment, in years after planting, that the plant gets to a point [x, z, height].
export function onset(p,[x,z,y],species='druif'){
  const h=p.height+.05,front=p.depth-.11,[a,b]=p.posts.map(post=>post[0]),{start}=growth[species]
  const side=Math.min(Math.abs(x-a),Math.abs(x-b))
  // Side shoots sprout from the wood of the year before.
  if(y<h-.12&&side<.6&&z>front-.5){
    const stem=moment(species,0,y-start)
    return side>.3?Math.ceil(stem)+.3:stem
  }
  const beam=moment(species,0,h+side-start)
  if(z>front-.12)return y<h-.12||z>front+.1?Math.ceil(beam)+.3:beam
  return moment(species,Math.ceil(beam),front-z)
}
// Thickness of the wood relative to a mature plant.
export const girth=(reach,species='druif')=>Math.min(1,.3+.7*reach/growth[species].full)
// Leaves on the wood that is there, relative to a mature plant.
export const density=(reach,species='druif')=>Math.min(1,.4+.6*reach/growth[species].full)
