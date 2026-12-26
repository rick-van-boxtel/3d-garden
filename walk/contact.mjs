import {Vector3} from 'three'

// Only the extra structures need a soft footprint under suspended seats
// and table tops. Their roofs already block much of the sky, but the floor
// also loses some of the fill light that enters through the open sides.
function footprint(width,height,left,start,dx,dz,level){
  let map=new Uint8Array(width*height),temp=new Uint8Array(map.length)
  function project(a,b,c){
    const low=Math.min(a.y,b.y,c.y)-level
    if(low<.08||Math.max(a.y,b.y,c.y)-level>.82)return
    const u=b.x-a.x,v=b.z-a.z,w=c.x-a.x,h=c.z-a.z
    const det=u*h-w*v
    if(Math.abs(det)<1e-8)return
    const x0=Math.max(0,Math.ceil((Math.min(a.x,b.x,c.x)-left)/dx-.5))
    const x1=Math.min(width-1,Math.floor((Math.max(a.x,b.x,c.x)-left)/dx-.5))
    const z0=Math.max(0,Math.ceil((Math.min(a.z,b.z,c.z)-start)/dz-.5))
    const z1=Math.min(height-1,Math.floor((Math.max(a.z,b.z,c.z)-start)/dz-.5))
    // Keep the strongest occlusion, so neither the top and the bottom
    // of a seat nor a table overlapping a chair are counted twice.
    const shade=Math.round(255*.55/(1+2.6*low))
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
export function contacts(meshes,[width,height],[left,right,start,end],level,soft=false){
  const mask=new Uint8Array(width*height)
  const dx=(right-left)/width,dz=(end-start)/height,radius=.13
  const fill=soft&&footprint(width,height,left,start,dx,dz,level)
  function line(a,b){
    const x0=Math.max(0,Math.floor((Math.min(a.x,b.x)-radius-left)/dx))
    const x1=Math.min(width,Math.ceil((Math.max(a.x,b.x)+radius-left)/dx))
    const z0=Math.max(0,Math.floor((Math.min(a.z,b.z)-radius-start)/dz))
    const z1=Math.min(height,Math.ceil((Math.max(a.z,b.z)+radius-start)/dz))
    const u=b.x-a.x,v=b.z-a.z,length2=u*u+v*v
    for(let j=z0;j<z1;j++){
      const z=start+(j+.5)*dz-a.z
      for(let i=x0;i<x1;i++){
        const x=left+(i+.5)*dx-a.x
        const t=length2?Math.min(1,Math.max(0,(x*u+z*v)/length2)):0
        const d2=(x-u*t)**2+(z-v*t)**2
        if(d2>=radius*radius)continue
        // A tight core fades into a wider, weaker penumbra.
        const shade=.49*Math.exp(-d2/.00046)+.20*Math.exp(-d2/.0036)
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
export function gardenContacts(soil,size,bounds,{fixed,pergola,shelter}){
  for(const [meshes,map,channel] of [[fixed,0,3],[pergola,1,2],[shelter,1,3]]){
    const mask=contacts(meshes,size,bounds,.05+.022,map===1)
    for(let i=0;i<mask.length;i++)soil[map][4*i+channel]=mask[i]
  }
}
