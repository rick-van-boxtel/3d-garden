import * as T from 'three'
import {versioned} from './files.mjs'

export async function surfaces(root,windows=[],headset=false){
  const textures={}
  const loader=new T.TextureLoader()
  await Promise.all(['douglas','nerf','korrel','mat','lucht','planken','planken-nerf','beton','steen','steen-vorm','tegel'].map(async name=>{
    const t=await loader.loadAsync(versioned('maps/'+name+'.webp'))
    t.wrapS=t.wrapT=T.RepeatWrapping
    t.flipY=false
    t.anisotropy=4
    textures[name]=t
  }))
  textures.floor=await loader.loadAsync(versioned('meubelhout.jpg'))
  textures.floor.wrapS=textures.floor.wrapT=T.RepeatWrapping
  textures.floor.colorSpace=T.SRGBColorSpace
  textures.floor.anisotropy=4
  const {douglas,nerf,korrel,mat,lucht}=textures
  for(const name of ['douglas','planken','beton','tegel'])textures[name].colorSpace=T.SRGBColorSpace
  for(const name of ['planken','planken-nerf','beton','steen','steen-vorm','tegel'])textures[name].anisotropy=8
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
      // GeoCeramica Must Sand: cloudy beige to cream, each tile a little different.
      if(tile){
        m.map=textures.tegel
        m.color.setRGB(...[[1.03,.975,.88],[.985,.94,.87],[1.06,1.01,.925]][m.name.at(-1)])
      }
      // GeoRetron Privato Ammersoyen: an even brown black.
      if(m.name.startsWith('Klinker'))m.color.setRGB(.205,.200,.196).multiplyScalar(.90+.07*m.name.at(-1))
    }
    // The joints between the tiles are nearly black.
    if(m.name==='Voeg')m.color.setRGB(.016,.016,.017)
    if(m.name==='Deur')m.color.setRGB(.132,.156,.161)
    if(m.name==='Gras'){
      m.bumpMap=m.map
      m.bumpScale=.009
      // The soil between the blades of lawn.mjs is darker than their tips.
      m.color.multiplyScalar(.7)
      m.roughness=1
    }
    if(m.name==='Metaal')m.metalness=.28
    if(m.name==='Licht')m.color.multiplyScalar(1.55)
  }
  // One wide shot from the glazing replaces six cube faces. The projected
  // reflection approximates parallax at 5 m, without redrawing per eye or frame.
  const target=reflectionTarget(headset)
  // Drawn exactly like the screen, or every material would need a second program for it.
  target.isXRRenderTarget=true
  target.texture.colorSpace=T.SRGBColorSpace
  const probe=new T.PerspectiveCamera(116,target.width/target.height,.04,90)
  probe.rotation.y=Math.PI
  // The panes of the living room let you look in and out. The garage stays opaque.
  const glass=clear=>new T.ShaderMaterial({
    defines:{...(clear?{CLEAR:''}:{}),...(headset?{}:{FILTER_GLASS:''})},transparent:clear,depthWrite:!clear,
    uniforms:{garden:{value:target.texture},centre:{value:probe.position}},
    vertexShader:`
      varying vec3 world,paneNormal;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        world=p.xyz;
        paneNormal=mat3(modelMatrix)*normal;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      varying vec3 world,paneNormal;
      uniform sampler2D garden;
      uniform vec3 centre;
      void main(){
        vec3 dir=normalize(world-cameraPosition);
        // The hinged door changes its reflection as it swings. Fade near
        // the edge of the wide shot rather than stretching its last texel.
        vec3 n=normalize(paneNormal);
        vec3 ray=reflect(dir,n);
        vec2 shift=(world.xy-centre.xy)/5.;
        vec2 uv=.5+(shift+ray.xy/max(.08,ray.z))*vec2(-.1953,.31245);
        vec2 sampleUV=clamp(uv,.001,.999);
        #ifdef FILTER_GLASS
          // Suppress stair steps when a single reflected leaf spans many pixels.
          // Sample only the reflection. The room behind the glass stays sharp.
          vec2 offset=vec2(.55,.25)/vec2(textureSize(garden,0));
          vec2 other=vec2(-.25,.55)/vec2(textureSize(garden,0));
          vec3 reflected=.25*(texture2D(garden,sampleUV+offset).rgb+texture2D(garden,sampleUV-offset).rgb
                            +texture2D(garden,sampleUV+other).rgb+texture2D(garden,sampleUV-other).rgb);
        #else
          vec3 reflected=texture2D(garden,sampleUV).rgb;
        #endif
        reflected=mix(reflected/12.92,pow((reflected+.055)/1.055,vec3(2.4)),step(.04045,reflected));
        float border=max(abs(uv.x-.5),abs(uv.y-.5));
        float captured=smoothstep(.02,.25,ray.z)*(1.-smoothstep(.42,.50,border));
        float grazing=pow(clamp(1.-abs(dot(dir,n)),0.,1.),5.);
        float strength=.205+.68*grazing;
        vec3 tint=vec3(.019,.024,.027);
        gl_FragColor=vec4(tint+reflected*strength*captured,1.);
        #ifdef CLEAR
          // From inside the garden is far brighter than any reflection of the room.
          float amount=dir.z>0.?0.:captured;
          gl_FragColor=mix(vec4(.48,.57,.60,.025+.075*grazing),vec4(reflected,strength),amount);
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

// A close look through the door enlarges a small part of the wide shot.
// Keep the original headset budget. Elsewhere capture extra detail once per
// lighting change and filter it down for distant or oblique views.
export function reflectionTarget(headset){
  const scale=headset?1:3
  return new T.WebGLRenderTarget(512*scale,320*scale,headset?{}:{
    generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter
  })
}
