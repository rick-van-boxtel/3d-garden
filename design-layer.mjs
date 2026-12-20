import {vines} from './vines.mjs'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Use the same wood map as the garden model. Batch the slats by finish.
export function designLayer(model){
  const root=new T.Group()
  let map=null
  const blades=[]
  let masked=false,cutouts,canopy,bunches,buds
  const tileMaterials={}
  model.traverse(o=>{
    if(!o.isMesh)return
    const {name}=o.material
    if(name.startsWith('Hout'))map=o.material.map
    if(name.startsWith('Spriet'))blades.push({geometry:o.geometry,original:o.geometry.index.array.slice()})
    if(name.startsWith('Keramiek')||name==='Voeg')tileMaterials[name]=o.material
  })
  const materials={
    ...tileMaterials,
    Naad:new T.MeshStandardMaterial({color:0x514940,roughness:.94}),
    Tak:new T.MeshStandardMaterial({color:0x59402a,roughness:.89}),
    Loof:new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.84}),
    Frame:new T.MeshStandardMaterial({color:0x303433,metalness:.38,roughness:.38}),
    Voet:new T.MeshStandardMaterial({color:0x1c2122,metalness:.48,roughness:.42}),
    Dakvlak:new T.MeshStandardMaterial({color:0x424442,roughness:.85})
  }
  ;[.82,.92,1,1.07,1.16].forEach((value,i)=>{
    const color=new T.Color(1.1,.81,.52).multiplyScalar(value)
    materials['Eik'+i]=new T.MeshStandardMaterial({map,color,roughness:.78})
  })
  function rebuild(items,species){
    root.traverse(o=>o.geometry?.dispose())
    root.clear()
    if(masked)trimGrass(blades,null)
    masked=false
    cutouts=items.shelter.cutouts
    for(const [key,{parts,paving=[],joints=[],steps=[]}] of Object.entries(items)){
      const batches=new Map()
      for(const [finish,x,x1,z,z1,y,y1,cut] of [...parts,...paving,...joints,...steps]){
        const g=cut?cutMesh(cut,(x+x1)/2,(y+y1)/2,(z+z1)/2):new T.BoxGeometry(x1-x,y1-y,z1-z)
        const {uv,position:p,normal:n}=g.attributes
        for(let i=0;i<uv.count;i++){
          const u=Math.abs(n.getX(i))>.5?p.getZ(i):p.getX(i)
          const v=Math.abs(n.getY(i))>.5?p.getZ(i):p.getY(i)
          uv.setXY(i,u/1.7+x,v/1.7+z)
        }
        g.translate((x+x1)/2,(y+y1)/2,(z+z1)/2)
        const roof=y>=items[key].clear+.05-.001
        const batch=finish+(roof?'-roof':'')
        if(!batches.has(batch))batches.set(batch,{finish,roof,boxes:[]})
        batches.get(batch).boxes.push(g)
      }
      for(const {finish,roof,boxes} of batches.values()){
        const mesh=new T.Mesh(mergeGeometries(boxes),materials[finish])
        mesh.castShadow=mesh.receiveShadow=true
        mesh.userData.design=key
        mesh.userData.roof=roof
        mesh.userData.stone=finish.startsWith("Keramiek")||finish==="Voeg"||finish==="Naad"
        root.add(mesh)
      }
    }
    const vine=trainedVine(items.pergola,materials,species)
    root.add(...vine)
    const [,leaves,fruit,flowers]=vine
    buds=flowers?.geometry
    canopy=leaves.geometry
    bunches=fruit.geometry
  }
  function display(pergola,shelter,leafAmount,cutaway=false,bare=false,clusterAmount=0,budAmount=0){
    for(const part of root.children){
      const {design,roof,vine}=part.userData
      part.visible=(design==='pergola'?pergola:shelter)&&!(cutaway&&roof)&&!((cutaway||bare)&&vine)
    }
    for(const [mesh,fraction] of [[canopy,leafAmount],[bunches,clusterAmount],[buds,budAmount]]){
      if(!mesh)continue
      const {ranks,ends}=mesh.userData
      let i=0
      while(i<ranks.length&&ranks[i]<fraction)i++
      mesh.setDrawRange(0,ends[i])
    }
    if(masked!==shelter){
      trimGrass(blades,shelter?cutouts:null)
      masked=shelter
    }
  }
  return {root,rebuild,display}
}

// Keep separate vertices per face for flat normals along the cut edges.
function cutMesh({vertices,faces},cx,cy,cz){
  const pos=[],index=[]
  for(const face of faces){
    const k=pos.length/3
    for(const i of face){
      const [x,z,y]=vertices[i]
      pos.push(x-cx,y-cy,z-cz)
    }
    index.push(k,k+1,k+2,k,k+2,k+3)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(pos.length/3*2),2))
  g.setIndex(index)
  g.computeVertexNormals()
  return g
}

// Mesh batches use the garden's [x,z,height] frame, converted to Three Y-up.
function trainedVine(pergola,materials,species){
  const {stems,leaves,clusters,colors,buds}=vines(pergola,species)
  const branches=[],faces=[]
  const palette=['36552a','507334','608239','759742','466c34','8dac46','314d28'].map(hex=>new T.Color('#'+hex))
  const v=([x,z,h])=>new T.Vector3(x,h,z)
  for(const [a,b,r] of stems){
    const from=v(a),to=v(b),axis=to.clone().sub(from).normalize()
    const first=branches.length/3
    const u=new T.Vector3(1,0,0)
    if(Math.abs(axis.x)>.9)u.set(0,0,1)
    u.cross(axis).normalize().multiplyScalar(r)
    const w=axis.clone().cross(u)
    for(const p of [from,to]){
      for(let i=0;i<6;i++){
        const angle=i*Math.PI/3
        branches.push(...p.clone().addScaledVector(u,Math.cos(angle)).addScaledVector(w,Math.sin(angle)).toArray())
      }
    }
    for(let i=0;i<6;i++){
      const j=first+i,k=first+(i+1)%6
      faces.push(j,k,k+6,j,k+6,j+6)
    }
  }
  const wood=new T.BufferGeometry()
  wood.setAttribute('position',new T.Float32BufferAttribute(branches,3))
  wood.setIndex(faces)
  wood.computeVertexNormals()
  // Keep each compound leaf and cluster together as the season changes.
  function batch(items,tones){
    const geometry=new T.BufferGeometry(),indices=[],vertices=[],rgb=[]
    const ranks=[],ends=[0]
    for(const [tone,rank,points] of items.sort((a,b)=>a[1]-b[1])){
      const start=vertices.length/3,n=points.length-1
      for(const [x,z,y] of points){
        vertices.push(x,y,z)
        const {r,g,b}=tones[tone]
        rgb.push(r,g,b)
      }
      for(let i=0;i<n;i++)indices.push(start,start+i+1,start+(i+1)%n+1)
      if(ranks.at(-1)!==rank)ranks.push(rank)
      ends[ranks.length]=indices.length
    }
    geometry.userData={ranks,ends}
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    return new T.Mesh(geometry,materials.Loof)
  }
  const tones=colors.map(hex=>new T.Color('#'+hex))
  const meshes=[new T.Mesh(wood,materials.Tak),batch(leaves,palette),batch(clusters,tones)]
  if(buds.length)meshes.push(batch(buds,tones))
  for(const mesh of meshes){
    mesh.castShadow=mesh.receiveShadow=true
    mesh.userData.design='pergola'
    mesh.userData.vine=true
  }
  return meshes
}

// Restore the untouched lawn when switching back to the existing situation.
// Only blade triangles are omitted. No change to the original GLB or measurements.
function trimGrass(blades,cutouts){
  for(const {geometry,original} of blades){
    const p=geometry.getAttribute('position'),index=geometry.index
    if(!cutouts){
      index.array.set(original)
      geometry.setDrawRange(0,original.length)
    }else{
      let end=0
      for(let i=0;i<original.length;i+=3){
        const x=p.getX(original[i]),z=p.getZ(original[i])
        if(cutouts.some(([a,b,c,d])=>x>a-.016&&x<b+.016&&z>c-.016&&z<d+.016))continue
        for(let j=0;j<3;j++)index.array[end++]=original[i+j]
      }
      geometry.setDrawRange(0,end)
    }
    index.needsUpdate=true
  }
}
