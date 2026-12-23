import * as T from 'three'

export async function surfaces(root,windows=[]){
  const textures={}
  const loader=new T.TextureLoader()
  await Promise.all(['douglas','nerf','korrel','mat','lucht'].map(async name=>{
    const t=await loader.loadAsync('maps/'+name+'.webp')
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.flipY=false
    t.anisotropy=4
    textures[name]=t
  }))
  textures.floor=await loader.loadAsync('meubelhout.jpg')
  textures.floor.wrapS=textures.floor.wrapT=T.RepeatWrapping
  textures.floor.colorSpace=T.SRGBColorSpace
  textures.floor.anisotropy=4
  const {douglas,nerf,korrel,mat,lucht}=textures
  douglas.colorSpace=T.SRGBColorSpace
  const materials=new Set(),panes=[]
  root.traverse(o=>{
    if(!o.isMesh)return
    const m=o.material
    o.castShadow=!m.name.startsWith('Spriet')
    o.receiveShadow=true
    materials.add(m)
    if(m.name==='Glas')panes.push(o)
    if(windows.includes(o))o.castShadow=false
  })
  for(const m of materials){
    if(m.map)m.map.anisotropy=4
    if(/^Hout/.test(m.name)){
      m.map=douglas
      m.normalMap=nerf
      m.normalScale.set(.66,-.66)
      m.color.setRGB(.97,.98,1).multiplyScalar(.80+.063*Number(m.name.at(-1)))
      m.roughnessMap=mat
      m.roughness=.95
    }
    if(/^(Keramiek|Klinker|Beton|Paal|Baksteen|Verdieping)/.test(m.name)){
      m.normalMap=korrel
      m.roughnessMap=mat
      const tile=m.name.startsWith('Keramiek')
      const scale=tile?.26:.82
      m.normalScale.set(scale,-scale)
      m.roughness=tile?.76:1
      if(tile)m.color.multiplyScalar(1.13)
    }
    if(m.name==='Gras'){
      m.bumpMap=m.map
      m.bumpScale=.009
      m.roughness=1
    }
    if(m.name==='Metaal')m.metalness=.28
    if(m.name==='Licht')m.color.multiplyScalar(1.55)
  }
  // One wide shot from the glazing replaces six cube faces. The projected
  // reflection approximates parallax at 5 m, without redrawing per eye or frame.
  const target=new T.WebGLRenderTarget(512,320)
  const probe=new T.PerspectiveCamera(116,512/320,.04,90)
  probe.rotation.y=Math.PI
  // The panes of the living room let you look in and out. The garage stays opaque.
  const glass=clear=>new T.ShaderMaterial({
    defines:clear?{CLEAR:''}:{},transparent:clear,depthWrite:!clear,
    uniforms:{garden:{value:target.texture},centre:{value:probe.position}},
    vertexShader:`
      varying vec3 world;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        world=p.xyz;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 world;
      uniform sampler2D garden;
      uniform vec3 centre;
      void main(){
        vec3 dir=normalize(world-cameraPosition);
        vec2 shift=(world.xy-centre.xy)/5.;
        vec2 uv=.5+(shift+dir.xy/max(.08,-dir.z))*vec2(-.1953,.31245);
        vec3 reflected=texture2D(garden,clamp(uv,.001,.999)).rgb;
        float strength=.155+.40*pow(1.-abs(dir.z),3.);
        vec3 tint=vec3(.019,.024,.027);
        gl_FragColor=vec4(tint+reflected*strength,1.);
        #ifdef CLEAR
          // From inside the garden is far brighter than any reflection of the room.
          gl_FragColor=dir.z>0.?vec4(.55,.62,.6,.035):vec4(reflected,strength*.85);
        #endif
        #include <colorspace_fragment>
      }`
  })
  const opaque=glass(false),open=glass(true)
  for(const o of panes)o.material=windows.includes(o)?open:opaque
  function reflect(scene,renderer,L){
    if(!panes.length||renderer.xr.isPresenting)return
    probe.position.set((L.glass+L.end)/2,1.52,.21)
    const previous=renderer.getRenderTarget()
    for(const o of panes)o.visible=false
    try{
      renderer.setRenderTarget(target)
      renderer.render(scene,probe)
    }finally{
      renderer.setRenderTarget(previous)
      for(const o of panes)o.visible=true
    }
  }
  return {lucht,reflect,textures}
}

export function skyDome(clouds,sun){
  const sky=new T.Mesh(new T.SphereGeometry(80,40,22),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    uniforms:{clouds:{value:clouds},sun:{value:sun},overcast:{value:0}},
    vertexShader:`
    varying vec3 v;
    void main(){
      v=position;
      gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);
    }`,
    fragmentShader:`
    varying vec3 v;
    uniform sampler2D clouds;
    uniform vec3 sun;
    uniform float overcast;
    void main(){
      vec3 d=normalize(v);
      float y=clamp(d.y,0.,1.);
      float cosSun=max(0.,dot(d,sun));
      vec2 uv=vec2(atan(d.x,d.z)*.15915494+.5,y*.89+.03);
      // A fixed level of detail, or a thin line shows where the panorama wraps around.
      float density=smoothstep(.32,.85,textureLod(clouds,uv,0.).r)*smoothstep(.0,.22,y)*(1.-smoothstep(.78,1.,y));
      vec3 sky=mix(vec3(.86,.91,.94),vec3(.11,.38,.77),pow(y,.56));
      sky=mix(sky,vec3(.96,.97,1.),density*.81);
      // Low sun: a warm band around the horizon and a darker sky above it.
      float low=1.-smoothstep(.02,.27,sun.y);
      float facing=.5+.5*dot(normalize(d.xz+vec2(1e-4)),normalize(sun.xz+vec2(1e-4)));
      sky*=mix(vec3(1.),vec3(.60,.61,.72),low);
      sky=mix(sky,vec3(.98,.63,.38),low*(1.-smoothstep(0.,.42,y))*(.22+.58*facing));
      // Night falls once the sun is a few degrees below the horizon.
      float night=smoothstep(.02,.20,-sun.y);
      sky=mix(sky,vec3(.035,.05,.095)*(1.6-y),night);
      sky+=(1.-night)*vec3(1.,mix(.88,.66,low),mix(.62,.32,low))*(.39*pow(cosSun,11.)+1.6*pow(cosSun,500.));
      // Diffuse cloud deck, brighter toward the zenith. Keep twilight and night.
      vec3 grey=mix(vec3(.56,.64,.70),vec3(.88,.91,.94),sqrt(y));
      grey*= (1.-.20*density)*(1.-.52*low);
      grey=mix(grey,vec3(.025,.034,.052)*(1.6-y),night);
      gl_FragColor=vec4(mix(sky,grey,overcast),1.);
      #include <colorspace_fragment>
    }`
  }))
  sky.frustumCulled=false
  sky.renderOrder=-2
  return sky
}

// Clumps of tapered blades, shaded towards the roots. Keep the existing grass
// under them. Split the new layer at the paving so toggling never regenerates it.
export function grass(L,shelter){
  let seed=275
  const rand=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
  const data=[{p:[],c:[]},{p:[],c:[]}]
  const area=(L.gx1-L.gx)*(L.gz1-L.gz)
  for(let i=0;i<Math.min(26000,area*690);i++){
    const x=L.gx+rand()*(L.gx1-L.gx),z=L.gz+rand()*(L.gz1-L.gz)
    const hidden=shelter.cutouts.some(([a,b,c,d])=>x>a-.035&&x<b+.035&&z>c-.035&&z<d+.035)
    const {p,c}=data[+hidden]
    const patch=.84+.14*Math.sin(x*5+.6*z)*Math.cos(3*z)+.08*Math.sin(z*12+x)
    for(let j=0;j<4;j++){
      const a=rand()*6.283,bx=x+.028*(rand()-.5),bz=z+.028*(rand()-.5)
      const dx=.0035*Math.sin(a),dz=.0035*Math.cos(a)
      const h=(.016+.034*rand())*patch
      const tone=(.65+rand()*.7)*patch
      p.push(bx+dx,.044,bz+dz,bx-dx,.044,bz-dz,bx+dz*4+.006,.046+h,bz-dx*4)
      c.push(.039*tone,.074*tone,.012,.048*tone,.091*tone,.011,.21*tone,.33*tone,.046)
    }
  }
  const m=new T.MeshLambertMaterial({side:T.DoubleSide,vertexColors:true})
  const meshes=data.map(({p,c})=>{
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(c,3))
    const normals=new Float32Array(p.length)
    for(let i=1;i<p.length;i+=3)normals[i]=1
    g.setAttribute('normal',new T.BufferAttribute(normals,3))
    const mesh=new T.Mesh(g,m)
    mesh.receiveShadow=true
    return mesh
  })
  return {meshes,display:(design,xr)=>{
    meshes[0].visible=!xr
    meshes[1].visible=!design&&!xr
  }}
}

// Soft, local occlusion under feet and along walls. This texture only darkens
// the floor visually. Solar ray tests and lux calculations never use it.
export function contact(L,plan,sets){
  const c=document.createElement('canvas')
  c.width=c.height=768
  const g=c.getContext('2d')
  g.scale(768/(L.X-L.left),768/L.D)
  g.translate(-L.left,0)
  function shade(x,z,w,d,a){
    g.save()
    g.translate(x,z)
    g.scale(w,d)
    const fade=g.createRadialGradient(0,0,0,0,0,1)
    fade.addColorStop(0,'rgba(24,16,8,'+a+')')
    fade.addColorStop(.52,'rgba(25,23,11,'+a*.48+')')
    fade.addColorStop(1,'rgba(30,26,18,0)')
    g.fillStyle=fade
    g.fillRect(-1,-1,2,2)
    g.restore()
  }
  const {pergola:p,shelter:s}=plan,{dining:d,lounge:b}=sets
  if(p.valid&&d.fits){
    shade(d.x,d.z,1.77,1.28,.27)
    for(const seat of d.chairs){
      shade(seat.x,seat.z,.46,.39,.24)
      for(const i of [-1,1])for(const j of [-1,1])shade(seat.x+i*.227,seat.z+j*.226,.072,.072,.58)
    }
    for(const i of [-1,1])shade(d.x+i*.665,d.z,.12,.58,.5)
  }
  if(s.valid&&b.fits){
    shade(b.coffeeX,b.coffeeZ,.57,.55,.42)
    for(let i=0;i<6;i++){
      shade(b.wall-.25-i*.38,b.rear-.36,.52,.57,.48)
      shade(b.wall-.36,b.rear-.25-i*.38,.57,.52,.48)
    }
  }
  for(const item of [p,s])if(item.valid)for(const [x,z] of item.posts)shade(x,z,.21,.21,.55)
  const map=new T.CanvasTexture(c)
  const mesh=new T.Mesh(new T.PlaneGeometry(L.X-L.left,L.D),
    new T.MeshBasicMaterial({map,transparent:true,depthWrite:false}))
  mesh.rotation.x=-Math.PI/2
  mesh.position.set((L.left+L.X)/2,.051,L.D/2)
  return mesh
}
