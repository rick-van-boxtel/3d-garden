import * as T from 'three'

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

export function fenceDetail(root,baseHeight,height){
  const panels=[]
  root.traverse(o=>{
    if(!o.isMesh||!/^(Buren|Achter)_Hout/.test(o.name))return
    const side=o.name.startsWith('Buren')
    const front=boards(o,side)
    panels.push(...front)
    // Darker wood near the ground and on the recessed second row.
    const g=o.geometry,{position:p,uv}=g.attributes
    const colors=new Float32Array(p.count*3)
    const face=g.boundingBox.min[side?'x':'z']
    for(let i=0;i<p.count;i++){
      const depth=(side?p.getX(i):p.getZ(i))-face
      // Slide the seamless grain by the same amount at every corner of a
      // plank, including its bevel. Knots no longer line up across a panel.
      if(depth<.020&&uv){
        const along=side?p.getZ(i):p.getX(i)
        const board=front.find(({a,w})=>along>a-.004&&along<a+w+.004)
        if(board){
          const seed=Math.round(board.a*1000)
          uv.setXY(i,uv.getX(i)+(seed*.618034)%1,uv.getY(i)+(seed*.414214)%1)
        }
      }
      const shade=(.78+.22*T.MathUtils.smoothstep(p.getY(i),.15,height(baseHeight)))*
        (1-.42*T.MathUtils.smoothstep(depth,.015,.039))
      colors.set([shade,shade,shade],i*3)
    }
    g.setAttribute('color',new T.BufferAttribute(colors,3))
    o.material.vertexColors=true
  })
  // Both rails carry two fixings per plank. One instanced decal for the lot.
  const screws=new T.InstancedMesh(new T.PlaneGeometry(.019,.019),
    new T.MeshStandardMaterial({map:screwMap(),transparent:true,depthWrite:false,roughness:.48}),
    panels.length*4)
  screws.name='Schuttingbeslag'
  screws.receiveShadow=true
  const obj=new T.Object3D()
  let i=0
  for(const {a,w,face,side} of panels){
    for(const y of [height(.329),height(baseHeight-.171)])for(const t of [.22,.78]){
      const u=a+t*w,v=face-.0008
      obj.position.set(side?v:u,y,side?u:v)
      obj.rotation.set(0,side?-Math.PI/2:Math.PI,i*2.39)
      obj.updateMatrix()
      screws.setMatrixAt(i++,obj.matrix)
    }
  }
  return screws
}
