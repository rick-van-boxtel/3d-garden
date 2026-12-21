// Concept only. Metres in the same frame as the garden model.
export const tankLitres=100
export function rainBalance(mm,stored=0,area=9){
  const gross=mm*area
  const inflow=gross*.8
  const captured=Math.min(inflow,tankLitres-stored)
  return {gross,inflow,captured,level:stored+captured,bypass:inflow-captured}
}

export function collectionPoint(L,s){
  const right=s.x+s.width,front=s.z
  const x=right-.40,z=front-.41
  // Leave the fence free. The narrow end of the screen abuts the front post.
  const cabinet=[x-.36,x+.36,z-.39,z+.39]
  const bed=[x-.55,x+.36,z-1.01,z-.39]
  const pipeX=right-.11,pipeZ=front-.15
  const reach=Math.hypot(Math.max(0,pipeX-L.tx1,L.px1-pipeX),pipeZ-L.tz1-L.drain)
  // Space for the planting, side tap and a watering can, even after editing dimensions.
  const fits=s.valid&&bed[2]>=L.gz+.50&&cabinet[0]-.48>s.pathX+.30&&bed[0]>s.pathX+.30
  return {x,z,cabinet,bed,fits,pipeX,pipeZ,scupperZ:front+.68,reach}
}

// Keep the ceiling level. Form two planes meeting at the outlet by the front post.
export function addDrainage(L,s){
  const r=collectionPoint(L,s)
  if(!r.fits)return s
  s.rain=r
  const {pipeX,scupperZ}=r
  s.cutouts.push(r.cabinet,r.bed)
  const low=s.parts.find(part=>part[0]==='Dakvlak')[6]
  const rim=low+.154
  const h=(x,z)=>low+.016*(z-s.z-.038)+.007*Math.abs(x-pipeX)
  r.low=low
  r.high=h(s.x+.038,s.z+s.depth-.038)
  r.emergency=low+.066
  const parts=[]
  for(const p of s.parts){
    const [m,x,x1,z,z1,y,y1]=p
    if(m==='Dakvlak'){
      for(const [u,v] of [[x,pipeX],[pipeX,x1]]){
        const base=[[u,z1],[v,z1],[v,z],[u,z]]
        const vertices=base.map(([a,b])=>[a,b,y]).concat(base.map(([a,b])=>[a,b,h(a,b)]))
        const faces=[[3,2,1,0],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]
        parts.push([m,u,v,z,z1,y,r.high,{vertices,faces}])
      }
    }else if(m==='Frame'&&y>=low){
      parts.push([m,x,x1,z,z1,rim,rim+y1-y])
    }else if(m==='Frame'&&y<low&&y1>low){
      if(z===s.z&&z1-z<.04){
        const u=pipeX-.055,v=pipeX+.055
        parts.push([m,x,u,z,z1,y,rim],[m,u,v,z,z1,y,low],[m,u,v,z,z1,low+.08,rim],[m,v,x1,z,z1,y,rim])
      }else if(x===s.x&&x1-x<.04){
        const u=scupperZ-.10,v=scupperZ+.10
        parts.push([m,x,x1,z,u,y,rim],[m,x,x1,u,v,y,r.emergency],[m,x,x1,u,v,low+.129,rim],[m,x,x1,v,z1,y,rim])
      }else parts.push([m,x,x1,z,z1,y,rim])
    }else parts.push(p)
  }
  s.parts=parts
  s.height=rim+.015-.05
  return s
}
