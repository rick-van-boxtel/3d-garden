import * as T from 'three'
import {MeshoptSimplifier as Simplifier} from 'meshoptimizer/simplifier'

// A headset draws the garden twice for every picture, 72 times a second. This makes a copy
// of everything that stands still for that: surfaces of the same material become one mesh,
// cut into cells, and each cell has plainer versions for a distance. A version differs
// from the original by less than a pixel of the headset from where it is used.
export const levels=[[0,.0012],[2.6,.004],[7,.011],[16,.03]]
const cell=4,small=3000

// Everything about a material except its colour. That moves to the points of the mesh.
// Nobody sees a difference of a few percent in roughness, so those go together as well.
function look(m){
  const list=[m.type,m.customProgramCacheKey(),JSON.stringify(m.defines??{})]
  for(const key of ['roughness','metalness'])list.push(Math.round((m[key]??0)*7))
  for(const key of ['side','alphaTest','emissiveIntensity','bumpScale','flatShading','fog','depthWrite',
    'polygonOffset','polygonOffsetFactor','polygonOffsetUnits','envMapIntensity','clearcoat','sheen','toneMapped'])list.push(m[key])
  for(const key of ['map','normalMap','roughnessMap','metalnessMap','bumpMap','aoMap','emissiveMap'])list.push(m[key]?.uuid)
  if(m.normalMap)list.push(...m.normalScale.toArray().map(v=>Math.round(v*5)))
  list.push(m.emissive?.getHex())
  return list.join()
}
const plain=m=>m.isMeshStandardMaterial||m.isMeshLambertMaterial||m.isMeshBasicMaterial
// Glass, leaves, fruit and whatever moves or repeats keep their own mesh.
export const still=o=>!!o.isMesh&&!o.isInstancedMesh&&!o.geometry.isInstancedBufferGeometry&&!o.userData.vine&&
  !Array.isArray(o.material)&&plain(o.material)&&!o.material.transparent&&!o.renderOrder&&!o.geometry.attributes.ring&&
  o.geometry.drawRange.count===Infinity&&!o.geometry.morphAttributes.position

const typed=(a,i,k)=>a.getComponent(i,k)
// One geometry, in world axes, with the triangles of every level over the same points.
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
    const flags=level>1?['ErrorAbsolute','Prune']:['ErrorAbsolute']
    if(width){
      const weight=9*error/scale
      index=Simplifier.simplifyWithAttributes(index,xyz,3,extra,width,Array.from({length:width},(_,k)=>k<3?weight:.4*weight),null,0,error,flags)[0]
    }else index=Simplifier.simplify(index,xyz,3,0,error,flags)[0]
    return index
  })
}

export function lighter(scene,{moving=[]}={}){
  const known=new WeakMap(),group=new T.Group(),coloured=new Map(),middle=new T.Vector3()
  group.name='VR'
  let parts=[],taken=[],made=''
  // What is visible now, with the blocks of split.mjs taken as the one mesh they came from.
  function visible(){
    const found=[]
    const walk=o=>{
      if(!o.visible||o===group||moving.includes(o))return
      const whole=o.isMesh&&!o.layers.mask&&o.children.length
      if((o.isMesh&&o.layers.mask||whole)&&still(o)){found.push(o);if(whole)return}
      for(const child of o.children)walk(child)
    }
    scene.updateMatrixWorld()
    walk(scene)
    return found
  }
  const wanted=()=>visible().map(o=>o.geometry.uuid+o.material.uuid+o.material.color.getHexString()).join()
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
  function clear(){
    for(const {mesh} of parts)mesh.geometry.dispose()
    group.clear()
    parts=[]
  }
  // `pause` is awaited now and then, so the page stays responsive.
  async function build(pause=()=>{}){
    const version=wanted(),all=visible(),sets=new Map(),next=[]
    if(version===made)return
    await Simplifier.ready
    for(const o of all){
      if(!known.has(o.geometry)){
        known.set(o.geometry,lists(o.geometry))
        await pause()
      }
      const names=Object.keys(o.geometry.attributes).filter(name=>name!=='color').sort()
      const key=look(o.material)+'|'+names+'|'+o.receiveShadow
      if(!sets.has(key))sets.set(key,{names,list:[]})
      sets.get(key).list.push(o)
    }
    for(const {names,list} of sets.values()){
      const paint=o=>o.material.vertexColors&&o.geometry.attributes.color
      const mixed=list.some(o=>paint(o)||o.material.vertexColors)||new Set(list.map(o=>o.material.color.getHexString())).size>1
      const out=Object.fromEntries(names.map(name=>[name,[]])),colours=[],cells=new Map()
      const matrix=new T.Matrix3(),v=new T.Vector3()
      let count=0
      for(const o of list){
        const {attributes:at}=o.geometry,by=known.get(o.geometry),flip=o.matrixWorld.determinant()<0,to=new Map(),spot=[]
        matrix.getNormalMatrix(o.matrixWorld)
        // Each level only uses points of the one before.
        for(const i of by[0])if(!to.has(i)){
          to.set(i,count++)
          v.fromBufferAttribute(at.position,i).applyMatrix4(o.matrixWorld)
          spot.push(v.x,v.y,v.z)
          out.position.push(v.x,v.y,v.z)
          for(const name of names){
            if(name==='position')continue
            const a=at[name]
            if(name==='normal'){
              v.fromBufferAttribute(a,i).applyMatrix3(matrix).normalize()
              out.normal.push(v.x,v.y,v.z)
            }else for(let k=0;k<a.itemSize;k++)out[name].push(typed(a,i,k))
          }
          if(mixed){
            const {r,g,b}=o.material.color,c=paint(o)
            colours.push(r*(c?c.getX(i):1),g*(c?c.getY(i):1),b*(c?c.getZ(i):1))
          }
        }
        const start=count-to.size
        by.forEach((index,level)=>{
          for(let t=0;t<index.length;t+=3){
            const a=to.get(index[t]),b=to.get(index[t+1]),c=to.get(index[t+2])
            const place=k=>(spot[3*(a-start)+k]+spot[3*(b-start)+k]+spot[3*(c-start)+k])/3
            // Streets further away are cut into larger cells.
            const x=place(0),z=place(2),wide=x<-2||x>14||z<-13||z>13?cell*5:cell
            const key=wide+'/'+Math.floor(x/wide)+'/'+Math.floor(z/wide)
            if(!cells.has(key))cells.set(key,levels.map(()=>[]))
            cells.get(key)[level].push(a,flip?c:b,flip?b:c)
          }
        })
      }
      // A few loose triangles are not worth a turn of their own.
      const few=[],kept=[]
      for(const c of cells.values())(c[0].length<3*1500?few:kept).push(c)
      if(few.length)kept.push(levels.map((_,i)=>few.flatMap(c=>c[i])))
      const attributes={}
      for(const name of names){
        const a=list[0].geometry.attributes[name],bytes=a.array instanceof Uint8Array&&a.normalized
        attributes[name]=bytes?new T.BufferAttribute(Uint8Array.from(out[name],x=>Math.round(x*255)),a.itemSize,true):
          new T.BufferAttribute(new Float32Array(out[name]),a.itemSize)
      }
      if(mixed)attributes.color=new T.BufferAttribute(new Float32Array(colours),3)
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
    clear()
    parts=next
    group.add(...parts.map(o=>o.mesh))
    made=version
  }
  return {group,build,
    // Swap the garden for its copy, and back.
    show(on){
      for(const [o,mask] of taken)o.layers.mask=mask
      taken=[]
      group.removeFromParent()
      if(!on)return
      const hide=o=>{taken.push([o,o.layers.mask]);o.layers.disableAll()}
      for(const o of visible()){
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
