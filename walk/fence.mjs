import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// Read the visible inner boards from the fitted model so a change in garden
// width or depth also moves the fixings. The gate sits slightly further back.
export function boards(mesh,side){
  const g=mesh.geometry,{position,normal}=g.attributes
  const axis=side?'x':'z',along=side?'z':'x'
  if(!g.boundingBox)g.computeBoundingBox()
  const face=g.boundingBox.min[axis]
  const edges=new Set(),p=new T.Vector3(),n=new T.Vector3()
  for(let i=0;i<position.count;i++){
    p.fromBufferAttribute(position,i)
    n.fromBufferAttribute(normal,i)
    if(n[axis]<-.99&&p[axis]<face+.0005)edges.add(p[along])
  }
  const ends=[...edges].sort((a,b)=>a-b),result=[]
  for(let i=1;i<ends.length;i+=2){
    const a=ends[i-1],w=ends[i]-a
    if(w>.10&&w<.19)result.push({a,w,face,side})
  }
  return result
}

function screwMap(){
  const c=document.createElement('canvas')
  c.width=c.height=64
  const g=c.getContext('2d')
  g.translate(32,32)
  const metal=g.createRadialGradient(-5,-6,2,0,0,32)
  for(const [p,color] of [[0,'#dad8cd'],[.47,'#827c71'],[.58,'#b3b0a7'],[.63,'#30281a'],[.74,'#493522a8'],[1,'#49352200']]){
    metal.addColorStop(p,color)
  }
  g.fillStyle=metal
  g.fillRect(-32,-32,64,64)
  g.fillStyle='#322e26'
  for(let i=0;i<3;i++){
    g.fillRect(-10,-3,20,6)
    g.rotate(Math.PI/3)
  }
  const map=new T.CanvasTexture(c)
  map.colorSpace=T.SRGBColorSpace
  return map
}

// Every beam, board, tile and paver of garden.glb is a bevelled box of 96 points.
export const boxPoints=96
export function eachBox(mesh,visit){
  const p=mesh.geometry.attributes.position,min=[],max=[]
  for(let first=0;first+boxPoints<=p.count;first+=boxPoints){
    for(let k=0;k<3;k++){min[k]=Infinity;max[k]=-Infinity}
    for(let i=first;i<first+boxPoints;i++)for(let k=0;k<3;k++){
      const v=p.array[3*i+k]
      min[k]=Math.min(min[k],v);max[k]=Math.max(max[k],v)
    }
    visit({first,min:[...min],max:[...max],index:first/boxPoints})
  }
}
// Keep only the boxes for which `test` holds.
export function keepBoxes(mesh,test){
  const kept=new Set()
  eachBox(mesh,box=>{if(test(box))kept.add(box.index)})
  mesh.geometry.setIndex(Array.from(mesh.geometry.index.array).filter(i=>kept.has(Math.floor(i/boxPoints))))
}
// Right of the gate the real fence has panels of 12, 10 and 10 boards, counted on
// photographs. In the model the last panel has 8. Two posts move for that, and the boards
// are spread evenly. With a very different width of the garden the model stays as it is.
export const panelBoards=[12,10,10]
export function realPanels(root){
  const meshes=[],posts=[],caps=[]
  root.traverse(o=>{
    if(!o.isMesh||!o.name.startsWith('Achter_'))return
    if(o.geometry.attributes.position.count%boxPoints)caps.push(o)
    else meshes.push(o)
  })
  for(const o of meshes)if(o.name==='Achter_Paal')eachBox(o,b=>{if(b.max[1]-b.min[1]>1)posts.push({o,...b})})
  posts.sort((a,b)=>a.min[0]-b.min[0])
  const row=posts.slice(-4),board=.145,total=panelBoards.reduce((a,b)=>a+b)
  if(posts.length<6)return false
  const post=row[0].max[0]-row[0].min[0],from=row[0].max[0],room=row[3].min[0]-from-2*post
  const gap=(room-total*board)/(total-panelBoards.length)
  if(gap<.02||gap>.07)return false
  const old=row.slice(1).map((p,i)=>[row[i].max[0],p.min[0]]),fresh=[]
  let x=from
  for(const n of panelBoards){const to=x+n*board+(n-1)*gap;fresh.push([x,to]);x=to+post}
  const slide=(g,first,count,dx)=>{const p=g.attributes.position;for(let i=first;i<first+count;i++)p.setX(i,p.getX(i)+dx)}
  // Board number k of the front row starts at k pitches, the back row half a pitch further.
  const pitch=board+gap,spare=[]
  const seen=old.map(()=>[[],[]])
  for(const o of meshes)eachBox(o,b=>{
    const mid=(b.min[0]+b.max[0])/2,i=old.findIndex(([a,c])=>mid>a&&mid<c)
    if(i<0)return
    if(b.max[0]-b.min[0]<.5&&b.max[1]-b.min[1]>1)seen[i][b.max[2]<row[0].min[2]+.045?0:1].push({o,...b})
    else{
      // Rails, bottom boards and caps run from post to post.
      const p=o.geometry.attributes.position,middle=(old[i][0]+old[i][1])/2
      for(let k=b.first;k<b.first+boxPoints;k++){const s=p.getX(k)<middle?0:1;p.setX(k,p.getX(k)+fresh[i][s]-old[i][s])}
    }
  })
  for(const [i,rows] of seen.entries())for(const [back,list] of rows.entries()){
    list.sort((a,b)=>a.min[0]-b.min[0])
    const n=panelBoards[i]-back,at=k=>fresh[i][0]+k*pitch+back*pitch/2
    list.forEach((b,k)=>{if(k<n)slide(b.o.geometry,b.first,boxPoints,at(k)-b.min[0])})
    for(let k=list.length;k<n;k++){const b=list[k%list.length];spare.push({...b,dx:at(k)-at(k%list.length)})}
  }
  for(const {o,first,dx} of spare){
    const g=o.geometry,n=g.attributes.position.count,inside=Array.from(g.index.array).filter(i=>i>=first&&i<first+boxPoints)
    for(const [name,a] of Object.entries(g.attributes)){
      const w=a.itemSize,array=new a.array.constructor((n+boxPoints)*w)
      array.set(a.array)
      array.set(a.array.subarray(first*w,(first+boxPoints)*w),n*w)
      g.setAttribute(name,new T.BufferAttribute(array,w,a.normalized))
    }
    g.setIndex([...g.index.array,...inside.map(i=>i-first+n)])
    slide(g,n,boxPoints,dx)
  }
  row.slice(1,3).forEach((b,i)=>{
    const dx=fresh[i][1]-b.min[0]
    slide(b.o.geometry,b.first,boxPoints,dx)
    for(const {geometry:g} of caps){
      const p=g.attributes.position
      for(let k=0;k<p.count;k++)if(p.getX(k)>b.min[0]-.02&&p.getX(k)<b.max[0]+.02)p.setX(k,p.getX(k)+dx)
    }
  })
  for(const {geometry:g} of [...meshes,...caps])g.boundingBox=g.boundingSphere=null
  return true
}
const chance=(a,b=0)=>{const v=Math.sin(a*127.1+b*311.7)*43758.5453;return v-Math.floor(v)}

// The picture holds ten planks of 145 mm by 2.24 m. Every board takes a crop, turned
// or mirrored, and a colour of its own. `lying` boards have the grain along their length.
const planks=10,plankLength=2.24
function grain(g,{first,min,max},baseHeight,{warm=0,back=0,count=boxPoints}={}){
  const {position:p,uv,color}=g.attributes,size=max.map((v,k)=>v-min[k])
  const long=size.indexOf(Math.max(...size)),wide=[0,1,2].filter(k=>k!==long).sort((a,b)=>size[b]-size[a])[0]
  const thin=3-long-wide,a=min[0]*7.3+min[2]*3.1+min[1],b=back+long
  // Step through the atlas along each panel. Give each crop a little room
  // above and below, so turning a piece never wraps into the opposite end.
  const cell=long===1?T.MathUtils.euclideanModulo(Math.floor(min[wide]/.145)*7+back*3+thin,planks):Math.floor(chance(a,b)*planks)
  const mirror=chance(a,b+1)<.5,turn=chance(a,b+2)<.5
  const length=Math.min(.99,size[long]/plankLength*(.94+.12*chance(a,b+6)))
  const start=.005+chance(a,b+3)*(.99-length)
  const light=.84+.35*chance(a,b+4),grey=chance(a,b+5)*(1-warm)
  const tint=[light*(1.02+.11*warm-.12*grey),light*(.99-.045*warm+.055*grey),light*(.95-.17*warm+.25*grey)]
  for(let i=first;i<first+count;i++){
    const at=[p.getX(i),p.getY(i),p.getZ(i)]
    // The narrow sides show the edge of the same plank.
    let u=(at[wide]-min[wide]+.4*(at[thin]-min[thin]))/Math.max(.145,size[wide]+.4*size[thin])
    if(mirror)u=1-u
    let v=(max[long]-at[long])/size[long]
    if(turn)v=1-v
    uv.setXY(i,(cell+.025+.95*u)/planks,start+v*length)
    const shade=(long===1?.88+.12*T.MathUtils.smoothstep(at[1],.1,baseHeight):.94)*(back?.67:1)
    color.setXYZ(i,tint[0]*shade,tint[1]*shade,tint[2]*shade)
  }
}
function coloured(g){
  g.setAttribute('color',new T.BufferAttribute(new Float32Array(g.attributes.position.count*3).fill(1),3))
  return g
}

// Turns the plain fence of the model into the real one: weathered boards below a wooden
// cap, black concrete posts with chamfered edges and lime bloom, and the garden gate.
// Call after the measurements are applied and before the shadows and the soft light.
export function weatheredFence(root,{planken,'planken-nerf':nerf,beton,korrel}){
  const wood=new T.MeshStandardMaterial({map:planken,normalMap:nerf,normalScale:new T.Vector2(.8,-.8),vertexColors:true,roughness:.93})
  // The foot catches splash from the ground. Vary the waterline in metres,
  // independent of which way a board was turned in the atlas.
  wood.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vFence;')
      .replace('#include <project_vertex>',`#include <project_vertex>
        vFence=(modelMatrix*vec4(transformed,1.)).xyz;`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vFence;')
      .replace('#include <map_fragment>',`#include <map_fragment>
        float s=vFence.x+vFence.z;
        float foot=.19+.04*sin(s*9.)+.02*sin(s*57.)+.08*(sampledDiffuseColor.g-.25);
        float rain=1.-smoothstep(foot-.015,foot+.17,vFence.y);
        diffuseColor.rgb*=mix(vec3(1.),vec3(.62,.72,.63),rain);`)
  }
  wood.customProgramCacheKey=()=>'weathered-fence'
  const concrete=new T.MeshStandardMaterial({map:beton,normalMap:korrel,normalScale:new T.Vector2(.5,-.5),roughness:.9,side:T.DoubleSide})
  const steel=new T.MeshStandardMaterial({color:0xaab0b1,roughness:.46,metalness:.35})
  const meshes=[],posts={Buren:[],Achter:[]},jambs=[],wide=({min,max})=>max[0]-min[0]>.8||max[2]-min[2]>.8
  root.traverse(o=>{
    if(o.isMesh&&/^(Buren|Achter)_/.test(o.name)&&o.geometry.attributes.position.count%boxPoints===0)meshes.push(o)
  })
  const parts=name=>meshes.filter(o=>o.name.includes(name))
  const sideOf=o=>o.name.split('_')[0],tall=({min,max})=>max[1]-min[1]>1
  for(const o of parts('_Paal'))eachBox(o,b=>{if(tall(b))posts[sideOf(o)].push(b)})
  for(const o of parts('_Staal'))eachBox(o,b=>{if(tall(b))jambs.push(b)})
  const top=posts.Achter[0].max[1],line={Buren:(posts.Buren[0].min[0]+posts.Buren[0].max[0])/2,Achter:(posts.Achter[0].min[2]+posts.Achter[0].max[2])/2}
  jambs.sort((a,b)=>a.min[0]-b.min[0])
  const [low,high]=jambs,inGate=({min,max})=>!!high&&min[0]>low.min[0]-.03&&max[0]<high.max[0]+.03&&max[2]>line.Achter-.1
  for(const o of meshes){
    const name=sideOf(o),k=name==='Buren'?0:2,g=o.geometry
    if(/_Paal/.test(o.name)){
      const {position:p,uv,normal}=g.attributes
      eachBox(o,b=>{
        const shift=chance(b.min[0],b.min[2])
        for(let i=b.first;i<b.first+boxPoints;i++){
          // The posts have a broad chamfer along each edge. The top stays square below its cap.
          if(tall(b)&&p.getY(i)<b.max[1]-.002)for(const j of [0,2]){
            const half=(b.max[j]-b.min[j])/2,d=p.array[3*i+j]-b.min[j]-half
            if(Math.abs(d)<half-.001)p.array[3*i+j]=b.min[j]+half+Math.sign(d)*(half-.016)
          }
          uv.setXY(i,(Math.abs(normal.getZ(i))>.6?p.getX(i):Math.abs(normal.getX(i))>.8?p.getZ(i):1.4*p.getX(i))+shift,p.getY(i)+shift*3)
        }
      })
      o.material=concrete
      continue
    }
    if(/_Metaal/.test(o.name))keepBoxes(o,wide)
    if(/_Staal/.test(o.name))keepBoxes(o,tall)
    coloured(g)
    // The second row of the gate just covers the gaps, or light would shine through.
    if(/_Hout/.test(o.name)&&name==='Achter')eachBox(o,b=>{
      const p=g.attributes.position
      if(!tall(b)||!inGate(b)||(b.min[2]+b.max[2])/2<line.Achter)return
      for(let i=b.first;i<b.first+boxPoints;i++)if(p.getX(i)>(b.min[0]+b.max[0])/2)p.setX(i,Math.min(high.max[0],p.getX(i)+.014))
    })
    eachBox(o,b=>grain(g,b,top,{warm:name==='Achter'&&inGate(b)?.9:0,back:tall(b)&&(b.min[k]+b.max[k])/2>line[name]+.005?1:0}))
    o.material=wood
  }
  // The caps on the posts have four faces and are no boxes.
  root.traverse(o=>{if(o.isMesh&&/^(Buren|Achter)_Paal/.test(o.name))o.material=concrete})
  const old=[]
  root.traverse(o=>{if(o.isMesh&&/^Achter_Metaal/.test(o.name)&&!meshes.includes(o))old.push(o)})
  for(const o of old)o.removeFromParent()
  if(high)gate(root,{low,high,z:line.Achter,top,steel})
  return {posts,steel}
}

// The steel frame sits between the two rows of boards, so you see it in the gaps: a bar
// above and below, and two slanting ones that meet at the middle hinge.
function gate(root,{low,high,z,top,steel}){
  const a=low.max[0]-.02,b=high.min[0]+.02,parts=[],nickel=[],dark=[]
  const upper=top-.25,lower=.24,middle=(upper+lower)/2,back=z-.0065
  const bar=(x,y,u,v)=>{
    const long=Math.hypot(u-x,v-y)
    parts.push(new T.BoxGeometry(long,.028,.004).rotateZ(Math.atan2(v-y,u-x)).translate((x+u)/2,(y+v)/2,back))
  }
  bar(a,upper,b,upper);bar(a,lower,b,lower)
  bar(b-.03,upper,a+.03,middle);bar(a+.03,middle,b-.03,lower)
  // Three hinges with an adjusting bolt on the side of the bins.
  const face=z-.034
  for(const y of [lower+.02,middle,upper-.06]){
    parts.push(new T.BoxGeometry(.045,.075,.004).translate(low.min[0]+.022,y,low.min[2]-.002))
    parts.push(new T.CylinderGeometry(.0065,.0065,.085,10).rotateZ(Math.PI/2).translate(low.max[0]+.018,y,face-.012))
    parts.push(new T.CylinderGeometry(.011,.011,.040,12).translate(low.max[0]-.006,y,face-.012))
    parts.push(new T.CylinderGeometry(.012,.012,.009,6).rotateZ(Math.PI/2).translate(low.max[0]+.045,y,face-.012))
  }
  // A long plate with the lever and the cylinder below it.
  const x=high.min[0]-.075,y=1.09
  nickel.push(new T.BoxGeometry(.036,.225,.004).translate(x,y-.045,face))
  nickel.push(new T.CylinderGeometry(.0085,.0085,.045,12).rotateX(Math.PI/2).translate(x,y,face-.022))
  nickel.push(new T.CapsuleGeometry(.0085,.115,5,12).rotateZ(Math.PI/2).translate(x-.056,y,face-.045))
  dark.push(new T.CylinderGeometry(.008,.008,.003,16).rotateX(Math.PI/2).translate(x,y-.075,face-.003))
  const metal=new T.MeshStandardMaterial({color:0xb5ae93,roughness:.42,metalness:.4})
  for(const [list,material] of [[parts,steel],[nickel,metal],[dark,new T.MeshStandardMaterial({color:0x24221e,roughness:.6})]]){
    const o=new T.Mesh(mergeGeometries(list.map(g=>g.toNonIndexed())),material)
    o.name='Achter_Poortbeslag'
    o.castShadow=o.receiveShadow=true
    root.add(o)
  }
}

// Two screws per board on each rail, and the plates that hold the panels to the posts.
export function fenceDetail(root,baseHeight,height,{posts,steel}){
  const panels=[],obj=new T.Object3D(),group=new T.Group()
  root.traverse(o=>{
    if(!o.isMesh||!/^(Buren|Achter)_Hout/.test(o.name))return
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
    panels.push(...boards(o,o.name.startsWith('Buren')))
  })
  const heads=[],plates=[],low=height(.329),high=height(baseHeight-.171)
  for(const {a,w,face,side} of panels)for(const y of [low,high])for(const s of [-1,1])heads.push([a+w*(.5+.24*s),y-.017*s,face-.0008,side])
  // Bottom boards and posts keep the panel in place, a small steel plate on each side locks it.
  for(const [name,list] of Object.entries(posts)){
    const side=name==='Buren',k=side?2:0
    for(const post of list)for(const s of [-1,1]){
      const edge=s<0?post.min[k]:post.max[k]
      const board=panels.find(o=>o.side===side&&Math.abs((s<0?o.a+o.w:o.a)-edge)<.03)
      if(!board)continue
      for(const y of [low+.045,high+.03]){
        plates.push([edge+s*.017,y,board.face-.0012,side,s])
        for(const t of [-1,1])heads.push([edge+s*(.018+.004*t),y+.0075*t,board.face-.0030,side])
      }
    }
  }
  const turned=(u,y,v,side)=>{
    obj.position.set(side?v:u,y,side?u:v)
    obj.rotation.set(0,side?-Math.PI/2:Math.PI,0)
  }
  const screws=new T.InstancedMesh(new T.PlaneGeometry(.0105,.0105),
    new T.MeshStandardMaterial({map:screwMap(),transparent:true,depthWrite:false,roughness:.48}),heads.length)
  screws.name='Schuttingbeslag'
  screws.renderOrder=1
  heads.forEach(([u,y,v,side],i)=>{
    turned(u,y,v,side)
    obj.rotateZ(i*2.39)
    obj.updateMatrix()
    screws.setMatrixAt(i,obj.matrix)
  })
  // The end away from the post is rounded.
  const shape=new T.Shape().moveTo(-.017,-.015).lineTo(.009,-.015).quadraticCurveTo(.0185,0,.009,.015).lineTo(-.017,.015)
  const steelPlates=new T.InstancedMesh(new T.ExtrudeGeometry(shape,{depth:.0012,bevelEnabled:false,curveSegments:5}),steel.clone(),plates.length)
  plates.forEach(([u,y,v,side,s],i)=>{
    turned(u,y,v,side)
    if((side?s:-s)<0)obj.rotateZ(Math.PI)
    obj.updateMatrix()
    steelPlates.setMatrixAt(i,obj.matrix)
  })
  for(const o of [screws,steelPlates]){
    o.receiveShadow=true
    group.add(o)
  }
  return group
}
