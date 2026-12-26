import * as T from 'three'
import {fineDining,fineLounge} from './furnishing.mjs'
import {timber,fittings} from './joinery.mjs'
import {staves} from './cloth.mjs'

// The grain of the oak without its colour, for the black timber.
function stained({image}){
  const c=document.createElement('canvas')
  c.width=image.width;c.height=image.height
  const g=c.getContext('2d')
  g.drawImage(image,0,0)
  const picture=g.getImageData(0,0,c.width,c.height),{data}=picture
  for(let i=0;i<data.length;i+=4){
    const v=Math.min(255,Math.max(60,188+1.5*((data[i]+data[i+1]+data[i+2])/3-142)))
    data[i]=data[i+1]=data[i+2]=v
  }
  g.putImageData(picture,0,0)
  const map=new T.CanvasTexture(c)
  map.flipY=false
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}

// Everything the design layer needs to draw furniture and timber up close.
export function craft({floor,douglas,nerf,mat},maps){
  const cloth=(color,normal=.75)=>new T.MeshStandardMaterial({color,defines:{WOVEN:''},map:maps['weef-tint'],normalMap:maps.weef,
    normalScale:new T.Vector2(normal,-normal),roughness:.96})
  const metal=(color,roughness,metalness=.75)=>new T.MeshStandardMaterial({color,roughness,metalness})
  const {top,sawn}=staves(floor,maps.kops)
  const materials={
    Stof:cloth(0xeee2d5),Bies:cloth(0xc3b19f,.4),Zitstof:cloth(0xf3e9d9),Zitbies:cloth(0xc9bba7,.4),
    Koord:new T.MeshStandardMaterial({color:0x7d7963,roughness:.93,normalMap:maps.cord,normalScale:new T.Vector2(.9,.9)}),
    Wikkel:new T.MeshStandardMaterial({color:0x757159,roughness:.93}),
    Blad:new T.MeshStandardMaterial({map:top,bumpMap:top,bumpScale:.5,roughness:.52}),
    Latten:new T.MeshStandardMaterial({map:floor,bumpMap:floor,bumpScale:.5,color:0xf3e3d2,roughness:.60}),
    Kopblad:new T.MeshStandardMaterial({map:sawn,color:0xdac6b2,roughness:.72}),
    Kops:new T.MeshStandardMaterial({vertexColors:true,map:maps.kops,roughness:.88}),
    // Powder coating: a fine matt grain, no bare metal.
    Stel:new T.MeshStandardMaterial({color:0x2f3630,roughness:.58,roughnessMap:mat}),
    Zand:new T.MeshStandardMaterial({color:0xd7c8b0,roughness:.62}),
    Groef:new T.MeshStandardMaterial({color:0x38251a,roughness:.95}),
    Bout:metal(0x23272a,.5,.6),Beslag:metal(0x25292b,.55,.5),Schroef:metal(0xaeb2b0,.38),Rvs:metal(0xb9bfc0,.32),
    Metaal:metal(0xb9bfc0,.34)
  }
  function finish(all){
    Object.assign(all,materials)
    for(let i=0;i<5;i++){
      const oak=all['Eik'+i]
      Object.assign(oak,{vertexColors:true,map:douglas,normalMap:nerf,roughnessMap:mat,roughness:.92})
      oak.normalScale.set(.78,-.78)
    }
    // Black stain leaves the grain visible.
    all.Frame.color.set(0x474c4a)
    Object.assign(all.Frame,{map:stained(douglas),metalness:0,roughness:.72,normalMap:nerf,roughnessMap:mat})
    all.Frame.normalScale.set(.42,-.42)
  }
  return {finish,sets:{pergola:fineDining,shelter:fineLounge},timber,fittings}
}
