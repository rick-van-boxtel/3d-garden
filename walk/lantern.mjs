import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// The two lamps on the facade. The lantern next to the garage door after photographs: a black square cage with a glass
// tube, a visible filament bulb and a motion sensor below. Sizes are estimates.
// `lamp` holds the place of the bulb and, in w, how brightly it burns.
export const lamp={value:new T.Vector4(0,0,0,0)}
// The black cube next to the sliding door, open above and below.
export const cube={value:new T.Vector4(0,0,0,0)},cubeSize=.11
const box=(w,h,d,x,y,z)=>new T.BoxGeometry(w,h,d).translate(x,y,z)
const tube=(r,h,x,y,z,n=24)=>new T.CylinderGeometry(r,r,h,n).translate(x,y,z)

// Take out the parts of the exported lamps for which `near` holds. Returns their steel.
function clear(root,near){
  let steel=null
  for(const o of [...root.children]){
    if(!o.isMesh||!/^Gevel_(Staal|Licht)/.test(o.name))continue
    if(o.material.name==='Staal')steel=o.material
    const p=o.geometry.attributes.position,old=o.geometry.index.array,keep=[]
    for(let i=0;i<old.length;i+=3)if(![0,1,2].every(k=>near(p.getX(old[i+k]),p.getY(old[i+k]))))keep.push(old[i],old[i+1],old[i+2])
    if(!keep.length)root.remove(o)
    else if(keep.length<old.length)o.geometry.setIndex(keep)
  }
  return steel??new T.MeshStandardMaterial()
}
const adder=(root,prefix)=>(name,material,parts,solid=true)=>{
  const mesh=new T.Mesh(mergeGeometries(parts),material)
  mesh.name=prefix+name
  mesh.castShadow=mesh.receiveShadow=solid
  root.add(mesh)
  return mesh
}

// Call after the measurements are applied, before the materials are replaced.
export function lantern(root,L){
  const x=L.greyEnd+.23,y=L.doorTop-.26,z=.088,add=adder(root,'Lantaarn_')
  const steel=clear(root,(a,b)=>Math.abs(a-x)<.12&&b>y-.5&&b<y+.12)
  const black=steel.clone()
  black.name='Lantaarn'
  black.color.setRGB(.020,.021,.023)
  black.metalness=.1
  black.roughness=.6
  const half=.065
  add('Frame',black,[
    box(.144,.018,.144,x,y+.101,z),box(.144,.013,.144,x,y-.1035,z),
    ...[[-1,-1],[1,-1],[-1,1],[1,1]].map(([a,b])=>box(.014,.2,.014,x+a*half,y,z+b*half)),
    ...[-1,1].flatMap(a=>[box(.13,.012,.010,x,y+.087,z+a*half),box(.010,.012,.13,x+a*half,y+.087,z)]),
    tube(.031,.016,x,y+.118,z),tube(.021,.046,x,y+.069,z),
    box(.105,.080,.022,x,y-.150,.011),box(.082,.056,.068,x,y-.138,.050)])
  const white=new T.MeshStandardMaterial({color:0xe9e7e0,roughness:.5})
  white.name='Sensor'
  add('Sensor',white,[new T.SphereGeometry(.011,16,10).translate(x,y-.130,.084),tube(.020,.005,x,y+.044,z)])
  const bulb=new T.MeshBasicMaterial()
  bulb.name='Gloeilamp'
  const pear=[[.012,.043],[.013,.034],[.017,.018],[.0235,-.010],[.028,-.036],[.0275,-.050],[.022,-.064],[.012,-.072],[0,-.074]]
  add('Gloeilamp',bulb,[new T.LatheGeometry(pear.map(p=>new T.Vector2(...p)).reverse(),24).translate(x,y,z)],false)
  const glass=new T.MeshStandardMaterial({color:0x9a9384,roughness:.12,transparent:true,opacity:.16,depthWrite:false,side:T.DoubleSide,emissive:0xff8a30,emissiveIntensity:0})
  glass.name='Lantaarnglas'
  add('Glas',glass,[new T.CylinderGeometry(.050,.050,.165,32,1,true).translate(x,y-.012,z)],false)
  lamp.value.set(x,y-.03,z,0)
  return {
    // From 0, off, to 1. The sensor switches it on at dusk and on a dark day.
    burn(on,dark){
      lamp.value.w=on*(.65+.35*dark)
      bulb.userData.varies=true
      bulb.color.setRGB(.30+.90*on,.23+.60*on,.15+.20*on)
      glass.emissiveIntensity=.9*on
      glass.opacity=.16+.10*on
    },
  }
}

// The cube throws its light up and down along the wall, in the shape of an hourglass.
export function wallCube(root,L,[X]){
  const x=X(8.865),add=adder(root,'Kubus_')
  const h=L.doorTop-.26,s=cubeSize/2,wall=.003,z=s+.004
  const steel=clear(root,(a,b)=>Math.abs(a-x)<.13&&b>h-.51&&b<h+.1).clone()
  steel.name='Kubuslamp'
  steel.color.setRGB(.022,.023,.026)
  steel.metalness=.1
  steel.roughness=.55
  // Four thin sides, a bridge with the electronics at the back and a screw in front.
  add('Huis',steel,[
    box(2*s,2*s,wall,x,h,z+s-wall/2),box(2*s,2*s,wall,x,h,.004),
    ...[-1,1].map(a=>box(wall,2*s,2*s,x+a*(s-wall/2),h,z)),
    box(2*s-.008,.052,.036,x,h,.024),tube(.0035,.003,0,0,0,12).rotateX(Math.PI/2).translate(x+.012,h+.012,z+s+.001)])
  const light=new T.MeshBasicMaterial()
  light.name='Kubuslicht'
  add('Licht',light,[tube(.017,.060,0,0,0,20).rotateX(Math.PI/2).translate(x,h,z+.018)],false)
  cube.value.set(x,h,z,0)
  // In daylight its beams are hardly visible on the wall.
  return {burn(on,dark){
    cube.value.w=on*(.22+.78*dark)
    light.userData.varies=true
    light.color.setRGB(.30+.95*on,.27+.70*on,.20+.30*on)
  }}
}

// How brightly the lantern burns for the height of the sun (its sine) and the clouds.
export const burning=(height,cloud)=>1-T.MathUtils.smoothstep(height,.02+.20*cloud,.09+.30*cloud)

// Let a surface near the lantern catch its light. A real lamp in the scene would cost
// time on every material of the garden.
export function lit(m){
  if(m.userData.lit)return m
  m.userData.lit=true
  const before=m.onBeforeCompile,key=m.customProgramCacheKey()
  m.onBeforeCompile=(shader,renderer)=>{
    before.call(m,shader,renderer)
    Object.assign(shader.uniforms,{lamp,cube})
    shader.vertexShader='varying vec3 lampPlace,lampFace;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      lampPlace=(modelMatrix*vec4(transformed,1.)).xyz;
      lampFace=mat3(modelMatrix)*objectNormal;`)
    shader.fragmentShader='uniform vec4 lamp,cube;\nvarying vec3 lampPlace,lampFace;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 toLamp=lamp.xyz-lampPlace;
      float lampFar=dot(toLamp,toLamp)+.012;
      // The bulb is not a point, so light also grazes the wall further away.
      float lampFall=(max(0.,dot(normalize(lampFace),toLamp/sqrt(lampFar)))*.75+.12)/lampFar;
      outgoingLight+=diffuseColor.rgb*vec3(1.,.50,.17)*lamp.w*min(6.,.11*lampFall)*step(-.02,lampPlace.z);
      // Hourglass: as wide as the cube at its openings, wider and softer further away.
      vec3 fromCube=lampPlace-cube.xyz;
      float cubeFar=max(0.,abs(fromCube.y)-${(cubeSize/2).toFixed(3)}),cubeWide=${(cubeSize/2).toFixed(3)}+cubeFar*.62;
      float cubeSide=max(abs(fromCube.x),abs(fromCube.z)-.02)/cubeWide;
      float cubeBeam=(1.-smoothstep(.72-.25*min(1.,cubeFar),1.06,cubeSide))*(1.-.45*cubeSide*cubeSide)*step(.001,cubeFar);
      outgoingLight+=diffuseColor.rgb*vec3(1.,.66,.28)*cube.w*cubeBeam*min(2.6,.40/pow(cubeFar+.17,1.6))*step(-.02,lampPlace.z);
      #include <opaque_fragment>`)
  }
  m.customProgramCacheKey=()=>key+' lamp'
  return m
}
