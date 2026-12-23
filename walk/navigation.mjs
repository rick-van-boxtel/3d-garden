// Floor coordinates in metres. Only the virtual camera moves, never the plot.
export const ground=.05, eye=1.61
export function route(L,plan,sets,proposed){
  const {pergola:p,shelter:s}=plan,{dining:d,lounge:b}=sets
  const boxes=[]
  const box=(x,z,w,l)=>boxes.push([x-w/2,x+w/2,z-l/2,z+l/2])
  if(proposed&&p.valid){
    for(const [x,z] of p.posts)box(x,z,.12,.12)
    if(d.fits)box(d.x,d.z,d.length,d.back-d.front)
  }
  if(proposed&&s.valid){
    for(const [x,z] of s.posts)box(x,z,.12,.12)
    box(s.x+2.94,s.z+1.5,.12,3)
    box(s.x+1.5,s.z+2.94,3,.12)
    if(b.fits){
      box(b.wall-1.215,b.rear-.358,2.43,.716)
      box(b.wall-.358,b.rear-1.215,.716,2.43)
      box(b.coffeeX,b.coffeeZ,.75,.75)
    }
  }
  const margin=.21
  function free(x,z){
    return x>=L.left+.48&&x<=L.X-.32&&z>=.34&&z<=L.D-.32&&
      boxes.every(([a,b,c,d])=>x<a-margin||x>b+margin||z<c-margin||z>d+margin)
  }
  function nearest(x,z){
    if(free(x,z))return [x,z]
    for(let i=1;i<=80;i++)for(let j=0;j<32;j++){
      const angle=Math.PI*j/16,u=x+.08*i*Math.sin(angle),v=z+.08*i*Math.cos(angle)
      if(free(u,v))return [u,v]
    }
    throw Error('Geen vrij startpunt bij deze maten.')
  }
  const spots={
    gazon:[L.gx+.84,L.gz1-1.76,d.x+.55,d.z,-.19],
    pui:[(L.fixed+L.middle)/2,.59,s.x+1.10,s.z+1.4,-.14],
    terras:[d.x+2.14,L.gz+.46,d.x,d.z,-.28],
    lounge:[s.x+.59,s.z+.72,b.coffeeX+.4,b.coffeeZ+.46,-.54]
  }
  function pose(key){
    const [u,v,tx,tz,pitch]=spots[key]
    const [x,z]=nearest(u,v)
    return {x,z,yaw:Math.atan2(x-tx,z-tz),pitch}
  }
  function step(x,z,dx,dz){
    const count=Math.ceil(Math.hypot(dx,dz)/.06)
    for(let i=0;i<count;i++){
      if(free(x+dx/count,z))x+=dx/count
      if(free(x,z+dz/count))z+=dz/count
    }
    return [x,z]
  }
  return {free,nearest,pose,step}
}
