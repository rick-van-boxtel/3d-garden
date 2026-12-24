import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// The garage door after photographs: a cream frame on dark feet, a grey leaf with a low
// window above seven milled grooves, and a triangular steel stop on the wall to its left.
// Measurements are read from the photographs, so they are estimates. All positions are in
// the coordinates of garden.glb, `map` moves them along with the edited measurements.
export const door={left:2.16,right:3.20,sill:.085,top:2.55,frame:.053,stile:.125,
  window:[.994,2.365],grooves:[.862,.755,.645,.539,.432,.322,.206],hinges:[2.316,2.106,1.243,.348]}
const box=(a,b)=>new T.BoxGeometry(...a.map((v,k)=>b[k]-v)).translate(...a.map((v,k)=>(v+b[k])/2))
const rod=(a,b,r,n=12)=>{
  const from=new T.Vector3(...a),way=new T.Vector3(...b).sub(from),g=new T.CylinderGeometry(r,r,way.length(),n)
  return g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0,1,0),way.clone().normalize())).translate(...from.addScaledVector(way,.5))
}

// The lower panel from side view: flat with grooves of 16 mm wide and 6 mm deep.
// `milled` returns the grooves themselves, which lie in their own shade.
function panel(x0,x1,low,high,front,grooves,milled){
  const line=[[high,front]]
  for(const y of grooves)line.push([y+.008,front],[y+.005,front-.006],[y-.002,front-.006],[y-.008,front])
  line.push([low,front])
  const position=[],normal=[],uv=[],index=[]
  for(let i=1;i<line.length;i++){
    if((i%4!==1)!==milled)continue
    const [[y0,z0],[y1,z1]]=[line[i-1],line[i]],long=Math.hypot(y1-y0,z1-z0),n=position.length/3
    for(const [y,z] of [[y0,z0],[y1,z1]])for(const x of [x0,x1]){
      position.push(x,y,z);normal.push(0,(z1-z0)/long,(y0-y1)/long);uv.push(x,y)
    }
    index.push(n,n+2,n+1,n+1,n+2,n+3)
  }
  const g=new T.BufferGeometry().setIndex(index)
  for(const [name,values,size] of [['position',position,3],['normal',normal,3],['uv',uv,2]])g.setAttribute(name,new T.Float32BufferAttribute(values,size))
  return g
}

// Call after the measurements are applied and before openHouse takes the panes apart.
export function garageDoor(root,L,[X,Y]){
  const D=door,material={},x0=X(D.left),x1=X(D.right),inside=(x,y)=>x>x0-.006&&x<x1+.012&&y>Y(.13)&&y<Y(2.5)
  root.traverse(o=>{if(o.isMesh)material[o.material.name]??=o.material})
  for(const o of [...root.children]){
    if(!o.isMesh||!o.name.startsWith('Gevel_'))continue
    if(/^Gevel_Deur/.test(o.name)){root.remove(o);continue}
    const p=o.geometry.attributes.position
    if(/^Gevel_Glas/.test(o.name)){
      // The window of the real door reaches lower.
      for(let i=0;i<p.count;i++)if(p.getX(i)>x0&&p.getX(i)<x1&&p.getY(i)<Y(1.3))p.setY(i,Y(D.window[0]-.015))
    }else if(/^Gevel_(Rand|Kit|Metaal|Staal)/.test(o.name)){
      // The old handle, grooves, rubber and the round stop on the leaf.
      const old=o.geometry.index.array,keep=[]
      for(let i=0;i<old.length;i+=3)if(![0,1,2].every(k=>inside(p.getX(old[i+k]),p.getY(old[i+k]))))keep.push(old[i],old[i+1],old[i+2])
      if(!keep.length)root.remove(o)
      else if(keep.length<old.length)o.geometry.setIndex(keep)
    }
  }
  const zinc=material.Metaal.clone()
  zinc.name='Verzinkt'
  zinc.color.setRGB(.56,.62,.65)
  zinc.metalness=.35
  zinc.roughness=.45
  const white=material.Kader.clone()
  white.name='Wit kunststof'
  white.color.setRGB(.86,.86,.84)
  const add=(name,m,parts)=>{
    const mesh=new T.Mesh(mergeGeometries(parts),m)
    mesh.name='Garagedeur_'+name
    mesh.castShadow=mesh.receiveShadow=true
    root.add(mesh)
  }
  // Frame.
  const a=x0+D.frame,b=x1-D.frame,foot=Y(D.sill)+.08,head=Y(D.top)-D.frame,low=Y(D.sill)+.035
  add('Kozijn',material.Kader,[
    box([x0,foot,-.134],[a,Y(D.top),-.024]),box([b,foot,-.134],[x1,Y(D.top),-.024]),box([a,head,-.134],[b,Y(D.top),-.024])])
  // Leaf. The gap around it is dark.
  const gap=.004,front=-.036,back=-.105,l=a+gap,r=b-gap,u=l+D.stile,v=r-D.stile,top=head-gap,[w0,w1]=D.window.map(Y)
  add('Blad',material.Deur,[
    box([l,low,back],[u,top,front]),box([v,low,back],[r,top,front]),box([u,w1,back],[v,top,front-.0008]),
    box([u,low,back],[v,w0,front-.012]),panel(u,v,low,w0,front-.0008,D.grooves.map(Y),false),
    box([u,w0-.004,front-.03],[v,w0,front+.004])])
  const shade=material.Deur.clone()
  shade.name='Groef'
  shade.color.setRGB(.050,.059,.061)
  add('Groeven',shade,[panel(u,v,low,w0,front-.0008,D.grooves.map(Y),true)])
  const rubber=.007,z=[-.057,-.045]
  add('Rubber',material.Kit,[
    box([x0,Y(D.sill),-.134],[a,foot,-.023]),box([b,Y(D.sill),-.134],[x1,foot,-.023]),
    box([a,low,-.125],[l,head,-.075]),box([r,low,-.125],[b,head,-.075]),box([a,top,-.125],[b,head,-.075]),
    box([u,w0,z[0]],[u+rubber,w1,z[1]]),box([v-rubber,w0,z[0]],[v,w1,z[1]]),box([u,w0,z[0]],[v,w0+rubber,z[1]]),box([u,w1-rubber,z[0]],[v,w1,z[1]]),
    // Two drain slots under the window.
    ...[u+.065,v-.065].map(x=>box([x-.017,w0-.040,front-.006],[x+.017,w0-.031,front+.0004]))])
  // Hinges, handle and the eye for the hook.
  const steel=[],plate=v+D.stile*.52,grip=Y(1.155)
  for(const h of D.hinges){
    const y=Y(h)
    steel.push(rod([a+.001,y-.047,-.017],[a+.001,y+.047,-.017],.0065),box([a-.010,y-.045,-.026],[a+.013,y+.045,-.022]))
  }
  steel.push(box([plate-.024,Y(1.0),front],[plate+.024,Y(1.25),front+.009]),
    rod([plate,grip,front],[plate,grip,front+.052],.0095,16),rod([plate+.008,grip,front+.050],[plate-.118,grip,front+.050],.0095,16),
    rod([plate,Y(1.058),front],[plate,Y(1.058),front+.016],.011,16))
  const eye=[(u+v)/2,Y(.92),front]
  steel.push(rod(eye,[eye[0],eye[1],front+.012],.002),new T.TorusGeometry(.0065,.0016,8,20).rotateY(Math.PI/2).translate(eye[0],eye[1],front+.018))
  // The stop: one bent strip of 40 x 3 mm with a rubber buffer and a hook.
  const end=x0-.035,start=end-.286,y=Y(.905),strip=(p,q)=>{
    const long=Math.hypot(q[0]-p[0],q[1]-p[1])
    return new T.BoxGeometry(long+.003,.04,.003).rotateY(-Math.atan2(q[1]-p[1],q[0]-p[0])).translate((p[0]+q[0])/2,y,(p[1]+q[1])/2)
  }
  const tip=[start+.150,.128],bend=[start+.055,.004]
  steel.push(strip([start,.0025],[end,.0025]),strip(bend,[tip[0]-.008,tip[1]]),strip([tip[0]-.008,tip[1]],[tip[0]+.008,tip[1]]),strip([tip[0]+.008,tip[1]],[end,.004]))
  for(const x of [start+.018,end-.06])steel.push(new T.CylinderGeometry(.0085,.0085,.006,6).rotateX(Math.PI/2).translate(x,y,.007),rod([x,y,.004],[x,y,.013],.004))
  const hang=[start+.108,y-.010,.092],drop=hang[1]-.105
  steel.push(new T.TorusGeometry(.007,.0016,8,20).translate(hang[0],hang[1],hang[2]+.008),
    rod([hang[0],hang[1]-.006,hang[2]+.010],[hang[0],drop,hang[2]+.010],.0016,8),
    new T.TorusGeometry(.006,.0016,8,14,Math.PI*1.3).rotateZ(Math.PI*.95).translate(hang[0]+.006,drop,hang[2]+.010))
  add('Beslag',zinc,steel)
  // The buffer stands square on the side that faces the door.
  const arm=new T.Vector3(tip[1]-.004,0,end-tip[0]-.008).normalize(),from=[tip[0]+.022,y,tip[1]-.012]
  // A white switch hangs on the wall to the right of the door.
  const s=[x1+.165,Y(.71)]
  add('Wit',white,[rod(from,[from[0]+arm.x*.036,y,from[2]+arm.z*.036],.0155,20),
    box([s[0]-.041,s[1]-.041,0],[s[0]+.041,s[1]+.041,.038]),box([s[0]-.029,s[1]-.031,.038],[s[0]+.029,s[1]+.031,.043])])
}
