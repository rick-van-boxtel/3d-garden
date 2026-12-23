import * as T from 'three'

// Wind, only for the picture. Growth, leaf density and the daylight study do not know
// about it. It comes in gusts over the meadow west of the garden: a gust enters at the
// ivy, crosses the lawn and the pergola, and then everything is still until the next one.
// All plants and their shadows use the same functions, so a hanging shoot, its leaves and
// its shadow move together.
export const windUniforms={
  windTime:{value:0},
  // The last two gusts: start in seconds, duration, strength and slant of the front.
  gustA:{value:new T.Vector4(-100,1,0,0)},gustB:{value:new T.Vector4(-100,1,0,0)},
  // Where the climber is tied down: both posts [x, x, z] and the height of the roof.
  climb:{value:new T.Vector4(0,0,0,0)}
}
const speed=3.2,width=11
// Seconds that a gust needs to pass the whole garden.
export const passage=duration=>duration+width/speed+.8
// Keeps the gusts coming at uneven moments. Now and then a second one follows at once.
export function gusts(random=Math.random){
  let next=5,until=0,twice=false
  const {windTime,gustA,gustB}=windUniforms
  return {
    // Moves the clock along. Returns whether any plant moves.
    step(time){
      const t=windTime.value+=time
      if(t>=next){
        const duration=3.2+2.4*random(),strength=twice?.45+.3*random():.55+.45*random()
        gustA.value.copy(gustB.value)
        gustB.value.set(t,duration,strength,6.28*random())
        until=t+passage(duration)
        twice=!twice&&random()<.3
        next=twice?t+duration*.8:until+4+9*random()
      }
      return t<until
    }
  }
}
export function tieDown(p){
  const [[a,z],[b]]=p.posts
  windUniforms.climb.value.set(a,b,z,p.height+.05)
}
export const windCode=`
  uniform float windTime;
  uniform vec4 climb,gustA,gustB;
  // Quick to rise, slower to settle. The front is not straight and crosses the garden from
  // the west (low x) to the east.
  float puff(vec4 g,vec2 p){
    float s=(windTime-g.x-(p.x+.6)/${speed.toFixed(1)}-.35-.35*sin(p.y*.7+g.w))/g.y;
    return g.z*smoothstep(0.,.24,s)*(1.-smoothstep(.28,1.,s));
  }
  float gust(vec2 p){
    float g=min(1.,puff(gustA,p)+puff(gustB,p));
    return g*(.82+.18*sin(windTime*2.2-p.x*1.4+p.y*.9));
  }
  // The trunk and the wood on the beams stay put, what hangs down is pushed east and
  // swings back.
  vec3 sway(vec3 p){
    float hang=clamp((climb.w-p.y)*1.1,0.,1.2);
    float side=min(distance(p.xz,climb.xz),distance(p.xz,climb.yz));
    float loose=.10+hang*smoothstep(.17,.42,side);
    loose*=smoothstep(.12,.3,side);
    float g=gust(p.xz),swing=sin(windTime*2.4+p.x*2.3+p.z*1.7);
    return loose*g*vec3(.034+.016*swing,-.006*hang,.010*sin(windTime*2.0+p.x*1.7+p.z*2.9));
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

// Wood, grapes and flowers cast their shadow from where they hang.
export function swayingShadow(){
  const m=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking,side:T.DoubleSide})
  m.onBeforeCompile=shader=>{
    Object.assign(shader.uniforms,windUniforms)
    shader.vertexShader=shader.vertexShader.replace('#include <common>','#include <common>\n'+windCode)
      .replace('#include <begin_vertex>',`#include <begin_vertex>
        transformed+=sway(position);`)
  }
  m.customProgramCacheKey=()=>'swaying shadow'
  return m
}
