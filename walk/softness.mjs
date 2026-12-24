import {DepthTexture,LessEqualCompare,LinearFilter,NearestFilter,ShaderChunk,UnsignedIntType,WebGLRenderTarget} from 'three'

// The sun is a disc of half a degree. A shadow is sharp where it starts and gets softer
// with the distance to what casts it: a table leg keeps an edge, a roof ridge does not.
// Replaces the fixed blur of three.js and takes fewer samples than that did.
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
    float turn=6.2831853*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    const vec2 wideSpiral[${search}]=vec2[](${spiral(search)}),fineSpiral[${samples}]=vec2[](${spiral(samples)});
    float ct=cos(turn),st=sin(turn);
    mat2 spin=mat2(ct*wide.x,st*wide.y,-st*wide.x,ct*wide.y);
    float blur=1.1;
    // Leaves, hedge and distant houses do with a short, even blur.
    #ifdef SOLID
    float reach=min(13.,1.5+shadowRadius*.32),sum=0.,count=0.;
    for(int i=0;i<${search};i++){
      vec2 o=wideSpiral[i]*reach*wide;
      float d=unpackRGBAToDepth(texture2D(shadowMap,q.xy+o)),z=q.z+dot(slope,o);
      if(d<z){sum+=z-d;count+=1.;}
    }
    blur=count>0.?clamp(sum/count*shadowRadius,1.1,13.):1.1;
    // All lit or all shade, here and close by: done. Only the edges need more samples.
    if(count<.5||count>${search-.5}){
      vec2 o=1.6*texel;
      float close=texture2DCompare(shadowMap,q.xy+o,q.z+dot(slope,o))+texture2DCompare(shadowMap,q.xy-o,q.z-dot(slope,o));
      o.y=-o.y;
      close+=texture2DCompare(shadowMap,q.xy+o,q.z+dot(slope,o))+texture2DCompare(shadowMap,q.xy-o,q.z-dot(slope,o));
      close+=texture2DCompare(shadowMap,q.xy,q.z);
      if(count<.5?close>4.5:close<.5)return close*.2;
    }
    #endif
    float light=0.;
    // A sharp edge is averaged over a small square, without grain.
    if(blur<1.9){
      vec2 at=q.xy*shadowMapSize-.5,f=fract(at);
      at=(floor(at)-.5)*texel;
      vec4 wx=vec4(1.-f.x,1.,1.,f.x),wy=vec4(1.-f.y,1.,1.,f.y);
      for(int j=0;j<4;j++)for(int i=0;i<4;i++){
        vec2 uv=at+vec2(i,j)*texel;
        light+=wx[i]*wy[j]*texture2DCompare(shadowMap,uv,q.z+dot(slope,uv-q.xy)-dot(abs(slope),texel)*.5);
      }
      return light/9.;
    }
    for(int i=0;i<${samples};i++){
      vec2 o=spin*fineSpiral[i]*blur;
      light+=texture2DCompare(shadowMap,q.xy+o,q.z+dot(slope,o)-dot(abs(slope),texel)*.5);
    }
    return light/${samples}.;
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
