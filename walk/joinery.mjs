import * as T from 'three'
import {V,board,kit,seeded} from './cloth.mjs'

// Timber and fittings of the pergola and the shelter, up close. Each board keeps the
// box from design.mjs, to the millimetre. The boxes themselves still cast the shadow.
// The fittings are an illustration, not a construction drawing.

export function timber([finish,x,x1,z,z1,y,y1],i){
  if(!/^(Eik|Frame|Metaal)/.test(finish))return null
  const size=[x1-x,y1-y,z1-z],centre=[(x+x1)/2,(y+y1)/2,(z+z1)/2]
  if(finish==='Metaal'){
    // Stainless wire.
    const g=new T.CylinderGeometry(.002,.002,size[2],6).rotateX(Math.PI/2)
    return [[finish,g.translate(...centre)]]
  }
  const random=seeded(i*311+Math.round(x*1000)+7*Math.round(z*1000))
  // Discard a few values: neighbouring seeds start out alike.
  for(let k=0;k<4;k++)random()
  const painted=finish==='Frame'
  const [sides,ends]=board(...size,{ease:painted?.004:.0022,offset:[random(),random()],dark:painted,
    wrap:true,grain:Math.max(...size,random(2.7,3.55))})
  const value=random(.91,1.10),hue=random(-.08,.08)
  for(const g of [sides,ends]){
    const n=g.attributes.position.count,color=new T.BufferAttribute(new Float32Array(3*n),3)
    const tone=value*(g===ends?.86:1)
    for(let k=0;k<n;k++)color.setXYZ(k,tone*(1+hue*.38),tone,tone*(1-hue))
    g.setAttribute('color',color)
    if(painted)g.setAttribute('sawn',new T.BufferAttribute(new Float32Array(n).fill(g===ends?1:0),1))
  }
  return [[finish,sides.translate(...centre)],[painted?finish:'Kops',ends.translate(...centre)]]
}

export function fittings(item,key){
  const {add,rod,tube,finish}=kit()
  const plate=(name,x,y,z,w,h,d)=>add(name,new T.BoxGeometry(w,h,d).translate(x,y,z))
  // Flat screw with a recess, or a domed bolt on a washer, facing along n.
  const facing=(name,p,n,r,sides)=>add(name,new T.CircleGeometry(r,sides)
    .applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,0,1),n)).translate(...p.toArray()))
  const screw=(p,n,r=.0042)=>{
    facing('Schroef',p.clone().addScaledVector(n,.0008),n,r,10)
    facing('Groef',p.clone().addScaledVector(n,.0014),n,r*.36,4)
  }
  const bolt=(p,n)=>{
    rod('Bout',p,p.clone().addScaledVector(n,.0025),.017,20)
    rod('Bout',p.clone().addScaledVector(n,.0025),p.clone().addScaledVector(n,.0055),.0115,16)
    rod('Bout',p.clone().addScaledVector(n,.0055),p.clone().addScaledVector(n,.0085),.0112,16,.006)
  }
  const parts=item.parts,left=V(-1,0,0),right=V(1,0,0),front=V(0,0,1),back=V(0,0,-1),down=V(0,-1,0)
  if(key==='pergola'){
    const beam=parts.filter(p=>p[0]==='Frame'&&p[5]>0),low=Math.min(...beam.map(p=>p[5])),high=beam[0][6]
    for(const [x,z] of item.posts){
      const side=x<item.x+item.width/2?-1:1,edge=side<0?item.x:item.x+item.width
      // Two bolts through the front beam into the end of each side beam.
      for(const y of [low+.055,high-.055])bolt(V(edge-side*.06,y,item.depth),front)
      // Angle bracket in the corner below the beam.
      plate('Beslag',x-side*.0625,low-.065,z,.005,.13,.05)
      plate('Beslag',x-side*.120,low-.0025,z,.12,.005,.05)
      for(const y of [.035,.10])screw(V(x-side*.065,low-y,z),side<0?right:left,.0055)
      for(const dx of [.10,.155])screw(V(x-side*dx,low-.005,z),down,.0055)
    }
    for(const [name,a,b,c,d,y,y1] of parts){
      if(/^Eik/.test(name))for(const [end,n] of [[c,front],[d,back]]){
        // Joist hanger: a sheet-steel U with two ears on the beam.
        const s=n.z,x=(a+b)/2,t=.002,h=.078,deep=.05
        plate('Beslag',x,y-t/2,end+s*deep/2,b-a+2*t,t,deep)
        for(const e of [-1,1]){
          const at=x+e*((b-a)/2+t/2)
          plate('Beslag',at,y+h/2-t,end+s*deep/2,t,h,deep)
          plate('Beslag',at+e*.0135,y+h/2-t,end+s*t/2,.027,h,t)
          for(const k of [.018,.056]){
            screw(V(at+e*.0145,y+k,end+s*t),n,.0045)
            screw(V(at+e*t/2,y+k+.006,end+s*.030),e<0?left:right,.0045)
          }
        }
      }
      if(name==='Metaal'){
        const x=(a+b)/2,h=(y+y1)/2
        for(const [end,s] of [[c,1],[d,-1]]){
          plate('Rvs',x,h,end+s*.0015,.030,.030,.003)
          tube('Rvs',Array.from({length:12},(_,i)=>V(x,h+.008*Math.sin(i*Math.PI/6),end+s*(.013+.008*Math.cos(i*Math.PI/6)))),.0026,{closed:true,steps:16,sides:6})
        }
        // Turnbuckle at the front, a pressed terminal at the wall.
        rod('Rvs',V(x,h,d-.030),V(x,h,d-.062),.0032,8)
        rod('Rvs',V(x,h,d-.055),V(x,h,d-.125),.0062,8)
        rod('Rvs',V(x,h,d-.125),V(x,h,d-.175),.0038,8)
        rod('Rvs',V(x,h,c+.020),V(x,h,c+.070),.0038,8)
      }
    }
  }else{
    const top=item.clear+.05
    // Screws in line on every board, where the battens behind them would be.
    for(const [name,a,b,c,d,y,y1] of parts){
      if(!/^Eik/.test(name))continue
      if(y1-y>1){
        const alongX=d-c<b-a,w=alongX?b-a:d-c
        for(const h of [.30,1.20,2.10])for(const s of [-1,1]){
          const off=s*(w/2-.022)
          screw(alongX?V((a+b)/2+off,h,c):V(a,h,(c+d)/2+off),alongX?back:left)
        }
      }else for(const f of [.03,.5,.97])for(const s of [-1,1])
        screw(V((a+b)/2+s*((b-a)/2-.022),y,c+(d-c)*f),down)
    }
    for(const [x,z] of item.posts){
      const back=z>item.z+item.depth/2
      for(const y of [top+.05,top+.13])bolt(V(x,y,z+(back?.06:-.06)),V(0,0,back?1:-1))
    }
  }
  return finish()
}
