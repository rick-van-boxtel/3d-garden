import {bed,rack} from '../vegetable-plan.mjs'
import {serrate} from './leaf-maps.mjs'
import {seeded} from './cloth.mjs'

// Crops of the vegetable garden: the outline of each leaf and where every leaf, stalk and
// fruit sits on a full-grown plant. Only numbers here, vegetables.mjs draws them. A plant
// grows from its root, so everything is stored relative to that point.

// --- Outlines -----------------------------------------------------------------------

// Half a leaf from the stalk to the tip, u along the midrib. A leaf is about 2 long.
const mirror=half=>[...half,...half.slice(1,-1).reverse().map(([u,v])=>[u,-v])]
const turned=points=>points.reduce((s,[x,y],i)=>{
  const [u,v]=points[(i+1)%points.length]
  return s+x*v-u*y
},0)>0?[...points].reverse():points
const oval=[[.04,.05],[.18,.62],[.40,1],[.66,.80],[.86,.40]]
const lobed=[[.05,.10],[.14,.72],[.26,.52],[.38,1],[.50,.60],[.62,.74],[.74,.36],[.86,.34]]
const comb=[[.06,.10],[.16,.95],[.22,.22],[.34,1],[.40,.22],[.54,.80],[.60,.18],[.74,.55],[.80,.12]]
// Leaflets along a stalk, with one at the end. Each has [place, length, angle, width].
function compound(leaflets,[from,length,wide],profile,thin=.018){
  const half=[[0,0],[0,thin]]
  for(const [u,far,angle,w] of leaflets){
    const c=Math.cos(angle),s=Math.sin(angle),at=(t,q)=>[u+far*t*c-q*w*s,thin+far*t*s+q*w*c]
    half.push([u-thin,thin],...profile.map(([t,q])=>at(t,q)),at(1,0),...[...profile].reverse().map(([t,q])=>at(t,-q)),[u+thin,thin])
  }
  for(const [t,q] of profile)half.push([from+length*t,q*wide])
  half.push([from+length,0])
  return turned(mirror(half))
}
const veinsOf=(leaflets,[from,length])=>[[from+length*.96,0],...leaflets.flatMap(([u,far,a])=>
  [-1,1].map(s=>[u+far*.9*Math.cos(a),s*far*.9*Math.sin(a)]))]
const tomato=[[.34,.66,1.05,.23],[.62,.32,1.2,.12],[.82,.72,.95,.24],[1.10,.30,1.1,.11],[1.24,.54,.78,.20]]
const carrot=[.30,.50,.70,.90,1.10,1.30,1.48].map((u,i)=>[u,.62-.07*i,.92,.12-.010*i])
const sprig=[.22,.44,.66,.88,1.10,1.32,1.52].map((u,i)=>[u,.40-.028*i,.95,.105-.006*i])
const three=[[.52,.86,1.18,.36]]
const pointed=[[.50,.92,1.0,.34]]
// Thirteen-sided shape around an outline, with a point at the tip and a flat side at
// the stalk. It carries the picture. Half of it, as `broad` in plants.mjs expects.
function hull(outline){
  const n=13,step=2*Math.PI/n,lines=Array.from({length:n},(_,i)=>{
    const a=(i+.5)*step
    return [Math.cos(a),Math.sin(a),Math.max(...outline.map(([u,v])=>u*Math.cos(a)+v*Math.sin(a)))+.03]
  })
  return Array.from({length:7},(_,i)=>{
    const [a,b,p]=lines[(i+n-1)%n],[c,d,q]=lines[i],k=a*d-b*c
    return [(p*d-q*b)/k,i?(a*q-c*p)/k:0]
  })
}
function pair(name,first,second,more={}){
  const both=[first,second],all=both.flatMap(o=>o.outline)
  const [x,X]=[Math.min(...all.map(p=>p[0])),Math.max(...all.map(p=>p[0]))],high=Math.max(...all.map(p=>p[1]))
  const size=Math.max(X-x,2*high)+.14
  return {name,outlines:both.map(o=>o.outline),hulls:both.map(o=>hull(o.outline)),box:[(x+X-size)/2,-size/2,size],
    width:.02,strong:.5,stalk:0,...more,each:both.map(({outline,...own})=>({root:[.02,0],...own}))}
}
const plain=half=>turned(mirror(half))
const cucumber={outline:serrate(plain([[.40,0],[.16,.16],[.06,.52],[.30,.92],[.66,.80],[.86,1.02],[1.12,.66],[1.36,.62],[1.5,.34],[2,0]]),.15,.045),
      root:[.40,0],veins:[[1.94,0],[.86,.94],[.86,-.94],[.28,.80],[.28,-.80],[1.34,.52],[1.34,-.52]]}
// Two plants share one picture, so a material serves both.
export const pictures={
  breed:pair('Komkommer',cucumber,
    {outline:serrate(plain([[.02,0],[.0,.16],[.10,.42],[.36,.66],[.76,.72],[1.14,.56],[1.50,.30],[1.74,.11],[2,0]]),.10,.022),
      veins:[[1.94,0],[.62,.60],[.62,-.60],[1.02,.52],[1.02,-.52],[1.40,.30],[1.40,-.30]]},{strong:.6}),
  samengesteld:pair('Tomaat',
    {outline:compound(tomato,[1.42,.62,.27],lobed),veins:veinsOf(tomato,[1.42,.62])},
    {outline:compound(three,[.78,1.2,.44],[[.04,.12],[.12,.72],[.28,1],[.48,.86],[.72,.44],[.9,.12]]),veins:veinsOf(three,[.78,1.2])}),
  getand:pair('Aardbei',
    {outline:serrate(compound([[.10,1.0,1.22,.42]],[.16,1.15,.46],[[.05,.16],[.22,.68],[.50,1],[.76,.90],[.93,.50]],.03),.17,.07),veins:veinsOf([[.10,1.0,1.22]],[.16,1.15])},
    {outline:serrate(compound(pointed,[.72,1.28,.44],oval),.13,.045),veins:veinsOf(pointed,[.72,1.28])},{strong:.62}),
  krop:pair('Sla',
    {outline:plain([[0,0],[.02,.12],[.34,.26],[.62,.56],[.86,.62],[1.06,.86],[1.30,.80],[1.48,.92],[1.68,.66],[1.86,.58],[1.94,.26],[2,0]]),
      veins:[[1.86,0],[1.5,.62],[1.5,-.62],[1.0,.60],[1.0,-.60]],width:.05,strong:.7},
    {outline:plain([[0,0],[.0,.03],[.30,.05],[.46,.30],[.74,.50],[.98,.46],[1.26,.52],[1.54,.40],[1.80,.24],[2,0]]),
      veins:[[1.92,0],[1.3,.40],[1.3,-.40],[.86,.40],[.86,-.40]],width:.05,strong:1,ink:'255,70,110'}),
  fijn:pair('Wortel',
    {outline:compound(carrot,[1.62,.40,.09],comb),veins:veinsOf(carrot,[1.62,.40])},
    {outline:compound(sprig,[1.66,.34,.09],oval),veins:veinsOf(sprig,[1.66,.34])},{smooth:.3})
}

// --- Plants -------------------------------------------------------------------------

const looks={
  bonen:['samengesteld',1,'467d32'],tomaten:['samengesteld',0,'3f7438'],komkommers:['breed',0,'4d7f36'],
  aardbeien:['getand',0,'3a7033'],braam:['getand',1,'447238'],kiwibes:['breed',1,'3b7434'],
  sla:['krop',0,'93bd4c'],biet:['krop',1,'3f6b35'],wortel:['fijn',0,'44752f'],kruiden:['fijn',1,'6f9465']
}
export const look=crop=>{
  const [picture,variant,tone]=looks[crop]
  return {picture,variant,tone}
}
const soil=bed.height-.015

export function planting({beds,screen,strip,trellis}){
  const random=seeded(1933),out={}
  for(let i=0;i<4;i++)random()
  for(const crop of Object.keys(looks))out[crop]={leaves:[],fruit:[],flowers:[],stems:[]}
  // A leaf that points towards compass angle `a`, lifted above the horizon by `lift`.
  function leaf(crop,root,at,a,lift,size,{bend=.3,roll=0,wide=1,tone=null,plant=0,order=0,onset=null,stalk=null}={}){
    const c=Math.cos(a),s=Math.sin(a),k=Math.cos(lift),w=size*wide
    out[crop].leaves.push({root,at,along:[size*k*c,size*Math.sin(lift),size*k*s],
      across:[-w*s*Math.cos(roll),w*Math.sin(roll),w*c*Math.cos(roll)],bend,tone,plant,order,onset,stalk,area:size*w*1.5,chance:random()})
  }
  // A leaf that hangs in front of a rack and shows its upper side to `out`.
  function hanging(crop,root,at,[ox,oy,oz],turn,size,more={}){
    const n=Math.hypot(ox,oy,oz),[x,y,z]=[ox/n,oy/n,oz/n]
    let d=[turn*z,-1,-turn*x]
    const dot=d[0]*x+d[1]*y+d[2]*z
    d=[d[0]-dot*x,d[1]-dot*y,d[2]-dot*z]
    const l=Math.hypot(...d)
    d=d.map(v=>v/l)
    // along x up
    const across=[d[1]*z-d[2]*y,d[2]*x-d[0]*z,d[0]*y-d[1]*x]
    out[crop].leaves.push({root,at,along:d.map(v=>v*size),across:across.map(v=>v*size),bend:.35,tone:null,plant:0,order:0,
      onset:null,stalk:null,...more,area:size*size*1.5,chance:random()})
  }
  const [beans,tomatoes,cucumbers]=beds,top=rack-soil-.03
  // Place in a rack: `u` along it, `w` out of it, towards the sun. A rack stands across
  // the bed on its south side, or along the back of the bed.
  const frame=o=>o.across?{length:o.x1-o.x0,at:(u,y,w=0)=>[o.x0+u,y,o.z1-o.wall-.072+w],by:(u,y,w)=>[u,y,w]}:
    {length:o.z1-o.z0,at:(u,y,w=0)=>[o.x0+o.wall+.072+w,y,o.z0+u],by:(u,y,w)=>[w,y,u]}
  // Runner beans wind up six canes.
  const row=frame(beans),edge=beans.wall+.092
  for(let i=0;i<6;i++){
    const u=edge+(row.length-2*edge)*i/5,stem=[]
    for(let k=0;k<=60;k++){
      const t=k/60,a=t*24+i
      stem.push(row.at(u+.013*Math.sin(a),soil+t*top,.013*Math.cos(a)))
    }
    out.bonen.stems.push({points:stem,r:.0032,tone:'6f8f3c'})
    for(let k=0;k<44;k++){
      const t=(k+random())/44,side=random()<.62?1:-1,far=.05+.12*random(),turn=random(-1.1,1.1)
      const at=row.by(far*turn*.8,random(.0,.05),side*far*.8)
      hanging('bonen',row.at(u,soil+t*top),at,row.by(turn*.7,.55+.5*random(),side*.8),random(-.6,.6),(.058+.022*random())*(1.05-.35*t),
        {onset:t,plant:i,stalk:[at,.0014]})
      if(k%7===3&&t>.25)out.bonen.fruit.push({root:row.at(u+.05*turn,soil+t*top,side*.05),at:[0,-.09,0],size:1,onset:t,order:random(),turn:random(0,6)})
    }
  }
  // Tomatoes with one stem, tied to a cane.
  const vines=frame(tomatoes)
  for(let i=0;i<3;i++){
    const u=vines.length/2+(i-1)*.39*(vines.length-2*tomatoes.wall)/1.144,start=random(0,6),stem=[]
    for(let k=0;k<=24;k++)stem.push(vines.at(u+.010*Math.cos(k*.8),soil+k/24*top*.98,.012+.010*Math.sin(k*.9+i)))
    out.tomaten.stems.push({points:stem,r:.0075,tone:'6d8a4a'})
    for(let k=0;k<27;k++){
      const t=(k+.8)/27.5,a=start+k*2.4,size=(.115+.03*random())*(1-.45*t*t)
      leaf('tomaten',vines.at(u,soil+t*top),[.012*Math.cos(a),0,.012*Math.sin(a)],a+random(-.2,.2),.45-.40*random(),size,
        {bend:random(.3,.5),roll:random(-.3,.3),onset:t,plant:i,wide:1.1})
    }
    for(let k=0;k<5;k++){
      const t=.20+.155*k,a=start+k*2.1,root=vines.at(u,soil+t*top)
      const knot=[.075*Math.cos(a),-.02,.075*Math.sin(a)]
      for(let j=0;j<6;j++)out.tomaten.fruit.push({root,at:[knot[0]+.027*(j%2?1:-1)*Math.sin(a)+.006*j*Math.cos(a),knot[1]-.024*j,knot[2]-.027*(j%2?1:-1)*Math.cos(a)+.006*j*Math.sin(a)],
        size:.029-.0016*j,onset:t,order:Math.min(1,.17*k+.05*j),turn:random(0,6)})
      out.tomaten.stems.push({points:[root,[root[0]+knot[0],root[1]+knot[1]+.02,root[2]+knot[2]],[root[0]+knot[0]*1.2,root[1]-.14,root[2]+knot[2]*1.2]],r:.0024,tone:'6d8a4a',fruiting:t})
    }
  }
  // Cucumbers on wire, with large rough leaves.
  const net=frame(cucumbers),from=cucumbers.wall+.052,wide=net.length-2*from
  for(let i=0;i<3;i++){
    const u=from+wide*(.17+.33*i),stem=[],bow=random(-.08,.08)
    const way=t=>net.at(u+bow*Math.sin(t*5)+.035*Math.sin(t*13+i),soil+t*top,.008)
    for(let k=0;k<=24;k++)stem.push(way(k/24))
    out.komkommers.stems.push({points:stem,r:.005,tone:'74923f'})
    for(let k=0;k<46;k++){
      const t=(k+random())/46,side=random()<.66?1:-1,turn=(k%2?1:-1)*random(.4,1.3),far=.09+.08*random()
      const at=net.by(far*turn*.8,.03+.04*random(),side*far*.7)
      hanging('komkommers',way(t),at,net.by(turn*.4,.7+.4*random(),side*.8),random(-.4,.4),(.070+.026*random())*(1.05-.4*t),{onset:t,plant:i,stalk:[at,.0024]})
      if(k%8===2&&t>.18&&t<.9)out.komkommers.fruit.push({root:way(t),at:net.by(.03*turn,-.12,side*.045),size:.8+.4*random(),onset:t,order:random(),turn:random(0,6)})
    }
  }
  // Low crops in what the rack leaves free, the first on the side of the ivy.
  const free=o=>o.across?[o.x0+o.wall+.02,o.x1-o.wall-.02,o.z0+o.wall+.02,o.z1-o.wall-.24]:
    [o.x0+o.wall+.27,o.x1-o.wall-.02,o.z0+o.wall+.02,o.z1-o.wall-.02]
  const halves=o=>{
    const [a,b,c,d]=free(o),m=(a+b)/2
    return [[a,m-.02,c,d],[m+.02,b,c,d]]
  }
  function rows([a,b,c,d],nx,nz,each){
    let i=0
    for(let k=0;k<nz;k++)for(let j=0;j<nx;j++)
      each([a+(b-a)*(j+.5)/nx+random(-.012,.012),soil,c+(d-c)*(k+.5)/nz+random(-.012,.012)],i++)
  }
  const [chard,spices]=halves(beans),[roots,heads]=halves(tomatoes)
  const red=['8ab548','55272b','9cc05e','6f9440']
  rows(heads,2,Math.max(2,Math.round((heads[3]-heads[2])/.27)),(root,i)=>{
    for(let k=0;k<26;k++){
      const t=k/25,a=k*2.4+i,tone=red[i%4]
      leaf('sla',root,[.012*Math.cos(a),.004+.02*t,.012*Math.sin(a)],a,.16+1.15*t,(.092-.040*t)*random(.9,1.1),
        {bend:.28-.75*t,roll:random(-.25,.25),plant:i,order:1-t,tone,wide:1.12})
    }
  })
  const herbs=['7d9a78','5d8f45','8aa58c','6d9a4e','4f7d42']
  function bush(crop,root,i,n,size,tone){
    for(let k=0;k<n;k++){
      const a=k*2.4+i,t=(k+.5)/n,lift=1.42-.95*t+random(-.12,.12),far=.035*Math.sqrt(t)
      leaf(crop,root,[far*Math.cos(a),.004+.05*random()*(1-t),far*Math.sin(a)],a,lift,size*random(.75,1.1),
        {bend:.25,roll:random(-.7,.7),plant:i,order:random(0,.6),tone})
    }
  }
  rows(spices,3,4,(root,i)=>bush('kruiden',root,i,34,.075+.02*(i%3),herbs[i%5]))
  rows(chard,3,4,(root,i)=>{
    for(let k=0;k<10;k++){
      const a=k*2.4+i,t=k/9,lift=.75+.55*t,reach=.055+.03*random()
      const at=[reach*Math.cos(a)*(1.15-t*.8),reach*(.5+t),reach*Math.sin(a)*(1.15-t*.8)]
      leaf('biet',root,at,a,lift,(.074-.020*t)*random(.9,1.1),{bend:.55,roll:random(-.3,.3),plant:i,order:1-t,stalk:[at,.0034,'8a2348'],
        tone:k%3?null:'4f6236'})
    }
  })
  rows(roots,4,12,(root,i)=>{
    for(let n=0;n<7;n++){
      const a=n*2.4+i*1.7
      leaf('wortel',root,[.004*Math.cos(a),0,.004*Math.sin(a)],a,1.32-.075*n+random(-.1,.1),random(.085,.125),{bend:.42,roll:random(-.4,.4),plant:i,order:n/9})
    }
  })
  rows(free(cucumbers),3,Math.max(2,Math.round((cucumbers.z1-cucumbers.z0)/.31)),(root,i)=>{
    for(let k=0;k<21;k++){
      const a=k*2.4+i,t=k/20,far=.115*(1-.72*t)+.015,high=.075+.085*t+.02*random()
      const at=[far*Math.cos(a),high,far*Math.sin(a)]
      leaf('aardbeien',root,at,a,.12+.35*t,(.050+.012*random()),{bend:.3,roll:random(-.25,.25),plant:i,order:1-t,stalk:[at,.0015,'7f9a4a']})
      if(k%2){
        const b=a+.6,r=.13+.03*random()
        const lies={root,at:[r*Math.cos(b),.028+.03*random(),r*Math.sin(b)],size:.85+.35*random(),order:random(),turn:random(0,6),plant:i}
        out.aardbeien.fruit.push(lies)
        if(k%4===1)out.aardbeien.flowers.push({...lies,at:[far*1.05*Math.cos(b),high+.035,far*1.05*Math.sin(b)],size:.014})
      }
    }
  })
  // A kiwi berry on the rack against the wall: one trunk, with arms along the wires.
  {
    const {x0,x1,z,height}=trellis,middle=(x0+x1)/2,wide=x1-x0,tiers=[.62,1.05,1.48,1.91]
    const stem=(points,r)=>out.kiwibes.stems.push({points,r,tone:'6a5140',woody:true})
    stem(Array.from({length:25},(_,k)=>[middle+.022*Math.sin(k*.55),.02+k/24*(tiers.at(-1)-.02),z+.03+.012*Math.cos(k*.7)]),.012)
    for(const y of tiers)for(const s of [-1,1])
      stem(Array.from({length:17},(_,k)=>[middle+s*k/16*(wide/2-.03),y-.05*(1-Math.min(1,k/3))+.012*Math.sin(k*1.3+y*9),z+.02+.014*Math.cos(k*1.3)]),.0065)
    for(let i=0;i<wide*height*330;i++){
      const y=tiers[Math.floor(random(0,3.999))]+random(-.24,.17),x=x0+wide*random(),off=.03+.11*random(),turn=random(-.9,.9)
      hanging('kiwibes',[x,y,z],[.05*turn,0,off],[turn,.4+.7*random(),1],random(-1,1),.044+.020*random(),
        {order:random(0,.9),plant:i,tone:random()<.16?'6fa03e':null,stalk:i%3?null:[[.05*turn,0,off],.0013,'9a5a4a']})
      // Berries hang below the arms in small bunches.
      if(i%15===3)for(let j=0;j<4;j++)out.kiwibes.fruit.push({root:[x,y,z],at:[.024*Math.cos(j*2.2),-.05-.020*j,off+.035+.012*Math.sin(j*2.2)],size:.85+.3*random(),order:random(),turn:j})
      if(i%15===8)for(let j=0;j<3;j++)out.kiwibes.flowers.push({root:[x,y,z],at:[.024*Math.cos(j*2.1),.018*j-.03,off+.03],size:.012,order:random(),turn:j+i,tip:1.1})
    }
  }
  // One thornless blackberry in the middle of the long side of the screen. Its canes fan
  // out over that side and stay low, or they would take the sun from the strawberries.
  const ground=.02,high=1.20,wall=screen.z-.045,middle=(strip.x0+strip.x1)/2,stool=[middle,ground,wall-.12]
  const cane=points=>{
    const stem=[]
    for(let k=0;k<points.length-1;k++)for(let n=0;n<6;n++)stem.push(points[k].map((v,q)=>v+(points[k+1][q]-v)*n/6+.006*Math.sin(k*3+n*2+q)))
    out.braam.stems.push({points:[...stem,points.at(-1)],r:.0045,tone:'6b4a3a',woody:true})
  }
  for(const s of [-1,1])for(const [y,far] of [[.42,.74],[.72,.78],[1.0,.76],[1.18,.46]])
    cane([stool,[middle+s*.10,y*.55,wall-.05],[middle+s*.26,y*.92,wall],[middle+s*far*.6,y,wall],[middle+s*far,y-.03,wall]])
  {
    const from=[screen.x0+.06,screen.z-.035],length=screen.x1-screen.x0-.10,spot=(u,h,off=0)=>[from[0]+length*u,ground+h,from[1]-off],face=[0,0,-1]
    for(let i=0;i<length*400;i++){
      const h=.16+(high-.12)*random()**.8,u=random(),off=.03+.09*random()
      const [ox,,oz]=face,turn=random(-.8,.8)
      hanging('braam',spot(u,h,.012),[ox*off,.0,oz*off],[ox+turn*oz,.35+.6*random(),oz+turn*ox],random(-.7,.7),.034+.018*random(),
        {order:random(0,.95),plant:i,stalk:i%4?null:[[ox*off,0,oz*off],.0010,'4c6634']})
      if(i%26===4)for(let j=0;j<5;j++)out.braam.fruit.push({root:spot(u,h,.02),at:[ox*(off+.02)+.022*Math.cos(j*2.4),-.012*j,oz*(off+.02)+.022*Math.sin(j*2.4)],size:.0105,order:random(),turn:j})
      if(i%22===7)out.braam.flowers.push({root:spot(u,h,.02),at:[ox*(off+.03),.02,oz*(off+.03)],size:.014,order:random(),turn:i})
    }
  }
  return out
}
