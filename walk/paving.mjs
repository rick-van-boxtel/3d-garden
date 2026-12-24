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

// Baked clay: square tiles of 20 cm, or bricks of 20 x 6.7 cm in running bond like the
// path along the vegetable garden. The picture is 1.2 m wide and starts at a joint.
export const patch=1.2
export function clay(kind){
  const n=1024,[colour,height]=canvases(n),square=kind==='terracotta',random=seeded(square?81:82)
  for(let i=0;i<4;i++)random()
  const columns=6,rows=square?6:18,w=n/columns,h=n/rows,joint=square?3.2:1.6,round=square?5:2.5
  const tones=square?['#b8714f','#c07c5a','#b16a49','#c48662','#ba7653','#bd7d5d']:['#5d514b','#6b5b52','#4e4541','#75645a','#5a4b46']
  colour.fillStyle=square?'#a8977d':'#3b3530'
  height.fillStyle='#303030'
  for(const c of [colour,height])c.fillRect(0,0,n,n)
  for(let row=0;row<rows;row++)for(let k=0;k<columns;k++){
    const tone=tones[Math.floor(random(0,tones.length-.001))],level=Math.round(random(168,188)),lean=random(-5,5)
    const spots=Array.from({length:square?34:9},()=>[random(0,w),random(0,h),random(5,square?38:20),random(0,1)>.5?'255,226,190':'70,28,12',random(.02,.075)])
    const x=(k+(square?0:row%2/2))*w,y=row*h
    // A brick over the edge returns on the other side.
    for(const dx of x+w>n+1?[0,-n]:[0]){
      for(const c of [colour,height]){
        c.save()
        c.beginPath()
        c.roundRect(x+dx+joint,y+joint,w-2*joint,h-2*joint,round)
        c.clip()
      }
      colour.fillStyle=tone
      colour.fillRect(x+dx,y,w,h)
      for(const [u,v,r,rgb,a] of spots){
        const g=colour.createRadialGradient(x+dx+u,y+v,0,x+dx+u,y+v,r)
        g.addColorStop(0,`rgba(${rgb},${a})`)
        g.addColorStop(1,`rgba(${rgb},0)`)
        colour.fillStyle=g
        colour.fillRect(x+dx,y,w,h)
      }
      const g=height.createLinearGradient(x+dx,y,x+dx+w,y+h)
      for(const [t,l] of [[0,level-lean],[1,level+lean]])g.addColorStop(t,`rgb(${l},${l},${l})`)
      height.fillStyle=g
      height.fillRect(x+dx,y,w,h)
      for(const c of [colour,height])c.restore()
    }
  }
  return maps(colour,height,n,95)
}
