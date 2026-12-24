import * as T from 'three'
import {seeded} from './cloth.mjs'

// Pictures of what lies on the ground, drawn once: chips of bark, broken stone, tiles and
// bricks. Each has one picture for the colour and one for the relief.
function canvases(n){
  return [0,1].map(()=>{
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=n
    return canvas.getContext('2d',{willReadFrequently:true})
  })
}
function maps(colour,height,n,steep){
  const h=height.getImageData(0,0,n,n).data,normal=new Uint8Array(n*n*4),at=(x,y)=>h[4*(((y+n)%n)*n+(x+n)%n)]
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const dx=(at(x-1,y)-at(x+1,y))/steep,dy=(at(x,y-1)-at(x,y+1))/steep,l=127.5/Math.hypot(dx,dy,1),o=4*(y*n+x)
    normal[o]=127.5+dx*l;normal[o+1]=127.5+dy*l;normal[o+2]=127.5+l;normal[o+3]=255
  }
  const texture=data=>{
    const t=new T.DataTexture(data,n,n)
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.magFilter=T.LinearFilter
    t.minFilter=T.LinearMipmapLinearFilter
    t.generateMipmaps=true
    t.anisotropy=8
    t.needsUpdate=true
    return t
  }
  const map=texture(new Uint8Array(colour.getImageData(0,0,n,n).data.buffer))
  map.colorSpace=T.SRGBColorSpace
  return {map,normalMap:texture(normal)}
}

// What lies on the paths, seen from above: chips of bark or broken stone. One picture for
// the colour and one for the relief, which repeat every 80 cm.
export function loose(kind){
  const n=1024,[colour,height]=canvases(n),random=seeded(kind==='schors'?71:72),bark=kind==='schors'
  colour.fillStyle=bark?'#2c1d13':'#8d8371'
  height.fillStyle='#000'
  for(const c of [colour,height])c.fillRect(0,0,n,n)
  const tones=bark?['#5a3b26','#6d4a30','#7d583b','#4a3020','#8c6a49','#5f4531']:['#d9cdb4','#cbbd9f','#e6dcc6','#bfb399','#d2c3a8','#efe7d6','#b3a88f']
  const total=bark?5200:15000
  for(let i=0;i<total;i++){
    const long=bark?random(16,58):random(7,15),wide=bark?random(6,17):long*random(.62,.95),x=random(0,n),y=random(0,n),a=random(0,6.3),level=Math.round(40+205*i/total)
    const corners=bark?7:6,shape=Array.from({length:corners},(_,k)=>[Math.cos(k*2*Math.PI/corners)*long/2*random(.8,1.1),Math.sin(k*2*Math.PI/corners)*wide/2*random(.75,1.1)])
    const tone=tones[Math.floor(random(0,tones.length-.001))],slope=random(-26,26)
    for(const dx of [-n,0,n])for(const dy of [-n,0,n]){
      if(x+dx<-40||x+dx>n+40||y+dy<-40||y+dy>n+40)continue
      for(const c of [colour,height]){
        c.setTransform(Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),x+dx,y+dy)
        c.beginPath()
        for(const [u,v] of shape)c.lineTo(u,v)
        c.closePath()
      }
      colour.fillStyle=tone
      colour.fill()
      colour.lineWidth=1.2
      colour.strokeStyle=bark?'#1c110a80':'#6b604c66'
      colour.stroke()
      const g=height.createLinearGradient(-long/2,0,long/2,0)
      for(const [t,l] of [[0,level-slope],[1,level+slope]]){
        const q=Math.max(0,Math.min(255,Math.round(l)))
        g.addColorStop(t,`rgb(${q},${q},${q})`)
      }
      height.fillStyle=g
      height.fill()
    }
  }
  return maps(colour,height,n,70)
}

// Light floors to choose from, with the width of each picture in metres. The travertine
// starts with a piece of 60 x 40 cm, the size of a stepping stone.
export const patches={travertijn:1.2,natuursteen:3,stapsteen:.8}
// Travertine in the Roman pattern, on a grid of 20 cm that runs on past every edge.
const roman=[[0,0,3,2],[3,5,1,2],[4,0,2,3],[3,1,1,2],[0,2,2,1],[2,2,1,2],[5,3,2,1],[1,3,1,2],[3,3,2,1],[5,4,2,2],[2,4,2,1],[4,4,1,2],[1,5,2,1]]
function travertine(){
  const n=1024,[colour,height]=canvases(n),random=seeded(81),m=n/patches.travertijn,joint=.003*m
  const tones=['#d9ccb2','#e0d4bd','#d3c5aa','#ddd0b8']
  colour.fillStyle='#a59a86'
  height.fillStyle='#505050'
  for(const c of [colour,height])c.fillRect(0,0,n,n)
  for(const [x,y,w,h] of roman.map(r=>r.map(v=>v*.2*m))){
    const tone=tones[Math.floor(random(0,3.999))],level=Math.round(random(172,184)),area=w*h/(m*m)
    // Soft bands and small open pits.
    const bands=Array.from({length:Math.ceil(h/m*36)},()=>[random(0,h),random(.002,.012)*m,random(0,1)>.4?'150,122,84':'255,250,238',random(.04,.13),random(-.02,.02)*m])
    const pits=Array.from({length:Math.ceil(area*420)},()=>[random(0,w),random(0,h),random(.0012,.007)*m,random(.0008,.0022)*m])
    const spots=blotches(random,w,h,m,150)
    const edge=v=>v>n+1?[0,-n]:[0]
    for(const dx of edge(x+w))for(const dy of edge(y+h)){
      for(const c of [colour,height]){
        c.save()
        c.translate(x+dx,y+dy)
        c.beginPath()
        c.roundRect(joint/2,joint/2,w-joint,h-joint,joint)
        c.clip()
      }
      colour.fillStyle=tone
      colour.fillRect(0,0,w,h)
      height.fillStyle=`rgb(${level},${level},${level})`
      height.fillRect(0,0,w,h)
      stain(colour,spots,w,h)
      for(const [v,thick,rgb,a,bend] of bands){
        colour.strokeStyle=`rgba(${rgb},${a})`
        colour.lineWidth=thick
        colour.beginPath()
        colour.moveTo(-9,v)
        colour.bezierCurveTo(w*.3,v+bend,w*.7,v-bend,w+9,v+bend/2)
        colour.stroke()
      }
      for(const [u,v,a,b] of pits)for(const [c,ink] of [[colour,'rgba(112,90,60,.5)'],[height,'#8c8c8c']]){
        c.fillStyle=ink
        c.beginPath()
        c.ellipse(u,v,a,b,0,0,7)
        c.fill()
      }
      for(const c of [colour,height])c.restore()
    }
  }
  return maps(colour,height,n,95)
}
function blotches(random,w,h,m,each,size=.10){
  return Array.from({length:Math.ceil(w*h/(m*m)*each)},()=>[random(0,w),random(0,h),random(.02,size)*m,random(0,1)>.5?'255,248,232':'120,98,68',random(.02,.07)])
}
function stain(c,spots,w,h,x=0,y=0){
  for(const [u,v,r,rgb,a] of spots){
    const g=c.createRadialGradient(x+u,y+v,0,x+u,y+v,r)
    g.addColorStop(0,`rgba(${rgb},${a})`)
    g.addColorStop(1,`rgba(${rgb},0)`)
    c.fillStyle=g
    c.fillRect(x,y,w,h)
  }
}
// Irregular flat stones of all sizes that fill a square of `size` metres and run on past
// every edge. Circles are packed from large to small, and each stone takes the ground
// around its own circle.
export function flagstones(size,seed,joint=.022){
  const random=seeded(seed),circles=[],wrap=d=>d-size*Math.round(d/size)
  for(const [r,tries] of [[.27,40],[.22,220],[.17,700],[.125,1500],[.085,900]])for(let i=0;i<tries;i++){
    const c=[random(0,size),random(0,size),r*random(.9,1.05)]
    if(circles.every(([x,y,q])=>Math.hypot(wrap(x-c[0]),wrap(y-c[1]))>.8*(q+c[2])))circles.push(c)
  }
  const stones=[]
  for(const [x,y,r] of circles){
    let shape=[[x-.6,y-.6],[x+.6,y-.6],[x+.6,y+.6],[x-.6,y+.6]]
    for(const [u,v,q] of circles){
      const dx=wrap(u-x),dy=wrap(v-y),d=Math.hypot(dx,dy)
      if(!d||d>1.4)continue
      // Keep the side of the line where both circles are equally near, less half a joint.
      const limit=(d*d+r*r-q*q)/(2*d)-joint/2,side=([a,b])=>((a-x)*dx+(b-y)*dy)/d-limit,next=[]
      shape.forEach((a,i)=>{
        const b=shape[(i+1)%shape.length],s=side(a),t=side(b)
        if(s<=0)next.push(a)
        if(s<0&&t>0||s>0&&t<0)next.push([a[0]+(b[0]-a[0])*s/(s-t),a[1]+(b[1]-a[1])*s/(s-t)])
      })
      shape=next
      if(shape.length<3)break
    }
    if(shape.length<3)continue
    // Broken edges and worn corners.
    let line=[]
    shape.forEach((a,i)=>{
      const b=shape[(i+1)%shape.length],long=Math.hypot(b[0]-a[0],b[1]-a[1]),cut=Math.min(.022,long*.28),k=Math.max(1,Math.round((long-2*cut)/.07))
      for(let j=0;j<=k;j++){
        const t=(cut+(long-2*cut)*j/k)/(long||1),off=random(-.008,.003)
        line.push([a[0]+(b[0]-a[0])*t+(b[1]-a[1])/(long||1)*-off,a[1]+(b[1]-a[1])*t+(b[0]-a[0])/(long||1)*off])
      }
    })
    for(let n=0;n<2;n++)line=line.flatMap((a,i)=>{
      const b=line[(i+1)%line.length]
      return [[.75*a[0]+.25*b[0],.75*a[1]+.25*b[1]],[.25*a[0]+.75*b[0],.25*a[1]+.75*b[1]]]
    })
    stones.push(line)
  }
  return stones
}
function limestone(whole){
  const size=whole?patches.stapsteen:patches.natuursteen,n=whole?512:1536,m=n/size
  const [colour,height]=canvases(n),random=seeded(whole?92:91)
  const stones=whole?[[[0,0],[size,0],[size,size],[0,size]]]:flagstones(size,93)
  const tones=['#d5c7ae','#c8b89c','#ddd1bb','#d0c0a5','#c2b194','#d7c8ac','#d2c6b0']
  colour.fillStyle='#e0d8c9'
  height.fillStyle='#8a8a8a'
  for(const c of [colour,height])c.fillRect(0,0,n,n)
  for(const line of stones){
    const points=line.map(p=>p.map(v=>v*m)),xs=points.map(p=>p[0]),ys=points.map(p=>p[1])
    const x=Math.min(...xs),y=Math.min(...ys),w=Math.max(...xs)-x,h=Math.max(...ys)-y,level=Math.round(random(166,182))
    const tone=tones[Math.floor(random(0,tones.length-.001))],spots=blotches(random,w,h,m,220,.14)
    const bumps=blotches(random,w,h,m,160,.09).map(([u,v,r,rgb,a])=>[u,v,r,rgb,a*2.2])
    const again=(low,long)=>[0,...low<0?[n]:[],...low+long>n?[-n]:[]]
    for(const dx of again(x,w))for(const dy of again(y,h)){
      for(const c of [colour,height]){
        c.save()
        c.translate(dx,dy)
        c.beginPath()
        for(const p of points)c.lineTo(...p)
        c.closePath()
        c.clip()
      }
      colour.fillStyle=tone
      colour.fillRect(x,y,w,h)
      height.fillStyle=`rgb(${level},${level},${level})`
      height.fillRect(x,y,w,h)
      stain(colour,spots,w,h,x,y)
      stain(height,bumps,w,h,x,y)
      if(!whole){
        // The edge slopes down into the joint.
        for(const [wide,a] of [[.022,.10],[.010,.18]]){
          height.lineWidth=wide*m
          height.strokeStyle=`rgba(90,90,90,${a})`
          height.stroke()
        }
        colour.lineWidth=.007*m
        colour.strokeStyle='rgba(128,102,66,.28)'
        colour.stroke()
      }
      for(const c of [colour,height])c.restore()
    }
  }
  // Fine grain over stone and joint.
  for(const [c,much] of [[colour,9],[height,7]]){
    const image=c.getImageData(0,0,n,n),{data}=image
    for(let i=0;i<data.length;i+=4){
      const d=random(-much,much)
      data[i]+=d;data[i+1]+=d;data[i+2]+=d
    }
    c.putImageData(image,0,0)
  }
  return maps(colour,height,n,95)
}
export const flags=kind=>kind==='travertijn'?travertine():limestone(kind==='stapsteen')
