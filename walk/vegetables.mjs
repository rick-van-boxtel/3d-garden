import * as T from 'three'
import {RoundedBoxGeometry} from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {bed,compost,head,rack,season,styles,vegetablePlot} from '../vegetable-plan.mjs'
import {V,board,kit,seeded} from './cloth.mjs'
import {look as leafLook,pictures,planting} from './crops.mjs'
import {leafMaps} from './leaf-maps.mjs'
import {broad,foliage,plainer,repeated} from './plants.mjs'

// The vegetable garden in the walk: beds, climbing racks, compost and wheelie bins, and
// crops that follow the calendar. Sizes come from vegetable-plan.mjs. How the timber is
// put together is an illustration, not a building plan.

// Rounded boxes and round pots: rings of [height, width, depth, shift to the back].
function loft(rings,{square=.42,n=40,closed=true}={}){
  const position=[],index=[],bent=v=>Math.sign(v)*Math.abs(v)**square
  for(const [y,w,d,dz=0] of rings)for(let i=0;i<n;i++){
    const a=2*Math.PI*i/n
    position.push(bent(Math.cos(a))*w/2,y,bent(Math.sin(a))*d/2+dz)
  }
  for(let k=0;k<rings.length-1;k++)for(let i=0;i<n;i++){
    const j=(i+1)%n,p=k*n
    index.push(p+i,p+n+i,p+j,p+j,p+n+i,p+n+j)
  }
  if(closed){
    const [y,,,dz=0]=rings.at(-1),p=(rings.length-1)*n
    position.push(0,y,dz)
    for(let i=0;i<n;i++)index.push(p+i,rings.length*n,p+(i+1)%n)
  }
  const g=new T.BufferGeometry().setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(position.length/3*2),2))
  g.computeVertexNormals()
  return g
}
// Uneven ground: a grid whose height comes from `height`, up to its edge.
function mound(x0,x1,z0,z1,height,step=.04){
  const nx=Math.ceil((x1-x0)/step),nz=Math.ceil((z1-z0)/step),position=[],uv=[],index=[]
  for(let j=0;j<=nz;j++)for(let i=0;i<=nx;i++){
    const x=x0+(x1-x0)*i/nx,z=z0+(z1-z0)*j/nz
    position.push(x,height(x,z),z)
    uv.push(x/1.15,z/1.15)
    if(i<nx&&j<nz){
      const p=j*(nx+1)+i
      index.push(p,p+nx+1,p+1,p+1,p+nx+1,p+nx+2)
    }
  }
  const g=new T.BufferGeometry().setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.computeVertexNormals()
  return g
}
const bumps=(x,z)=>.5*Math.sin(x*37+z*11)*Math.sin(z*41-x*7)+.3*Math.sin(x*83+1)*Math.sin(z*71)+.2*Math.sin(x*151+z*97)

// A block with slightly rounded edges and its picture in metres, so render has no seams.
function block(x,x1,y,y1,z,z1,r){
  const g=new RoundedBoxGeometry(x1-x,y1-y,z1-z,2,r),p=g.attributes.position,n=g.attributes.normal,uv=g.attributes.uv
  g.translate((x+x1)/2,(y+y1)/2,(z+z1)/2)
  for(let i=0;i<p.count;i++){
    const a=Math.abs(n.getX(i)),b=Math.abs(n.getY(i)),c=Math.abs(n.getZ(i)),[u,v]=a>b&&a>c?[p.getZ(i),p.getY(i)]:b>c?[p.getX(i),p.getZ(i)]:[p.getX(i),p.getY(i)]
    uv.setXY(i,u/1.15,v/1.15)
  }
  return g
}
// What lies on the paths, seen from above: chips of bark or broken stone. One picture for
// the colour and one for the relief, which repeat every 80 cm.
function loose(kind){
  const n=1024,pictures=[0,1].map(()=>{
    const canvas=document.createElement('canvas')
    canvas.width=canvas.height=n
    return canvas.getContext('2d',{willReadFrequently:true})
  }),[colour,height]=pictures,random=seeded(kind==='schors'?71:72),bark=kind==='schors'
  colour.fillStyle=bark?'#2c1d13':'#8d8371'
  height.fillStyle='#000'
  for(const c of pictures)c.fillRect(0,0,n,n)
  const tones=bark?['#5a3b26','#6d4a30','#7d583b','#4a3020','#8c6a49','#5f4531']:['#d9cdb4','#cbbd9f','#e6dcc6','#bfb399','#d2c3a8','#efe7d6','#b3a88f']
  const total=bark?5200:15000
  for(let i=0;i<total;i++){
    const long=bark?random(16,58):random(7,15),wide=bark?random(6,17):long*random(.62,.95),x=random(0,n),y=random(0,n),a=random(0,6.3),level=Math.round(40+205*i/total)
    const corners=bark?7:6,shape=Array.from({length:corners},(_,k)=>[Math.cos(k*2*Math.PI/corners)*long/2*random(.8,1.1),Math.sin(k*2*Math.PI/corners)*wide/2*random(.75,1.1)])
    const tone=tones[Math.floor(random(0,tones.length-.001))],slope=random(-26,26)
    for(const dx of [-n,0,n])for(const dy of [-n,0,n]){
      if(x+dx<-40||x+dx>n+40||y+dy<-40||y+dy>n+40)continue
      for(const c of pictures){
        c.setTransform(Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),x+dx,y+dy)
        c.beginPath()
        for(const [u,v] of shape)c.lineTo(u,v)
        c.closePath()
      }
      colour.fillStyle=tone
      colour.fill()
      colour.lineWidth=1.2
      colour.strokeStyle=bark?'#1c110a80':'#6b604c66'
      colour.stroke()
      const g=height.createLinearGradient(-long/2,0,long/2,0)
      for(const [t,l] of [[0,level-slope],[1,level+slope]]){
        const q=Math.max(0,Math.min(255,Math.round(l)))
        g.addColorStop(t,`rgb(${q},${q},${q})`)
      }
      height.fillStyle=g
      height.fill()
    }
  }
  const h=height.getImageData(0,0,n,n).data,normal=new Uint8Array(n*n*4),at=(x,y)=>h[4*(((y+n)%n)*n+(x+n)%n)]
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const dx=(at(x-1,y)-at(x+1,y))/70,dy=(at(x,y-1)-at(x,y+1))/70,l=127.5/Math.hypot(dx,dy,1),o=4*(y*n+x)
    normal[o]=127.5+dx*l;normal[o+1]=127.5+dy*l;normal[o+2]=127.5+l;normal[o+3]=255
  }
  const texture=data=>{
    const t=new T.DataTexture(data,n,n)
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.magFilter=T.LinearFilter
    t.minFilter=T.LinearMipmapLinearFilter
    t.generateMipmaps=true
    t.anisotropy=8
    t.needsUpdate=true
    return t
  }
  const map=texture(new Uint8Array(colour.getImageData(0,0,n,n).data.buffer))
  map.colorSpace=T.SRGBColorSpace
  return {map,normalMap:texture(normal)}
}

function timberwork(plot,style,bare){
  const {add,rod,finish}=kit(),random=seeded(907)
  for(let i=0;i<4;i++)random()
  function plank(x,x1,y,y1,z,z1,paint){
    const [sides,ends]=board(x1-x,y1-y,z1-z,{ease:.0025,offset:[random(),random()]}),at=[(x+x1)/2,(y+y1)/2,(z+z1)/2]
    const tint=Math.floor(random(0,2.999))
    add(paint??'Plank'+tint,sides.translate(...at))
    add(paint??'Kops',ends.translate(...at))
  }
  const post=(x,z,w,y,y1)=>plank(x-w/2,x+w/2,y,y1,z-w/2,z+w/2)
  const screw=(x,y,z,nx,nz)=>add('Schroef',new T.CircleGeometry(.0042,8)
    .applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,0,1),V(nx,0,nz))).translate(x+nx*.0008,y,z+nz*.0008))
  const low=.01,paint=style.bed==='Plank'?undefined:style.bed
  for(const o of plot.beds){
    const thick=o.wall
    if(style.bed==='Stuc'){
      // Rendered masonry with a stone cap that sheds the rain.
      const top=bed.height+.05,cap=.035,out=.012
      const wall=(x,x1,z,z1)=>add('Stuc',block(x,x1,low,top,z,z1,.002))
      const slab=(x,x1,z,z1)=>add('Deksteen',block(x,x1,top,top+cap,z,z1,.006))
      for(const [x,s] of [[o.x0,1],[o.x1,-1]]){
        const a=Math.min(x,x+s*thick),b=Math.max(x,x+s*thick),half=(o.z0+o.z1)/2
        wall(a,b,o.z0,o.z1)
        for(const [z,z1] of [[o.z0-out,half-.002],[half+.002,o.z1+out]])slab(a-out,b+out,z,z1)
      }
      for(const [z,s] of [[o.z0,1],[o.z1,-1]]){
        const a=Math.min(z,z+s*thick),b=Math.max(z,z+s*thick),half=(o.x0+o.x1)/2
        wall(o.x0+thick,o.x1-thick,a,b)
        for(const [x,x1] of [[o.x0+thick+out+.004,half-.002],[half+.002,o.x1-thick-out-.004]])slab(x,x1,a-out,b+out)
      }
    }else{
      const h=(bed.height-low)/2
      for(let k=0;k<2;k++){
        const y=low+k*h,y1=y+h-.002
        for(const [x,s] of [[o.x0,1],[o.x1,-1]]){
          plank(Math.min(x,x+s*thick),Math.max(x,x+s*thick),y,y1,o.z0,o.z1,paint)
          for(const z of [o.z0+.045,o.z1-.045])for(const f of [.25,.75])screw(x,y+h*f,z,-s,0)
        }
        for(const [z,s] of [[o.z0,1],[o.z1,-1]])plank(o.x0+thick,o.x1-thick,y,y1,Math.min(z,z+s*thick),Math.max(z,z+s*thick),paint)
      }
      for(const x of [o.x0+thick+.022,o.x1-thick-.022])for(const z of [o.z0+thick+.022,o.z1-thick-.022])plank(x-.022,x+.022,low,bed.height-.02,z-.022,z+.022,paint)
    }
    add('Grond',mound(o.x0+thick,o.x1-thick,o.z0+thick,o.z1-thick,(x,z)=>bed.height-.030+.010*bumps(x,z)))
    // The rack stands inside the bed: across its south side, or along the side of the ivy.
    const length=o.across?o.x1-o.x0:o.z1-o.z0,at=(u,y)=>o.across?V(o.x0+u,y,o.z1-thick-.072):V(o.x0+thick+.072,y,o.z0+u),foot=thick+.032
    for(const u of [foot,length-foot])post(at(u).x,at(u).z,.045,.05,rack)
    const a=at(foot-.04),b=at(length-foot+.04),w=.0225
    plank(a.x-(o.across?0:w),b.x+(o.across?0:w),rack,rack+.035,a.z-(o.across?w:0),b.z+(o.across?w:0))
    if(o.kind==='komkommers'){
      for(let y=.38;y<rack-.05;y+=.15)rod('Draad',at(foot+.02,y),at(length-foot-.02,y),.0012,4)
      for(let u=foot+.10;u<length-foot-.03;u+=.15)rod('Draad',at(u,.34),at(u,rack),.0012,4)
    }else{
      const canes=o.kind==='bonen'?6:3
      for(let i=0;i<canes;i++){
        const u=canes===6?foot+.06+(length-2*foot-.12)*i/5:length/2+(i-1)*.39*(length-2*thick)/1.144
        rod('Bamboe',at(u,.2),at(u,rack-.002),.0058,8,.0045)
        for(let y=.42+.05*(i%3);y<rack-.1;y+=.29)rod('Bamboe',at(u,y),at(u,y+.008),.0074,8)
      }
    }
  }
  // Slatted compost bins. The front boards slide out, the bin in use is lower there.
  for(const [i,o] of plot.bins.entries()){
    const w=.045,h=.092,gap=.022,n=Math.floor(compost.height/(h+gap))
    for(const x of [o.x0+w/2,o.x1-w/2])for(const z of [o.z0+w/2,o.z1-w/2])post(x,z,w,.01,compost.height+.01)
    for(let k=0;k<n;k++){
      const y=.03+k*(h+gap)
      for(const x of [o.x0-.018,o.x1])plank(x,x+.018,y,y+h,o.z0,o.z1)
      plank(o.x0,o.x1,y,y+h,o.z0-.018,o.z0)
      if(k<(i?n-1:4)){
        plank(o.x0+.002,o.x1-.002,y,y+h,o.z1,o.z1+.018)
        for(const x of [o.x0+w/2,o.x1-w/2])for(const f of [.28,.72])screw(x,y+h*f,o.z1+.018,0,1)
      }
    }
    const top=i?.66:.42,cx=(o.x0+o.x1)/2,cz=(o.z0+o.z1)/2
    const heap=(x,z)=>top+.10*(1-((x-cx)/.36)**2)*(1-((z-cz)/.36)**2)+.022*bumps(x*.8,z*.8)
    add(i?'Rijp':'Vers',mound(o.x0+.012,o.x1-.012,o.z0+.004,o.z1-.004,heap,.03))
    // Loose leaves, straw and peelings on top.
    const mixed=i?['Oudblad','Oudblad','Stro']:['Groenblad','Oudblad','Stro','Oudblad','Groenblad','Stro','Oudblad','Schil','Stro']
    for(let k=0;k<(i?70:260);k++){
      const x=random(o.x0+.05,o.x1-.05),z=random(o.z0+.05,o.z1-.05),name=mixed[k%mixed.length]
      const [l,b]=name==='Stro'?[random(.05,.12),.004]:[random(.03,.06),random(.015,.032)]
      const g=new T.PlaneGeometry(l,b,3,1),p=g.attributes.position
      for(let j=0;j<p.count;j++)p.setXYZ(j,p.getX(j),p.getY(j)*(1-(2*p.getX(j)/l)**2*.75),.35*l*(p.getX(j)/l)**2*4*.4)
      g.computeVertexNormals()
      add(name,g.rotateX(-Math.PI/2+random(-.5,.5)).rotateY(random(0,6.3)).translate(x,heap(x,z)+.010,z))
    }
  }
  // Screen around the compost: laths with narrow gaps, for the blackberry to climb.
  const s=plot.screen,w=.055
  for(const x of [s.x0+w/2,(s.x0+s.x1)/2,s.x1-w/2])post(x,s.z,w,.01,compost.screen+.02)
  post(s.x1-w/2,s.end-w/2,w,.01,compost.screen+.02)
  for(let y=.08;y<compost.screen-.02;y+=.078){
    plank(s.x0,s.x1,y,y+.045,s.z-w/2-.016,s.z-w/2)
    plank(s.x1,s.x1+.016,y,y+.045,s.z-w/2,s.end)
    if(!bare)plank(s.x1,s.x1+.016,y,y+.045,plot.hide.z0,plot.hide.z1)
  }
  if(!bare)for(const z of [plot.hide.z0+w/2,plot.hide.z1-w/2])post(s.x1-w/2,z,w,.01,compost.screen+.02)
  // A rack of its own in front of the wall, so nothing is drilled into the brick.
  const t=plot.trellis
  for(const x of [t.x0,t.x1])post(x,t.z,.045,.01,t.height)
  for(const y of [.32,t.height-.045])plank(t.x0,t.x1,y,y+.045,t.z-.014,t.z+.014)
  for(let y=.62;y<t.height-.1;y+=.29)rod('Draad',V(t.x0,y,t.z),V(t.x1,y,t.z),.0014,4)
  for(let x=t.x0+.19;x<t.x1-.05;x+=.19)rod('Draad',V(x,.34,t.z),V(x,t.height-.04,t.z),.0014,4)
  // The paths and all the ground around the plants.
  const g=plot.ground,path=(x,z)=>.046+.005*bumps(x*.5,z*.5)
  for(const [x1,z,z1] of [[g.terrace,g.z0,g.turn],[g.x1,g.turn,g.z1]]){
    const m=mound(g.x0,x1,z,z1,path,.05),uv=m.attributes.uv,p=m.attributes.position
    for(let i=0;i<uv.count;i++)uv.setXY(i,p.getX(i)/.8,p.getZ(i)/.8)
    add('Pad',m)
  }
  // Wheelie bins with the handle against the fence. From the gate: green, paper, residual.
  for(const [i,{x,z,width:w,depth:d}] of plot.containers.entries()){
    const y=.05,body=i?'Bak':'Groenbak',lid=['Groenbak','Blauwbak','Bak'][i],put=g=>g.translate(x,y,z)
    add(body,put(loft([[.05,.72*w,.66*d,.03],[.052,.76*w,.70*d,.03],[.90,.95*w,.92*d],[.905,w,.97*d],[.955,w,.97*d],[.96,.96*w,.93*d]],{square:.30})))
    add(lid,put(loft([[.962,w*1.01,d,-.004],[.995,w*1.01,d,-.004],[1.012,w*.97,d*.95,0],[1.035,w*.80,d*.74,0],[1.04,w*.70,d*.64,0]],{square:.30})))
    // Front recess, hinge bar and wheels.
    add(body,put(new T.BoxGeometry(w*.34,.035,.03).translate(0,.93,-d*.49)))
    rod(body,V(x-w*.36,y+.985,z+d*.52),V(x+w*.36,y+.985,z+d*.52),.013,12)
    for(const s of [-1,1]){
      rod('Band',V(x+s*w*.33,y+.10,z+d*.34),V(x+s*w*.45,y+.10,z+d*.34),.10,24)
      rod('Naaf',V(x+s*w*.45,y+.10,z+d*.34),V(x+s*(w*.45+.004),y+.10,z+d*.34),.055,20)
    }
  }
  return finish()
}

// Stalks and stems: thin tubes with three sides, relative to the root of their leaf.
function tubes(items){
  const rel=[],root=[],owner=[],colour=[],index=[],c=new T.Color()
  const side=new T.Vector3(),other=new T.Vector3(),axis=new T.Vector3()
  items.forEach(({root:from,points,r,tone,thin=.7},i)=>{
    c.set('#'+tone)
    const n=points.length-1
    for(let k=0;k<=n;k++){
      axis.fromArray(points[Math.min(n,k+1)]).sub(side.fromArray(points[Math.max(0,k-1)])).normalize()
      side.set(axis.y,axis.z,axis.x).cross(axis).normalize()
      other.crossVectors(axis,side)
      const wide=r*(1-(1-thin)*k/n),first=rel.length/3
      for(let s=0;s<3;s++){
        const a=s*2*Math.PI/3,u=wide*Math.cos(a),v=wide*Math.sin(a),p=points[k]
        rel.push(p[0]+side.x*u+other.x*v,p[1]+side.y*u+other.y*v,p[2]+side.z*u+other.z*v)
        root.push(...from)
        owner.push(i)
        colour.push(c.r,c.g,c.b)
        if(k===n)continue
        const q=first+(s+1)%3
        index.push(first+s,q,first+s+3,q,q+3,first+s+3)
      }
    }
  })
  const g=new T.BufferGeometry().setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(rel.map((v,i)=>v+root[i]),3))
  g.setAttribute('color',new T.Float32BufferAttribute(colour,3))
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return {g,rel,root,owner}
}

const petal=()=>{
  // Five round petals in a shallow cup, around a small heart.
  const position=[0,.0,0],index=[]
  for(let i=0;i<20;i++){
    const a=i*Math.PI/10,r=i%4===0?.35:i%2?.85:1
    position.push(r*Math.cos(a),.28*r,r*Math.sin(a))
    index.push(0,1+(i+1)%20,1+i)
  }
  const g=new T.BufferGeometry().setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.computeVertexNormals()
  return g
}
const lathe=(points,n=10)=>new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),n)
const smoothPod=(r,half)=>new T.CapsuleGeometry(r,2*(half-r),3,9)
// A blackberry: a handful of small globes around a core.
function drupes(){
  const parts=[]
  for(let i=0;i<20;i++){
    const y=1-(i+.5)/10,r=Math.sqrt(1-y*y),a=i*2.4
    parts.push(new T.SphereGeometry(.34,5,4).translate(.70*r*Math.cos(a),.95*y,.70*r*Math.sin(a)))
  }
  return mergeGeometries(parts)
}
// Shape and the colours from unripe to ripe.
const produce={
  tomaten:{shape:()=>new T.SphereGeometry(1,14,10).scale(1,.88,1),from:'86a544',half:'d4852a',to:'c0200e',rough:.28},
  komkommers:{shape:()=>smoothPod(.019,.085),from:'4d7a30',to:'2f5a24',rough:.45},
  bonen:{shape:()=>smoothPod(.0042,.065),from:'6f9a3c',to:'5f8a34',rough:.6},
  aardbeien:{shape:()=>lathe([[0,-.017],[.006,-.013],[.012,-.002],[.0125,.006],[.007,.012],[0,.013]]),from:'c9cf8a',to:'c4161c',rough:.4},
  kiwibes:{shape:()=>new T.SphereGeometry(.0125,10,8).scale(1,1.35,1),from:'6f9a45',to:'7f9a3c',rough:.4},
  braam:{shape:drupes,far:()=>new T.IcosahedronGeometry(1,1),from:'a8323a',to:'1d1022',rough:.35}
}
const blooms={aardbeien:'fbfaf2',kiwibes:'fbf8ec',braam:'f6ecf0'}

// Everything of one look. Materials and pictures of leaves are shared with the others.
function build(L,look,bare,{materials,paths,paint},put){
  const style=styles[look],plot=vegetablePlot(L,look),solids=[],own=[]
  const add=o=>{own.push(o);put(o)}
  for(const {material,geometry} of timberwork(plot,style,bare)){
    const mesh=new T.Mesh(geometry,material==='Pad'?paths(style.path):materials[material])
    // Marked like the shelter, so the soft light of the full design counts it.
    mesh.userData={design:'shelter',furniture:true}
    mesh.receiveShadow=true
    mesh.castShadow=!/^(Schroef|Draad|Kops|Groenblad|Oudblad|Stro|Schil)$/.test(material)
    solids.push(mesh)
    add(mesh)
  }

  const plants=planting(plot),random=seeded(64),parts=[],spot=new T.Vector3()
  for(const [crop,{leaves,fruit,flowers,stems}] of Object.entries(plants)){
    if(!leaves.length)continue
    const {picture,variant,tone}=leafLook(crop),shape=pictures[picture]
    paint[picture]??=foliage({maps:leafMaps(shape),roughness:.6,name:'Gewas',calm:.6,glow:.8})
    const flat={krop:.5,breed:.2}[picture]??.14
    const wave=crop==='sla'?(u,v)=>.10*Math.sin(u*9+1)*Math.abs(v)+.06*Math.sin(v*11+u*3)*u:()=>0
    const form=broad({...shape,hull:shape.hulls[variant]},crop==='komkommers'?.7:1,
      (u,v)=>flat*(crop==='sla'||crop==='biet'?1:-1)*Math.sqrt(v*v+.01)+wave(u,v),crop==='sla'?[.35,.62,.84,1]:[.5,1])
    const shades=leaves.map(o=>{
      const c=new T.Color('#'+(o.tone??tone)).multiplyScalar(1.45+.5*o.chance)
      // Which half of the picture a leaf uses follows from its seed. See plants.mjs.
      let seed=random()
      while((seed*3.71%1>=.5)!==!!variant||Math.abs(seed*3.71%1-.5)<.01)seed=random()
      return {seed,tone:c.toArray()}
    })
    const full=leaves.map((o,i)=>({...o,...shades[i],at:o.at.map((v,k)=>v+o.root[k])}))
    const bounds=new T.Box3()
    for(const {at} of full)bounds.expandByPoint(spot.fromArray(at))
    const sphere=bounds.getBoundingSphere(new T.Sphere())
    sphere.radius+=.25
    const g=repeated(form,full,sphere),low=plainer(g,form.userData.far),{m,cast}=paint[picture]
    const mesh=new T.Mesh(g,m)
    mesh.castShadow=mesh.receiveShadow=true
    cast(mesh)
    mesh.userData.shadow=low
    add(mesh)
    const depth=full.map((_,i)=>g.attributes.leafAlong.getW(i))
    const stalks=leaves.flatMap((o,i)=>{
      if(!o.stalk)return []
      const [[x,y,z],r,hue='6d8a45']=o.stalk,low=o.onset===null&&crop!=='braam'&&crop!=='kiwibes'
      return [{root:o.root,leaf:i,r,tone:hue,points:[[0,0,0],low?[x*.45,y*.72,z*.45]:[x*.5,y*.5+.012,z*.5],[x+o.along[0]*.3,y+o.along[1]*.3,z+o.along[2]*.3]]}]
    })
    const lines=[['stalks',stalks],['stems',stems.map(o=>({...o,root:[0,0,0]}))]].filter(([,o])=>o.length).map(([kind,items])=>{
      const made=tubes(items),line=new T.Mesh(made.g,new T.MeshStandardMaterial({vertexColors:true,roughness:.8}))
      line.receiveShadow=true
      add(line)
      return {kind,items,line,...made}
    })
    const hung=[[fruit,produce[crop]],[flowers,blooms[crop]&&{shape:petal,from:blooms[crop],to:blooms[crop],rough:.7,flower:true}]]
      .filter(([list])=>list.length).map(([list,kind])=>{
        const o=new T.InstancedMesh(kind.shape(),new T.MeshStandardMaterial({roughness:kind.rough,side:kind.flower?T.DoubleSide:T.FrontSide}),list.length)
        o.receiveShadow=true
        o.frustumCulled=false
        o.setColorAt(0,new T.Color())
        add(o)
        return {list,kind,o,shapes:[o.geometry,kind.far?.()??o.geometry],colours:[kind.from,kind.half??kind.to,kind.to].map(hex=>new T.Color('#'+hex))}
      })
    parts.push({crop,leaves,shades,depth,mesh,g,low,form,lines,hung,sphere})
  }

  const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),turn=new T.Quaternion(),spin=new T.Quaternion(),up=new T.Vector3(0,1,0),front=new T.Vector3(1,0,0),scale=new T.Vector3(),matrix=new T.Matrix4(),hue=new T.Color()
  const autumn=[new T.Color('#c99a26'),new T.Color('#8a4a24')]
  let shown=''
  function grow(date){
    if(shown===date)return
    shown=date
    for(const {crop,leaves,shades,depth,g,low,lines,hung} of parts){
      const now=season(crop,date),sizes=new Float32Array(leaves.length),{leafAt,leafAlong,leafAcross,leafTone}=g.attributes
      // A climber grows upwards, a low plant as a whole while leaves are added.
      const size=(plant,onset)=>{
        const s=crop==='sla'?Math.min(now.size,head(plant,date)):now.size
        return onset===null||onset===undefined?s:clamp((s*1.08-onset)*9)*(s>0)
      }
      let n=0
      leaves.forEach((o,i)=>{
        let s=size(o.plant,o.onset)
        if(o.onset===null){
          // A blackberry keeps the size of its leaves and drops them, the others shrink.
          if(crop==='braam'||crop==='kiwibes')s=clamp((now.size-o.order)*6)
          else s*=clamp((s*1.5-o.order*.9)*5)
        }
        sizes[i]=s
        if(s<.02)return
        const {root:r,at,along,across}=o,{seed,tone}=shades[i],gold=clamp(now.gold*1.6-o.chance*.8)
        leafAt.setXYZW(n,r[0]+at[0]*s,r[1]+at[1]*s,r[2]+at[2]*s,seed)
        leafAlong.setXYZW(n,along[0]*s,along[1]*s,along[2]*s,depth[i])
        leafAcross.setXYZW(n,across[0]*s,across[1]*s,across[2]*s,o.bend)
        hue.fromArray(tone).lerp(autumn[+(crop==='braam')],gold)
        leafTone.setXYZW(n,hue.r,hue.g,hue.b,0)
        n++
      })
      for(const a of [leafAt,leafAlong,leafAcross,leafTone])a.needsUpdate=true
      g.instanceCount=low.instanceCount=n
      for(const {kind,items,line,rel,root:from,owner} of lines){
        const {position}=line.geometry.attributes
        for(let i=0;i<owner.length;i++){
          const item=items[owner[i]]
          let s,y=rel[3*i+1]
          if(kind==='stalks')s=sizes[item.leaf]
          else{
            s=item.fruiting?+(now.fruit>.05&&now.size>item.fruiting):+(now.size>0||!!item.woody)
            if(!item.woody&&!item.fruiting)y=Math.min(y,bed.height+now.size*(rack-bed.height))
          }
          if(s)position.setXYZ(i,from[3*i]+rel[3*i]*s,from[3*i+1]+y*s,from[3*i+2]+rel[3*i+2]*s)
          else position.setXYZ(i,0,-.2,0)
        }
        position.needsUpdate=true
      }
      for(const {list,kind,o,colours} of hung){
        const there=kind.flower?now.flower:now.fruit
        let k=0
        for(const f of list){
          const s=clamp(there*1.6-f.order*.6)*(size(f.plant??0,f.onset)>.5||f.onset===undefined?1:0)
          if(s<.05)continue
          const grown=f.onset===undefined?now.size:1
          spot.set(f.root[0]+f.at[0]*grown,f.root[1]+f.at[1]*grown,f.root[2]+f.at[2]*grown)
          if(f.tip)turn.setFromAxisAngle(front,f.tip).multiply(spin.setFromAxisAngle(up,f.turn))
          else turn.setFromAxisAngle(up,f.turn)
          matrix.compose(spot,turn,scale.setScalar(f.size*s))
          o.setMatrixAt(k,matrix)
          // Tomatoes turn orange before they are red. Beans and cucumbers simply stay green.
          const ripe=clamp(now.ripe*1.7-f.order*.7)
          o.setColorAt(k++,kind.half?hue.copy(colours[+(ripe>.5)]).lerp(colours[1+(ripe>.5)],ripe*2%1||+(ripe===1)):hue.copy(colours[0]).lerp(colours[2],ripe))
        }
        o.count=k
        o.instanceMatrix.needsUpdate=o.instanceColor.needsUpdate=true
      }
    }
    for(const {uniforms} of Object.values(paint))uniforms.unfold.value.set(1,0,1e6)
  }
  let distance=[],visible=false
  return {solids,
    show(date,on){
      if(on)grow(date)
      visible=on
      for(const o of own)o.visible=on
      distance=[]
    },
    near(eye){
      if(!visible)return
      parts.forEach(({g,form,lines,hung,sphere},i)=>{
        const far=sphere.distanceToPoint(eye),level=far>2.4?2:far>1.1?1:0
        if(distance[i]===level)return
        distance[i]=level
        g.setIndex(level>1?form.userData.far:form.index)
        for(const {o,shapes} of hung)o.geometry=shapes[+(level>0)]
        for(const {kind,line} of lines)line.visible=kind==='stems'||level<2
      })
    }}
}

// `use` changes the look. Each one is made when it is first asked for and then kept.
export function vegetables(L,root,textures,cloth,look='stuc-schors',bare=false){
  const plot=vegetablePlot(L),group=new T.Group()
  if(!plot.valid)return {plot,group,use(){return []},show(){},near(){}}
  const {douglas,nerf,mat,korrel}=textures
  let earth=null
  root.traverse(o=>{if(o.isMesh&&o.material.name==='Aarde')earth=o.material})
  const plain=(color,roughness,more)=>new T.MeshStandardMaterial({color,roughness,...more}),two={side:T.DoubleSide}
  const ground=tint=>{
    const m=earth.clone()
    m.name='Moestuingrond'
    m.color.multiply(new T.Color(...tint))
    m.normalMap=korrel
    m.normalScale.set(1.1,1.1)
    return m
  }
  const wood=[[.80,.72,.62],[.92,.84,.73],[1.02,.94,.83]].map(rgb=>{
    const m=plain(0xffffff,.92,{map:douglas,normalMap:nerf,roughnessMap:mat})
    m.color.setRGB(...rgb)
    m.normalScale.set(.6,-.6)
    return m
  })
  const materials={Stuc:plain(0xebe5d8,.95,{normalMap:korrel,normalScale:new T.Vector2(.5,-.5)}),Deksteen:plain(0xcfc0a4,.8,{normalMap:korrel,roughnessMap:mat,normalScale:new T.Vector2(.25,-.25)}),Plank0:wood[0],Plank1:wood[1],Plank2:wood[2],Kops:plain(0xcdb79a,.9,{map:cloth.kops}),Schroef:plain(0xaeb2b0,.4,{metalness:.7}),
    Grond:ground([.50,.46,.43]),Vers:ground([.72,.62,.44]),Rijp:ground([.36,.32,.29]),Bamboe:plain(0xb9a064,.6),Draad:plain(0x3c4a3f,.6),
    Groenblad:plain(0x5f7f33,.8,two),Oudblad:plain(0x6d4a28,.95,two),Stro:plain(0xb79d5e,.9,two),Schil:plain(0xa8642c,.7,two),
    Groenbak:plain(0x234a2c,.55),Bak:plain(0x26292b,.55),Blauwbak:plain(0x1f4d86,.55),Band:plain(0x17191a,.9),Naaf:plain(0x3a3d3f,.6)}
  const ways={},shared={materials,paint:{},
    paths:kind=>ways[kind]??=plain(0xffffff,.95,{...loose(kind),normalScale:new T.Vector2(.9,.9)})}
  const made={},eye=new T.Vector3()
  let current
  function use(next){
    current?.show(null,false)
    current=made[next]??=build(L,next,bare,shared,o=>group.add(o))
    return current.solids
  }
  use(look)
  return {plot,group,use,
    show(date,visible){current.show(date,visible)},
    near(x,y,z){current.near(eye.set(x,y,z))}}
}
