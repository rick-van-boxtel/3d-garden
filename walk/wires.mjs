import * as T from 'three'

// The wires of the mesh fence are 6 mm thick. From a few metres away that is less than a
// pixel of a headset, and against the bright sky every movement of the head switches them
// on and off. Here each wire is a strip that faces the viewer, a little wider than the wire,
// and every pixel works out exactly how much of it the wire covers.
// In garden.glb a wire is a cylinder of 30 points.
const points=30,thin=.02,piece=.6
export function wires(root){
  const position=[],axis=[],edge=[],index=[],replaced=[]
  let steel=null
  root.updateMatrixWorld(true)
  root.traverse(o=>{
    const p=o.geometry?.attributes.position
    if(!o.isMesh||!/^Gaas_Staal/.test(o.name)||p.count%points)return
    const found=[],box=new T.Box3(),v=new T.Vector3()
    for(let first=0;first<p.count;first+=points){
      box.makeEmpty()
      for(let i=first;i<first+points;i++)box.expandByPoint(v.fromBufferAttribute(p,i))
      const min=box.min.toArray(),max=box.max.toArray(),size=max.map((v,k)=>v-min[k]),long=size.indexOf(Math.max(...size))
      // Something else, such as the posts.
      if(size.some((v,k)=>k!==long&&v>thin))return
      found.push({min,max,size,long})
    }
    replaced.push(o)
    steel=o.material
    for(const {min,max,size,long} of found){
      const middle=min.map((v,k)=>(v+max[k])/2),radius=Math.max(...size.filter((_,k)=>k!==long))/2,n=Math.ceil(size[long]/piece)
      const along=[0,1,2].map(k=>+(k===long)),first=position.length/3
      for(let i=0;i<=n;i++)for(const side of [-1,1]){
        const p=[...middle]
        p[long]=min[long]+size[long]*i/n
        position.push(...p);axis.push(...along);edge.push(side,radius)
      }
      for(let i=0;i<n;i++){
        const a=first+2*i
        index.push(a,a+1,a+2,a+1,a+3,a+2)
      }
    }
  })
  if(!replaced.length)return null
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('axis',new T.Float32BufferAttribute(axis,3))
  g.setAttribute('edge',new T.Float32BufferAttribute(edge,2))
  g.setIndex(index)
  const m=new T.MeshBasicMaterial({color:steel.color,transparent:true,depthWrite:false,side:T.DoubleSide})
  m.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <common>',`#include <common>
      attribute vec3 axis;attribute vec2 edge;
      varying vec2 vWire;`)
      // Two pixels of room on both sides, seen from any distance.
      .replace('#include <project_vertex>',`
      vec4 mvPosition=modelViewMatrix*vec4(transformed,1.);
      vec3 aside=cross((modelViewMatrix*vec4(axis,0.)).xyz,mvPosition.xyz);
      float half_=edge.y+length(mvPosition.xyz)*.0025;
      mvPosition.xyz+=aside/max(length(aside),1e-5)*edge.x*half_;
      vWire=vec2(edge.x*half_,edge.y);
      gl_Position=projectionMatrix*mvPosition;`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\nvarying vec2 vWire;')
      .replace('#include <opaque_fragment>',`
      float pixel=max(1.25*length(vec2(dFdx(vWire.x),dFdy(vWire.x))),1e-5);
      diffuseColor.a*=clamp(min(vWire.y,vWire.x+.5*pixel)-max(-vWire.y,vWire.x-.5*pixel),0.,pixel)/pixel;
      #include <opaque_fragment>`)
  }
  m.customProgramCacheKey=()=>'wires'
  const mesh=new T.Mesh(g,m)
  mesh.name='Gaas_Draad'
  return {mesh,replaced}
}
