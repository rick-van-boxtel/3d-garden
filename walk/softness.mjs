import {DepthTexture,LessEqualCompare,LinearFilter,NearestFilter,ShaderChunk,UnsignedIntType,WebGLRenderTarget} from 'three'

// The sun is a disc of half a degree. A shadow is sharp where it starts and gets softer
// with the distance to what casts it: a table leg keeps an edge, a roof ridge does not.
// Replaces the fixed blur of three.js.
export const sunRadius=.00465
const search=8,samples=16

// Fixed spiral, turned per pixel. A constant table avoids a sine for every sample.
const spiral=n=>Array.from({length:n},(_,i)=>{
  const a=i*2.3999632,r=Math.sqrt((i+.5)/n)
  return `vec2(${(r*Math.cos(a)).toFixed(5)},${(r*Math.sin(a)).toFixed(5)})`
}).join()

export const softShadow=`
  float getShadow(sampler2D shadowMap,vec2 shadowMapSize,float shadowIntensity,float shadowBias,float shadowRadius,vec4 shadowCoord){
    vec3 q=shadowCoord.xyz/shadowCoord.w;
    // How the depth of this surface changes over the shadow map, for samples aside.
    vec3 dx=dFdx(q),dy=dFdy(q);
    float det=dx.x*dy.y-dx.y*dy.x;
    vec2 slope=abs(det)>1e-12?vec2(dy.y*dx.z-dx.y*dy.z,dx.x*dy.z-dy.x*dx.z)/det:vec2(0.);
    slope=clamp(slope,-.25,.25);
    if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.)return 1.;
    q.z+=shadowBias;
    // Texels per unit of depth. shadowIntensity holds the height for a width of one.
    vec2 texel=1./shadowMapSize,wide=texel*vec2(1.,1./shadowIntensity);
    vec2 at=q.xy*shadowMapSize-.5;
    float bias=.5*dot(abs(slope),texel);
    float light=0.;
    #ifndef SOLID
    // Leaves, hedge and distant houses do with a short, even blur.
    vec2 f=fract(at);
    at=(floor(at)-.5)*texel;
    vec4 wx=vec4(1.-f.x,1.,1.,f.x),wy=vec4(1.-f.y,1.,1.,f.y);
    for(int j=0;j<4;j++)for(int i=0;i<4;i++){
      vec2 uv=at+vec2(i,j)*texel;
      light+=wx[i]*wy[j]*texture2DCompare(shadowMap,uv,q.z+dot(slope,uv-q.xy)-bias);
    }
    return light/9.;
    #else
    // Integrate two discs on the texel grid in one pass. Both taper to zero
    // before a texel leaves the window. A moving eye sees the same samples.
    // Nearby blockers keep a contact edge, leaves higher up cast softer shade.
    vec2 start=floor(at)-2.;
    vec2 radius=clamp(vec2(3.,3./shadowIntensity),2.,3.);
    vec2 total=vec2(0.),shade=vec2(0.);
    float distanceSum=0.;
    for(int j=0;j<6;j++)for(int i=0;i<6;i++){
      vec2 delta=start+vec2(i,j)-at;
      vec2 unit=delta/radius;
      float r2=dot(unit,unit);
      if(r2>=1.)continue;
      vec2 weight=1.-smoothstep(vec2(.12),vec2(1.),vec2(.25*dot(delta,delta),r2));
      total+=weight;
      vec2 o=delta*texel;
      float depth=unpackRGBAToDepth(texture2D(shadowMap,q.xy+o));
      float gap=q.z+dot(slope,o)-bias-depth;
      if(gap>0.){
        shade+=weight;
        distanceSum+=weight.y*gap;
      }
    }
    float blur=min(13.,shadowRadius*distanceSum/max(shade.y,.0001));
    vec2 cover=shade/total;
    float local=1.-mix(cover.x,cover.y,smoothstep(.6,2.6,blur));
    // A distant roof can shade a point even when the small disc is entirely
    // sunlit. Look beyond it where there is little local depth information.
    if(shade.y<1.){
      const vec2 wideSpiral[${search}]=vec2[](${spiral(search)});
      float sum=0.,count=0.;
      for(int i=0;i<${search};i++){
        vec2 o=wideSpiral[i]*13.*wide;
        float gap=q.z+dot(slope,o)-bias-unpackRGBAToDepth(texture2D(shadowMap,q.xy+o));
        if(gap>0.){sum+=gap;count+=1.;}
      }
      float distant=min(13.,shadowRadius*sum/max(count,1.));
      blur=mix(distant,blur,smoothstep(0.,1.,shade.y));
    }
    if(blur<=3.)return local;

    // Only wide penumbrae (thin clouds or distant blockers) need a spiral.
    // Crossfade instead of switching filters at a hard distance threshold.
    const vec2 fineSpiral[${samples}]=vec2[](${spiral(samples)});
    float turn=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float ct=cos(turn),st=sin(turn);
    mat2 spin=mat2(ct*wide.x,st*wide.y,-st*wide.x,ct*wide.y);
    for(int i=0;i<${samples};i++){
      vec2 o=spin*fineSpiral[i]*blur;
      light+=texture2DCompare(shadowMap,q.xy+o,q.z+dot(slope,o)-bias);
    }
    return mix(local,light/${samples}.,smoothstep(3.,4.5,blur));
    #endif
  }`

// In a headset every point counts twice, 72 times a second. There the graphics chip compares
// the depths itself, four neighbours at a time (see hardware() below), and four of those
// are enough. Far away one pixel spans many texels. Spread them over all of it, or the edge
// of every small shadow flickers with each movement of the head.
const quickShadow=`
  float getShadow(sampler2DShadow shadowMap,vec2 shadowMapSize,float shadowIntensity,float shadowBias,float shadowRadius,vec4 shadowCoord){
    vec3 q=shadowCoord.xyz/shadowCoord.w,dx=dFdx(q),dy=dFdy(q);
    float det=dx.x*dy.y-dx.y*dy.x;
    vec2 slope=abs(det)>1e-12?vec2(dy.y*dx.z-dx.y*dy.z,dx.x*dy.z-dy.x*dx.z)/det:vec2(0.);
    slope=clamp(slope,-.25,.25);
    if(q.x<0.||q.x>1.||q.y<0.||q.y>1.||q.z>1.)return 1.;
    vec2 texel=1./shadowMapSize,o=max(.75*texel,.3*(abs(dx.xy)+abs(dy.xy)));
    q.z+=shadowBias-dot(abs(slope),texel);
    vec2 p=vec2(o.x,-o.y);
    float a=dot(slope,o),b=dot(slope,p);
    float light=textureLod(shadowMap,q+vec3(o,a),0.)+textureLod(shadowMap,q-vec3(o,a),0.);
    // Two opposite corners in full sun or full shade: so is what lies between them.
    if(light<.001||light>1.999)return .5*light;
    return .25*(light+textureLod(shadowMap,q+vec3(p,b),0.)+textureLod(shadowMap,q-vec3(p,b),0.));
  }`
// Lets the materials read the depth of the shadow map directly. Returns two functions: one to
// call before the map is drawn, and one for when everything that needs its colours is done.
export function hardware(sun){
  const {x,y}=sun.shadow.mapSize,depthTexture=new DepthTexture(x,y,UnsignedIntType)
  Object.assign(depthTexture,{minFilter:LinearFilter,magFilter:LinearFilter,compareFunction:LessEqualCompare})
  const map=new WebGLRenderTarget(x,y,{minFilter:NearestFilter,magFilter:NearestFilter,depthTexture})
  return [()=>{sun.shadow.map=map},()=>{sun.shadow.map={texture:depthTexture,dispose(){map.dispose()}}}]
}

// `light` is for a headset, which needs its time for more pixels: rough surfaces do without
// their faint highlight, that also flickers on small shapes.
export function soften(light=false){
  // Nothing here has an environment to mirror, so the reflection of it is always zero.
  const mirror='#define RE_IndirectSpecular\t\tRE_IndirectSpecular_Physical',{lights_physical_pars_fragment:all}=ShaderChunk
  if(!all.includes(mirror))throw Error('Weerkaatsing ontbreekt in three.js')
  ShaderChunk.lights_physical_pars_fragment=all.replace(mirror,'#ifdef USE_ENVMAP\n'+mirror+'\n#endif')
  if(light){
    const from=ShaderChunk.lights_physical_pars_fragment,shine='reflectedLight.directSpecular += irradiance * BRDF_GGX( directLight.direction, geometryViewDir, geometryNormal, material );'
    if(!from.includes(shine))throw Error('Glans ontbreekt in three.js')
    ShaderChunk.lights_physical_pars_fragment=from.replace(shine,`#ifndef MAT
      if(material.roughness<.6)${shine}
    #endif`)
  }
  let chunk=ShaderChunk.shadowmap_pars_fragment
  if(light){
    const map='uniform sampler2D directionalShadowMap'
    if(!chunk.includes(map))throw Error('Schaduwkaart ontbreekt in three.js')
    chunk=chunk.replace(map,'uniform sampler2DShadow directionalShadowMap')
  }
  const start=chunk.indexOf('float getShadow('),open=chunk.indexOf('{',start)
  if(start<0)throw Error('getShadow ontbreekt in three.js')
  let depth=0,end=open
  do{
    if(chunk[end]==='{')depth++
    if(chunk[end]==='}')depth--
    end++
  }while(depth)
  // Skip the search where the sun cannot shine. Leaves and cloth let light through from
  // behind, so only materials that say they are solid skip their far side.
  const lights=ShaderChunk.lights_fragment_begin,ask='directLight.visible && receiveShadow )'
  if(!lights.includes('( '+ask+' ? getShadow( directionalShadowMap'))throw Error('Zonlicht ontbreekt in three.js')
  ShaderChunk.lights_fragment_begin=`#ifdef SOLID
      #define SUN_REACHES(l) (l.color.r>0.&&dot(geometryNormal,l.direction)>0.)
    #else
      #define SUN_REACHES(l) (l.color.r>0.)
    #endif\n`+lights.replace('( '+ask+' ? getShadow( directionalShadowMap','( SUN_REACHES(directLight) && '+ask+' ? getShadow( directionalShadowMap')
  ShaderChunk.shadowmap_pars_fragment=chunk.slice(0,start)+(light?quickShadow:softShadow).trim()+chunk.slice(end)
}
