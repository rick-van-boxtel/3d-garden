import {rainSet} from './rain.mjs'
import {finishes,styledParts,diningSet,loungeSet,accents} from './furniture.mjs'
import {vines,onset,girth} from './vines.mjs'
import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Small repeating weave with alternating warp and weft. Generate once for the
// three upholstery colours, independent of the model download.
function fabric(){
  const size=128,bytes=new Uint8Array(size*size*4)
  let seed=33
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    seed=Math.imul(seed,1664525)+1013904223>>>0
    const thread=((x>>1)+(y>>1))%2 ? x : y
    const value=183+(thread%2)*28+(seed>>>27)
    bytes.set([value,value,value,255],(y*size+x)*4)
  }
  const map=new T.DataTexture(bytes,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.repeat.set(2,2)
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  return map
}

// Use the same wood map as the garden model. Batch the slats by finish.
// The walk passes `craft` (walk/craft.mjs) with finer shapes of the same size.
export function designLayer(model,redraw,craft=null){
  const root=new T.Group()
  let map=null
  const blades=[]
  let masked=false,cutouts,reach=Infinity,plants={},current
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
    ...Object.fromEntries(Object.entries(finishes).map(([k,hex])=>[k,new T.MeshStandardMaterial({color:'#'+hex,roughness:.72})])),
    Metaal:new T.MeshStandardMaterial({color:0x9ca5a5,metalness:.5,roughness:.5}),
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
  const weave=fabric()
  for(const name of ['Kussen','Zitting','Rug']){
    const cloth=materials[name]
    cloth.map=cloth.bumpMap=weave
    cloth.bumpScale=.0014
    cloth.roughness=.91
    cloth.vertexColors=true
    cloth.color.multiplyScalar(1.16)
  }
  // The furniture grain is independent of the rough timber on the fence.
  let requested=false
  function loadTimber(){
    const wood=materials.Meubelhout
    if(!redraw||requested)return
    requested=true
    const texture=new T.TextureLoader().load(window.timberMap||'meubelhout.jpg',()=>{
      texture.wrapS=texture.wrapT=T.RepeatWrapping
      texture.colorSpace=T.SRGBColorSpace
      texture.anisotropy=4
      wood.color.set(0xffffff)
      wood.map=wood.bumpMap=texture
      wood.bumpScale=.0009
      wood.roughness=.43
      wood.needsUpdate=true
      redraw()
    })
  }
  craft?.finish(materials)
  // Wait until a furnished area is actually visible before constructing its meshes.
  let pending={}
  function addMesh({material,geometry,shadow},attributes){
    if(material==='Meubelhout')loadTimber()
    if(materials[material].map===weave){
      // Soft contact shading on undersides and on the vertical sides between cushions.
      const {normal:n}=geometry.attributes
      const color=new T.BufferAttribute(new Float32Array(3*n.count),3)
      for(let i=0;i<n.count;i++){
        const facing=material==='Rug'?Math.max(-n.getX(i),-n.getZ(i)):n.getY(i)
        const shade=.78+.22*facing
        color.setXYZ(i,shade,shade,shade)
      }
      geometry.setAttribute('color',color)
    }
    if(attributes.border&&/^(Blad|Bloei)/.test(material))materials[material].side=T.DoubleSide
    const mesh=new T.Mesh(geometry,materials[material])
    mesh.receiveShadow=true
    // With `craft` one light copy casts the shadow of all parts of a set.
    mesh.castShadow=!!shadow||!(attributes.fitting||craft&&attributes.furniture)
    mesh.userData=shadow?{...attributes,shadow}:attributes
    root.add(mesh)
  }
  function moveSeats(dining){
    for(const mesh of [...root.children]){
      if(mesh.userData.design!=='pergola'||!mesh.userData.furniture)continue
      root.remove(mesh)
      mesh.geometry.dispose()
    }
    pending.pergola=dining
  }
  function rebuild(items,species,furnishing){
    pending={pergola:furnishing?.dining,shelter:furnishing?.lounge}
    root.traverse(o=>o.geometry?.dispose())
    root.clear()
    if(masked)trimGrass(blades,null)
    masked=false
    cutouts=items.shelter.cutouts
    for(const [key,{paving=[],joints=[],steps=[]}] of Object.entries(items)){
      const style=furnishing?.styles[key]||'zwart'
      const parts=styledParts(items[key],key,style)
      const batches=new Map(),shown=new Map()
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
        const made=!cut&&craft?.timber([finish,x,x1,z,z1,y,y1],batches.get(batch).boxes.length)
        for(const [name,geometry] of made||[]){
          const key=name+(roof?'-roof':'')
          if(!shown.has(key))shown.set(key,{finish:name,roof,boxes:[]})
          shown.get(key).boxes.push(geometry)
        }
      }
      for(const {finish,roof,boxes} of batches.values()){
        const plain=mergeGeometries(boxes),detail=finish+(roof?'-roof':''),pieces=shown.get(detail)?.boxes
        const mesh=new T.Mesh(pieces?mergeGeometries(pieces):plain,materials[finish])
        // The boxes keep casting the shadow that the light study calculates with.
        if(pieces)mesh.userData.shadow=plain
        shown.delete(detail)
        mesh.castShadow=mesh.receiveShadow=true
        mesh.userData.design=key
        mesh.userData.roof=roof
        mesh.userData.finish=finish
        mesh.userData.stone=finish.startsWith("Keramiek")||finish==="Voeg"||finish==="Naad"
        root.add(mesh)
      }
      // Sawn ends and fittings lie on the boxes and cast no shadow of their own.
      for(const {finish,roof,boxes} of shown.values())addMesh({material:finish,geometry:mergeGeometries(boxes)},{design:key,roof,fitting:true})
      if(craft)for(const piece of craft.fittings(items[key],key))addMesh(piece,{design:key,roof:true,fitting:true})
      for(const detail of accents(items[key],key,style))addMesh(detail,{design:key,roof:style==='hout'})
      if(items[key].rain)for(const detail of rainSet(items[key]))addMesh(detail,{design:key,roof:detail.roof,cover:detail.cover,border:detail.border})
    }
    const vine=trainedVine(items.pergola,materials,species)
    plants={}
    pergola=items.pergola
    addVine(species,vine)
  }
  let pergola
  function addVine(species,vine){
    root.add(...vine)
    const [wood,leaves,fruit]=vine
    plants[species]={leaves,wood:wood.geometry,canopy:leaves.geometry,bunches:fruit.geometry,
      shoots:vine.at(-1).geometry,buds:vine.find(o=>o.userData.buds)?.geometry}
    for(const mesh of vine)mesh.userData.species=species
    current=species
  }
  // Switch to another climber on the same pergola. It is built the first time.
  // Returns its leaves. Takes effect with the next display().
  function plant(species){
    if(plants[species])current=species
    else addVine(species,trainedVine(pergola,materials,species))
    return plants[species].leaves
  }
  function display(pergola,shelter,leafAmount,cutaway=false,bare=false,clusterAmount=0,budAmount=0,showFurniture={},rainOptions={},canes=true){
    for(const [key,layout] of Object.entries(pending)){
      if(!(key==='pergola'?pergola:shelter)||showFurniture[key]===false)continue
      const makeSet=craft?.sets[key]??(key==='pergola'?diningSet:loungeSet)
      if(layout?.fits)for(const piece of makeSet(layout))addMesh(piece,{design:key,furniture:true})
      delete pending[key]
    }
    for(const part of root.children){
      const {design,roof,vine,cover,border,annual}=part.userData
      part.visible=(design==='pergola'?pergola:shelter)&&!(part.userData.furniture&&showFurniture[design]===false)&&!(cutaway&&roof)&&!(vine&&(cutaway||bare||part.userData.species!==current))&&!(annual&&!canes)
        &&!(cover&&rainOptions.cover===false)&&!(border&&rainOptions.border===false)
    }
    const {canopy,bunches,buds,wood,shoots}=plants[current]??{}
    for(const mesh of [wood,shoots])if(mesh)fill(mesh,1,reach,current)
    for(const [mesh,fraction] of [[canopy,leafAmount],[bunches,clusterAmount],[buds,budAmount]]){
      if(!mesh)continue
      const {ranks,ends}=mesh.userData
      if(fill(mesh,fraction,reach,current))continue
      let i=0
      while(i<ranks.length&&ranks[i]<fraction)i++
      mesh.setDrawRange(0,ends[i])
    }
    if(masked!==shelter){
      trimGrass(blades,shelter?cutouts:null)
      masked=shelter
    }
  }
  // Show the vine some years after planting. Infinity is the mature plant. Takes effect
  // with the next display().
  function grow(value){reach=value}
  // Share of the leaves over the roof that is drawn, relative to a dense plant.
  function cover(){
    const {items,shown}=plants[current].canopy.userData
    let all=0,open=0
    for(const {roof,rank,onset} of items)if(roof){
      all++
      if(rank<shown&&onset<=reach)open++
    }
    return open/all
  }
  return {root,rebuild,display,moveSeats,plant,grow,cover}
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

// Draw only the parts that a young plant has reached. Returns false for a mature
// plant, which keeps its original index.
function fill(geometry,fraction,reach,species){
  const data=geometry.userData,{index}=geometry
  data.shown=fraction
  if(data.radial){
    const scale=girth(reach,species)
    if(scale!==(data.scale??1)){
      const {position}=geometry.attributes
      for(let i=0;i<position.array.length;i++)position.array[i]=data.centre[i]+scale*data.radial[i]
      position.needsUpdate=true
      data.scale=scale
    }
  }
  const young=Number.isFinite(reach)
  if(!young){
    if(data.full){
      index.array.set(data.full)
      index.needsUpdate=true
      geometry.setDrawRange(0,index.count)
      data.full=null
    }
    return false
  }
  data.full??=index.array.slice()
  let end=0
  for(const {rank,onset,from,to} of data.items){
    if(rank>=fraction||onset>reach)continue
    index.array.set(data.full.subarray(from,to),end)
    end+=to-from
  }
  index.needsUpdate=true
  geometry.setDrawRange(0,end)
  return true
}

// Mesh batches use the garden's [x,z,height] frame, converted to Three Y-up.
function trainedVine(pergola,materials,species){
  const {stems,leaves,clusters,colors,buds}=vines(pergola,species)
  const palette=['36552a','507334','608239','759742','466c34','8dac46','314d28'].map(hex=>new T.Color('#'+hex))
  const v=([x,z,h])=>new T.Vector3(x,h,z)
  // This year's canes are a separate mesh, hidden between pruning and new growth.
  const [wood,shoots]=[false,true].map(annual=>{
    const branches=[],faces=[],centre=[],items=[]
    for(const [a,b,r] of stems.filter(stem=>stem[3]===annual)){
      const from=v(a),to=v(b),axis=to.clone().sub(from).normalize()
      const first=branches.length/3
      const u=new T.Vector3(1,0,0)
      if(Math.abs(axis.x)>.9)u.set(0,0,1)
      u.cross(axis).normalize().multiplyScalar(r)
      const w=axis.clone().cross(u)
      for(const p of [from,to]){
        for(let i=0;i<6;i++){
          const angle=i*Math.PI/3
          centre.push(p.x,p.y,p.z)
          branches.push(...p.clone().addScaledVector(u,Math.cos(angle)).addScaledVector(w,Math.sin(angle)).toArray())
        }
      }
      for(let i=0;i<6;i++){
        const j=first+i,k=first+(i+1)%6
        faces.push(j,k,k+6,j,k+6,j+6)
      }
      items.push({rank:0,onset:Math.max(onset(pergola,a,species),onset(pergola,b,species)),from:faces.length-36,to:faces.length})
    }
    const geometry=new T.BufferGeometry()
    geometry.setAttribute('position',new T.Float32BufferAttribute(branches,3))
    geometry.setIndex(faces)
    geometry.computeVertexNormals()
    geometry.userData={items,centre,radial:branches.map((c,i)=>c-centre[i])}
    return geometry
  })
  // Keep each compound leaf and cluster together as the season changes.
  function batch(items,tones,hanging=false){
    const geometry=new T.BufferGeometry(),indices=[],vertices=[],rgb=[]
    const ranks=[],ends=[0],parts=[]
    for(const [tone,rank,points,frame] of items.sort((a,b)=>a[1]-b[1])){
      const start=vertices.length/3,n=points.length-1
      for(const [x,z,y] of points){
        vertices.push(x,y,z)
        const {r,g,b}=tones[tone]
        rgb.push(r,g,b)
      }
      for(let i=0;i<n;i++)indices.push(start,start+i+1,start+(i+1)%n+1)
      // Clusters hang from the wood above them, which grew the year before.
      const [x,z,y]=points[0]
      parts.push({rank,onset:onset(pergola,hanging?[x,Math.min(z,pergola.depth-.11),pergola.height+.095]:points[0],species),roof:y>pergola.height-.1,
        from:indices.length-3*n,to:indices.length,...frame&&{frame,color:tones[tone]}})
      if(ranks.at(-1)!==rank)ranks.push(rank)
      ends[ranks.length]=indices.length
    }
    geometry.userData={ranks,ends,items:parts}
    geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
    geometry.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    return new T.Mesh(geometry,materials.Loof)
  }
  const tones=colors.map(hex=>new T.Color('#'+hex))
  const meshes=[new T.Mesh(wood,materials.Tak),batch(leaves,palette),batch(clusters,tones,true)]
  if(buds.length){
    meshes.push(batch(buds,tones,true))
    meshes.at(-1).userData.buds=true
  }
  meshes.push(new T.Mesh(shoots,materials.Tak))
  meshes.at(-1).userData.annual=true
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
