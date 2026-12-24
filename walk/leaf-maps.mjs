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
export function serrate(points,step,depth){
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
// The same plant also carries leaves with deep bays between the lobes.
const cutHalf=[[.46,0],[.20,.16],[.0,.42],[.12,.76],[.50,1.0],[.72,.70],[.86,.44],[1.10,.74],[1.42,.88],[1.50,.60],[1.40,.30],[1.72,.27],[2.06,0]]
// Ivy of a climbing shoot: a long middle lobe, two pointed side lobes and small ones at
// the stalk. The second leaf has three points.
const ivyHalf=[[.17,0],[.03,.20],[-.10,.60],[.22,.60],[.60,1.08],[.78,.50],[1.12,.33],[1.62,0]]
const plainHalf=[[.17,0],[.02,.24],[.06,.62],[.42,.96],[.74,.52],[1.10,.35],[1.58,0]]
const simpleIvy=[[0,0],[.37,1],[.95,.72],[1.52,0],[.95,-.72],[.37,-1]]
const grape=half=>fit(serrate(orient(mirror(half)),.17,.055),area(grapeOutline))
// Rounds the corners once (Chaikin). The tip keeps most of its point.
const round=points=>points.flatMap(([x,y],i)=>{
  const [u,v]=points[(i+1)%points.length]
  return [[x+(u-x)*.2,y+(v-y)*.2],[x+(u-x)*.8,y+(v-y)*.8]]
})
const ivy=half=>fit(orient(round(mirror(half))),area(simpleIvy))
export const shapes={
  grape:{outlines:[grape(grapeHalf),grape(cutHalf)],root:[.46,0],stalk:-.12,
    veins:[[1.98,0],[1.22,.84],[1.22,-.84],[.5,.88],[.5,-.88],[.12,.5],[.12,-.5]],width:.016,strong:.42,
    box:[-.16,-1.14,2.28],
    hull:[[2.1,0],[1.78,.42],[1.42,.98],[.95,.98],[.46,1.08],[-.02,.78],[-.14,.2]]},
  ivy:{outlines:[ivy(ivyHalf),ivy(plainHalf)],root:[.17,0],stalk:.0,
    veins:[[1.6,0],[.60,1.04],[.60,-1.04],[-.04,.56],[-.04,-.56]],width:.034,strong:.95,smooth:.25,base:'#a0a0a0',
    box:[-.2,-1.3,2.6],
    hull:[[1.86,0],[1.2,.62],[.68,1.29],[.1,1.06],[-.2,.72],[-.2,.2]]}
}
// Place in the picture for a point (u, v) of the leaf.
export const place=({box:[x,y,size]},u,v)=>[(u-x)/size,(v-y)/size]

function painted({base='#d9d9d9',ink='255,255,225',veins,root,width,strong,stalk,box:[x,y,size]},n,relief){
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=n
  const c=canvas.getContext('2d',{willReadFrequently:true})
  c.fillStyle=relief?'#808080':base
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
      c.lineWidth=w;c.strokeStyle=`rgba(${ink},${strong*[.35,.6,1][depth]})`;c.stroke()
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

// Fine net between the veins, as on a real leaf: the borders of scattered cells.
// Every plant uses the same one.
const nets=new Map()
function net(n,cells){
  const key=n+'/'+cells
  if(!nets.has(key))nets.set(key,weave(n,cells))
  return nets.get(key)
}
function weave(n,cells){
  const out=new Float32Array(n*n),spot=(i,j)=>{
    const a=Math.sin((i*127.1+j*311.7))*43758.5453,b=Math.sin((i*269.5+j*183.3))*43758.5453
    return [i+.15+.7*(a-Math.floor(a)),j+.15+.7*(b-Math.floor(b))]
  }
  const spots=new Map()
  for(let j=-2;j<cells+2;j++)for(let i=-2;i<cells+2;i++)spots.set(i*1000+j,spot(i,j))
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x/n*cells,v=y/n*cells,i0=Math.floor(u),j0=Math.floor(v)
    let a=9,b=9
    for(let j=j0-1;j<=j0+1;j++)for(let i=i0-1;i<=i0+1;i++){
      const [p,q]=spots.get(i*1000+j),d=(p-u)**2+(q-v)**2
      if(d<a){b=a;a=d}else if(d<b)b=d
    }
    out[y*n+x]=Math.max(0,1-(Math.sqrt(b)-Math.sqrt(a))*5)
  }
  return out
}

// Distance from each of n by n points to the outline, positive inside the leaf. Measuring
// every edge for every point takes seconds, so each small block first picks the edges that
// can be nearest to any of its points. The result is exactly the same.
export function edgeDistance(outline,[x,y,size],n,block=8){
  const edges=outline.map(([a,b],k)=>{
    const [c,d]=outline[(k||outline.length)-1]
    return {a,b,d,ex:c-a,ey:d-b}
  })
  const squared=({a,b,ex,ey},u,v)=>{
    const px=u-a,py=v-b,t=Math.max(0,Math.min(1,(px*ex+py*ey)/(ex*ex+ey*ey))),qx=px-ex*t,qy=py-ey*t
    return qx*qx+qy*qy
  }
  const out=new Float32Array(n*n),place=i=>size*(i+.5)/n,far=edges.map(()=>0)
  // Where each row of points crosses the outline.
  const crossings=Array.from({length:n},(_,j)=>{
    const v=y+place(j)
    return edges.filter(({b,d})=>(b>v)!==(d>v)).map(({a,b,ex,ey})=>ex*(v-b)/ey+a)
  })
  for(let top=0;top<n;top+=block)for(let left=0;left<n;left+=block){
    // No point of the block lies further than `radius` from its middle.
    const u0=x+size*(left+block/2)/n,v0=y+size*(top+block/2)/n,radius=size*block/n*Math.SQRT1_2
    let least=Infinity
    edges.forEach((e,k)=>{far[k]=Math.sqrt(squared(e,u0,v0));least=Math.min(least,far[k])})
    const near=edges.filter((_,k)=>far[k]<=least+2*radius)
    for(let j=top;j<Math.min(n,top+block);j++)for(let i=left;i<Math.min(n,left+block);i++){
      const u=x+place(i),v=y+place(j)
      let best=1e9,inside=false
      for(const e of near)best=Math.min(best,squared(e,u,v))
      for(const at of crossings[j])if(u<at)inside=!inside
      out[j*n+i]=(inside?1:-1)*Math.sqrt(best)
    }
  }
  return out
}

// Colour with the distance to the edge as alpha, which stays sharp at every distance.
// The second picture holds the relief and, as alpha, where the veins stop the light.
// Both outlines of a plant lie side by side.
const ready=new Map()
export function leafMaps(shape){
  if(!ready.has(shape))ready.set(shape,drawn(shape))
  return ready.get(shape)
}
// Draw them one by one while the model is still on its way.
export async function drawAhead(list){
  for(const shape of list){
    await new Promise(done=>setTimeout(done))
    leafMaps(shape)
  }
}
function drawn(shape,n=512){
  const {outlines,smooth=1,box:[x,y,size]}=shape,wide=2*n,half=n/2,fine=net(half,34)
  const map=new Uint8Array(wide*n*4),relief=new Uint8Array(wide*n*4)
  const clamp=(v,m)=>Math.min(m-1,Math.max(0,v))
  // `each` holds veins of its own for each outline, when two plants share a picture.
  let root,stalk,colour,height
  const level=new Float64Array(n*n)
  outlines.forEach((outline,kind)=>{
    if(!kind||shape.each){
      const own={...shape,...shape.each?.[kind]}
      ;({root,stalk}=own)
      colour=painted(own,n,false)
      height=painted(own,n,true)
      for(let j=0;j<n;j++)for(let i=0;i<n;i++)level[j*n+i]=height[4*(j*n+i)]-20*smooth*fine[(j>>1)*half+(i>>1)]
    }
    const distance=edgeDistance(outline,shape.box,half)
    for(let j=0;j<half;j++)for(let i=0;i<half;i++){
      const u=x+size*(i+.5)/half,v=y+size*(j+.5)/half
      const along=Math.max(stalk,Math.min(root[0]+.05,u)),stem=.022-Math.sqrt((u-along)**2+v*v)
      if(stem>distance[j*half+i])distance[j*half+i]=stem
    }
    const far=(i,j)=>distance[clamp(j,half)*half+clamp(i,half)]
    for(let j=0;j<n;j++)for(let i=0;i<n;i++){
      const up=Math.max(0,j-1)*n,down=Math.min(n-1,j+1)*n
      const o=4*(j*wide+kind*n+i),from=4*(j*n+i),a=(i-.5)/2,b=(j-.5)/2,i0=Math.floor(a),j0=Math.floor(b),f=a-i0,g=b-j0
      const d=(far(i0,j0)*(1-f)+far(i0+1,j0)*f)*(1-g)+(far(i0,j0+1)*(1-f)+far(i0+1,j0+1)*f)*g
      const thread=fine[(j>>1)*half+(i>>1)],shade=1-.10*smooth*(1-thread)-.10*Math.max(0,1-d/.12)
      map[o]=colour[from]*shade;map[o+1]=colour[from+1]*shade;map[o+2]=colour[from+2]*shade
      map[o+3]=Math.max(0,Math.min(255,127.5+d/.08*127.5))
      const dx=(level[j*n+Math.max(0,i-1)]-level[j*n+Math.min(n-1,i+1)])/42,dy=(level[up+i]-level[down+i])/42,l=127.5/Math.sqrt(dx*dx+dy*dy+1)
      relief[o]=127.5+dx*l;relief[o+1]=127.5+dy*l;relief[o+2]=127.5+l
      relief[o+3]=Math.max(0,Math.min(255,(128-height[from])*3+60*thread))
    }
  })
  const texture=data=>{
    const t=new T.DataTexture(data,wide,n)
    t.magFilter=T.LinearFilter
    t.minFilter=T.LinearMipmapLinearFilter
    t.generateMipmaps=true
    t.anisotropy=4
    t.needsUpdate=true
    return t
  }
  return {map:texture(map),normalMap:texture(relief)}
}
