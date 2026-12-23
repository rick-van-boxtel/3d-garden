import * as T from 'three'

// A light breeze, only for the picture. Growth, leaf density and the daylight study do
// not know about it. All plants and their shadows use the same functions, so a hanging
// shoot, its leaves and its shadow move together.
export const windUniforms={
  windTime:{value:0},windForce:{value:1},
  // Where the climber is tied down: both posts [x, x, z] and the height of the roof.
  climb:{value:new T.Vector4(0,0,0,0)}
}
export function tieDown(p){
  const [[a,z],[b]]=p.posts
  windUniforms.climb.value.set(a,b,z,p.height+.05)
}
export const windCode=`
  uniform float windTime,windForce;
  uniform vec4 climb;
  // Gusts of a few metres wide drift slowly over the garden.
  float gust(vec2 p){
    float a=dot(p,vec2(.8,.6));
    return windForce*(.5+.29*sin(a*.9-windTime*.83)+.21*sin(a*2.1-windTime*1.31+p.x*1.3));
  }
  // The trunk and the wood on the beams stay put, what hangs down swings along.
  vec3 sway(vec3 p){
    float hang=clamp((climb.w-p.y)*1.1,0.,1.2);
    float side=min(distance(p.xz,climb.xz),distance(p.xz,climb.yz));
    float loose=.10+hang*smoothstep(.17,.42,side);
    loose*=smoothstep(.12,.3,side);
    float g=gust(p.xz),swing=sin(windTime*1.9+p.x*2.3+p.z*1.7);
    return loose*g*vec3(.017+.012*swing,-.003*hang,.011+.009*swing);
  }`

// Sway for wood, grapes and flowers that keep their own shape.
export function swaying(m){
  const before=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.onBeforeCompile=(shader,renderer)=>{
    before.call(m,shader,renderer)
    Object.assign(shader.uniforms,windUniforms)
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+windCode)
      .replace('#include <begin_vertex>','#include <begin_vertex>\n transformed+=sway(position);')
  }
  m.customProgramCacheKey=()=>key+'|sway'
  return m
}

// The shadow comes from the same leaves as in the light study. A small ripple on top of
// the sway makes the spots of light on the terrace tremble.
export function swayingShadow(){
  const m=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,windUniforms)
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+windCode)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        transformed+=sway(position)+.007*gust(position.xz)*vec3(sin(windTime*2.7+dot(position,vec3(9.,5.,4.))),0.,
          sin(windTime*3.3+dot(position,vec3(4.,7.,9.))));`)
  }
  m.customProgramCacheKey=()=>'swaying shadow'
  return m
}
