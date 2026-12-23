// Temporary shade under the pergola while the climber is still young. The same
// geometry serves the walk and the light study. Metres in the garden frame, Y-up.
import * as T from 'three'
import {batch} from './furniture.mjs'

export const covers={
  harmonica:{title:'Harmonicadoek',months:[4,10]},
  spandoek:{title:'Spandoek',months:[4,10]}
}
// Cloth is taken down from November until March.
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
// Share of the light over the opening that a cover stops. The cloth itself passes about
// 10%, as in model/light/shade-summary.py.
export function blocked(plan,kind,position,size){
  const o=opening(plan),width=o.x1-o.x,depth=o.z1-o.z,whole=size==='heel'
  const area=kind==='harmonica'
    ?(whole?width:accordion.length)*stands[position]*(whole?depth:accordion.width)
    :whole?(width-sail.slack)*(depth-sail.slack):sail.length*sail.width
  return .9*Math.min(1,area/(width*depth))
}
export function shadeSet(kind,plan,share=1,size='voor'){
  const whole=size==='heel'
  return {harmonica:()=>whole?harmonica(plan,share,9,9):harmonica(plan,share),
    spandoek:()=>spandoek(plan,whole)}[kind]()
}
