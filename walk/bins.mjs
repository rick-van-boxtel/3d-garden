import * as T from 'three'
import {V} from './cloth.mjs'
import {loft,slab,soft} from './shapes.mjs'

// The three wheelie bins after photographs, without the house number. The first two hold
// 140 litres, the size of the black one is an estimate. From the gate: green, paper, rest.
export const bins=[{body:'Groenbak',lid:'Groenbak',w:.48,d:.55,h:1.06},{body:'Groenbak',lid:'Blauwbak',w:.48,d:.55,h:1.06},{body:'Bak',lid:'Bak',w:.57,d:.64,h:1.08}]

// The front looks towards -z. The handle sticks out at the back, just clear of the fence.
export function drawBins({add,rod},containers){
  for(const [i,{x,z,depth}] of containers.entries()){
    const {body,lid,w,d,h}=bins[i],y=.05,back=z+depth/2-d/2-.05,put=g=>g.translate(x,y,back),rim=h-.115
    const at=(a,b,c)=>V(x+a,y+b,back+c)
    // A tapered tub with a flat bottom, wider towards the rim.
    add(body,put(loft([[.012,.68*w,.62*d,.02],[.016,.72*w,.67*d,.02],[.05,.745*w,.69*d,.02],[.62,.88*w,.83*d,.01],[rim-.012,.945*w,.90*d,0]],{square:.26,closed:false})))
    // The rim hangs over the tub like a gutter, with a step in it.
    add(body,put(loft([[rim-.016,.955*w,.91*d],[rim-.018,.985*w,.955*d],[rim+.006,.992*w,.965*d],[rim+.009,1.01*w,.985*d],[rim+.040,1.015*w,.99*d],[rim+.044,1.0*w,.97*d],[rim+.045,.93*w,.90*d]],{square:.20,n:48})))
    // Ribs below the rim.
    for(const s of [-1,1]){
      add(body,put(slab(s*.43*w-.002,s*.43*w+.002,rim-.085,rim-.012,-.475*d,-.42*d)),put(slab(s*.455*w-.006,s*.455*w+.006,rim-.085,rim-.012,-.40*d,-.392*d)),
        put(slab(s*.455*w-.007,s*.455*w+.007,rim-.10,rim-.012,.30*d,.31*d)))
    }
    // The lid: a rounded plate, a raised field that slopes to the front and a lip to lift it.
    const base=rim+.047
    add(lid,put(loft([[base-.004,.955*w,.93*d],[base+.004,.985*w,.955*d],[base+.013,.98*w,.95*d],[base+.017,.93*w,.90*d],[base+.018,.86*w,.82*d]],{square:.24,n:48})))
    const field=loft([[0,.84*w,.86*d],[.014,.83*w,.85*d],[.021,.79*w,.80*d],[.025,.62*w,.62*d],[.026,.30*w,.30*d]],{square:.24,n:48}),p=field.attributes.position
    for(let k=0;k<p.count;k++){
      const t=p.getZ(k)/d
      p.setY(k,base+.016+p.getY(k)*(1+.35*t)+.020*(t+.42)-.035*Math.max(0,-t-.30))
    }
    field.computeVertexNormals()
    add(lid,put(field))
    const lip=new T.CylinderGeometry(.050,.050,.80*w,20,1,true,Math.PI*.78,Math.PI*.40).rotateZ(Math.PI/2)
    add(lid,put(lip.translate(0,base-.020,-.455*d)))
    // The bar at the back, held by two arms, with a black cap at each end.
    const bar=base+.022,rear=.535*d
    rod(lid,at(-.45*w,bar,rear),at(.45*w,bar,rear),.0145,16)
    for(const s of [-1,1]){
      rod('Band',at(s*.45*w,bar,rear),at(s*.468*w,bar,rear),.0175,18)
      add(lid,put(soft(s*.33*w-.012,s*.33*w+.012,bar-.012,bar+.010,.41*d,rear,.005)))
      add(body,put(soft(s*.42*w-.010,s*.42*w+.010,rim-.01,bar-.004,.44*d,rear+.006,.005)))
    }
    // Wheels with a round tread and five spokes, on a steel axle through the back.
    const r=.10,wheel=.335*d,out=.40*w
    rod('Naaf',at(-out,r,wheel),at(out,r,wheel),.010,10)
    for(const s of [-1,1]){
      const tyre=new T.LatheGeometry([[.062,-.020],[.080,-.024],[.093,-.021],[.0995,-.011],[.1,0],[.0995,.011],[.093,.021],[.080,.024],[.062,.020]].map(([a,b])=>new T.Vector2(a,b)),36)
      add('Band',put(tyre.rotateZ(Math.PI/2).translate(s*(out+.004),r,wheel)))
      rod('Band',at(s*(out-.004),r,wheel),at(s*(out+.012),r,wheel),.064,28)
      for(let k=0;k<5;k++)add('Naaf',put(slab(-.003,.003,.018,.062,-.006,.006).rotateX(k*2*Math.PI/5).translate(s*(out+.014),r,wheel)))
      rod('Naaf',at(s*(out+.010),r,wheel),at(s*(out+.022),r,wheel),.019,18)
    }
    // Rivets, and a plain label below the rim.
    for(const s of [-1,1])rod(body,at(s*.20*w,.60,-.42*d),at(s*.20*w,.60,-.404*d),.006,10)
    if(!i){
      const side=.472*w-.0245
      add('Etiket',put(slab(side,side+.0012,rim-.060,rim-.026,.05,.115)))
      for(let k=0;k<13;k++)add('Band',put(slab(side+.0010,side+.0016,rim-.046,rim-.030,.056+k*.004,.056+k*.004+(k%3?.0012:.0024))))
    }
  }
}
