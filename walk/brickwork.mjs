import * as T from 'three'
import {recess} from './house-plan.mjs'
import {beyond} from './frontage.mjs'

// The facade as it is built: hand-formed bricks of about 205 x 48 mm in a loose bond of
// stretchers and headers, with grey joints. The walls are flat and the shader lays the
// bricks, so no part of the wall repeats. maps/steen.webp holds 24 stretchers and 16
// headers (see outdoor.py), the colour of each brick is drawn here.
const laying=`
  uniform sampler2D brickTone,brickShape;
  varying vec3 vWall,vFace;
  vec3 wallNormal;float wallJoint;
  float draw(vec2 p){p=fract(p*vec2(.1031,.1127));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*37.7);}
  vec3 brick(float h,float g){
    vec3 c=h<.29?vec3(.140,.108,.098):h<.56?vec3(.092,.072,.069):h<.74?vec3(.160,.114,.090):
      h<.85?vec3(.205,.102,.068):h<.92?vec3(.195,.134,.098):vec3(.205,.188,.186);
    return c*(.82+.36*g);
  }
  vec3 masonry(){
    // The side of the wall we look at, u to the right and v up.
    vec3 f=abs(vFace);
    vec2 p=f.x>.5?vWall.zy:f.y>.5?vWall.xz:vWall.xy;
    vec3 right=f.x>.5?vec3(0.,0.,1.):vec3(1.,0.,0.),up=f.y>.5?vec3(0.,0.,1.):vec3(0.,1.,0.);
    vec2 q=p/vec2(.11,.0625),wide=vec2(.11,.0625);
    float row=floor(q.y);
    // Shift each course by half a header, so no vertical joint runs on.
    float x=q.x+mod(row,2.)*.5+floor(7.*draw(vec2(row,3.)))+100.;
    float block=floor(x/7.),at=x-7.*block,slot=floor(4.*draw(vec2(block,row))),head=2.*slot;
    bool header=at>=head&&at<head+1.;
    float rest=at>=head+1.?at-1.:at,number=header?9.:floor(rest/2.),h=draw(vec2(block*7.+number,row+17.));
    float along=header?at-head:(rest-2.*number)*.5,g=draw(vec2(row*3.+1.,block*11.+number));
    bool mirror=g>.5;
    if(mirror)along=1.-along;
    float pick=fract(h*57.31+g*13.7);
    vec2 cell=header?vec2(floor(pick*8.)/8.,.75+.125*step(.5,fract(pick*93.7))):
      vec2(floor(pick*4.)/4.,floor(fract(pick*41.3)*6.)/8.);
    vec2 size=vec2(header?.125:.25,.125);
    vec2 uv=cell+size*vec2(along,1.-fract(q.y));
    // Steps between two bricks must not blur the picture, so measure along the wall itself.
    vec2 k=size/vec2(header?.11:.22,.0625),dx=dFdx(p)*k,dy=dFdy(p)*k;
    vec3 tone=textureGrad(brickTone,uv,dx,dy).rgb,shape=textureGrad(brickShape,uv,dx,dy).rgb;
    vec2 slope=(shape.rg-.5)*2.;
    if(mirror)slope.x=-slope.x;
    // The sign of the face does not matter for a slope along the wall.
    wallNormal=normalize(vFace*max(.35,sqrt(max(0.,1.-dot(slope,slope))))+(right*slope.x+up*slope.y)*.9);
    wallJoint=1.-shape.b;
    vec3 colour=mix(vec3(.128,.122,.114),brick(h,g),smoothstep(.25,.75,shape.b));
    return colour*pow(tone*1.992,vec3(2.2));
  }`

export function brickMaterial({steen,'steen-vorm':shape}){
  const m=new T.MeshStandardMaterial({roughness:.95})
  m.name='Metselwerk'
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,{brickTone:{value:steen},brickShape:{value:shape}})
    shader.vertexShader='varying vec3 vWall,vFace;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      vWall=(modelMatrix*vec4(transformed,1.)).xyz;
      vFace=normal;`)
    shader.fragmentShader=shader.fragmentShader.replace('#include <common>','#include <common>\n'+laying)
      .replace('#include <map_fragment>','diffuseColor.rgb*=masonry();')
      .replace('#include <normal_fragment_maps>','normal=normalize((viewMatrix*vec4(wallNormal,0.)).xyz);')
  }
  m.customProgramCacheKey=()=>'metselwerk'
  return m
}

// The parts of the facade between the door, the windows and the roof edge, as
// [from, to, bottom, top]. The reveals are the thin sides next to the frames.
export function facade(L){
  const top=L.H-.065
  return [[0,L.grey,0,top],[L.grey,L.greyEnd,L.doorTop,top],[L.greyEnd,L.glass,0,top],[L.glass,L.end,L.doorTop,top],[L.end,L.W+beyond,0,top]]
}
export function brickwork(L,textures){
  const position=[],normal=[],index=[],deep=-.03-recess
  // A grid of about 25 cm, for the soft light that bake.mjs stores per point.
  function face(origin,u,v,n){
    const long=w=>Math.hypot(...w),a=Math.max(1,Math.ceil(long(u)/.25)),b=Math.max(1,Math.ceil(long(v)/.25)),first=position.length/3
    for(let j=0;j<=b;j++)for(let i=0;i<=a;i++){
      position.push(...origin.map((o,k)=>o+u[k]*i/a+v[k]*j/b))
      normal.push(...n)
    }
    const cross=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],same=cross.reduce((s,c,k)=>s+c*n[k],0)>0
    for(let j=0;j<b;j++)for(let i=0;i<a;i++){
      const p=first+j*(a+1)+i,q=p+a+1
      index.push(...same?[p,p+1,q,p+1,q+1,q]:[p,q,p+1,p+1,q,q+1])
    }
  }
  // One sheet with holes, whose parts share their points. Separate parts show their edges.
  const walls=facade(L),between=ends=>ends.slice(1).flatMap((to,i)=>{
    const from=ends[i],n=Math.ceil((to-from)/.25)
    return Array.from({length:n},(_,k)=>from+(to-from)*(k+1)/n)
  })
  const xs=[0,...between([0,...walls.map(w=>w[1])])],ys=[0,...between([0,L.doorTop,L.H-.065])]
  for(const y of ys)for(const x of xs){position.push(x,y,0);normal.push(0,0,1)}
  for(let j=1;j<ys.length;j++)for(let i=1;i<xs.length;i++){
    const x=(xs[i-1]+xs[i])/2,y=(ys[j-1]+ys[j])/2,r=j*xs.length+i,p=r-xs.length
    if(walls.some(([a,b,low,high])=>x>a&&x<b&&y>low&&y<high))index.push(p-1,p,r-1,p,r,r-1)
  }
  for(const [a,b,low] of walls){
    if(low>.5)face([a,low,deep],[b-a,0,0],[0,0,-deep],[0,-1,0])
    else{
      face([a,low,deep],[0,0,-deep],[0,L.doorTop-low,0],[-1,0,0])
      face([b,low,deep],[0,0,-deep],[0,L.doorTop-low,0],[1,0,0])
    }
  }
  // The edge of the roof stands out a little. The brickwork runs up to the white trim.
  face([0,L.H-.121,.0165],[L.W+beyond,0,0],[0,.05,0],[0,0,1])
  face([0,L.H-.121,0],[L.W+beyond,0,0],[0,0,.0165],[0,-1,0])
  const g=new T.BufferGeometry().setIndex(index)
  g.setAttribute('position',new T.Float32BufferAttribute(position,3))
  g.setAttribute('normal',new T.Float32BufferAttribute(normal,3))
  const mesh=new T.Mesh(g,brickMaterial(textures))
  mesh.name='Gevel_Metselwerk'
  mesh.receiveShadow=true
  return mesh
}
// The wall behind the bricks is made of blocks. The sides where they touch are never seen,
// but from a distance they shine through the bricks as thin dark lines.
export function backing(root,L){
  const mesh=root.getObjectByName('Gevel_Voeg')
  if(!mesh)return
  const p=mesh.geometry.attributes.position,old=mesh.geometry.index.array,keep=[]
  for(let i=0;i<old.length;i+=3){
    const [a,b,c]=[0,1,2].map(k=>p.getX(old[i+k]))
    if(Math.max(a,b,c)-Math.min(a,b,c)<1e-4&&a>.01&&a<L.W+beyond-.01)continue
    keep.push(old[i],old[i+1],old[i+2])
  }
  mesh.geometry.setIndex(keep)
}
