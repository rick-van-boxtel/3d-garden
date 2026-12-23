// Temporary shade under the pergola while the climber is still young. The same
// geometry serves the walk and the light study. Metres in the garden frame, Y-up.
import * as T from 'three'
import {batch} from './furniture.mjs'

export const covers={
  harmonica:{title:'Harmonicadoek',months:[4,10]},
  spandoek:{title:'Spandoek',months:[4,10]},
  mat:{title:'Bamboemat',months:[1,12]},
  parasol:{title:'Parasol',months:[4,10]}
}
// Cloth is taken down from November until March. The mat is tied to the battens.
export const present=(kind,date)=>{
  const month=Number(date.slice(5,7)),months=covers[kind]?.months
  return !!months&&month>=months[0]&&month<=months[1]
}
// Share of the accordion that is drawn out. A closed one is parked at the brickwork.
export const stands={open:.09,half:.5,dicht:1}

// Clear opening between the four beams.
export function opening({pergola:p}){
  return {x:p.x+.12,x1:p.x+p.width-.12,z:p.wallGap+.12,z1:p.depth-.17,low:p.clear+.05,batten:p.height-.05}
}

// Collect triangles of a sheet that is given as a function of two shares.
function sheet(nu,nv,point){
  const position=[],uv=[],index=[]
  for(let i=0;i<=nu;i++)for(let j=0;j<=nv;j++){
    position.push(...point(i/nu,j/nv))
    uv.push(i/nu,j/nv)
    if(i&&j){
      const k=i*(nv+1)+j,l=k-nv-1
      index.push(l-1,l,k-1,l,k,k-1)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}
// Depth of a parabola with a given span and length along the curve.
export function sag(span,length){
  let low=0,high=length
  for(let i=0;i<40;i++){
    const d=(low+high)/2,k=4*d/span
    const arc=k<1e-6?span:span/2*(Math.sqrt(1+k*k)+Math.asinh(k)/k)
    if(arc<length)low=d
    else high=d
  }
  return low
}
const V=(x,y,z)=>new T.Vector3(x,y,z)

// What hangs on the roof comes in two sizes. `heel` fills the whole opening, up to the
// house. `voor` covers the front two metres only. In summer the sun is high and stands on
// the garden side, so that part already shades the table, while the strip along the house
// stays open for the living room. See model/light/shade.json.
export const sizes={heel:'Hele pergola',voor:'Voorste 2 meter'}
// The accordion slides sideways along cables between the side beams,
// below the battens. The roof above stays free for the vine.
export const accordion={width:2,length:5,bays:10}
export function harmonica(plan,share,size=accordion.width,length=accordion.length){
  const o=opening(plan),b=batch()
  const width=Math.min(size,o.z1-o.z-.08),full=Math.min(length,o.x1-o.x-.06)
  const n=accordion.bays,x=o.x+.03,z1=o.z1-.04,z=z1-width,y=o.low+.055
  const pitch=full*share/n,drop=sag(pitch,Math.max(full/n*1.035,pitch*1.001))
  const cables=[z+.1,(z+z1)/2,z1-.1]
  for(const c of cables)b.rod('Kabel',V(o.x-.01,y+.02,c),V(o.x1+.01,y+.02,c),.002,6)
  for(let i=0;i<=n;i++){
    const u=x+i*pitch
    b.rod('Stok',V(u,y,z+.01),V(u,y,z1-.01),.007,8)
    for(const c of cables)b.block('Kabel',u,y+.013,c,.009,.022,.012,.002)
  }
  b.add('Doek',sheet(n*14,6,(s,t)=>{
    const bay=Math.min(n-1,Math.floor(s*n+1e-9)),part=s*n-bay
    // The hem hangs a little lower than the middle, which rests on the third cable.
    return [x+s*n*pitch,y-.008-4*drop*part*(1-part)*(1+.06*Math.cos(t*4*Math.PI)),z+t*width]
  }))
  return b.finish()
}
// Fixed sail on four corner lines. The small one is 350 × 200 cm. Suppliers ask for about
// 10% of slack to tension it, at least 30 cm, so a large one never closes the roof.
export const sail={length:3.5,width:2,slack:.32}
function spandoek(plan,whole){
  const o=opening(plan),b=batch()
  const spare=sail.slack
  const length=whole?o.x1-o.x-spare:Math.min(sail.length,o.x1-o.x-.8)
  const width=whole?o.z1-o.z-spare:Math.min(sail.width,o.z1-o.z-.44)
  const x=o.x+(whole?spare/2:.3),z=o.z1-(whole?spare/2:.25)-width,y=o.low-.03
  const lift=(s,t)=>y-.14*(s*(1-t)+t*(1-s))
  b.add('Doek',sheet(36,26,(s,t)=>{
    // Edges are cut hollow, so that the corners can pull them tight.
    const u=s+(.5-s)*4*t*(1-t)*.055,v=t+(.5-t)*4*s*(1-s)*.055
    return [x+u*length,lift(s,t)-.09*4*s*(1-s)*4*t*(1-t),z+v*width]
  }))
  for(const [s,t] of [[0,0],[1,0],[0,1],[1,1]]){
    const a=V(x+s*length,lift(s,t),z+t*width),end=V(s?o.x1:o.x,o.low+.05,t?o.z1:o.z)
    const dir=end.clone().sub(a).normalize(),ring=a.clone().addScaledVector(dir,.02)
    b.rod('Kabel',ring,end,.0025,6)
    b.rod('Kabel',ring,ring.clone().addScaledVector(dir,Math.min(.19,ring.distanceTo(end))),.007,8)
  }
  return b.finish()
}
// Split bamboo on top of the battens, one roll of 200 × 500 cm or two rolls cut to size.
export const slat={size:.012,gap:.003}
export function mat(plan,depth=2){
  const o=opening(plan),b=batch(),y=plan.pergola.height+.05
  const x=o.x-.05,x1=Math.min(o.x1+.05,x+5),pitch=slat.size+slat.gap
  const n=Math.floor(Math.min(depth,o.z1-o.z+.15)/pitch),front=o.z1+.1-n*pitch
  for(let i=0;i<n;i++){
    const z=front+pitch*(i+.5),wave=Math.sin(i*2.4)
    b.block('Bamboe'+(i*7%3),(x+x1)/2+.012*wave,y+.004+.001*wave,z,x1-x,.006,slat.size,0)
  }
  for(let i=0;i<=16;i++)b.block('Draad',x+.05+i*(x1-x-.1)/16,y+.0085,front+n*pitch/2,.003,.002,n*pitch,0)
  return b.finish()
}
// A round parasol of 3 m, on the lawn side of the table. It touches nothing.
export const umbrella={radius:1.5,rim:2.11,top:2.47,base:.25}
export function stand(L,plan,sets){
  const p=plan.pergola
  return {x:Math.max(sets.dining.x,p.posts[0][0]+1.58),z:Math.min(Math.max(sets.dining.back+umbrella.base+.04,2.78),p.posts[0][1]-.4)}
}
function parasol(L,plan,sets){
  const {x,z}=stand(L,plan,sets),b=batch(),{radius,rim,top}=umbrella
  const corner=i=>[Math.cos((i+.5)*Math.PI/4),Math.sin((i+.5)*Math.PI/4)]
  for(let i=0;i<8;i++){
    const [a,c]=corner(i),[d,e]=corner(i+1)
    b.add('Doek',sheet(10,8,(s,t)=>{
      const r=radius*s,u=a+(d-a)*t,v=c+(e-c)*t,hollow=4*t*(1-t)
      return [x+u*r*(1-.035*hollow*s),top-(top-rim)*s-.045*hollow*s,z+v*r*(1-.035*hollow*s)]
    }))
    b.rod('Stok',V(x,top-.025,z),V(x+a*radius,rim-.012,z+c*radius),.007,6)
    b.rod('Stok',V(x,top-.62,z),V(x+a*radius*.5,(top+rim)/2-.02,z+c*radius*.5),.006,6)
  }
  b.rod('Stok',V(x,.05,z),V(x,top+.05,z),.021,20)
  b.rod('Stok',V(x,top-.66,z),V(x,top-.58,z),.034,16)
  b.add('Voet',new T.CylinderGeometry(umbrella.base-.02,umbrella.base,.085,48).translate(x,.0925,z))
  b.rod('Voet',V(x,.13,z),V(x,.38,z),.03,20)
  return b.finish()
}
export function shadeSet(kind,L,plan,sets,share=1,size='voor'){
  const whole=size==='heel'
  return {harmonica:()=>whole?harmonica(plan,share,9,9):harmonica(plan,share),
    spandoek:()=>spandoek(plan,whole),mat:()=>mat(plan,whole?9:2),
    parasol:()=>parasol(L,plan,sets)}[kind]()
}
