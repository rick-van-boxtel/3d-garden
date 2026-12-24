import * as T from 'three'
import {crisp,moulded} from './shapes.mjs'

// The three wheelie bins after photographs, without the house number. The first two hold
// 140 litres, the size of the black one is an estimate. From the gate: green, paper, rest.
export const bins=[{body:'Groenbak',lid:'Groenbak',w:.48,d:.55,h:1.07},{body:'Groenbak',lid:'Blauwbak',w:.48,d:.55,h:1.07},{body:'Bak',lid:'Bak',w:.56,d:.62,h:1.08,hip:true}]

const box=(x,x1,y,y1,z,z1)=>new T.BoxGeometry(x1-x,y1-y,z1-z).translate((x+x1)/2,(y+y1)/2,(z+z1)/2)
function round(x,x1,y,z,r,n=20,r1=r){return new T.CylinderGeometry(r1,r,x1-x,n).rotateZ(-Math.PI/2).translate((x+x1)/2,y,z)}
// A plate seen from the side, `outline` as [z, y], standing at x with a thickness.
function plate(x,x1,outline){
  const s=new T.Shape(outline.map(([z,y])=>new T.Vector2(z,y)))
  return new T.ExtrudeGeometry(s,{depth:x1-x,bevelEnabled:false}).rotateY(-Math.PI/2).translate(x1,0,0)
}

// The lid of the green bins: a sheet that rises from the hinge, is highest past the middle
// and ends in a thin lip that hangs free over the front, so you can get your hand under it.
// Every row runs across the lid as [z, half width at the foot, at the top, foot, top].
function shell(w,d,y){
  const W=w/2,rows=[
    [.455*d,.86*W,.80*W,y+.006,y+.022],[.36*d,.90*W,.80*W,y+.004,y+.034],[.20*d,.93*W,.79*W,y+.002,y+.046],[0,.94*W,.78*W,y,y+.055],
    [-.17*d,.945*W,.78*W,y,y+.058],[-.26*d,.95*W,.79*W,y+.001,y+.056],[-.30*d,.955*W,.81*W,y+.016,y+.054],[-.335*d,.96*W,.84*W,y+.032,y+.051],
    [-.42*d,.955*W,.88*W,y+.034,y+.045],[-.485*d,.93*W,.88*W,y+.029,y+.038],[-.505*d,.86*W,.82*W,y+.025,y+.031]]
  const position=[],index=[],across=8
  for(const [z,foot,top,low,high] of rows){
    const crown=.004,line=[[-foot,low],[-(foot*.35+top*.65),low+(high-low)*.72],[-top,high],[-top*.5,high+crown*.8],[0,high+crown],[top*.5,high+crown*.8],[top,high],[foot*.35+top*.65,low+(high-low)*.72],[foot,low]]
    for(const [x,v] of line)position.push(x,v,z)
  }
  const n=across+1,last=(rows.length-1)*n
  for(let k=0;k<rows.length-1;k++)for(let i=0;i<across;i++){const p=k*n+i;index.push(p,p+1,p+n,p+1,p+n+1,p+n)}
  // Close the ends, and give the free lip an underside.
  for(let i=1;i<across;i++)index.push(0,i+1,i,last,last+i,last+i+1)
  const under=position.length/3
  rows.slice(6).forEach(([z,foot,,low])=>position.push(-foot,low,z,foot,low,z))
  for(let k=0;k<rows.length-7;k++){const p=under+2*k;index.push(p,p+2,p+1,p+1,p+2,p+3)}
  // The back wall of the grip.
  const [z,foot,top]=rows[6]
  const b=position.length/3
  position.push(-foot*.96,y,z,foot*.96,y,z,-top*.96,y+.05,z,top*.96,y+.05,z)
  index.push(b,b+2,b+1,b+1,b+2,b+3)
  return crisp(position,index,.6)
}

// The front looks towards -z. The handle sticks out at the back, just clear of the fence.
export function drawBins({add},containers){
  const tint=new T.Color()
  for(const [i,{x,z,depth}] of containers.entries()){
    const {body,lid,w,d,h,hip}=bins[i],ground=.05,back=z+depth/2-d/2-.058
    const W=w/2,B=d/2,rim=h-(hip?.085:.080)
    const painted=/^(Groenbak|Blauwbak|Bak)$/
    // Each part gets a little dirt near the ground, as on the photographs.
    const put=(name,...parts)=>{for(const g of parts){
      if(painted.test(name)){
        const p=g.attributes.position,colour=new Float32Array(p.count*3)
        for(let k=0;k<p.count;k++){
          const low=1-T.MathUtils.smoothstep(p.getY(k),.03,.17)
          tint.setRGB(1-.42*low,1-.36*low,1-.55*low)
          colour.set([tint.r,tint.g,tint.b],3*k)
        }
        g.setAttribute('color',new T.BufferAttribute(colour,3))
      }
      if(!g.attributes.uv)g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(g.attributes.position.count*2),2))
      add(name,g.translate(x,ground,back))
    }}
    // Tapered tub: the front leans out more than the back. Rings also at the dirt line.
    const tub=t=>[T.MathUtils.lerp(.76,.93,t)*W,T.MathUtils.lerp(.70,.86,t)*B,-T.MathUtils.lerp(.66,.93,t)*B,T.MathUtils.lerp(.050,.040,t)],y0=.035,level=y=>(y-y0)/(rim-y0)
    const ring=(y,t=level(y),less=0)=>{const [a,b,c,r]=tub(t);return [y,a-less,b-less,c+less,r]}
    put(body,moulded([ring(y0,0,.022),ring(y0+.006,0,.008),ring(y0+.022,.02),...[.09,.13,.18,.5,.8,rim-.03].map(y=>ring(y))],{top:false,bottom:true}))
    // The collar: a deep band around the tub, on the front with a step and a lower edge.
    const [cw,cb]=[.985*W,.93*B],[tw,tb,tf]=tub(1)
    put(body,moulded([[rim-.070,tw-.012,tb-.012,tf+.012,.036],[rim-.070,cw-.006,cb-.004,-.965*B,.030],[rim-.064,cw,cb,-.985*B,.032],[rim-.036,cw+.002,cb,-.992*B,.032],
      [rim-.032,cw-.006,cb-.004,-.965*B,.030],[rim-.004,cw-.002,cb-.002,-.972*B,.030],[rim,cw-.007,cb-.007,-.955*B,.028],[rim,cw-.03,cb-.03,-.90*B,.02]],{top:true}))
    // Deeper at the front, with two short fins below it.
    put(body,plate(-cw+.030,cw-.030,[[-.985*B,rim-.064],[-.985*B,rim-.084],[-.965*B,rim-.088],[-.93*B,rim-.070]]))
    for(const s of [-1,1])put(body,box(s*(.80*W)-.0025,s*(.80*W)+.0025,rim-.150,rim-.07,-.955*B,-.88*B),
      plate(s*.90*W-.003,s*.90*W+.003,[[.80*B,rim-.165],[.93*B,rim-.150],[.93*B,rim-.06],[.70*B,rim-.06]]))
    // Lid: a flat tray with an upright edge, and the shell on top of it.
    const base=rim+.004,top=base+.020
    put(lid,moulded([[base,.945*W,.87*B,-.945*B,.034],[base+.003,.955*W,.88*B,-.955*B,.036],[base+.016,.950*W,.88*B,-.950*B,.036],[top,.925*W,.86*B,-.925*B,.032]]))
    if(hip){
      // The black one has a hipped lid with a flat top and a loop to lift it on both sides.
      put(lid,moulded([[top-.002,.90*W,.80*B,-.86*B,.030],[top+.012,.86*W,.76*B,-.82*B,.028],[top+.016,.80*W,.70*B,-.74*B,.026],[top+.048,.52*W,.50*B,-.40*B,.016],[top+.051,.49*W,.47*B,-.37*B,.014]],{crease:.3}))
      for(const s of [-1,1]){
        const g=s*.80*W
        put(lid,box(g-.007,g+.007,top+.028,top+.037,-.76*B,-.42*B),box(g-.007,g+.007,top,top+.030,-.76*B,-.73*B),box(g-.007,g+.007,top,top+.030,-.45*B,-.42*B))
      }
    }else{
      put(lid,shell(w,d,top-.004))
      // Three small blocks in the grip, as under the lip of the real lid.
      for(const s of [-.5,0,.5])put(lid,box(s*W-.004,s*W+.004,top-.002,top+.030,-.80*B,-.60*B))
    }
    // The thick handle behind the lid, on two arms, with a black cap at both ends.
    const bar=rim+.022,rear=B+.026,thick=.0165
    put(body,round(-.86*W,.86*W,bar,rear,thick,20))
    for(const s of [-1,1]){
      const e=s*.90*W
      put(lid,round(e-.020,e+.020,bar,rear,.0225,22),plate(e-.018,e+.018,[[.80*B,base+.002],[rear-.004,bar-.021],[rear+.004,bar+.0215],[.95*B,bar+.018],[.80*B,top+.012]]))
      put('Band',round(...(s<0?[e-.027,e-.019]:[e+.019,e+.027]),bar,rear,.0215,24))
      put(body,plate(s*.62*W-.006,s*.62*W+.006,[[.86*B,rim-.055],[rear-.006,bar-.014],[rear,bar],[.86*B,rim-.004]]))
    }
    // Wheels of 20 cm against the lower back corners, on an axle through the tub.
    const r=.1,axle=.70*B+.004,out=.80*W+.012
    put('Naaf',round(-out,out,r,axle,.010,10))
    for(const s of [-1,1]){
      const wheel=[[.066,.018],[.070,.023],[.082,.025],[.092,.022],[.0985,.013],[.1,.004],[.1,-.004],[.0985,-.013],[.092,-.022],[.082,-.025],[.070,-.023],[.066,-.018],[.066,.018]]
      put('Band',new T.LatheGeometry(wheel.map(([a,b])=>new T.Vector2(a,-b)),40).rotateZ(-Math.PI/2).translate(s*(out+.010),r,axle))
      for(const e of [.083,.090])put('Band',new T.TorusGeometry(e,.0011,4,40).rotateY(Math.PI/2).translate(s*(out+.0345-(e>.085?.0025:0)),r,axle))
      put('Naaf',round(...(s<0?[-out-.018,-out+.006]:[out-.006,out+.018]),r,axle,.067,36))
      const face=s*(out+.018),slab=(a,b)=>s>0?[face+a,face+b]:[face-b,face-a]
      put('Spaak',new T.TorusGeometry(.0615,.0045,6,36).rotateY(Math.PI/2).translate(face,r,axle),round(...slab(0,.012),r,axle,.017,20))
      for(let k=0;k<8;k++)put('Spaak',box(...slab(0,.007),.014,.060,-.0035,.0035).rotateX(k*Math.PI/4).translate(0,r,axle))
    }
    // Two studs on each side, and the label of the council below the collar, without a number.
    for(const s of [-1,1])for(const c of [-.42,.30]){
      const e=s*(tub(level(.62))[0]+.0005)
      put(body,round(...(s<0?[e-.002,e+.002]:[e-.002,e+.002]),.62,c*B,.008,14))
      put('Band',round(...(s<0?[e-.0026,e-.002]:[e+.002,e+.0026]),.62,c*B,.0028,8))
    }
    if(!i){
      const e=tub(level(rim-.10))[0]+.0015
      put('Etiket',box(e-.001,e+.0008,rim-.122,rim-.073,.18*B,.60*B))
      for(let k=0;k<26;k++)if(k%7!==3)put('Band',box(e+.0006,e+.0012,rim-.094,rim-.078,(.22+.013*k)*B,(.22+.013*k)*B+(k%3?.0012:.0024)))
    }
  }
}
