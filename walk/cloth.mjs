import * as T from 'three'
import {mergeGeometries,mergeVertices} from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import {versioned} from './files.mjs'

// Shapes shared by the furniture of the walk, in metres with Y up.
export const V=(...xyz)=>new T.Vector3(...xyz)
// One tile of the woven and the boucle map, and of the grain on table tops.
export const weave=.205,loops=.30

// Collects geometry per finish. Vertices stay shared, which halves the memory.
// A `rough` kit builds the same shapes with few triangles, for the shadow map.
export function kit(rough=false){
  const groups=new Map()
  function add(name,...pieces){
    if(!groups.has(name))groups.set(name,[])
    for(const g of pieces)groups.get(name).push(g.index?g:mergeVertices(g))
  }
  function rod(name,a,b,r,n=12,r2=r){
    if(rough)n=Math.min(n,6)
    const axis=b.clone().sub(a),length=axis.length()
    const g=new T.CylinderGeometry(r2,r,length,n)
      .applyQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),axis.divideScalar(length)))
      .translate(...a.clone().lerp(b,.5).toArray())
    add(name,g)
  }
  function tube(name,points,r,{closed=false,steps=points.length*2,sides=8}={}){
    if(rough){steps=Math.ceil(steps/3);sides=4}
    const curve=new T.CatmullRomCurve3(points,closed,'centripetal')
    const g=new T.TubeGeometry(curve,steps,r,sides,closed),{uv}=g.attributes,length=curve.getLength()
    // Along the tube in metres, around it once.
    for(let i=0;i<uv.count;i++)uv.setX(i,uv.getX(i)*length)
    add(name,g)
  }
  function finish(){
    return Array.from(groups,([material,parts])=>{
      const geometry=mergeGeometries(parts)
      parts.forEach(g=>g.dispose())
      return {material,geometry}
    })
  }
  return {add,rod,tube,finish}
}

// A repeatable sequence of values from 0 to 1.
export function seeded(seed){
  return (a=0,b=1)=>{
    seed=(Math.imul(seed,1664525)+1013904223)>>>0
    return a+(b-a)*seed/4294967296
  }
}

// Smooth normals for a deformed surface. Vertices that started at the same place
// share one normal, so the seams between the faces of a box do not show.
function smooth(g,keys){
  const p=g.attributes.position,sum=new Map(),a=V(),b=V(),c=V()
  for(let i=0;i<g.index.count;i+=3){
    const at=[0,1,2].map(k=>g.index.getX(i+k))
    a.fromBufferAttribute(p,at[0]);b.fromBufferAttribute(p,at[1]);c.fromBufferAttribute(p,at[2])
    b.sub(a).cross(c.sub(a))
    for(const k of at){
      if(!sum.has(keys[k]))sum.set(keys[k],V())
      sum.get(keys[k]).add(b)
    }
  }
  for(const n of sum.values())n.normalize()
  keys.forEach((key,i)=>{const n=sum.get(key);if(n)g.attributes.normal.setXYZ(i,n.x,n.y,n.z)})
  return g
}

// An upholstered block with a filling: a crowned top, sides that belly out, small
// gathers where the cover is pulled into the seam and a few creases from use.
// `ring(height)` returns a line around the block for a piping or a seam.
export function pad(w,h,d,options={}){
  const {crown=.014,belly=.007,dent=0,gather=.0016,creases=0,crease=.0035,seed=1,cell=.022,open=false,tile=weave,warp}=options
  const r=Math.min(options.r??.045,h/2-.002,w/2-.002,d/2-.002),random=seeded(seed*7919)
  const inner=V(w/2-r,h/2-r,d/2-r),outer=inner.clone().negate()
  const shift=[random(0,6.28),random(0,6.28),random(0,6.28),random(0,6.28)]
  // Each crease runs from near an edge towards the middle.
  const folds=Array.from({length:creases},()=>{
    const a=random(0,6.283),from=[.43*w*Math.cos(a),.43*d*Math.sin(a)],turn=a+random(-.7,.7),l=random(.25,.45)
    return [from,[from[0]-l*w*Math.cos(turn),from[1]-l*d*Math.sin(turn)],random(.010,.017),random(.5,1)]
  })
  const pull=(s,k)=>Math.sin(s*92+shift[k]+1.9*Math.sin(s*21+shift[(k+1)%4]))*(.55+.45*Math.sin(s*33+shift[(k+2)%4]))
  function shape(p){
    const core=p.clone().clamp(outer,inner),n=p.clone().sub(core).normalize(),q=core.addScaledVector(n,r)
    const X=2*q.x/w,Y=2*q.y/h,Z=2*q.z/d
    const a=Math.max(0,1-X*X),b=Math.max(0,1-Y*Y),c=Math.max(0,1-Z*Z)
    // Gathers fade out within a hand's width of the seam.
    const near=v=>Math.exp(-Math.max(0,v)/.038)
    const ex=near(w/2-Math.abs(q.x)),ey=near(h/2-Math.abs(q.y)),ez=near(d/2-Math.abs(q.z))
    let push=gather*(Math.abs(n.y)*(pull(q.z,0)*ex+pull(q.x,1)*ez)+ey*(Math.abs(n.x)*pull(q.z,2)+Math.abs(n.z)*pull(q.x,3)))
    const up=Math.max(0,n.y)
    if(up>0){
      push+=up*(.0022*Math.sin(q.x*13+shift[0])*Math.sin(q.z*11+shift[1])*a*c)
      push-=up*dent*Math.exp(-3.2*(X*X+(Z-.12)**2))*a*c
      for(const [[x,z],[u,v],width,depth] of folds){
        const lx=u-x,lz=v-z,t=Math.min(1,Math.max(0,((q.x-x)*lx+(q.z-z)*lz)/(lx*lx+lz*lz)))
        const far=Math.hypot(q.x-x-t*lx,q.z-z-t*lz)/width
        push+=up*crease*depth*Math.sin(Math.PI*Math.min(1,t*1.15+.08))*(-Math.exp(-far*far)+.55*Math.exp(-((far-1.7)**2)))
      }
    }
    q.addScaledVector(n,push)
    q.y+=crown*a*c*(n.y>0?n.y:.35*n.y)
    q.x+=belly*b*c*n.x
    q.z+=belly*b*a*n.z
    warp?.(q)
    return {point:q,normal:n}
  }
  const count=v=>Math.max(6,Math.min(48,Math.round(v/cell)+4)),[nx,ny,nz]=[count(w),Math.max(cell>.05?4:6,Math.min(12,Math.round(h/cell)+2)),count(d)]
  const g=new T.BoxGeometry(w,h,d,nx,ny,nz),{position:p,normal:n,uv}=g.attributes
  // Two rows of vertices cover the rounded edge, the rest is spread over the face.
  const place=(v,size,steps)=>{
    const i=Math.round((v/size+.5)*steps),k=Math.min(i,steps-i),edge=k<=2?k*r/2:r+(size/2-r)*(k-2)/(steps/2-2)
    return i<=steps/2?edge-size/2:size/2-edge
  }
  const keys=[],offset=[random(),random()]
  for(let i=0;i<p.count;i++){
    const at=V(place(p.getX(i),w,nx),place(p.getY(i),h,ny),place(p.getZ(i),d,nz))
    const [ax,ay]=[Math.abs(n.getX(i)),Math.abs(n.getY(i))]
    uv.setXY(i,offset[0]+(ax>.5?at.z:at.x)/tile,offset[1]+(ay>.5?at.z:at.y)/tile)
    keys.push([at.x,at.y,at.z].map(c=>Math.round(c*1e5)).join())
    p.setXYZ(i,...shape(at).point.toArray())
  }
  smooth(g,keys)
  // Nobody sees the flat underside of a cushion that lies on something.
  if(open){
    const side=g.groups[3],index=Array.from(g.index.array)
    const rest=index.slice(side.start,side.start+side.count),kept=[]
    for(let i=0;i<rest.length;i+=3){
      const flat=rest.slice(i,i+3).every(k=>{const [x,,z]=keys[k].split(',');return Math.abs(x/1e5)<=w/2-r+1e-4&&Math.abs(z/1e5)<=d/2-r+1e-4})
      if(!flat)kept.push(rest[i],rest[i+1],rest[i+2])
    }
    index.splice(side.start,side.count,...kept)
    g.clearGroups()
    g.setIndex(index)
  }
  // Line around the block, at a height measured from its middle.
  function ring(y,out=0){
    const points=[],lean=Math.min(1,Math.max(0,(Math.abs(y)-h/2+r)/r)),wide=r*Math.sqrt(1-lean*lean)
    const edge=(x,z,nx,nz)=>{
      const {point,normal}=shape(V(x+nx*wide,y,z+nz*wide))
      points.push(point.addScaledVector(normal,out))
    }
    for(let i=0;i<4;i++){
      const [sx,sz]=[[1,1],[-1,1],[-1,-1],[1,-1]][i]
      for(let j=0;j<=3;j++){
        const a=(i+j/3)*Math.PI/2
        edge(sx*(w/2-r),sz*(d/2-r),Math.cos(a),Math.sin(a))
      }
      const along=i%2?d-2*r:w-2*r,steps=Math.max(1,Math.round(along/.035))
      for(let k=1;k<steps;k++){
        const t=1-2*k/steps
        if(i%2)edge(sx*(w/2-r),sz*(d/2-r)*t,sx,0)
        else edge(sx*(w/2-r)*t,sz*(d/2-r),0,sz)
      }
    }
    return points
  }
  return {geometry:g,ring}
}

// Turn the back half of a cushion into half an ellipse, for a seat inside a round
// back. `side` is the direction of the back: 1 for +z, -1 for -z.
export const rounded=(w,d,side=1)=>q=>{
  const X=2*q.x/w,Z=2*q.z/d
  if(Z*side<=0)return
  q.x*=Math.sqrt(1-Math.min(1,Z*Z)/2)
  q.z*=Math.sqrt(1-Math.min(1,X*X)/2)
}
// Let one end of a back cushion follow the cushion around the corner, which leans
// back by `lean`. `end` is the side of the corner along x.
export const mitred=(w,lean,end)=>q=>{
  q.x+=end*q.z*Math.tan(lean)*Math.min(1,Math.max(0,.5+end*q.x/w))
}
// Turned around x, then y, then z, and moved into place.
export const placed=(x,y,z,[ax,ay,az]=[0,0,0])=>new T.Matrix4().makeRotationZ(az)
  .multiply(new T.Matrix4().makeRotationY(ay)).multiply(new T.Matrix4().makeRotationX(ax)).setPosition(x,y,z)

// A loose cushion: two sides sewn together, full in the middle, with pulled-in
// edges and pointed corners. Lies flat, like `pad`.
export function pillow(w,d,t,{seed=1,steps=26,tile=weave}={}){
  const random=seeded(seed*6421),shift=[random(0,6.28),random(0,6.28)],bend=random(-.012,.012)
  const position=[],uv=[],index=[],keys=[]
  function at(i,j,side){
    // More rows near the seam, where the filling curves away.
    const X=Math.sin((i/steps-.5)*Math.PI),Z=Math.sin((j/steps-.5)*Math.PI),a=1-X*X,c=1-Z*Z
    const x=w/2*X*(1-.075*c*X*X),z=d/2*Z*(1-.075*a*Z*Z)
    const full=(a*c)**.44,near=Math.min(a,c)
    const gathers=.0045*Math.sin(24*Math.atan2(X,Z)+shift[0]+2*Math.sin(5*X+shift[1]))*Math.exp(-(((near-.2)/.22)**2))*Math.min(1,near*9)
    const y=side*(t/2*full*(1+.05*Math.sin(5*x/w*3+shift[1]))+gathers-.010*Math.exp(-7*((X-.1)**2+(Z+.15)**2)))
    return V(x,y+bend*X*X,z)
  }
  for(const side of [1,-1])for(let j=0;j<=steps;j++)for(let i=0;i<=steps;i++){
    const q=at(i,j,side),k=position.length/3
    position.push(q.x,q.y,q.z)
    uv.push(q.x/tile+shift[0],q.z/tile+shift[1])
    keys.push(k)
    if(!i||!j)continue
    const [e,f,g,h]=[k-steps-2,k-steps-1,k-1,k]
    index.push(...side>0?[e,g,f,f,g,h]:[e,f,g,f,h,g])
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(new Float32Array(position.length),3))
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  smooth(g.setIndex(index),keys)
  const ring=[]
  for(let k=0;k<steps;k+=1)ring.push(at(k,0,1))
  for(let k=0;k<steps;k+=1)ring.push(at(steps,k,1))
  for(let k=steps;k>0;k-=1)ring.push(at(k,steps,1))
  for(let k=steps;k>0;k-=1)ring.push(at(0,k,1))
  // The corners of the grid lie close together. Keep points at least 8 mm apart.
  const line=ring.filter((q,i)=>!i||q.distanceTo(ring[i-1])>.008)
  return {geometry:g,ring:()=>line}
}

// A sawn board with eased edges. The grain follows its longest side, unless given.
// The two sawn ends are separate, because they show the growth rings.
export function board(w,h,d,{ease=.003,axis,offset=[0,0],grain=1.7,vertical=true,dark=false,wrap=false}={}){
  const size=[w,h,d],long=axis??size.indexOf(Math.max(...size))
  const e=Math.min(ease,...size.map(v=>v*.3)),half=size.map(v=>v/2)
  const sides={position:[],normal:[],uv:[],index:[]},ends={position:[],normal:[],uv:[],index:[]}
  const cross=[0,1,2].filter(k=>k!==long)
  function quad(to,points,normal,end=false,shown=normal){
    const first=to.position.length/3,[a,b,c]=points.map(q=>V(...q))
    const flip=b.clone().sub(a).cross(c.clone().sub(a)).dot(V(...normal))<0
    for(const q of points){
      to.position.push(...q)
      to.normal.push(...shown)
      if(end){
        // Keep a structural cut inside one image of the growth rings.
        for(const [j,k] of cross.entries()){
          const inset=wrap?half[k]/.24:0
          to.uv.push(inset+(1-2*inset)*offset[1-j]+q[k]/.24)
        }
      }
      else if(wrap){
        // Unroll the four long faces in order. The only seam is at (-a,-b).
        const [a,b]=cross,A=half[a],B=half[b],u=q[a]+A,v=q[b]+B
        const face=Math.abs(normal[a])>.75?(normal[a]>0?2*A+v:4*A+4*B-v):
          normal[b]>0?4*A+2*B-u:u
        to.uv.push(offset[0]+face,offset[1]+q[long]/grain)
      }
      else{
        // Run on around the edges, so the grain does not repeat on every face.
        const face=Math.abs(normal[cross[0]])>.75?q[cross[1]]+half[cross[0]]*Math.sign(normal[cross[0]]):q[cross[0]]
        const u=offset[0]+face/grain,v=offset[1]+q[long]/grain
        to.uv.push(...vertical?[u,v]:[v,u])
      }
    }
    to.index.push(...(flip?[0,2,1,0,3,2]:[0,1,2,0,2,3]).map(k=>first+k))
  }
  const point=(k,v)=>{const q=[0,0,0];k.forEach((axis,i)=>q[axis]=v[i]);return q}
  for(let k=0;k<3;k++){
    const [a,b]=[0,1,2].filter(i=>i!==k),A=half[a]-e,B=half[b]-e
    for(const s of [-1,1]){
      const normal=[0,0,0]
      normal[k]=s
      quad(k===long?ends:sides,[[-A,-B],[A,-B],[A,B],[-A,B]].map(([u,v])=>point([a,b,k],[u,v,s*half[k]])),normal,k===long)
    }
  }
  // Narrow bevels along the twelve edges.
  for(let k=0;k<3;k++){
    const [a,b]=[0,1,2].filter(i=>i!==k),K=half[k]-e
    for(const s of [-1,1])for(const t of [-1,1]){
      const normal=[0,0,0]
      normal[a]=s*Math.SQRT1_2;normal[b]=t*Math.SQRT1_2
      const facing=normal.slice()
      // The shadow map is too coarse for a joint, so the edge below a seam may turn away from the sun.
      if(dark&&facing[1]>0)facing[1]*=-1
      quad(sides,[[s*half[a],t*(half[b]-e),-K],[s*half[a],t*(half[b]-e),K],[s*(half[a]-e),t*half[b],K],[s*(half[a]-e),t*half[b],-K]]
        .map(v=>point([a,b,k],v)),normal,false,facing)
    }
  }
  for(const x of [-1,1])for(const y of [-1,1])for(const z of [-1,1]){
    const s=[x,y,z],corner=[0,1,2].map(k=>s.map((v,i)=>v*(half[i]-(i===k?0:e))))
    quad(sides,[...corner,corner[2]],s.map(v=>v/Math.sqrt(3)))
  }
  return [sides,ends].map(({position,normal,uv,index})=>{
    const g=new T.BufferGeometry()
    for(const [name,array,n] of [['position',position,3],['normal',normal,3],['uv',uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(array,n))
    return g.setIndex(index)
  })
}

// Normal map of a twisted cord. U runs along the cord, in turns.
function cord(){
  const n=64,bytes=new Uint8Array(n*n*4)
  const height=(x,y)=>Math.sqrt(Math.max(0,1-(2*(((x+2*y)/n*2+4)%1)-1)**2))
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const dx=(height(x-1,y)-height(x+1,y))*2.2,dy=(height(x,y-1)-height(x,y+1))*2.2,l=Math.hypot(dx,dy,1)
    bytes.set([127.5+127.5*dx/l,127.5+127.5*dy/l,127.5+127.5/l,255],(y*n+x)*4)
  }
  const map=new T.DataTexture(bytes,n,n)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.needsUpdate=true
  map.repeat.set(1/.024,1)
  return map
}

// Staves of a glued table top, 12.5 cm wide: the same grain, cut in strips with their
// own tone. The top map covers 2.5 by 1.25 metres, like the original. The one for the
// sawn ends covers 1.25 metres across the staves and 6 cm in height.
export function staves(texture,ends){
  const count=10,random=seeded(412),tones=Array.from({length:count},()=>random(-1,1))
  const wash=t=>t>0?`rgba(255,226,180,${.13*t})`:`rgba(82,42,14,${-.17*t})`
  function draw(width,height,paint,flip){
    const c=document.createElement('canvas')
    c.width=width;c.height=height
    const g=c.getContext('2d')
    for(let i=0;i<count;i++)paint(g,i)
    const map=new T.CanvasTexture(c)
    map.flipY=flip
    map.wrapS=map.wrapT=T.RepeatWrapping
    map.colorSpace=T.SRGBColorSpace
    map.anisotropy=8
    return map
  }
  const {image}=texture,w=image.width*2,h=image.height*2,strip=h/count
  const top=draw(w,h,(g,i)=>{
    const from=random(0,image.height*.86),shift=random(0,w),y=i*strip
    for(const x of [shift-w,shift])g.drawImage(image,0,from,image.width,strip/2,x,y,w,strip)
    g.fillStyle=wash(tones[i])
    g.fillRect(0,y,w,strip)
    g.fillStyle='rgba(66,36,16,.42)'
    g.fillRect(0,y,w,1.6)
  },texture.flipY)
  // The top map is stored upside down, so its strips count from the other side.
  const sawn=draw(1280,64,(g,i)=>{
    g.drawImage(ends.image,random(0,240),random(0,380),267,128,i*128,0,128,64)
    g.fillStyle=wash(tones[count-1-i])
    g.fillRect(i*128,0,128,64)
    g.fillStyle='rgba(66,36,16,.5)'
    g.fillRect(i*128,0,1.2,64)
  },false)
  return {top,sawn}
}

// One plain geometry from several, for a shadow.
export function joined(parts){
  return mergeGeometries(parts.map(g=>new T.BufferGeometry().setAttribute('position',g.attributes.position).setIndex(g.index)))
}

export async function clothMaps(){
  const loader=new T.TextureLoader(),maps={cord:cord()}
  await Promise.all(['weef','weef-tint','boucle','boucle-tint','kops'].map(async name=>{
    const t=await loader.loadAsync(versioned('maps/'+name+'.webp'))
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.flipY=false
    t.anisotropy=8
    if(!/^(weef|boucle)$/.test(name))t.colorSpace=T.SRGBColorSpace
    maps[name]=t
  }))
  return maps
}
