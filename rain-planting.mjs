import {Vector3,BufferGeometry,Float32BufferAttribute} from 'three'

// Illustrative summer planting. Batch the folded foliage by colour for both viewers.
export function planting({block,rod,add},[a,b,c,d]){
  let seed=381
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const V=(...xyz)=>new Vector3(...xyz)
  const polar=(angle,r,y)=>V(r*Math.cos(angle),y,r*Math.sin(angle))
  const points={}
  function face(m,p,q,r){
    const verts=points[m]??=[]
    verts.push(...p.toArray(),...q.toArray(),...r.toArray())
  }
  block('Aarde',(a+b)/2,.041,(c+d)/2,b-a,.024,d-c,.001)
  for(const z of [c,d])block('Frame',(a+b)/2,.046,z,b-a,.032,.005,.001)
  for(const x of [a,b])block('Frame',x,.046,(c+d)/2,.005,.032,d-c,.001)
  for(let i=0;i<17;i++){
    const angle=i*2.4,r=Math.sqrt(i/17)
    const base=V(b-.34,.052,c+.32)
    const height=.96-.46*r+.19*rand()
    const stem=base.clone().add(polar(angle,.29*r,height))
    rod('Blad0',base,stem,.003,5)
    for(let j=0;j<14;j++){
      const t=.14+j*.055,rot=j*2.4+i
      const root=base.clone().lerp(stem,t)
      const mid=root.clone().add(polar(rot,.085,.056))
      const tip=root.clone().add(polar(rot,.163,.016+rand()*.05))
      const m='Blad'+Math.floor(rand()*2.5)
      for(const sign of [-1,1]){
        const edge=mid.clone().add(polar(rot+sign*1.57,.043,-.021))
        face(m,root,mid,edge)
        face(m,mid,tip,edge)
      }
    }
    for(let j=0;j<95;j++){
      const t=rand(),rot=j*2.4
      const head=stem.clone().add(polar(rot,.079*(1-t*t)*(.7+.3*rand()),.17*t-.041))
      const m='Bloei'+Math.floor(rand()*3)
      for(let k=0;k<4;k++){
        const petal=rot+k*1.57
        const tip=head.clone().add(polar(petal,.018,.012*rand()))
        const edge=tip.clone().lerp(head,.34)
        const v=polar(petal+1.57,.008,.003)
        face(m,head,tip,edge.clone().add(v))
        face(m,head,tip,edge.clone().sub(v))
      }
    }
  }
  for(const [x,z,height] of [[a+.20,d-.21,.57],[a+.15,c+.17,.39],[b-.29,c+.13,.34],[b-.12,d-.19,.52]]){
    const base=V(x,.05,z)
    for(let j=0;j<155;j++){
      const rot=j*2.4,spread=rand(),h=height*(1.15-.47*spread)*(.66+rand()*.44)
      const m='Blad'+Math.floor(rand()*3.6)
      const w=polar(rot+1.57,.005,0)
      let last=base
      for(let k=1;k<=5;k++){
        const t=k/5
        const p=base.clone().add(polar(rot,t*.09+t*t*.19*spread,h*t*(1.45-.8*t*spread)))
        const left=last.clone().sub(w),right=p.clone().add(w)
        face(m,left,last.clone().add(w),p)
        face(m,p,left,p.clone().sub(w))
        if(k<5)face(m,p,right,last.clone().add(w))
        last=p
      }
      if(j%8===0)rod('Pluim',last,last.clone().add(polar(rot,.045,.086)),.004,5)
    }
  }
  for(const [key,verts] of Object.entries(points)){
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(verts,3))
    g.setAttribute('uv',new Float32BufferAttribute(new Float32Array(verts.length/3*2),2))
    g.computeVertexNormals()
    add(key,g)
  }
}
