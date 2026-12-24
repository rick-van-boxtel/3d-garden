import * as house from './house-plan.mjs'
import {vegetablePlot} from '../vegetable-plan.mjs'
import {olivePlan} from '../style-plan.mjs'
import {seats} from './seats.mjs'

// Floor coordinates in metres. Only the virtual camera moves, never the plot.
export const ground=.05, eye=1.61
const margin=.21,cell=.12
// `proposed` holds for everything new, or is given per part: {pergola,shelter,vegetables}.
export function route(L,plan,sets,proposed){
  const {pergola:front,shelter:corner,vegetables}=typeof proposed==='object'?proposed:{pergola:proposed,shelter:proposed,vegetables:proposed}
  const {pergola:p,shelter:s}=plan,{dining:d,lounge:b}=sets
  const boxes=[]
  const box=(x,z,w,l)=>boxes.push([x-w/2,x+w/2,z-l/2,z+l/2])
  if(front&&p.valid){
    for(const [x,z] of p.posts)box(x,z,.12,.12)
    if(d.fits)box(d.x,d.z,d.length,d.back-d.front)
    const tree=olivePlan(L,plan,sets)
    if(tree.valid)box(tree.x,tree.z,2*tree.radius,2*tree.radius)
  }
  if(corner&&s.valid){
    for(const [x,z] of s.posts)box(x,z,.12,.12)
    box(s.x+2.94,s.z+1.5,.12,3)
    box(s.x+1.5,s.z+2.94,3,.12)
    if(b.fits){
      box(b.wall-1.215,b.rear-.358,2.43,.716)
      box(b.wall-.358,b.rear-1.215,.716,2.43)
      box(b.coffeeX,b.coffeeZ,.75,.75)
    }
  }
  const plot=vegetablePlot(L)
  if(vegetables)boxes.push(...plot.boxes)
  // The garden door opens outwards, with its hinges at `middle`.
  boxes.push([L.middle-.04,L.middle+.02,0,L.middle-L.fixed])
  boxes.push(...house.boxes)
  const doorway=(L.fixed+L.middle)/2
  const indoors=z=>z<-.12
  function free(x,z){
    if(!Number.isFinite(x)||!Number.isFinite(z))return false
    const clear=boxes.every(([a,b,c,d])=>x<=a-margin||x>=b+margin||z<=c-margin||z>=d+margin)
    if(z>=.34)return clear&&x>=L.left+.48&&x<=L.X-.32&&z<=L.D-.32
    if(z>-house.inner-margin)return Math.abs(x-doorway)<=(L.middle-L.fixed)/2-.2
    return clear&&x>=house.west+margin&&x<=house.east-margin&&z>=margin-house.front
  }
  function nearest(x,z){
    if(free(x,z))return [x,z]
    for(let i=1;i<=80;i++)for(let j=0;j<32;j++){
      const angle=Math.PI*j/16,u=x+.08*i*Math.sin(angle),v=z+.08*i*Math.cos(angle)
      if(free(u,v)&&indoors(v)===indoors(z))return [u,v]
    }
    throw Error('Geen vrij startpunt bij deze maten.')
  }
  const table=front&&p.valid&&d.fits,couch=corner&&s.valid&&b.fits
  const places=seats(L,plan,sets,{table,couch,shelter:corner&&s.valid})
  // Position, point to look at, pitch and, when seated, the height of the eyes.
  const spots={
    gazon:[L.gx+.84,L.gz1-1.76,d.x+.55,d.z,-.19],
    // On the path, looking along the beds towards the house.
    moestuin:[L.px+.62,plot.beds[2].z1-.35,plot.beds[1].x0+.25,plot.beds[1].z0+.35,-.27],
    pui:[(L.fixed+L.middle)/2,.59,s.x+1.10,s.z+1.4,-.14],
    lounge:couch?[b.wall-.92,b.rear-.50,d.x+.2,0,-.03,1.17]:
      [s.x+.59,s.z+.72,b.coffeeX+.4,b.coffeeZ+.46,-.54],
    tafel:table?[d.chairs[2].x,d.chairs[2].z-.02,s.x+.6,s.z+1.2,-.06,1.22]:
      [d.x+.3,d.z-.67,s.x+.6,s.z+1.2,-.10],
    bank:[5.28,-3.22,L.middle+.1,0,-.07,1.17],
    // First view when the page opens: standing in the living room, towards the garden.
    uitzicht:[7.35,-4.75,6.9,0,-.09],
    keuken:[5.75,-9.55,6.55,0,-.10],
  }
  function pose(key){
    const [u,v,tx,tz,pitch,sit]=spots[key]
    const [x,z]=sit?[u,v]:nearest(u,v)
    return {x,z,yaw:Math.atan2(x-tx,z-tz),pitch,...(sit?{sit}:{})}
  }
  for(const seat of places.list)seat.pose.out=nearest(...seat.out)
  // Height of the floor below the camera. The threshold is a small ramp.
  function level(z){
    return ground+(house.floor-ground)*Math.min(1,Math.max(0,(.12-z)/.30))
  }
  function step(x,z,dx,dz){
    const count=Math.ceil(Math.hypot(dx,dz)/.06)
    for(let i=0;i<count;i++){
      if(free(x+dx/count,z))x+=dx/count
      if(free(x,z+dz/count))z+=dz/count
      else if(Math.abs(z)<.36||Math.abs(z)<1.1&&dz*z<0){
        // Close to the door frame: slide towards the opening.
        const gap=doorway-x,slide=Math.sign(gap)*Math.min(Math.abs(gap),Math.abs(dz)/count)
        if(Math.abs(gap)<.8&&free(x+slide,z))x+=slide
      }
    }
    return [x,z]
  }
  function clear([x,z],[u,v]){
    const n=Math.ceil(Math.hypot(u-x,v-z)/.04)
    for(let i=1;i<=n;i++)if(!free(x+(u-x)*i/n,z+(v-z)*i/n))return false
    return true
  }
  // Shortest walk around the obstacles: A* on a grid, then straightened.
  function path(from,to){
    const start=nearest(...from),goal=nearest(...to)
    if(clear(start,goal))return [start,goal]
    const x0=L.left,z0=-house.front,nx=Math.ceil((L.X-x0)/cell)+1,nz=Math.ceil((L.D-z0)/cell)+1
    const at=k=>[x0+(k%nx)*cell,z0+Math.floor(k/nx)*cell]
    // The four grid points around a position that can be reached in a straight line.
    const near=q=>{
      const i=Math.floor((q[0]-x0)/cell),j=Math.floor((q[1]-z0)/cell),found=[]
      for(let a=-1;a<3;a++)for(let b=-1;b<3;b++){
        if(i+a<0||i+a>=nx||j+b<0||j+b>=nz)continue
        const k=(j+b)*nx+i+a
        if(clear(q,at(k)))found.push(k)
      }
      return found
    }
    const goals=new Set(near(goal)),cost=new Map(),previous=new Map(),done=new Set(),heap=[]
    const push=(k,g)=>{
      const [x,z]=at(k),item=[g+Math.hypot(x-goal[0],z-goal[1]),k]
      let i=heap.push(item)-1
      while(i&&heap[(i-1)>>1][0]>item[0]){heap[i]=heap[(i-1)>>1];i=(i-1)>>1}
      heap[i]=item
    }
    const pop=()=>{
      const first=heap[0],last=heap.pop()
      if(heap.length){
        let i=0
        for(;;){
          let c=2*i+1
          if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++
          if(c>=heap.length||heap[c][0]>=last[0])break
          heap[i]=heap[c];i=c
        }
        heap[i]=last
      }
      return first[1]
    }
    for(const k of near(start)){
      const [x,z]=at(k)
      cost.set(k,Math.hypot(x-start[0],z-start[1]))
      push(k,cost.get(k))
    }
    while(heap.length){
      const k=pop()
      if(done.has(k))continue
      done.add(k)
      if(goals.has(k)){
        const all=[goal]
        for(let n=k;n!==undefined;n=previous.get(n))all.unshift(at(n))
        all.unshift(start)
        const out=[start]
        for(let i=0;i<all.length-1;){
          let j=all.length-1
          while(j>i+1&&!clear(all[i],all[j]))j--
          out.push(all[j])
          i=j
        }
        return out
      }
      const i=k%nx,j=Math.floor(k/nx)
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++){
        if(!a&&!b||i+a<0||i+a>=nx||j+b<0||j+b>=nz)continue
        const n=k+b*nx+a,g=cost.get(k)+cell*Math.hypot(a,b)
        if(done.has(n)||g>=(cost.get(n)??Infinity)||!clear(at(k),at(n)))continue
        cost.set(n,g)
        previous.set(n,k)
        push(n,g)
      }
    }
    return null
  }
  // Where a tap on the screen lands. `ray` starts at the eyes, in world space.
  function target([ox,oy,oz],[dx,dy,dz]){
    const inside=indoors(oz)
    const base=inside?house.floor:ground
    let t=dy<-.02?(base-oy)/dy:Infinity
    // The rear wall only lets the ray through at the glazing.
    const wall=(-.12-oz)/dz
    if(wall>0&&wall<t){
      const x=ox+dx*wall,y=oy+dy*wall
      if(x<L.glass||x>L.end||y>L.doorTop)t=wall-.3/Math.max(.05,Math.abs(dz))
    }
    // Stay within the fences or the walls of the room.
    const beyond=wall>0&&wall<t?!inside:inside
    const [x1,x2]=beyond?[house.west,house.east]:[L.left,L.X]
    if(dx)t=Math.min(t,((dx>0?x2:x1)-ox)/dx)
    if(dz)t=Math.min(t,((dz>0?L.D:-house.front)-oz)/dz)
    if(!(t>0)||t===Infinity)return null
    const x=ox+dx*t,z=oz+dz*t
    return nearest(x,z)
  }
  return {free,nearest,pose,step,path,target,level,boxes,indoors,spots:Object.keys(spots),seats:places.list,seat:places.pick}
}
