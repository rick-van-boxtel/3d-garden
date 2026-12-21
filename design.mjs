import {addDrainage} from './rain-layout.mjs'
// Sketch geometry shared by Three.js and Cycles, metres in the garden frame.
// Dimensions are the outer edges of the roof, not the clear spans.
export function design(L,stepChoice=0,compact=false,wires=false,rain=false){
  const pergola=[], shelter=[]
  // Allow for the widest clamp (radius 45 mm) as well as the pipe.
  const pipeEdge=L.pipe+.045, pipeFront=.057+.045
  const a=compact?Math.max(L.px1,pipeEdge+.11):L.px1, b=L.tx1, d=L.gz+.31
  const wallGap=compact ? 0 : .15
  const head=Math.max(2.63,L.doorTop+.075)
  const frame=(parts,x,x1,z,z1,y,top,w,front=w)=>{
    parts.push(['Frame',x,x1,z,z+w,y,top],['Frame',x,x1,z1-front,z1,y,top])
    for(const i of [x,x1-w])parts.push(['Frame',i,i+w,z+w,z1-front,y,top])
  }
  const post=(parts,x,z,y)=>{
    // Schematic continuation below grade, within the cutaway garden base.
    // No surface flange. The buried length is not a foundation specification.
    parts.push(['Frame',x-.06,x+.06,z-.06,z+.06,-.22,y])
  }
  const timber=i=>'Eik'+(i*7%5)
  // Only the wide rail needs stand-offs to pass in front of the downpipe.
  if(wallGap>0){
    for(const x of [a+.17,a+(b-a)*.32,a+(b-a)*.65,b-.17]){
      const t=Math.abs(x-L.pipe)<.15?L.pipe+.18:x
      pergola.push(['Voet',t-.062,t+.062,0,.025,head,head+.19],
        ['Voet',t-.04,t+.04,.025,wallGap,head+.04,head+.15])
    }
  }
  frame(pergola,a,b,wallGap,d,head,head+.19,.12,.17)
  // Post centres only. Check footing and excavation separately against both edges.
  const posts=[Math.max(a+.06,L.px1+.15),b-.06].map(x=>[x,d-.11])
  for(const [x,z] of posts)post(pergola,x,z,head)
  // Only light battens inside the four rails, flush with their top faces.
  const count=Math.round((b-a-.24)/.36)-1
  for(let i=0;i<count;i++){
    const x=a+.12+(i+1)*(b-a-.24)/(count+1)
    if(wires&&i%2===1){
      pergola.push(['Metaal',x-.002,x+.002,wallGap+.12,d-.17,head+.14,head+.144])
    }else{
      pergola.push([timber(i),x-.025,x+.025,wallGap+.12,d-.17,head+.09,head+.19])
    }
  }

  // Keep the entire footprint clear of the innermost faces of the concrete
  // fence posts. The 5 cm allowance is a design choice, not a site measurement.
  const clearance=.05, sideFence=L.X-L.post/2, rearFence=L.D-L.post/2
  const right=Math.min(L.gx1,sideFence-clearance)
  const back=Math.min(L.gz1,rearFence-clearance)
  const left=right-3, front=back-3, h=2.35
  const corners=[], w=.12, span=3-2*w
  for(const x of [left+w/2,right-w/2]){
    for(const z of [front+w/2,back-w/2]){
      corners.push([x,z])
      post(shelter,x,z,h)
    }
  }
  // Posts, walls, roof trim and paving share one outside line on every side.
  frame(shelter,left,right,front,back,h,h+.18,w)
  shelter.push(['Voet',left+w,right-w,front+w,back-w,h+.16,h+.205],
    ['Dakvlak',left+.038,right-.038,front+.038,back-.038,h+.205,h+.226])
  frame(shelter,left,right,front,back,h+.18,h+.31,.038)
  frame(shelter,left,right,front,back,h+.31,h+.325,.055)
  for(let i=0;i<24;i++){
    const x=left+w+i*span/24
    shelter.push([timber(i),x,x+span/24-.004,front+w,back-w,h+.117,h+.16])
  }
  shelter.push(['Voet',left+w,right-w,back-.08,back,.05,h],
    ['Voet',right-.08,right,front+w,back-w,.05,h])
  for(let i=0;i<23;i++){
    const x=left+w+i*span/23,z=front+w+i*span/23
    shelter.push([timber(i),x,x+span/23-.004,back-.109,back-.08,.05,h],
      [timber(i+3),right-.109,right-.08,z,z+span/23-.004,.05,h])
  }

  // Floor tiles and a direct path in line with the opening door.
  const paving=[],joints=[]
  // Recessed joints only where the 5 × 5 grid meets. No slab through the posts.
  for(let k=1;k<5;k++){
    const x=left+.6*k,z=front+.6*k
    joints.push(['Voeg',x-.003,x+.003,front,back,.04,.048],
      ['Voeg',left,right,z-.003,z+.003,.04,.0479])
  }
  for(let i=0;i<5;i++)for(let j=0;j<5;j++){
    const x=left+.6*i,z=front+.6*j
    const tile=['Keramiek'+((i+2*j+i*j)%3),x+.003,x+.597,z+.003,z+.597,.035,.05]
    if((i===0||i===4)&&(j===0||j===4)){
      // Open L cut at the two outside edges. Only the two inner edges of
      // the post have a recessed joint, with no lip behind either wall.
      const dx=i===0?1:-1,dz=j===0?1:-1
      const u=i===0?left:right,v=j===0?front:back
      const cut=w+.008
      tile.push(notch(tile,u,v,dx,dz,cut))
      const strip=(a,b,c,d)=>{
        const x0=u+dx*a,x1=u+dx*b,z0=v+dz*c,z1=v+dz*d
        joints.push(['Naad',Math.min(x0,x1),Math.max(x0,x1),Math.min(z0,z1),Math.max(z0,z1),.04,.047])
      }
      strip(w,cut,.003,cut)
      strip(.003,w,w,cut)
    }
    paving.push(tile)
  }
  const gap=front-L.gz
  const pathX=Math.max(left+.54,Math.min((L.fixed+L.middle)/2,right-.54))
  const route=steppingStones(gap,stepChoice)
  const steps=route.centres.map((centre,i)=>{
    const z=L.gz+centre
    return ['Keramiek'+(i%3),pathX-.3,pathX+.3,z-.2,z+.2,.035,.05]
  })
  const cutouts=[[left,right,front,back],...steps.map(t=>t.slice(1,5))]
  const plan={
    pergola:{parts:pergola,posts,x:a,z:0,width:b-a,depth:d,height:head+.14,clear:head-.05,
      compact,slatCount:wires?Math.ceil(count/2):count,wireCount:wires?Math.floor(count/2):0,wallGap,besidePipe:a>pipeEdge,pipeClearance:a>pipeEdge?a-pipeEdge:wallGap-pipeFront,
      valid:head+.19<L.H&&a>=L.greyEnd&&a<=L.glass&&b>=L.end&&b<=L.gx1&&b<L.W-.255&&d<=L.gz1},
    shelter:{sideGap:sideFence-right,rearGap:rearFence-back,parts:shelter,posts:corners,paving,joints,steps,cutouts,...route,gap,pathX,x:left,z:front,width:3,depth:3,height:h+.275,clear:h-.05,
      valid:left>=L.gx&&front>=L.gz}
  }
  // The enabled default is the rear fence. 'front' restores the terrace comparison.
  if(rain)addDrainage(L,plan.shelter,rain!=='front')
  return plan
}

// Extrude one L-shaped polygon. Split each cap from the inside corner
// to the opposite corner so both renderers use the same two convex quads.
function notch([,x,x1,z,z1,y,y1],u,v,dx,dz,cut){
  const a=dx>0?x:x1,b=dx>0?x1:x,c=dz>0?z:z1,d=dz>0?z1:z
  const i=u+dx*cut,j=v+dz*cut
  const outline=[[i,c],[i,j],[a,j],[a,d],[b,d],[b,c]]
  const vertices=[y,y1].flatMap(h=>outline.map(([x,z])=>[x,z,h]))
  const faces=[[7,8,9,10],[7,10,11,6],[4,3,2,1],[0,5,4,1]]
  for(let k=0;k<6;k++){
    const next=(k+1)%6
    faces.push([k,next,next+6,k+6])
  }
  if(dx!==dz)for(const face of faces)face.reverse()
  return {vertices,faces}
}

// Centres are measured from the first grass edge. In the shorter alternative
// keep all grass joints equal. In the default layout allow a longer stride by
// narrowing the end margins, leaving at least 15 cm at either end when possible.
export function steppingStones(gap,choice=0){
  const automatic=gap<.5?0:Math.max(1,Math.round((gap+.4)/.65)-1)
  const fits=n=>gap>=n*.4+(n+1)*.05
  const count=[2,3].includes(choice)&&fits(choice)?choice:automatic
  const even=(gap+.4)/(count+1)
  const pitch=count<2?0:Math.max(even,Math.min(.65,(gap-.70)/(count-1)))
  const margin=count?(gap-.4-(count-1)*pitch)/2:0
  const centres=Array.from({length:count},(_,i)=>margin+.2+pitch*i)
  return {centres,pitch,joint:count<2?0:pitch-.4,margin,automatic,options:[2,3].filter(fits)}
}
