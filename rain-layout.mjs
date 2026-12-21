// Concept only. Metres in the same frame as the garden model.
export const tankLitres=100
export function rainBalance(mm,stored=0,area=9){
  const gross=mm*area
  const inflow=gross*.8
  const captured=Math.min(inflow,tankLitres-stored)
  return {gross,inflow,captured,level:stored+captured,bypass:inflow-captured}
}

export function collectionPoint(L,s,rear=true){
  const right=s.x+s.width,front=s.z,back=front+s.depth
  const x=rear?s.x-.41:right-.40,z=rear?back-.40:front-.41
  const cabinet=rear?[x-.39,x+.39,z-.36,z+.36]:[x-.36,x+.36,z-.39,z+.39]
  // Keep the flowers in their original place. Only extend the bed towards the roof.
  const bed=[right-.95,right-.04,front-1.42,front-.80]
  const stones=rear?[bed[0],bed[1],bed[3],front-.02]:null
  const pipeX=rear?s.x-.15:right-.11,pipeZ=rear?back-.11:front-.15
  const reach=Math.hypot(Math.max(0,pipeX-L.tx1,L.px1-pipeX),pipeZ-L.tz1-L.drain)
  const fits=s.valid&&bed[2]>=L.gz+.50&&bed[0]>s.pathX+.30&&
    (rear?cabinet[0]>Math.max(L.gx,L.gateX+L.gate+.10)&&cabinet[2]-.48>front:
      cabinet[0]-.48>s.pathX+.30)
  const scupper=rear?{x:right-.54,z:front-.44}:{x:s.x-.29,z:front+.68}
  return {x,z,cabinet,bed,stones,fits,pipeX,pipeZ,scupper,reach,rear}
}

// Keep the ceiling level. Form two planes meeting at the outlet by the chosen post.
export function addDrainage(L,s,rear=true){
  const r=collectionPoint(L,s,rear)
  if(!r.fits)return s
  s.rain=r
  const {pipeX,pipeZ,scupper}=r
  s.cutouts.push(r.cabinet,r.bed)
  if(r.stones)s.cutouts.push(r.stones)
  const low=s.parts.find(part=>part[0]==='Dakvlak')[6]
  const rim=low+.154
  const h=(x,z)=>rear?low+.016*(x-s.x-.038)+.007*Math.abs(z-pipeZ):
    low+.016*(z-s.z-.038)+.007*Math.abs(x-pipeX)
  r.low=low
  r.high=rear?h(s.x+s.width-.038,s.z+.038):h(s.x+.038,s.z+s.depth-.038)
  r.emergency=low+.066
  const parts=[]
  for(const p of s.parts){
    const [m,x,x1,z,z1,y,y1]=p
    if(m==='Dakvlak'){
      const planes=rear?[[x,x1,z,pipeZ],[x,x1,pipeZ,z1]]:[[x,pipeX,z,z1],[pipeX,x1,z,z1]]
      for(const [a,b,c,d] of planes){
        const base=[[a,d],[b,d],[b,c],[a,c]]
        const vertices=base.map(([a,b])=>[a,b,y]).concat(base.map(([a,b])=>[a,b,h(a,b)]))
        const faces=[[3,2,1,0],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]
        parts.push([m,a,b,c,d,y,r.high,{vertices,faces}])
      }
    }else if(m==='Frame'&&y>=low){
      parts.push([m,x,x1,z,z1,rim,rim+y1-y])
    }else if(m==='Frame'&&y<low&&y1>low){
      const front=z===s.z&&z1-z<.04,side=x===s.x&&x1-x<.04
      if(front||side){
        const primary=rear?side:front
        const centre=front?(primary?pipeX:scupper.x):(primary?pipeZ:scupper.z)
        const half=primary ? .055 : .10,u=centre-half,v=centre+half
        const bottom=primary?low:r.emergency,top=primary?low+.08:low+.129
        if(front)parts.push([m,x,u,z,z1,y,rim],[m,u,v,z,z1,y,bottom],[m,u,v,z,z1,top,rim],[m,v,x1,z,z1,y,rim])
        else parts.push([m,x,x1,z,u,y,rim],[m,x,x1,u,v,y,bottom],[m,x,x1,u,v,top,rim],[m,x,x1,v,z1,y,rim])
      }else parts.push([m,x,x1,z,z1,y,rim])
    }else parts.push(p)
  }
  s.parts=parts
  s.height=rim+.015-.05
  return s
}
