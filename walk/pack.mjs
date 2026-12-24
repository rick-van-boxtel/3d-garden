// A compact copy of garden.glb for the walk. The build packs it, the browser
// restores a normal GLB from it, so measurements and materials keep working as they are.
// Positions are rounded to 0.1 mm. Differences between neighbouring vertices are
// stored in separate byte planes, which gzip handles far better than floats.

// The upper floors and roof are replaced by those from neighbors.mjs.
// The bricks of the facade are drawn by brickwork.mjs, the wall behind them stays.
const replaced=/^(Woning_(Rood|Voeg|Verdieping|Glas|Kit|Pan|Kader\.00)|Gevel_(Baksteen\d|Verweerd)$)/
// The walk only reads where these leaves and twigs are and draws its own. See plants.mjs.
const bare=/^Haag_(Blad|Tak)/
// materials.mjs uses its own wood map instead of the one in the model.
const wood=/^(Hout|Keramiek|Paal)/
const scale={POSITION:1e4,NORMAL:127,TEXCOORD_0:4096}
const size={VEC3:3,VEC2:2,SCALAR:1}
const pad=n=>Math.ceil(n/4)*4
const zigzag=v=>v<0?-2*v-1:2*v

function chunks(glb){
  const view=new DataView(glb.buffer,glb.byteOffset,glb.byteLength),length=view.getUint32(12,true)
  return {doc:JSON.parse(new TextDecoder().decode(glb.subarray(20,20+length))),data:glb.subarray(28+length)}
}

// Whole numbers, n per vertex, as three planes per component.
function encode(values,n){
  const count=values.length/n,out=new Uint8Array(values.length*3)
  for(let k=0;k<n;k++){
    let last=0
    for(let i=0;i<count;i++){
      const v=values[i*n+k],d=zigzag(v-last),at=k*count*3+i
      if(d>=2**24)throw Error('Waarde te groot voor het compacte model')
      last=v
      out[at]=d
      out[at+count]=d>>8
      out[at+2*count]=d>>16
    }
  }
  return out
}
function decode(bytes,n,target,factor){
  const count=target.length/n
  for(let k=0;k<n;k++){
    let last=0
    for(let i=0,at=k*count*3;i<count;i++,at++){
      const d=bytes[at]|bytes[at+count]<<8|bytes[at+2*count]<<16
      last+=d&1?-(d+1)/2:d/2
      target[i*n+k]=last/factor
    }
  }
}

// The images keep their original bytes.
export function pack(glb){
  const {doc,data}=chunks(glb),parts=[]
  const old=doc.accessors,accessors=[],known=new Map(),views=[]
  const store=(bytes,extra)=>{
    parts.push(bytes)
    return views.push({length:bytes.length,...extra})-1
  }
  const accessor=(i,name)=>{
    if(known.has(i))return known.get(i)
    const a=old[i],v=doc.bufferViews[a.bufferView],n=size[a.type],float=a.componentType===5126
    if(v.byteStride||!n||float!==(name in scale)||!float&&![5123,5125].includes(a.componentType))throw Error('Onverwacht 3D-formaat')
    const start=data.byteOffset+(v.byteOffset||0)+(a.byteOffset||0)
    const Type=float?Float32Array:a.componentType===5123?Uint16Array:Uint32Array
    const raw=new Type(data.buffer.slice(start,start+n*a.count*Type.BYTES_PER_ELEMENT))
    const f=scale[name]??1,whole=Array.from(raw,x=>Math.round(x*f))
    const {bufferView,byteOffset,...rest}=a
    const id=accessors.push({...rest,bufferView:store(encode(whole,n),{n,count:a.count,factor:f,type:a.componentType})})-1
    known.set(i,id)
    return id
  }
  const nodes=doc.nodes.filter(node=>!replaced.test(node.name)),meshes=[],used=new Map()
  for(const node of nodes){
    if(node.children||node.matrix||node.translation||node.rotation||node.scale)throw Error('Onverwacht 3D-formaat')
    if(!used.has(node.mesh)){
      const mesh=doc.meshes[node.mesh]
      const wanted=([name])=>name!=='NORMAL'||!bare.test(node.name)
      used.set(node.mesh,meshes.push({...mesh,primitives:mesh.primitives.map(p=>({...p,
        attributes:Object.fromEntries(Object.entries(p.attributes).filter(wanted).map(([k,i])=>[k,accessor(i,k)])),
        indices:accessor(p.indices,'INDEX')}))})-1)
    }
    node.mesh=used.get(node.mesh)
  }
  for(const m of doc.materials)if(wood.test(m.name))delete m.pbrMetallicRoughness.baseColorTexture
  // Keep only the images that a remaining material needs.
  const needed=new Set(meshes.flatMap(m=>m.primitives.map(p=>p.material)))
  const pictures=[],moved=new Map()
  doc.materials.forEach((m,i)=>{
    const t=m.pbrMetallicRoughness?.baseColorTexture
    if(!t)return
    if(!needed.has(i)){delete m.pbrMetallicRoughness.baseColorTexture;return}
    const {source}=doc.textures[t.index]
    if(moved.has(source))return
    const {bufferView,...rest}=doc.images[source],v=doc.bufferViews[bufferView]
    const start=v.byteOffset||0
    moved.set(source,pictures.push({...rest,bufferView:store(data.slice(start,start+v.byteLength))})-1)
  })
  doc.textures=doc.textures.map(t=>({...t,source:moved.get(t.source)??0}))
  Object.assign(doc,{nodes,meshes,accessors,images:pictures,bufferViews:views,buffers:[{}]})
  for(const scene of doc.scenes)scene.nodes=nodes.map((_,i)=>i)
  const head=new TextEncoder().encode(JSON.stringify(doc))
  const out=new Uint8Array(4+head.length+parts.reduce((n,p)=>n+p.length,0))
  new DataView(out.buffer).setUint32(0,head.length,true)
  out.set(head,4)
  let at=4+head.length
  for(const p of parts){out.set(p,at);at+=p.length}
  return out
}

export function unpack(buffer){
  const source=new Uint8Array(buffer),length=new DataView(buffer).getUint32(0,true)
  const doc=JSON.parse(new TextDecoder().decode(source.subarray(4,4+length)))
  // Lay out the restored buffer first, then fill it.
  let total=0
  const plan=doc.bufferViews.map(({length,n,count,factor,type})=>{
    const bytes=n?n*count*(type===5123?2:4):length,byteOffset=total
    total+=pad(bytes)
    return {bytes,byteOffset,length,n,count,factor,type}
  })
  doc.bufferViews=plan.map(({bytes,byteOffset})=>({buffer:0,byteOffset,byteLength:bytes}))
  doc.buffers=[{byteLength:total}]
  const json=new TextEncoder().encode(JSON.stringify(doc)),jsonSize=pad(json.length)
  const out=new ArrayBuffer(28+jsonSize+total),view=new DataView(out),bytes=new Uint8Array(out)
  ;[0x46546c67,2,out.byteLength,jsonSize,0x4e4f534a].forEach((v,i)=>view.setUint32(4*i,v,true))
  bytes.fill(32,20,20+jsonSize)
  bytes.set(json,20)
  view.setUint32(20+jsonSize,total,true)
  view.setUint32(24+jsonSize,0x004e4942,true)
  let at=4+length
  for(const {byteOffset,length:stored,n,count,factor,type} of plan){
    const from=source.subarray(at,at+stored),start=28+jsonSize+byteOffset
    at+=stored
    if(!n)bytes.set(from,start)
    else{
      const Type=type===5126?Float32Array:type===5123?Uint16Array:Uint32Array
      decode(from,n,new Type(out,start,n*count),factor)
    }
  }
  return out
}
