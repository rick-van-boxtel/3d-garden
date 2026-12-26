import {Vector3} from 'three'
import {front,kitchenWindow} from './house-plan.mjs'

// A horizontal estimate of where the diffuse shadow extends. The main
// light maps still integrate the visible sky and glazing. Direct sunlight
// has its own moving shadow map. Only the near-field correction uses this.
function away(x,z,spread){
  const length=Math.hypot(x,z,spread)
  return [x/length,z/length]
}

export function roomDirection(L){
  const centre=(L.glass+L.end)/2,kitchen=(kitchenWindow.x1+kitchenWindow.x2)/2
  return (x,z)=>{
    const fromGarden=away(x-centre,z+.2,(L.end-L.glass)/2)
    const fromStreet=away(x-kitchen,z+front,1.3)
    // The hall screens the front window from the seating area.
    const blend=Math.max(0,Math.min(1,(-z-5.5)/3))
    return fromGarden.map((v,i)=>v*(1-blend)+fromStreet[i]*blend)
  }
}

export function gardenDirections(L,{shelter,pergola}){
  // The terrace faces the lawn, with a solid wall behind it. The shelter
  // has two open sides at its low x and low z edges. Near either opening
  // its contribution is larger. The unroofed garden retains broad sky light.
  const centre=pergola.x+pergola.width/2
  return {
    fixed:(x,z)=>away(x-(L.left+L.X)/2,z-L.D/2,L.D),
    pergola:(x,z)=>away(x-centre,z-L.gz,pergola.width*.48),
    shelter:(x,z)=>{
      const across=(x-shelter.x)/shelter.width,depth=(z-shelter.z)/shelter.depth
      return away(1+depth-across,1+across-depth,1)
    }
  }
}
const diffuse=()=>[0,0]

// Only the extra structures need a soft footprint under suspended seats
// and table tops. Their roofs already block much of the sky, but the floor
// also loses some of the fill light that enters through the open sides.
function footprint(width,height,left,start,dx,dz,level,direction){
  let map=new Uint8Array(width*height),temp=new Uint8Array(map.length)
  function project(a,b,c){
    const low=Math.min(a.y,b.y,c.y)-level
    if(low<.08||Math.max(a.y,b.y,c.y)-level>.82)return
    // Shift each vertex rather than the triangle centre to keep shared
    // edges joined, including on the rounded seats.
    for(const point of [a,b,c]){
      const [x,z]=direction(point.x,point.z),shift=.40*(point.y-level)
      point.x+=x*shift
      point.z+=z*shift
    }
    const u=b.x-a.x,v=b.z-a.z,w=c.x-a.x,h=c.z-a.z
    const det=u*h-w*v
    if(Math.abs(det)<1e-8)return
    const x0=Math.max(0,Math.ceil((Math.min(a.x,b.x,c.x)-left)/dx-.5))
    const x1=Math.min(width-1,Math.floor((Math.max(a.x,b.x,c.x)-left)/dx-.5))
    const z0=Math.max(0,Math.ceil((Math.min(a.z,b.z,c.z)-start)/dz-.5))
    const z1=Math.min(height-1,Math.floor((Math.max(a.z,b.z,c.z)-start)/dz-.5))
    // Keep the strongest occlusion, so neither the top and the bottom
    // of a seat nor a table overlapping a chair are counted twice.
    const shade=Math.round(255*.47/(1+2.6*low))
    for(let j=z0;j<=z1;j++)for(let i=x0;i<=x1;i++){
      const x=left+(i+.5)*dx-a.x,z=start+(j+.5)*dz-a.z
      const s=(x*h-z*w)/det,t=(z*u-x*v)/det
      if(s>=0&&t>=0&&s+t<=1)map[j*width+i]=Math.max(map[j*width+i],shade)
    }
  }
  // Two box blurs in metres, independent of the garden aspect ratio.
  function blur(span,lines,step,stride,r){
    for(let line=0;line<lines;line++){
      const base=line*stride
      let sum=0
      for(let i=-r;i<span;i++){
        if(i+r<span)sum+=map[base+(i+r)*step]
        if(i>r)sum-=map[base+(i-r-1)*step]
        if(i>=0)temp[base+i*step]=Math.round(sum/(2*r+1))
      }
    }
    const swap=map
    map=temp
    temp=swap
  }
  return {project,apply(mask){
    for(let pass=0;pass<2;pass++){
      blur(width,height,1,width,Math.round(.16/dx))
      blur(height,width,width,1,Math.round(.16/dz))
    }
    for(let i=0;i<mask.length;i++)mask[i]+=Math.round((1-mask[i]/255)*map[i])
  }}
}

// Slice the actual feet, posts and walls just above the floor, clear of the
// rug and tile joints. Use metres even when the map has non-square texels.
// The nearest contour wins: extra triangles or two meeting faces must never
// darken the same spot twice. Zero means no extra occlusion.
export function contacts(meshes,[width,height],[left,right,start,end],level,soft=false,direction=diffuse){
  const mask=new Uint8Array(width*height)
  const dx=(right-left)/width,dz=(end-start)/height,radius=.13
  const fill=soft&&footprint(width,height,left,start,dx,dz,level,direction)
  function line(a,b){
    const x0=Math.max(0,Math.floor((Math.min(a.x,b.x)-radius-left)/dx))
    const x1=Math.min(width,Math.ceil((Math.max(a.x,b.x)+radius-left)/dx))
    const z0=Math.max(0,Math.floor((Math.min(a.z,b.z)-radius-start)/dz))
    const z1=Math.min(height,Math.ceil((Math.max(a.z,b.z)+radius-start)/dz))
    if(x1<=x0||z1<=z0)return
    const u=b.x-a.x,v=b.z-a.z,length2=u*u+v*v
    const [sx,sz]=direction((a.x+b.x)/2,(a.z+b.z)/2)
    for(let j=z0;j<z1;j++){
      const z=start+(j+.5)*dz-a.z
      for(let i=x0;i<x1;i++){
        const x=left+(i+.5)*dx-a.x
        const t=length2?Math.min(1,Math.max(0,(x*u+z*v)/length2)):0
        const rx=x-u*t,rz=z-v*t,d2=rx*rx+rz*rz
        if(d2>=radius*radius)continue
        // A thin seam at the actual contact. Let the broader falloff
        // extend away from the opening, suppress it on the lit side.
        const facing=(sx*rx+sz*rz)/Math.sqrt(d2+.00008)
        const shade=.36*Math.exp(-d2/.00014)+Math.max(0.,.065+.24*facing)*Math.exp(-d2/.0025)
        const k=j*width+i
        mask[k]=Math.max(mask[k],Math.round(255*shade))
      }
    }
  }

  const a=new Vector3(),b=new Vector3(),c=new Vector3(),p=new Vector3(),q=new Vector3()
  function section(single,other,third){
    p.lerpVectors(single,other,(level-single.y)/(other.y-single.y))
    q.lerpVectors(single,third,(level-single.y)/(third.y-single.y))
    line(p,q)
  }
  for(const {geometry,matrixWorld} of meshes){
    const {index,attributes:{position}}=geometry
    const count=index?index.count:position.count
    const read=(point,i)=>point.fromBufferAttribute(position,index?index.getX(i):i).applyMatrix4(matrixWorld)
    for(let i=0;i<count;i+=3){
      read(a,i)
      read(b,i+1)
      read(c,i+2)
      const low=a.y<level,mid=b.y<level,last=c.y<level
      if(low===mid&&mid===last){
        if(fill&&!low)fill.project(a,b,c)
        continue
      }
      if(low===mid)section(c,a,b)
      else if(low===last)section(b,a,c)
      else section(a,b,c)
    }
  }
  if(fill)fill.apply(mask)
  return mask
}

// Store the three independent groups in unused channels of the two sky maps.
// The phase pass already selects which structures are visible.
export function gardenContacts(soil,size,bounds,casters,directions={}){
  for(const [group,map,channel] of [['fixed',0,3],['pergola',1,2],['shelter',1,3]]){
    const mask=contacts(casters[group],size,bounds,.05+.022,map===1,directions[group])
    for(let i=0;i<mask.length;i++)soil[map][4*i+channel]=mask[i]
  }
}
