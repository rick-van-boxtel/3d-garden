import * as T from 'three'
import {boxPoints,eachBox,keepBoxes} from './fence.mjs'

const period=1.7
// Every tile shows its own part of the picture, turned by quarters, as they were laid.
export function layTiles(root){
  root.traverse(o=>{
    if(!o.isMesh||!/^Keramiek/.test(o.material.name)||!/^(Terras|Pad)_/.test(o.name))return
    const {position:p,uv}=o.geometry.attributes
    eachBox(o,({first,min})=>{
      const [a,b,c]=[7.13,3.71,9.17].map(k=>{const v=Math.sin(min[0]*k*17.3+min[2]*k*11.9)*43758.5;return v-Math.floor(v)})
      const turn=Math.floor(4*c)*Math.PI/2,s=Math.round(Math.sin(turn)),t=Math.round(Math.cos(turn))
      for(let i=first;i<first+boxPoints;i++){
        const x=p.getX(i),z=p.getZ(i)
        uv.setXY(i,(x*t-z*s)/period+a,(x*s+z*t)/period+b)
      }
    })
  })
}

// A row of pavers lies lengthwise along both sides of the path.
export function edgePath(root,L){
  const paths=[],wide=.066
  root.traverse(o=>{if(o.isMesh&&/^Pad_Klinker/.test(o.name)&&o.geometry.attributes.position.count%boxPoints===0)paths.push(o)})
  if(!paths.length)return
  const from=L.px+wide,to=L.px1-wide,inside=({min,max})=>min[0]>L.px-.01&&max[0]>L.px+.01
  let model=null
  const fit=(source,first,old,low,high,put)=>{
    for(let i=first;i<first+boxPoints;i++){
      const at=[0,1,2].map(k=>{
        const v=source.array[3*i+k]
        return v>(old.min[k]+old.max[k])/2?high[k]-(old.max[k]-v):low[k]+(v-old.min[k])
      })
      put(i,at)
    }
  }
  for(const o of paths){
    const p=o.geometry.attributes.position
    eachBox(o,b=>{if(inside(b)&&!model&&b.max[0]-b.min[0]>.18)model={p:p.array.slice(3*b.first,3*(b.first+boxPoints)),mesh:o,...b}})
    eachBox(o,b=>{
      if(!inside(b))return
      const low=[Math.max(b.min[0],from+.002),b.min[1],b.min[2]],high=[Math.min(b.max[0],to-.002),b.max[1],b.max[2]]
      if(high[0]-low[0]>.02)fit(p,b.first,b,low,high,(i,at)=>p.setXYZ(i,...at))
    })
    keepBoxes(o,b=>!inside(b)||b.max[0]>from+.01&&b.min[0]<to-.01&&b.max[0]-b.min[0]>.015)
  }
  if(!model)return
  const source=model.mesh.geometry,first=model.first,order=Array.from(source.index.array).filter(i=>i>=first&&i<first+boxPoints).map(i=>i-first)
  const position=[],normal=[],uv=[],index=[],count=Math.round((L.D-.05-L.tz1)/.2),step=(L.D-.05-L.tz1)/count
  for(const x of [L.px,L.px1-wide])for(let i=0;i<count;i++){
    const z=L.tz1+i*step,start=position.length/3,seed=Math.sin((x+z)*91.7)*9999,shift=seed-Math.floor(seed)
    fit({array:model.p},0,model,[x+.002,model.min[1],z+.002],[x+wide-.002,.0455,z+step-.002],(k,at)=>{
      position.push(...at)
      uv.push(at[0]+shift,at[2])
    })
    normal.push(...source.attributes.normal.array.slice(3*first,3*(first+boxPoints)))
    index.push(...order.map(k=>k+start))
  }
  const g=new T.BufferGeometry().setIndex(index)
  for(const [name,array,n] of [['position',position,3],['normal',normal,3],['uv',uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(array,n))
  const mesh=new T.Mesh(g,paths[0].material)
  mesh.name='Pad_Klinkerrand'
  mesh.receiveShadow=true
  root.add(mesh)
}
