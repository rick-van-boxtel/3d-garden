import * as T from 'three'
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js'

// The lantern next to the garage door after photographs: a black square cage with a glass
// tube, a visible filament bulb and a motion sensor below. Sizes are estimates.
// `lamp` holds the place of the bulb and, in w, how brightly it burns.
export const lamp={value:new T.Vector4(0,0,0,0)}
const box=(w,h,d,x,y,z)=>new T.BoxGeometry(w,h,d).translate(x,y,z)
const tube=(r,h,x,y,z,n=24)=>new T.CylinderGeometry(r,r,h,n).translate(x,y,z)

// Call after the measurements are applied, before the materials are replaced.
export function lantern(root,L){
  const x=L.greyEnd+.23,y=L.doorTop-.26,z=.088,near=(p,i)=>p.getX(i)>x-.12&&p.getX(i)<x+.12&&p.getY(i)>y-.5&&p.getY(i)<y+.12
  let steel=null
  // Take out the lamp with the slats.
  for(const o of [...root.children]){
    if(!o.isMesh||!/^Gevel_(Staal|Licht)/.test(o.name))continue
    if(o.material.name==='Staal')steel=o.material
    const p=o.geometry.attributes.position,old=o.geometry.index.array,keep=[]
    for(let i=0;i<old.length;i+=3)if(![0,1,2].every(k=>near(p,old[i+k])))keep.push(old[i],old[i+1],old[i+2])
    if(!keep.length)root.remove(o)
    else if(keep.length<old.length)o.geometry.setIndex(keep)
  }
  const add=(name,material,parts,solid=true)=>{
    const mesh=new T.Mesh(mergeGeometries(parts),material)
    mesh.name='Lantaarn_'+name
    mesh.castShadow=mesh.receiveShadow=solid
    root.add(mesh)
    return mesh
  }
  const black=(steel??new T.MeshStandardMaterial()).clone()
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
    burn(on){
      lamp.value.w=on
      bulb.color.setRGB(.30+.90*on,.23+.60*on,.15+.20*on)
      glass.emissiveIntensity=.9*on
      glass.opacity=.16+.10*on
    },
  }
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
    shader.uniforms.lamp=lamp
    shader.vertexShader='varying vec3 lampPlace,lampFace;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
      lampPlace=(modelMatrix*vec4(transformed,1.)).xyz;
      lampFace=mat3(modelMatrix)*objectNormal;`)
    shader.fragmentShader='uniform vec4 lamp;\nvarying vec3 lampPlace,lampFace;\n'+shader.fragmentShader.replace('#include <opaque_fragment>',`
      vec3 toLamp=lamp.xyz-lampPlace;
      float lampFar=dot(toLamp,toLamp)+.012;
      // The bulb is not a point, so light also grazes the wall further away.
      float lampFall=(max(0.,dot(normalize(lampFace),toLamp/sqrt(lampFar)))*.75+.12)/lampFar;
      outgoingLight+=diffuseColor.rgb*vec3(1.,.50,.17)*lamp.w*min(6.,.11*lampFall)*step(-.02,lampPlace.z);
      #include <opaque_fragment>`)
  }
  m.customProgramCacheKey=()=>key+' lamp'
  return m
}
