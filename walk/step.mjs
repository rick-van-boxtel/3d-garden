import * as T from 'three'
import {V,seeded} from './cloth.mjs'

// A stepping stone with a natural outline, just inside its place in the lawn.
export function outline([x,x1,z,z1],index){
  const random=seeded(431+index),a=(x1-x)/2,b=(z1-z)/2,points=[]
  for(let i=0;i<11;i++){
    const t=(i+random(-.22,.22))*2*Math.PI/11,c=Math.cos(t),s=Math.sin(t),r=(Math.abs(c)**4.5+Math.abs(s)**4.5)**(-1/4.5)*random(.93,.995)
    points.push(new T.Vector2(c*r*a,-s*r*b))
  }
  return new T.CatmullRomCurve3(points.map(p=>V(p.x,p.y,0)),true,'centripetal').getPoints(66).map(p=>new T.Vector2(p.x,p.y))
}

// Signed distance in metres. Only the small strip containing the stones needs a map.
// Use the actual extruded outline, including the flip when the shape rotates onto XZ.
function distance(points,x,z){
  let inside=false,best=Infinity
  for(let i=1;i<points.length;i++){
    const a=points[i-1],b=points[i],dx=b.x-a.x,dz=b.y-a.y
    if((a.y>z)!==(b.y>z)&&x<a.x+dx*(z-a.y)/dz)inside=!inside
    const t=Math.max(0,Math.min(1,((x-a.x)*dx+(z-a.y)*dz)/(dx*dx+dz*dz)))
    best=Math.min(best,(x-a.x-dx*t)**2+(z-a.y-dz*t)**2)
  }
  return (inside?-1:1)*Math.sqrt(best)
}

export function pathEdges(steps){
  const boxes=steps.map(s=>s.slice(1,5)),shapes=boxes.map(outline),pad=.10
  const side=(i,sign,limit)=>(boxes.length?limit(...boxes.map(t=>t[i])):0)+sign*pad
  const x=side(0,-1,Math.min),z=side(2,-1,Math.min),w=side(1,1,Math.max)-x,h=side(3,1,Math.max)-z
  const width=Math.ceil(w/.005),height=Math.ceil(h/.005),data=new Uint8Array(width*height*2).fill(255)
  const encode=d=>Math.round(T.MathUtils.clamp(.5+d/.16,0,1)*255)
  boxes.forEach(([a,b,c,d],i)=>{
    for(let v=0;v<height;v++){
      const p=z+(v+.5)*h/height
      if(p<c-pad||p>d+pad)continue
      for(let u=0;u<width;u++){
        const q=x+(u+.5)*w/width,k=(v*width+u)*2
        const dx=Math.abs(q-(a+b)/2)-(b-a)/2,dz=Math.abs(p-(c+d)/2)-(d-c)/2
        const rect=dx>0&&dz>0?Math.sqrt(dx*dx+dz*dz):Math.max(dx,dz)
        data[k]=Math.min(data[k],encode(rect))
        data[k+1]=Math.min(data[k+1],encode(distance(shapes[i],q-(a+b)/2,(c+d)/2-p)))
      }
    }
  })
  const map=new T.DataTexture(data,width,height,T.RGFormat)
  map.minFilter=map.magFilter=T.LinearFilter
  map.needsUpdate=true
  // Cull tufts under both paths. Allow 34 mm for the roots plus the sampling error.
  function covered(px,pz){
    const u=Math.floor((px-x)*width/w),v=Math.floor((pz-z)*height/h)
    if(u<0||u>=width||v<0||v>=height)return false
    const k=2*(v*width+u)
    return Math.max(data[k],data[k+1])<encode(-.04)
  }
  return {map,area:new T.Vector4(x,z,w,h),covered}
}

// Shared by the ground colour and each blade root. Positive on the grass side.
export const edgeCode=`
  uniform vec4 lawnBox,deckBox,pathArea;
  uniform sampler2D pathMap;
  uniform int paving;
  float clearance(vec2 p){
    vec2 gap=min(p-lawnBox.xy,lawnBox.zw-p);
    float d=min(gap.x,gap.y);
    if(paving==0)return d;
    vec2 deck=max(deckBox.xy-p,p-deckBox.zw);
    d=min(d,max(deck.x,deck.y));
    vec2 uv=(p-pathArea.xy)/pathArea.zw;
    if(all(lessThan(abs(uv-.5),vec2(.5)))){
      vec2 path=(texture2D(pathMap,uv).rg-.5)*.16;
      d=min(d,paving==1?path.r:path.g);
    }
    return d;
  }`
