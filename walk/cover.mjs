import * as T from 'three'
import {present,shadeSet,stands} from '../shade.mjs'

// Knitted cloth: a fine weave that lets some sun through to the underside.
function weave(){
  const size=64,bytes=new Uint8Array(size*size*4)
  let seed=5
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    seed=Math.imul(seed,1664525)+1013904223>>>0
    const value=(y%8<2?196:232)+(x%4<1?-16:6)+(seed>>>28)
    bytes.set([value,value,value,255],(y*size+x)*4)
  }
  const map=new T.DataTexture(bytes,size,size)
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.magFilter=T.LinearFilter
  map.minFilter=T.LinearMipmapLinearFilter
  map.generateMipmaps=true
  map.anisotropy=4
  map.colorSpace=T.SRGBColorSpace
  map.needsUpdate=true
  return map
}
function cloth(repeat){
  const map=weave()
  map.repeat.set(...repeat)
  const m=new T.MeshStandardMaterial({color:0xe2d3b6,map,side:T.DoubleSide,roughness:.95})
  m.onBeforeCompile=shader=>{
    // The light is already shadowed here, so battens and leaves show on the cloth.
    shader.fragmentShader=shader.fragmentShader.replace('#include <lights_fragment_begin>',
      `#include <lights_fragment_begin>
      #if NUM_DIR_LIGHTS == 1
        float through=max(0.,-dot(geometryNormal,directLight.direction));
        reflectedLight.directDiffuse+=through*directLight.color*diffuseColor.rgb*vec3(.17,.155,.125);
      #endif`)
  }
  return m
}

// Temporary shade under the pergola. Each option is built when it is first shown.
export function temporaryShade(plan){
  const root=new T.Group(),built={}
  const plain=(color,more)=>new T.MeshStandardMaterial({color,roughness:.6,...more})
  const materials={Kabel:plain(0xaab1b1,{metalness:.6,roughness:.4}),Stok:plain(0xc9ccc8,{metalness:.45,roughness:.42})}
  const sheets={harmonica:cloth([140,60]),spandoek:cloth([100,60])}
  function show(kind,position,size,date,pergola){
    const visible=pergola&&present(kind,date),key=[kind,kind==='harmonica'&&position,size].join()
    if(visible&&!built[key]){
      built[key]=shadeSet(kind,plan,stands[position],size).map(({material,geometry})=>{
        const mesh=new T.Mesh(geometry,material==='Doek'?sheets[kind]:materials[material])
        mesh.castShadow=mesh.receiveShadow=true
        root.add(mesh)
        return mesh
      })
    }
    for(const [name,meshes] of Object.entries(built))for(const mesh of meshes)mesh.visible=visible&&name===key
    return visible
  }
  return {root,show}
}
