import * as T from 'three'
import {V} from './cloth.mjs'
import {fittings,slab,soft,takeOut} from './shapes.mjs'

// Rainwater pipes, tap, drain and hose reel, after photographs. Places were read from the
// courses of the brickwork and from the tiles, sizes are estimates.
export const pipeRadius=.04
// The pipe next to the fence almost touches its post.
export const pipePlaces=L=>[L.pipe,L.X-.105]

export function pipes(root,L){
  for(const o of [...root.children]){
    if(!o.isMesh||!/^Gevel_(Kader|Metaal)/.test(o.name))continue
    // Pipes and clamps are the only parts that stand on the wall between ground and roof.
    takeOut(o,t=>t.every(([x,y,z])=>z>-.05&&z<.104&&y<L.H-.11&&y>.015&&[L.pipe,L.W-.21].some(c=>Math.abs(x-c)<.047)))
  }
  const looks={Buis:[[.66,.71,.73],.42],Mof:[[.36,.375,.38],.5],Klem:[[.45,.44,.40],.55],Blok:[[.50,.52,.53],.5],Rvs:[[.50,.51,.52],.35,.4],
    Schroef:[[.75,.75,.73],.5],Stadsuitloop:[[.020,.021,.023],.62],Diep:[[.004,.004,.004],1]}
  const {add,rod,done}=fittings(root,'Regenpijp',looks),r=pipeRadius,z=.062
  const spout=L.H-.128
  for(const x of pipePlaces(L)){
    const top=spout-.105
    rod('Buis',V(x,-.06,z),V(x,top+.02,z),r,24)
    // A sleeve in the lower part, and the collar that receives the outlet of the roof.
    rod('Mof',V(x,.37,z),V(x,.58,z),r+.0045,24)
    rod('Mof',V(x,.565,z),V(x,.585,z),r+.0065,24)
    rod('Mof',V(x,top,z),V(x,spout-.035,z),r+.006,24)
    add('Mof',slab(x-r-.006,x+r+.006,top,spout-.035,0,z))
    for(const y of [1.40,Math.min(2.71,top-.2)]){
      for(const s of [-1,1])rod('Klem',V(x,y+s*.007-.0055,z),V(x,y+s*.007+.0055,z),r+.005,28)
      rod('Klem',V(x,y-.006,z),V(x,y+.006,z),r+.003,28)
      add('Blok',slab(x-.055,x-.030,y-.016,y+.016,.012,.058))
      add('Rvs',slab(x-.088,x-.040,y-.019,y+.019,0,.0025),slab(x-.058,x-.055,y-.016,y+.016,0,.030))
      rod('Schroef',V(x-.072,y,.002),V(x-.072,y,.007),.007,12)
    }
    // A flat black tube through the wall, which slopes down and empties into the pipe.
    const w=.052,h=.036,far=.145,wall=.004,slope=.22
    const tilt=g=>{
      const p=g.attributes.position
      for(let i=0;i<p.count;i++)p.setY(i,p.getY(i)-slope*(p.getZ(i)-.02))
      g.computeVertexNormals()
      return g
    }
    const y=spout+.012
    add('Stadsuitloop',...[
      slab(x-w,x+w,y+h-wall,y+h,-.01,far),slab(x-w,x-w+wall,y-h,y+h,-.01,far),slab(x+w-wall,x+w,y-h,y+h,-.01,far),
      slab(x-w,x+w,y-h,y-h+wall,-.01,far-.030)].map(tilt))
    add('Diep',tilt(slab(x-w+wall,x+w-wall,y-h+wall,y+h-wall,-.01,.035)))
  }
  done()
}

// The tap on its steel plate and the drain in the first tile, right of the living room.
export function tap(root,L){
  for(const o of [...root.children])if(o.isMesh&&/^Gevel_Metaal/.test(o.name))
    takeOut(o,t=>t.every(([x,y,z])=>x>L.end+.3&&x<L.end+.46&&y>.6&&y<.8&&z>-.01))
  const looks={Rvs:[[.47,.48,.49],.34,.42],Chroom:[[.56,.58,.60],.2,.5],Hendel:[[.050,.058,.070],.45],Koppeling:[[.33,.37,.40],.5],
    Rubber:[[.010,.010,.011],.7],Voeg:[[.052,.056,.040],.95],Rand:[[.55,.55,.48],.8],Gat:[[.003,.003,.003],1]}
  const {add,rod,done}=fittings(root,'Kraan',looks),x=L.end+.295,y=.70
  add('Rvs',soft(x-.0355,x+.0355,y-.0535,y+.0535,0,.003,.0012),soft(x-.030,x+.030,y-.048,y+.048,.001,.008,.004))
  for(const s of [-1,1])rod('Chroom',V(x+s*.0145,y+s*.032,.007),V(x+s*.0145,y+s*.032,.0095),.0048,14)
  rod('Chroom',V(x,y+.006,.007),V(x,y+.006,.022),.0155,6)
  rod('Chroom',V(x,y+.006,.02),V(x,y-.004,.050),.0095,16)
  rod('Chroom',V(x,y-.002,.046),V(x,y-.036,.052),.0088,16)
  add('Hendel',soft(-.028,.028,-.0048,.0048,-.007,.007,.003).rotateZ(.2).translate(x,y-.013,.066))
  rod('Hendel',V(x,y-.006,.048),V(x,y-.012,.066),.007,12)
  rod('Koppeling',V(x,y-.053,.054),V(x,y-.034,.052),.0170,20)
  rod('Koppeling',V(x,y-.063,.055),V(x,y-.053,.054),.0100,16,.0160)
  rod('Koppeling',V(x,y-.080,.056),V(x,y-.062,.055),.0085,16)
  rod('Rubber',V(x,y-.076,.0558),V(x,y-.073,.0556),.0092,16)

  // Steel grid of 17 cm in a cut-out of the tile, with 19 holes.
  const u=L.end+.268,v=.182,h=.0505
  add('Voeg',slab(u-.095,u+.095,h-.004,h+.0004,v-.095,v+.095))
  add('Rand',slab(u-.089,u+.089,h-.004,h+.0008,v-.089,v+.089))
  add('Rvs',soft(u-.085,u+.085,h-.004,h+.0022,v-.085,v+.085,.0014))
  add('Rvs',new T.TorusGeometry(.068,.0018,6,48).rotateX(Math.PI/2).translate(u,h+.0020,v))
  const holes=[[0,0]]
  for(const [n,far] of [[6,.0275],[12,.0545]])for(let i=0;i<n;i++)holes.push([far*Math.sin(2*Math.PI*i/n),far*Math.cos(2*Math.PI*i/n)])
  add('Gat',...holes.map(([a,b])=>new T.CircleGeometry(.0082,16).rotateX(-Math.PI/2).translate(u+a,h+.0027,v+b)))
  done()
}

// The hose reel hangs on a bracket left of the pipe, in the corner with the fence. It turns
// its side with the white ring towards the terrace.
export function hoseReel(root,L){
  const looks={Kast:[[.070,.076,.082],.55],Schijf:[[.028,.030,.032],.6],Ring:[[.78,.78,.75],.5],Donker:[[.008,.008,.009],.8],
    Slang:[[.085,.27,.31],.5],Zwart:[[.016,.017,.018],.45],Grijs:[[.12,.125,.13],.5],Oranje:[[.80,.115,.022],.45],Rvs:[[.5,.5,.5],.35,.4]}
  const {add,rod,tube,done}=fittings(root,'Slanghaspel',looks)
  const pipe=pipePlaces(L)[1],x1=L.X-.052,x0=x1-.215,xm=(x0+x1)/2,y=.77,z=.345
  // Side view of the housing, seen from the terrace: round at the back, a hood in front.
  const s=new T.Shape()
  s.moveTo(-.175,-.105)
  s.bezierCurveTo(-.150,-.195,-.070,-.225,.010,-.222)
  s.bezierCurveTo(.090,-.220,.150,-.180,.172,-.110)
  s.bezierCurveTo(.186,-.050,.196,.030,.214,.085)
  s.bezierCurveTo(.226,.130,.222,.172,.180,.186)
  s.bezierCurveTo(.110,.212,.020,.226,-.050,.216)
  s.bezierCurveTo(-.120,.200,-.165,.140,-.182,.060)
  s.bezierCurveTo(-.190,.000,-.188,-.060,-.175,-.105)
  const edge=.030,body=new T.ExtrudeGeometry(s,{depth:.215-2*edge,bevelThickness:edge,bevelSize:edge*.8,bevelOffset:-edge*.8,bevelSegments:4,curveSegments:10})
  body.rotateY(-Math.PI/2).translate(x1-edge,y,z)
  add('Kast',body)
  const side=(g,at)=>g.rotateY(-Math.PI/2).translate(at,y-.004,z-.004)
  add('Ring',side(new T.TorusGeometry(.164,.0135,10,56).scale(1,1,.55),x0-.001))
  add('Schijf',side(new T.CylinderGeometry(.155,.160,.010,48).rotateX(Math.PI/2),x0+.001))
  add('Donker',side(new T.TorusGeometry(.068,.0012,6,40),x0-.0045))
  // The opening from which the hose comes, with its rim.
  const mouth=y+.105,front=z+.206
  add('Kast',soft(x0+.022,x1-.010,mouth-.050,mouth+.050,front-.05,front+.014,.018))
  add('Donker',soft(x0+.036,x1-.024,mouth-.034,mouth+.036,front-.01,front+.0155,.007))
  for(const dy of [.078,-.085])rod('Donker',V(x0+.036,mouth+dy-.012,front-.030),V(x0+.036,mouth+dy-.012,front+.002),.0065,12)
  // Hose end, coupling and spray lance.
  const h=xm+.004
  add('Zwart',new T.SphereGeometry(.025,18,12).translate(h-.006,mouth,front+.024))
  tube('Slang',[V(h-.004,mouth,front+.040),V(h+.003,mouth-.012,front+.064),V(h+.006,mouth-.050,front+.068)],.0088,{steps:12,sides:12})
  rod('Zwart',V(h+.006,mouth-.066,front+.068),V(h+.006,mouth-.040,front+.068),.0150,18)
  rod('Oranje',V(h+.006,mouth-.094,front+.068),V(h+.006,mouth-.066,front+.068),.0165,18)
  rod('Zwart',V(h+.006,mouth-.089,front+.068),V(h+.006,mouth-.071,front+.068),.0172,18)
  rod('Grijs',V(h+.006,mouth-.112,front+.069),V(h+.006,mouth-.094,front+.068),.0140,18)
  tube('Zwart',[V(h+.006,mouth-.108,front+.069),V(h+.007,mouth-.170,front+.071),V(h+.004,mouth-.225,front+.070),V(h-.006,mouth-.250,front+.072)],.0165,{steps:14,sides:14})
  rod('Oranje',V(h+.002,mouth-.236,front+.088),V(h+.002,mouth-.236,front+.070),.0065,10)
  tube('Grijs',[V(h-.004,mouth-.246,front+.072),V(h-.012,mouth-.268,front+.074),V(h-.018,mouth-.284,front+.080)],.0120,{steps:8,sides:12})
  const nose=V(-.25,-.86,.35).normalize(),from=V(h-.017,mouth-.280,front+.078)
  rod('Oranje',from,from.clone().addScaledVector(nose,.034),.014,24,.037)
  rod('Oranje',from.clone().addScaledVector(nose,.034),from.clone().addScaledVector(nose,.046),.037,24)
  rod('Zwart',from.clone().addScaledVector(nose,.046),from.clone().addScaledVector(nose,.052),.035,24)
  // Bracket on the wall, and the loop of hose that leads to the tap.
  add('Kast',soft(pipe-.150,pipe-.050,y-.10,y+.16,0,.030,.008),soft(pipe-.128,pipe-.072,y-.06,y+.12,.02,z-.14,.008))
  for(const s of [-1,1])rod('Rvs',V(pipe-.10+s*.034,y+.138,.029),V(pipe-.10+s*.034,y+.138,.034),.007,6)
  tube('Slang',[V(x0+.050,y+.13,z-.150),V(x0-.004,y+.145,z-.175),V(x0-.040,y+.07,z-.190),V(x0-.050,y-.06,z-.195),V(x0-.020,y-.20,z-.185),
    V(x0+.050,y-.265,z-.150),V(x0+.115,y-.262,z-.100),V(x0+.130,y-.215,z-.060)],.0072,{steps:46,sides:10})
  done()
}
