// A mature deciduous climber trained along the front beam and over the rafters.
// Use a fixed seed so summer and winter show the same underlying branches.
export function vines(p){
  let seed=873
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const between=(a,b)=>a+(b-a)*rand()
  const {sin,cos,PI}=Math, stems=[],leaves=[]
  function leaf([x,z,y],vertical=false){
    const a=rand()*2*PI, tilt=vertical?between(-1.45,-.55):between(-.86,.8)
    const size=between(.062,.116)
    const center=[x+cos(a)*size,z+sin(a)*size,y+size*sin(tilt)]
    const vertices=[center]
    for(const [u,v] of [[-.85,0],[-1,.55],[-.3,.96],[-.15,.62],[.42,.83],[.33,.42],[1,0],[.33,-.42],[.42,-.83],[-.15,-.62],[-.3,-.96],[-1,-.55]]){
      const t=size*cos(tilt)*u
      vertices.push([center[0]+t*cos(a)-v*size*sin(a),center[1]+t*sin(a)+v*size*cos(a),
        center[2]+size*(u*sin(tilt)-.24*Math.abs(v)+between(-.09,.09))])
    }
    leaves.push([Math.floor(rand()*7),rand(),vertices])
  }
  function line(n,point,r,foliage=0,vertical=false){
    let prev=point(0)
    for(let i=1;i<=n;i++){
      const t=i/n,next=point(t)
      stems.push([prev,next,r*(1-.63*t)])
      for(let j=0;j<foliage;j++)leaf(next,vertical)
      prev=next
    }
    return prev
  }
  const h=p.height+.05,d=p.depth
  for(const [i,[x,z]] of p.posts.entries()){
    const s=i===0?1:-1
    const base=x+s*.13
    const tip=line(36,t=>[base+s*.025*sin(16*t),z+.025*cos(21*t),.046+t*(h-.012)],.024,2,true)
    for(let j=0;j<10;j++){
      const y=.42+j*.23
      line(6,t=>[base+s*.025*sin(16*y/h)+.09*sin(t*4+j)-.09*sin(j),z+.09*sin(t*5),y+t*.39],.006,2,true)
    }
    const half=Math.abs(p.x+p.width/2-tip[0])
    line(30,t=>[tip[0]+s*t*half,tip[1]+.045*sin(t*22),tip[2]+.025*sin(t*18)],.021,3)
    const arms=Math.round(half/.117)
    for(let j=0;j<arms;j++){
      const start=tip[0]+s*half*j/arms
      const end=between(.24,.56),phase=between(0,6)
      const wave=t=>.09*sin(t*13+phase)+.055*cos(t*22+phase)
      line(31,t=>[start+wave(t)*t+s*t*between(-.08,.08),
        d-.11-t*(d-.11-end),h+.046+wave(t)*.43+between(-.02,.04)],.009,2)
      if(j%2===0){
        const length=between(.22,.62)
        line(8,t=>[start+.055*sin(t*7+phase),d-.11+.18*Math.min(1,t*5)+.04*sin(8*t),
          h+.03-length*t*t],.006,2,true)
      }
    }
  }
  return {stems,leaves}
}

// Illustrative canopy development, not a local phenology forecast.
export function leafFraction(date){
  const month=Number(date.slice(5,7))
  const t=(Number(date.slice(8))-1)/31
  if(month<=3||month===12)return 0
  if(month===4)return t*.4
  if(month===5)return .4+t*.6
  if(month<10)return 1
  if(month===10)return 1-t*.58
  return .42*(1-t)
}
