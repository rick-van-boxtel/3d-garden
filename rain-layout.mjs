// Concept only. Metres in the same frame as the garden model.
export const tankLitres=100
export function rainBalance(mm,stored=0,area=9){
  const gross=mm*area
  const inflow=gross*.8
  const captured=Math.min(inflow,tankLitres-stored)
  return {gross,inflow,captured,level:stored+captured,bypass:inflow-captured}
}

export function collectionPoint(L,s){
  const rear=s.z+s.depth
  const x=s.x-.58,z=rear-.50
  const pad=[x-.30,x+.30,z-.9,z+.3]
  const fits=s.valid&&pad[0]>=Math.max(L.gx,L.gateX+L.gate+.10)&&pad[2]>=L.gz
  return {x,z,pad,fits,pipeX:s.x-.095,pipeZ:rear-.112,scupperZ:rear-1.68}
}

// Shape the waterproof surface above the level ceiling. The low edge falls
// towards the collector on the open side. Keep the two fence faces intact.
export function addDrainage(L,s){
  const r=collectionPoint(L,s)
  if(!r.fits)return s
  s.rain=r
  const {pad:[a,b,c,d],pipeZ,scupperZ}=r
  s.cutouts.push(r.pad)
  for(const z of [c,c+.60])s.paving.push(['Keramiek1',a+.002,b-.002,z+.002,z+.598,.027,.055])
  const low=s.parts.find(part=>part[0]==='Dakvlak')[6]
  const rim=low+.154
  const h=(x,z)=>low+.016*(x-s.x-.038)+.007*Math.abs(z-pipeZ)
  r.low=low
  r.high=h(s.x+s.width-.038,s.z+.038)
  r.emergency=low+.052
  const parts=[]
  for(const p of s.parts){
    const [m,x,x1,z,z1,y,y1]=p
    if(m==='Dakvlak'){
      for(const [u,v] of [[z,pipeZ],[pipeZ,z1]]){
        const base=[[x,v],[x1,v],[x1,u],[x,u]]
        const vertices=base.map(([a,b])=>[a,b,y]).concat(base.map(([a,b])=>[a,b,h(a,b)]))
        const faces=[[3,2,1,0],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]
        parts.push([m,x,x1,u,v,y,r.high,{vertices,faces}])
      }
    }else if(m==='Frame'&&y>=low){
      parts.push([m,x,x1,z,z1,rim,rim+y1-y])
    }else if(m==='Frame'&&y<low&&y1>low){
      if(x===s.x&&x1-x<.04){
        let start=z
        for(const [centre,half,bottom,top] of [[scupperZ,.10,r.emergency,low+.115],[pipeZ,.055,low,low+.08]]){
          const u=centre-half,v=centre+half
          parts.push([m,x,x1,start,u,y,rim],[m,x,x1,u,v,y,bottom],[m,x,x1,u,v,top,rim])
          start=v
        }
        parts.push([m,x,x1,start,z1,y,rim])
      }else parts.push([m,x,x1,z,z1,y,rim])
    }else parts.push(p)
  }
  s.parts=parts
  s.height=rim+.015-.05
  return s
}
