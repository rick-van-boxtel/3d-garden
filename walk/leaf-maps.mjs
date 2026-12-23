import * as T from 'three'
import {grapeOutline} from '../vines.mjs'

// Outlines of one half of a leaf, from the stalk to the tip. u runs along the midrib.
// The area equals that of the simple leaf in vines.mjs and garden.glb, so the picture
// is as dense as the shadow and the light study.
const mirror=half=>[...half,...half.slice(1,-1).reverse().map(([u,v])=>[u,-v])]
export const area=points=>Math.abs(points.reduce((sum,[x,y],i)=>{
  const [u,v]=points[(i+1)%points.length]
  return sum+x*v-u*y
},0)/2)
// Teeth on the outside of each edge, pointing towards the tip.
function serrate(points,step,depth){
  return points.flatMap(([x,y],i)=>{
    const [u,v]=points[(i+1)%points.length],length=Math.hypot(u-x,v-y),n=Math.max(1,Math.round(length/step))
    const down=y+v<0?-1:1,out=[]
    for(let k=0;k<n;k++){
      const at=t=>[x+(u-x)*t,y+(v-y)*t],[a,b]=at(k/n),[c,d]=at((k+(down>0?.72:.28))/n)
      out.push([a,b],[c-(v-y)/length*depth,d+(u-x)/length*depth])
    }
    return out
  })
}
function fit(points,target){
  const f=Math.sqrt(target/area(points)),[root]=points
  return points.map(([u,v])=>[root[0]+(u-root[0])*Math.min(1.04,f),v*f*f/Math.min(1.04,f)])
}
const orient=points=>points.reduce((s,[x,y],i)=>s+x*points[(i+1)%points.length][1]-points[(i+1)%points.length][0]*y,0)>0?[...points].reverse():points

// u is 0 at the start of the stalk, for the grape in units of half the length.
const grapeHalf=[[.46,0],[.22,.13],[.02,.36],[.10,.68],[.52,.95],[.83,.72],[1.24,.90],[1.46,.66],[1.42,.44],[1.76,.31],[2.03,0]]
const ivyHalf=[[.17,0],[.03,.24],[.10,.62],[.42,1],[.66,.53],[.98,.40],[1.52,0]]
const simpleIvy=[[0,0],[.37,1],[.95,.72],[1.52,0],[.95,-.72],[.37,-1]]
export const shapes={
  grape:{outline:fit(serrate(orient(mirror(grapeHalf)),.17,.055),area(grapeOutline)),root:[.46,0],stalk:-.12,
    veins:[[1.98,0],[1.22,.84],[1.22,-.84],[.5,.88],[.5,-.88],[.12,.5],[.12,-.5]],width:.016,strong:.5,
    box:[-.16,-1.14,2.28],
    hull:[[2.1,0],[1.78,.42],[1.42,.98],[.95,.98],[.46,1.08],[-.02,.78],[-.14,.2]]},
  ivy:{outline:fit(orient(mirror(ivyHalf)),area(simpleIvy)),root:[.17,0],stalk:-.35,
    veins:[[1.46,0],[.41,.9],[.41,-.9],[.12,.55],[.12,-.55]],width:.02,strong:.95,
    box:[-.4,-1.3,2.6],
    hull:[[1.66,0],[1.14,.52],[.44,1.27],[-.02,.86],[-.37,.05]]}
}
// Place in the picture for a point (u, v) of the leaf.
export const place=({box:[x,y,size]},u,v)=>[(u-x)/size,(v-y)/size]

function painted({veins,root,width,strong,stalk,box:[x,y,size]},n,relief){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=n
  const c=canvas.getContext('2d',{willReadFrequently:true})
  c.fillStyle=relief?'#808080':'#d9d9d9'
  c.fillRect(0,0,n,n)
  c.scale(n/size,n/size)
  c.translate(-x,-y)
  c.lineCap='round'
  if(!relief)for(let i=1;i<=1500;i++){
    c.fillStyle=i%3?'#6d7a501f':'#ffffff2b'
    c.beginPath()
    c.arc(x+size*((i*.75487766)%1),y+size*((i*.56984029)%1),size*(.003+.012*((i*.618034)%1)),0,7)
    c.fill()
  }
  // Curved side veins, each with finer ones. Between them the leaf bulges a little.
  function vein(a,b,p,q,w,depth,side=0){
    const mid=[(a+p)/2-(q-b)*.10*side,(b+q)/2+(p-a)*.10*side]
    c.beginPath();c.moveTo(a,b);c.quadraticCurveTo(...mid,p,q)
    if(relief){
      c.lineWidth=w*3.4;c.strokeStyle='#5a5a5a55';c.stroke()
      c.lineWidth=w*1.3;c.strokeStyle='#30303099';c.stroke()
    }else{
      c.lineWidth=w*3;c.strokeStyle=`rgba(40,60,30,${.16*depth})`;c.stroke()
      c.lineWidth=w;c.strokeStyle=`rgba(255,255,225,${strong*[.35,.6,1][depth]})`;c.stroke()
    }
    if(!depth)return
    const dx=p-a,dy=q-b
    for(let i=1;i<=6;i++)for(const s of [-1,1]){
      const t=i*.145-(s>0?.05:0),k=(1-.62*t)*(depth>1?.40:.26)
      vein(a+t*dx,b+t*dy,a+t*dx+k*(dx*.8-s*dy*.72),b+t*dy+k*(dy*.8+s*dx*.72),w*.42,depth-1,s)
    }
  }
  for(const [u,v] of veins)vein(...root,u,v,width,2)
  c.lineWidth=.05;c.strokeStyle=relief?'#b0b0b0':'#e9e2b0'
  c.beginPath();c.moveTo(stalk,0);c.lineTo(...root);c.stroke()
  return c.getImageData(0,0,n,n).data
}

// Colour with the distance to the edge as alpha, which stays sharp at every distance.
// The second picture holds the relief and, as alpha, where the veins stop the light.
export function leafMaps(shape,n=512){
  const {outline,root,stalk,box:[x,y,size]}=shape
  const colour=painted(shape,n,false),height=painted(shape,n,true),half=n/2,distance=new Float32Array(half*half)
  for(let j=0;j<half;j++)for(let i=0;i<half;i++){
    const u=x+size*(i+.5)/half,v=y+size*(j+.5)/half
    let best=1e9,inside=false
    for(let k=0,m=outline.length-1;k<outline.length;m=k++){
      const [a,b]=outline[k],[c,d]=outline[m],ex=c-a,ey=d-b,px=u-a,py=v-b
      const t=Math.max(0,Math.min(1,(px*ex+py*ey)/(ex*ex+ey*ey))),qx=px-ex*t,qy=py-ey*t
      best=Math.min(best,qx*qx+qy*qy)
      if((b>v)!==(d>v)&&u<ex*(v-b)/ey+a)inside=!inside
    }
    const along=Math.max(stalk,Math.min(root[0]+.05,u)),stem=.022-Math.hypot(u-along,v)
    distance[j*half+i]=Math.max((inside?1:-1)*Math.sqrt(best),stem)
  }
  const map=new Uint8Array(n*n*4),relief=new Uint8Array(n*n*4)
  const at=(i,j)=>height[4*(Math.min(n-1,Math.max(0,j))*n+Math.min(n-1,Math.max(0,i)))]
  const far=(i,j)=>distance[Math.min(half-1,Math.max(0,j))*half+Math.min(half-1,Math.max(0,i))]
  for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const o=4*(j*n+i),a=(i-.5)/2,b=(j-.5)/2,i0=Math.floor(a),j0=Math.floor(b),f=a-i0,g=b-j0
    const d=(far(i0,j0)*(1-f)+far(i0+1,j0)*f)*(1-g)+(far(i0,j0+1)*(1-f)+far(i0+1,j0+1)*f)*g
    for(let k=0;k<3;k++)map[o+k]=colour[o+k]
    map[o+3]=Math.max(0,Math.min(255,127.5+d/.08*127.5))
    const dx=(at(i-1,j)-at(i+1,j))/42,dy=(at(i,j-1)-at(i,j+1))/42,l=127.5/Math.hypot(dx,dy,1)
    relief[o]=127.5+dx*l;relief[o+1]=127.5+dy*l;relief[o+2]=127.5+l
    relief[o+3]=Math.max(0,Math.min(255,(128-height[o])*3))
  }
  const texture=data=>{
    const t=new T.DataTexture(data,n,n)
    t.magFilter=T.LinearFilter
    t.minFilter=T.LinearMipmapLinearFilter
    t.generateMipmaps=true
    t.anisotropy=4
    t.needsUpdate=true
    return t
  }
  return {map:texture(map),normalMap:texture(relief)}
}
