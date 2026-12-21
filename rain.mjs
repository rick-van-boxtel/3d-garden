import {Vector3} from 'three'
import {batch} from './furniture.mjs'

const V=(...xyz)=>new Vector3(...xyz)
export function rainSet(s){
  const {x,z,pipeX:px,pipeZ:pz,low,emergency,scupperZ}=s.rain
  const tank=batch(),roof=batch()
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
  // Tap faces the spare tile. Separate low plug for emptying in winter.
  const spout=(m,y,a,b,r)=>rod(m,V(x,y,z-a),V(x,y,z-b),r,24)
  spout('Stel',.476,.20,.236,.043)
  spout('Messing',.476,.23,.318,.016)
  spout('Messing',.476,.236,.25,.026)
  rod('Messing',V(x,.457,z-.276),V(x,.516,z-.276),.021,16)
  block('Stel',x,.521,z-.276,.086,.013,.017)
  rod('Messing',V(x,.49,z-.315),V(x,.407,z-.315),.016,16)
  rod('Stel',V(x,.418,z-.315),V(x,.402,z-.315),.019,16)
  spout('Rubber',.336,.21,.239,.018)
  // The downpipe continues to grade. The underground connection is unverified.
  const pipe=(a,b,r,m='Frame')=>rod(m,V(px,a,pz),V(px,b,pz),r,32)
  pipe(0,2.50,.04)
  for(const y of [.23,1.32,2.22]){
    pipe(y-.014,y+.014,.045,'Voet')
    block('Frame',px+.063,y,pz,.074,.03,.021)
  }
  pipe(.933,1.112,.064)
  pipe(.946,.97,.068,'Voet')
  pipe(1.088,1.12,.07,'Voet')
  const start=V(px,1.04,pz),end=V(x,1.04,z)
  const along=t=>start.clone().lerp(end,t)
  rod('Rubber',along(.085),along(.70),.021,16)
  for(const t of [.09,.61])rod('Stel',along(t),along(t+.07),.029,16)

  // Open collector with leaf screen at the low point.
  const wall=s.x
  roof.block('Frame',px,low-.065,pz,.19,.104,.184)
  for(const side of [-1,1]){
    roof.block('Frame',px,low+.031,pz+side*.088,.19,.09,.009)
    if(side<0)roof.block('Frame',px+side*.09,low+.031,pz,.009,.09,.176)
  }
  roof.block('Rubber',px,low-.01,pz,.166,.008,.155)
  roof.block('Frame',wall,low-.003,pz,.115,.006,.11)
  for(let i=-4;i<=4;i++)roof.block('Stel',wall+.045,low+.032,pz+i*.012,.008,.064,.004,.001)
  roof.block('Stel',wall+.045,low+.065,pz,.009,.007,.114)
  // Separate open emergency spout towards the lawn.
  roof.block('Frame',wall-.125,emergency-.005,scupperZ,.33,.01,.212)
  for(const sign of [-1,1])
    roof.block('Frame',wall-.125,emergency+.025,scupperZ+sign*.104,.33,.056,.008)
  return [...tank.finish(),...roof.finish().map(piece=>({...piece,roof:true}))]
}
