// Sketch geometry shared by Three.js and Cycles, metres in the garden frame.
// Dimensions are the outer edges of the roof, not the clear spans.
export function design(L){
  const pergola=[], shelter=[]
  const a=L.px1, b=L.tx1, d=L.gz+.31
  const head=Math.max(2.63,L.doorTop+.075)
  const frame=(parts,x,x1,z,z1,y,top,w)=>{
    parts.push(['Frame',x,x1,z,z+w,y,top],['Frame',x,x1,z1-w,z1,y,top])
    for(const i of [x,x1-w])parts.push(['Frame',i,i+w,z+w,z1-w,y,top])
  }
  const post=(parts,x,z,y)=>{
    parts.push(['Frame',x-.06,x+.06,z-.06,z+.06,.07,y],
      ['Voet',x-.079,x+.079,z-.079,z+.079,.046,.071],
      ['Voet',x-.065,x+.065,z-.065,z+.065,.071,.142])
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
  for(const x of [left+.13,right-.13]){
    for(const z of [front+.13,back-.13])post(shelter,x,z,h)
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
  const paving=[['Voeg',left,right,front,back,.04,.048]]
  for(let i=0;i<5;i++)for(let j=0;j<5;j++){
    const x=left+.6*i,z=front+.6*j
    paving.push(['Keramiek'+((i+2*j+i*j)%3),x+.003,x+.597,z+.003,z+.597,.041,.05])
  }
  const gap=front-L.gz
  const pathX=Math.max(left+.54,Math.min((L.fixed+L.middle)/2,right-.54))
  // Even grass joints, with a centre-to-centre stride close to 62 cm.
  const countSteps=gap<.5?0:Math.max(1,Math.round((gap+.4)/.62)-1)
  const joint=(gap-countSteps*.4)/(countSteps+1)
  const steps=Array.from({length:countSteps},(_,i)=>{
    const z=L.gz+joint+i*(.4+joint)
    return ['Keramiek'+(i%3),pathX-.3,pathX+.3,z,z+.4,.035,.05]
  })
  const cutouts=[[left,right,front,back],...steps.map(t=>t.slice(1,5))]
  return {
    pergola:{parts:pergola,posts,x:a,z:0,width:b-a,depth:d,height:head+.14,clear:head-.05,
      valid:head+.19<L.H&&a>=L.greyEnd&&b>=L.end&&b-.071<=L.gx1&&d<=L.gz1},
    shelter:{parts:shelter,paving,steps,cutouts,joint,gap,pathX,x:left,z:front,width:3,depth:3,height:h+.275,clear:h-.05,
      valid:left>=L.px1&&front>=L.gz}
  }
}
