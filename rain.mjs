import {Vector3,IcosahedronGeometry} from 'three'
import {planting} from './rain-planting.mjs'
import {batch} from './furniture.mjs'

// Local X runs towards the fence and local Z towards the shelter.
// Swap coordinates before building the meshes to preserve face winding and timber UVs.
export function rainSet(s){
  const {rear,low,emergency,scupper,stones}=s.rain
  const {x,z,pipeX:px,pipeZ:pz,cabinet:[a,b]}=rear?
    {x:s.rain.z,z:s.rain.x,pipeX:s.rain.pipeZ,pipeZ:s.rain.pipeX,cabinet:s.rain.cabinet.slice(2)}:s.rain
  const V=(x,y,z)=>rear?new Vector3(z,y,x):new Vector3(x,y,z)
  function localBatch(){
    const group=batch()
    const block=group.block
    if(rear)group.block=(m,x,y,z,w,h,d,r)=>block(m,z,y,x,d,h,w,r)
    return group
  }
  const tank=localBatch(),roof=localBatch(),cover=localBatch()
  const {rod,block}=tank
  const drum=(m,a,b,r)=>rod(m,V(x,a,z),V(x,b,z),r,64)
  // Opaque barrel, raised for the watering can. ~100 L below the fill line.
  drum('Voet',.055,.075,.216)
  drum('Stel',.075,.288,.202)
  drum('Rubber',.276,.302,.219)
  drum('Zand',.295,1.116,.215)
  for(let i=0;i<64;i++){
    const t=i*Math.PI/32,u=x+.215*Math.cos(t),v=z+.215*Math.sin(t)
    rod('Zand',V(u,.31,v),V(u,1.10,v),.008)
  }
  drum('Ivoor',.296,.317,.223)
  drum('Ivoor',1.093,1.115,.223)
  drum('Rubber',1.115,1.128,.221)
  drum('Stel',1.128,1.149,.229)
  drum('Stel',1.149,1.154,.20)
  block('Rubber',x,1.16,z,.11,.015,.022)
  // A concealed load-bearing base. The soil strip and screen stay outside the tiled floor.
  // Stop short of the downpipe. Only the barrel rests on this foundation.
  block('Voet',x,.04,z,.48,.03,.48)
  for(const sign of [-1,1]){
    cover.block('Frame',x,.092,z+sign*.347,.65,.075,.016)
    cover.block('Frame',x+sign*.317,.092,z-.083,.016,.075,.512)
  }
  // Keep the tap on the lawn side, clear of the border and the pergola post.
  const spout=(m,y,u,v,r)=>rod(m,V(x-u,y,z),V(x-v,y,z),r,24)
  spout('Stel',.476,.20,.365,.021)
  spout('Stel',.476,.356,.375,.047)
  spout('Messing',.476,.375,.49,.017)
  spout('Messing',.476,.378,.397,.028)
  rod('Messing',V(x-.436,.457,z),V(x-.436,.52,z),.021,16)
  block('Stel',x-.436,.526,z,.016,.014,.086)
  rod('Messing',V(x-.486,.49,z),V(x-.486,.407,z),.016,16)
  rod('Stel',V(x-.486,.418,z),V(x-.486,.402,z),.019,16)
  spout('Rubber',.336,.21,.239,.018)

  // A continuous opaque return faces the lounge. The removable casing on the
  // garden side has a service strip around the tap and a split top at the pipe.
  const timber=i=>'Eik'+[2,3,1,3,2,4,2][i%7]
  const slat=(i,X,Z,w,t,y=.115,top=1.215)=>
    cover.block(timber(i),X,(y+top)/2,Z,w,top-y,t,.002)
  for(const sign of [-1,1]){
    cover.block('Voet',x,.65,z+sign*.358,.672,1.14,.015)
    for(let i=0;i<16;i++)slat(i,a+.0225+.045*i,z+sign*.378,.035,.024)
  }
  // Leave the fence-side corner open for the downpipe and diverter.
  cover.block('Voet',b-.032,.65,z-.086,.016,1.14,.528)
  for(const side of [-1,1]){
    cover.block('Voet',a+.032,.65,z+side*.206,.016,1.14,.302)
    for(let i=0;i<7;i++)slat(i+2,a+.012,z+side*(.077+i*.043),.024,.033)
  }
  for(const [lo,hi] of [[.08,.455],[.497,1.22]]){
    cover.block('Frame',a+.016,(lo+hi)/2,z,.021,hi-lo,.11)
  }
  cover.block('Frame',x,1.232,z-.09,.742,.034,.624)
  cover.block('Frame',(a+px-.06)/2,1.232,z+.312,px-.06-a+.022,.034,.18)
  cover.block('Frame',px+.071,1.232,z+.312,.02,.034,.18)
  // Downpipe stops at grade until the route to the infiltration system is checked.
  const pipe=(a,b,r,m='Frame')=>rod(m,V(px,a,pz),V(px,b,pz),r,32)
  pipe(0,2.50,.04)
  for(const y of [1.32,2.22]){
    pipe(y-.014,y+.014,.045,'Voet')
    block('Frame',px,y,pz+.093,.021,.03,.119)
  }
  pipe(.933,1.112,.064)
  pipe(.946,.97,.068,'Voet')
  pipe(1.088,1.12,.07,'Voet')
  const start=V(px,1.04,pz),end=V(x,1.04,z)
  const along=t=>start.clone().lerp(end,t)
  rod('Rubber',along(.085),along(.55),.021,16)
  for(const t of [.135,.425])rod('Stel',along(t),along(t+.07),.029,16)

  const wall=rear?s.x:s.z
  roof.block('Frame',px,low-.065,pz+.028,.184,.104,.246)
  for(const side of [-1,1])
    roof.block('Frame',px+side*.088,low+.031,pz+.028,.009,.09,.246)
  roof.block('Frame',px,low+.031,pz-.09,.176,.09,.009)
  roof.block('Rubber',px,low-.01,pz,.155,.008,.166)
  roof.block('Frame',px,low-.003,wall-.025,.11,.006,.165)
  for(let i=-4;i<=4;i++)roof.block('Stel',px+i*.012,low+.032,wall+.045,.004,.064,.008,.001)
  roof.block('Stel',px,low+.065,wall+.045,.114,.007,.009)
  // The secondary outlet stays open to the air, independent of the tank and pipe.
  const tip=rear?scupper.z:scupper.x,edge=rear?s.z:s.x
  const span=edge+.04-tip,mid=tip+span/2,axis=rear?scupper.x:scupper.z
  roof.block('Frame',mid,emergency-.005,axis,span,.01,.212)
  for(const sign of [-1,1])
    roof.block('Frame',mid,emergency+.025,axis+sign*.104,span,.056,.008)
  const splash=batch()
  if(stones)stoneBed(splash,stones)
  const garden=batch()
  planting(garden,s.rain.bed)
  return [...tank.finish(),...splash.finish(),...garden.finish().map(piece=>({...piece,border:true})),
    ...cover.finish().map(piece=>({...piece,cover:true})),
    ...roof.finish().map(piece=>({...piece,roof:true}))]
}

// A visible splash surface only. No assumed underground connection or storage volume.
function stoneBed({block,add},[a,b,c,d]){
  block('Aarde',(a+b)/2,.041,(c+d)/2,b-a,.024,d-c,.001)
  for(const x of [a,b])block('Frame',x,.046,(c+d)/2,.005,.032,d-c,.001)
  let seed=127
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  // Place large stones first. Fill the gaps with smaller river gravel.
  const tones=['Kiezel','Koord','Kussen','Zand','Rubber','Kiezel']
  const placed=[]
  for(const [size,count] of [[.055,250],[.034,450],[.018,1400]]){
    for(let i=0;i<count;i++){
      const r=size*(.72+random()*.46)
      const x=a+r+random()*(b-a-2*r),z=c+r+random()*(d-c-2*r)
      if(placed.some(([u,v,s])=>(x-u)**2+(z-v)**2<(.81*(s+r))**2))continue
      placed.push([x,z,r])
      const stone=new IcosahedronGeometry(1,r>.024?1:0)
      stone.scale(r,r*(.38+random()*.28),r*(.64+.29*random()))
      stone.rotateY(random()*Math.PI).rotateZ(random()*.4-.2).translate(x,.056+r*.21,z)
      add(tones[Math.floor(random()*tones.length)],stone)
    }
  }
}
