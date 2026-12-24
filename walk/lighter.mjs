import * as T from 'three'
import {MeshoptDecoder as Decoder} from 'meshoptimizer/decoder'
import {MeshoptSimplifier as Simplifier} from 'meshoptimizer/simplifier'
import {wires} from './wires.mjs'

// A headset draws the garden twice for every picture, 72 times a second. This makes a copy
// of everything that stands still for that: surfaces of the same material become one mesh,
// cut into cells, and each cell has plainer versions for a distance. A version differs
// from the original by less than a pixel of the headset from where it is used.
export const levels=[[0,.0008],[1.8,.0014],[3.5,.0025],[6,.0045],[9,.0065],[14,.010],[22,.016],[35,.025]]
const cell=4,small=300

// Everything about a material except its colour. That moves to the points of the mesh, but
// not where the calendar changes it.
// Nobody sees a difference of a few percent in roughness, so those go together as well.
function look(m){
  const list=[m.type,m.customProgramCacheKey(),JSON.stringify(m.defines??{})]
  for(const key of ['roughness','metalness'])list.push(Math.round((m[key]??0)*7))
  for(const key of ['side','alphaTest','emissiveIntensity','bumpScale','flatShading','fog','depthWrite',
    'polygonOffset','polygonOffsetFactor','polygonOffsetUnits','envMapIntensity','clearcoat','sheen','toneMapped'])list.push(m[key])
  for(const key of ['map','normalMap','roughnessMap','metalnessMap','bumpMap','aoMap','emissiveMap'])list.push(m[key]?.uuid)
  if(m.normalMap)list.push(...m.normalScale.toArray().map(v=>Math.round(v*5)))
  list.push(m.emissive?.getHex(),m.userData.varies?m.uuid:'')
  return list.join()
}
const plain=m=>m.isMeshStandardMaterial||m.isMeshLambertMaterial||m.isMeshBasicMaterial
// Glass, leaves, fruit and whatever moves or repeats keep their own mesh. So does what already
// comes and goes with the distance (`userData.near`).
export const still=o=>!!o.isMesh&&!o.isInstancedMesh&&!o.geometry.isInstancedBufferGeometry&&!o.userData.vine&&
  !Array.isArray(o.material)&&plain(o.material)&&!o.material.transparent&&!o.renderOrder&&!o.geometry.attributes.ring&&
  o.geometry.drawRange.count===Infinity&&!o.geometry.morphAttributes.position

const typed=(a,i,k)=>a.getComponent(i,k)
// The triangles of every level, over the points of the geometry itself.
function lists(geometry){
  const {position,normal,bakeA}=geometry.attributes,n=position.count
  let first=geometry.index?Uint32Array.from(geometry.index.array):Uint32Array.from({length:n},(_,i)=>i)
  if(first.length<3*small)return levels.map(()=>first)
  const xyz=new Float32Array(3*n)
  for(let i=0;i<n;i++)for(let k=0;k<3;k++)xyz[3*i+k]=typed(position,i,k)
  // Points at the same place with the same looks count as one, or nothing can be left out.
  const others=Object.values(geometry.attributes),seen=new Map(),to=new Uint32Array(n)
  for(let i=0;i<n;i++){
    let key=''
    for(const a of others)for(let k=0;k<a.itemSize;k++)key+=Math.round(typed(a,i,k)*4096)+','
    if(!seen.has(key))seen.set(key,i)
    to[i]=seen.get(key)
  }
  first=first.map(i=>to[i])
  // Folds and soft light should survive as well. Their weight follows the allowed error.
  const width=normal?bakeA?7:3:0,extra=new Float32Array(width*n),scale=Simplifier.getScale(xyz,3)
  for(let i=0;i<n;i++)for(let k=0;k<width;k++)extra[width*i+k]=k<3?typed(normal,i,k):typed(bakeA,i,k-3)
  let index=first
  return levels.map(([,error],level)=>{
    // Loose parts smaller than the error go too, such as a screw at the end of the garden.
    const flags=error>.004?['ErrorAbsolute','Prune']:['ErrorAbsolute']
    if(width){
      const weight=9*error/scale
      index=Simplifier.simplifyWithAttributes(index,xyz,3,extra,width,Array.from({length:width},(_,k)=>k<3?weight:3*weight),null,0,error,flags)[0]
    }else index=Simplifier.simplify(index,xyz,3,0,error,flags)[0]
    return index
  })
}

// The levels of the large meshes are worked out beforehand by bake-light.mjs, because a
// headset needs far too long for that. Its measurements tell which mesh is which.
export function title(geometry){
  geometry.boundingBox??geometry.computeBoundingBox()
  const {min,max}=geometry.boundingBox,round=v=>Math.round(v*500)
  return [geometry.attributes.position.count,geometry.index?.count??0,...min.toArray().map(round),...max.toArray().map(round)].join()
}
// Shapes thinner than a pixel flicker with every movement of the head, the more so when they
// stand out. Give those softer contrast, and leave them out further away (`until` is the
// first level without them).
export function calm(root){
  const fence=wires(root)
  if(fence){
    root.add(fence.mesh)
    // The boxes stay for the shadows.
    for(const o of fence.replaced)o.userData.until=0
  }
  root.traverse(o=>{
    if(!o.isMesh)return
    const soft={Terras_Kit:'#5d6162',Terras_Voeg:'#5b564d'}[o.name]
    if(!soft)return
    o.material=o.material.clone()
    o.material.color.set(soft)
    // The slots of the drain, on a grey strip.
    if(o.name==='Terras_Kit')o.userData.until=levels.findIndex(([far])=>far>=9)
  })
}
// Pictures for relief take as long as the colours do. In a headset rough surfaces do without
// their varying gloss, which nobody misses, and leaves show their veins in the colour alone.
export function frugal(scene){
  scene.traverse(o=>{
    for(const m of o.isMesh?[o.material].flat():[]){
      if(!m.isMeshStandardMaterial)continue
      if(m.roughness>=.6){
        m.roughnessMap=null
        // See soften() in softness.mjs.
        m.defines={...m.defines,MAT:''}
      }
      if(m.alphaToCoverage)m.normalMap=null
      if(m.map)m.map.anisotropy=Math.min(4,m.map.anisotropy)
      for(const map of [m.normalMap,m.bumpMap])if(map&&map!==m.map)map.anisotropy=1
      m.needsUpdate=true
    }
  })
}
// The file: the length of a table, the table, and then all lists one after another.
export async function recipes(bytes){
  await Decoder.ready
  const size=new DataView(bytes.buffer,bytes.byteOffset,4).getUint32(0,true)
  const table=JSON.parse(new TextDecoder().decode(bytes.subarray(4,4+size))),found=new Map()
  let at=4+size
  for(const [name,sizes] of table){
    const steps=[]
    for(const [count,length] of sizes){
      if(length){
        const out=new Uint8Array(4*count)
        Decoder.decodeIndexBuffer(out,count,4,bytes.subarray(at,at+length))
        steps.push(new Uint32Array(out.buffer))
        at+=length
      }else steps.push(steps.at(-1))
    }
    found.set(name,steps)
  }
  return found
}

// `prepared` promises the lists of the file, or null.
export function lighter(scene,{moving=[],prepared=async()=>null}={}){
  const known=new WeakMap(),fresh=new Map(),group=new T.Group(),coloured=new Map(),middle=new T.Vector3()
  group.name='VR'
  let parts=[],taken=new Map(),made='',running=null
  const mask=o=>taken.get(o)??o.layers.mask
  // What is visible now, with the blocks of split.mjs taken as the one mesh they came from.
  function visible(){
    const found=[]
    const walk=o=>{
      if(!o.visible||o===group||o.userData.near||moving.includes(o))return
      const whole=o.isMesh&&!mask(o)&&o.children.length
      if((o.isMesh&&mask(o)||whole)&&still(o)){found.push(o);if(whole)return}
      for(const child of o.children)walk(child)
    }
    scene.updateMatrixWorld()
    walk(scene)
    return found
  }
  const version=list=>list.map(o=>o.geometry.uuid+o.material.uuid+(o.material.userData.varies?'':o.material.color.getHexString())).join()
  function material(m,mixed){
    if(!mixed)return m
    const key=look(m)
    if(!coloured.has(key)){
      const own=m.clone()
      own.onBeforeCompile=m.onBeforeCompile
      own.customProgramCacheKey=m.customProgramCacheKey
      own.vertexColors=true
      own.color.setRGB(1,1,1)
      coloured.set(key,own)
    }
    return coloured.get(key)
  }
  // `pause` is awaited now and then, so the page stays responsive.
  async function build(pause){
    const all=visible(),name=version(all),sets=new Map(),next=[]
    if(name===made)return
    const ready=await prepared().catch(()=>null)
    for(const o of all){
      if(!known.has(o.geometry)){
        const large=(o.geometry.index??o.geometry.attributes.position).count>=3*small,key=large&&title(o.geometry)
        let steps=large&&ready?.get(key)
        if(!steps){
          if(large){await Simplifier.ready;await pause()}
          steps=lists(o.geometry)
          if(large)fresh.set(key,steps)
        }
        known.set(o.geometry,steps)
      }
      const names=Object.keys(o.geometry.attributes).filter(name=>name!=='color').sort()
      const key=look(o.material)+'|'+names+'|'+o.receiveShadow
      if(!sets.has(key))sets.set(key,{names,list:[]})
      sets.get(key).list.push(o)
    }
    await pause()
    const matrix=new T.Matrix3(),v=new T.Vector3()
    for(const {names,list} of sets.values()){
      const paint=o=>o.material.vertexColors&&o.geometry.attributes.color
      const mixed=list.some(o=>o.material.vertexColors)||new Set(list.map(o=>o.material.color.getHexString())).size>1
      // First count the points that are used. Each level only uses points of the one before.
      let total=0
      const jobs=list.map(o=>{
        const by=known.get(o.geometry),to=new Int32Array(o.geometry.attributes.position.count).fill(-1),from=[]
        const start=total
        for(const i of by[0])if(to[i]<0){to[i]=total++;from.push(i)}
        return {o,by,to,from,start}
      })
      const attributes={},cells=new Map()
      for(const name of names){
        const a=list[0].geometry.attributes[name],bytes=a.array instanceof Uint8Array&&a.normalized
        attributes[name]=new T.BufferAttribute(new (bytes?Uint8Array:Float32Array)(total*a.itemSize),a.itemSize,bytes)
      }
      if(mixed)attributes.color=new T.BufferAttribute(new Float32Array(3*total),3)
      const spot=attributes.position.array
      for(const {o,by,to,from,start} of jobs){
        const {attributes:at}=o.geometry,flip=o.matrixWorld.determinant()<0,c=paint(o),{r,g,b}=o.material.color
        matrix.getNormalMatrix(o.matrixWorld)
        for(const name of names){
          const a=at[name],own=attributes[name],n=a.itemSize
          if(name==='position'||name==='normal')from.forEach((i,k)=>{
            v.fromBufferAttribute(a,i)
            if(name==='normal')v.applyMatrix3(matrix).normalize()
            else v.applyMatrix4(o.matrixWorld)
            v.toArray(own.array,3*(start+k))
          })
          else if(!a.isInterleavedBufferAttribute&&a.array.constructor===own.array.constructor)from.forEach((i,k)=>{
            for(let j=0;j<n;j++)own.array[n*(start+k)+j]=a.array[n*i+j]
          })
          else from.forEach((i,k)=>{for(let j=0;j<n;j++)own.setComponent(start+k,j,typed(a,i,j))})
        }
        if(mixed)from.forEach((i,k)=>attributes.color.setXYZ(start+k,r*(c?c.getX(i):1),g*(c?c.getY(i):1),b*(c?c.getZ(i):1)))
        by.forEach((index,level)=>{
          if(level>=o.userData.until)return
          for(let t=0;t<index.length;t+=3){
            const a=to[index[t]],b=to[index[t+1]],c=to[index[t+2]]
            // Streets further away are cut into larger cells.
            const x=(spot[3*a]+spot[3*b]+spot[3*c])/3,z=(spot[3*a+2]+spot[3*b+2]+spot[3*c+2])/3
            const far=x<-2||x>14||z<-13||z>13,wide=far?cell*5:cell
            const key=(far?1e6:0)+(Math.floor(x/wide)+500)*1000+Math.floor(z/wide)+500
            let own=cells.get(key)
            if(!own)cells.set(key,own=levels.map(()=>[]))
            own[level].push(a,flip?c:b,flip?b:c)
          }
        })
        if(from.length>20000)await pause()
      }
      // A few loose triangles are not worth a turn of their own.
      const few=[],kept=[]
      for(const c of cells.values())(c[0].length<3*1500?few:kept).push(c)
      if(few.length)kept.push(levels.map((_,i)=>few.flatMap(c=>c[i])))
      const surface=material(list[0].material,mixed)
      for(const c of kept){
        const g=new T.BufferGeometry(),box=new T.Box3()
        Object.assign(g.attributes,attributes)
        const index=c.map((l,i)=>i&&l.length===c[i-1].length?null:new T.BufferAttribute(new Uint32Array(l),1))
        for(let i=1;i<index.length;i++)index[i]??=index[i-1]
        for(const i of c[0])box.expandByPoint(middle.fromBufferAttribute(attributes.position,i))
        g.setIndex(index[0])
        g.boundingSphere=box.getBoundingSphere(new T.Sphere())
        const mesh=new T.Mesh(g,surface)
        mesh.receiveShadow=list[0].receiveShadow
        mesh.matrixAutoUpdate=false
        next.push({mesh,index,box})
      }
      await pause()
    }
    for(const {mesh} of parts)mesh.geometry.dispose()
    group.clear()
    parts=next
    group.add(...parts.map(o=>o.mesh))
    made=name
  }
  return {group,fresh,
    // One at a time. A second call waits for the first and then only does what is new.
    build(pause=async()=>{}){
      return running=(running??Promise.resolve()).catch(()=>{}).then(()=>build(pause))
    },
    // Whether the copy shows something else than the garden does now.
    get stale(){return made!==version(visible())},
    // Swap the garden for its copy, and back.
    show(on){
      const all=on?visible():[]
      for(const [o,old] of taken)o.layers.mask=old
      taken=new Map()
      group.removeFromParent()
      if(!on)return
      const hide=o=>{taken.set(o,o.layers.mask);o.layers.disableAll()}
      for(const o of all){
        if(!o.layers.mask)for(const block of o.children)hide(block)
        hide(o)
      }
      scene.add(group)
    },
    near(x,y,z){
      middle.set(x,y,z)
      for(const {mesh,index,box} of parts){
        const far=box.distanceToPoint(middle)
        let i=levels.length-1
        while(i&&far<levels[i][0])i--
        if(mesh.geometry.index!==index[i])mesh.geometry.setIndex(index[i])
      }
    }
  }
}
