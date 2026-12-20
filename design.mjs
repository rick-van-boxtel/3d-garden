// Sketch geometry shared by Three.js and Cycles, metres in the garden frame.
// Dimensions are the outer edges of the roof, not the clear spans.
export function design(L,stepChoice=0){
  const pergola=[], shelter=[]
  const a=L.px1, b=L.tx1, d=L.gz+.31
  const head=Math.max(2.63,L.doorTop+.075)
  const frame=(parts,x,x1,z,z1,y,top,w)=>{
    parts.push(['Frame',x,x1,z,z+w,y,top],['Frame',x,x1,z1-w,z1,y,top])
    for(const i of [x,x1-w])parts.push(['Frame',i,i+w,z+w,z1-w,y,top])
  }
  const post=(parts,x,z,y)=>{
    // Schematic continuation below grade, within the cutaway garden base.
    // No surface flange. The buried length is not a foundation specification.
    parts.push(['Frame',x-.06,x+.06,z-.06,z+.06,-.22,y])
  }
  const timber=i=>'Eik'+(i*7%5)
  // Mounting arms keep the wall rail clear of the existing downpipe.
  const brackets=[a+.17,a+(b-a)*.32,a+(b-a)*.65,b-.17]
  for(const x of brackets){
    const t=Math.abs(x-L.pipe)<.15?L.pipe+.18:x
    pergola.push(['Voet',t-.062,t+.062,0,.025,head,head+.19],
      ['Frame',t-.04,t+.04,.025,.13,head+.04,head+.15])
  }
  frame(pergola,a,b,.13,d,head,head+.19,.12)
  // Keep the entire footing in the grass, behind the channel and edging.
  const posts=[a+.15,b-.15].map(x=>[x,d-.11])
  for(const [x,z] of posts)post(pergola,x,z,head)
  const count=Math.round((b-a-.24)/.28)
  for(let i=0;i<count;i++){
    const x=a+.12+(i+.5)*(b-a-.24)/count
    pergola.push([timber(i),x-.035,x+.035,.25,d-.12,head+.025,head+.175])
  }

  // Free-standing pavilion. 10 cm from the fence faces on the default lawn.
  const right=Math.min(L.gx1,L.X-L.post/2-.10)
  const back=Math.min(L.gz1,L.D-L.post/2-.10)
  const left=right-3, front=back-3, h=2.35
  const corners=[]
  for(const x of [left+.13,right-.13]){
    for(const z of [front+.13,back-.13]){
      corners.push([x,z])
      post(shelter,x,z,h)
    }
  }
  frame(shelter,left+.07,right-.07,front+.07,back-.07,h,h+.18,.12)
  shelter.push(['Voet',left+.035,right-.035,front+.035,back-.035,h+.16,h+.205],
    ['Dakvlak',left+.025,right-.025,front+.025,back-.025,h+.21,h+.226])
  frame(shelter,left,right,front,back,h+.185,h+.31,.038)
  frame(shelter,left,right,front,back,h+.31,h+.325,.055)
  // Timber ceiling, two opaque walls and full-height vertical boards.
  for(let i=0;i<24;i++){
    const x=left+.19+i*2.62/24
    shelter.push([timber(i),x,x+2.62/24-.004,front+.19,back-.19,h+.117,h+.16])
  }
  shelter.push(['Voet',left+.19,right-.19,back-.126,back-.075,.05,h],
    ['Voet',right-.126,right-.075,front+.19,back-.19,.05,h])
  for(let i=0;i<22;i++){
    const x=left+.19+i*2.62/22,z=front+.19+i*2.62/22
    shelter.push([timber(i),x,x+2.62/22-.004,back-.155,back-.126,.05,h],
      [timber(i+3),right-.155,right-.126,z,z+2.62/22-.004,.05,h])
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
    const center=corners.find(([u,v])=>u>x&&u<x+.6&&v>z&&v<z+.6)
    if(center){
      // 12 cm post through a 14 cm cut. 1 cm recessed reveal for illustration.
      const [u,v]=center
      tile.push(ring(tile,u,v,.07))
      const reveal=['Naad',u-.07,u+.07,v-.07,v+.07,.04,.047]
      reveal.push(ring(reveal,u,v,.06))
      joints.push(reveal)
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
  return {
    pergola:{parts:pergola,posts,x:a,z:0,width:b-a,depth:d,height:head+.14,clear:head-.05,
      valid:head+.19<L.H&&a>=L.greyEnd&&b>=L.end&&b-.071<=L.gx1&&d<=L.gz1},
    shelter:{parts:shelter,posts:corners,paving,joints,steps,cutouts,...route,gap,pathX,x:left,z:front,width:3,depth:3,height:h+.275,clear:h-.05,
      valid:left>=L.px1&&front>=L.gz}
  }
}

// Square through-hole. The same four top faces, underside and inner and outer
// walls are used in Blender and Three.js. Winding is for [x,height,z] coordinates.
function ring([,x,x1,z,z1,y,y1],u,v,r){
  const vertices=[],faces=[]
  for(const h of [y,y1]){
    for(const [a,b,c,d] of [[x,x1,z,z1],[u-r,u+r,v-r,v+r]]){
      vertices.push([a,d,h],[b,d,h],[b,c,h],[a,c,h])
    }
  }
  for(let i=0;i<4;i++){
    const j=(i+1)%4
    faces.push([8+i,8+j,12+j,12+i],[i,4+i,4+j,j],
      [i,j,8+j,8+i],[4+i,12+i,12+j,4+j])
  }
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
