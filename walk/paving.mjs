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

// Light floors to choose from. `size` is the width of the picture in metres and `plain` the
// corners of 60 x 40 cm in it without a joint, for the stepping stones.
export const patches={
  travertijn:{size:1.2,plain:[[0,0]]},
  zand:{size:2,plain:[[.2,.3],[1.2,.3],[.2,1.3]]},
  patroon:{size:1.2}
}
// Travertine in the Roman pattern, on a grid of 20 cm that runs on past every edge.
const roman=[[0,0,3,2],[3,5,1,2],[4,0,2,3],[3,1,1,2],[0,2,2,1],[2,2,1,2],[5,3,2,1],[1,3,1,2],[3,3,2,1],[5,4,2,2],[2,4,2,1],[4,4,1,2],[1,5,2,1]]
export function flags(kind){
  const n=1024,[colour,height]=canvases(n),random=seeded({travertijn:81,zand:83,patroon:84}[kind]),m=n/patches[kind].size
  for(let i=0;i<4;i++)random()
  const square=(u,w)=>Array.from({length:u*u},(_,i)=>[i%u*w,Math.floor(i/u)*w,w,w])
  const stones=kind==='travertijn'?roman.map(r=>r.map(v=>v*.2)):kind==='zand'?square(2,1):square(6,.2)
  const joint=m*({travertijn:.003,zand:.006,patroon:.0015}[kind]),tones={travertijn:['#d9ccb2','#e0d4bd','#d3c5aa','#ddd0b8'],zand:['#c5b79f','#c9bca5','#c2b49c'],patroon:['#e6dfd0','#e9e3d5','#e3dbcb']}[kind]
  colour.fillStyle={travertijn:'#a59a86',zand:'#857a68',patroon:'#bdb4a3'}[kind]
  height.fillStyle='#505050'
  for(const c of [colour,height])c.fillRect(0,0,n,n)
  for(const [x,y,w,h] of stones.map(r=>r.map(v=>v*m))){
    const tone=pick(tones),level=Math.round(random(172,184)),area=w*h/(m*m)
    const spots=Array.from({length:Math.ceil(area*(kind==='zand'?90:150))},()=>[random(0,w),random(0,h),random(.02,.10)*m,random(0,1)>.5?'255,248,232':'120,98,68',random(.02,.07)])
    // Travertine has soft bands and small open pits.
    const bands=kind==='travertijn'?Array.from({length:Math.ceil(h/m*36)},()=>[random(0,h),random(.002,.012)*m,random(0,1)>.4?'150,122,84':'255,250,238',random(.04,.13),random(-.02,.02)*m]):[]
    const pits=kind==='travertijn'?Array.from({length:Math.ceil(area*420)},()=>[random(0,w),random(0,h),random(.0012,.007)*m,random(.0008,.0022)*m]):[]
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
      for(const [u,v,r,rgb,a] of spots){
        const g=colour.createRadialGradient(u,v,0,u,v,r)
        g.addColorStop(0,`rgba(${rgb},${a})`)
        g.addColorStop(1,`rgba(${rgb},0)`)
        colour.fillStyle=g
        colour.fillRect(0,0,w,h)
      }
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
      if(kind==='patroon')motif(colour,w)
      for(const c of [colour,height])c.restore()
    }
  }
  return maps(colour,height,n,95)
  function pick(list){return list[Math.floor(random(0,list.length-.001))]}
}
// An eight-pointed star with a quarter ring in every corner, which four tiles make round.
function motif(c,w){
  const star=(r,inner,ink)=>{
    c.fillStyle=ink
    c.beginPath()
    for(let i=0;i<16;i++){
      const a=i*Math.PI/8,l=(i%2?inner:r)*w
      c.lineTo(w/2+l*Math.cos(a),w/2+l*Math.sin(a))
    }
    c.closePath()
    c.fill()
  }
  star(.33,.17,'#8e9a98')
  star(.17,.09,'#e6dfd0')
  for(const [x,y] of [[0,0],[w,0],[0,w],[w,w]])for(const [r,width,ink] of [[.24,.05,'#a89a80'],[.10,.20,'#8e9a98']]){
    c.strokeStyle=ink
    c.lineWidth=width*w
    c.beginPath()
    c.arc(x,y,r*w,0,7)
    c.stroke()
  }
}
