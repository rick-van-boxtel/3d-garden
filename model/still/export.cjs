// Dump the walk's scene: geometry in world space plus material descriptions.
const {chromium}=require('playwright'),fs=require('fs')
process.chdir(process.env.STILL??'/tmp/still')
;(async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
 const p=await b.newPage({viewport:{width:640,height:400}})
 p.on('console',m=>m.type()=='error'&&console.log(m.text()));p.on('pageerror',e=>console.log(String(e)))
 await p.goto('http://localhost:3111/wandelen.html?datum=2027-08-29&plek=tafel&wind=uit')
 await p.waitForFunction('window.wandeling',null,{timeout:500000})
 console.log('loaded')
 await p.evaluate(v=>{const s=document.querySelector('#time');s.value=v;s.dispatchEvent(new Event('input'))},1100)
 await p.waitForTimeout(800)
 const spots=await p.evaluate(()=>{const o={light:wandeling.light};return o})
 fs.mkdirSync('dump',{recursive:true})
 const list=await p.evaluate(()=>{
  const w=window.wandeling;w.scene.updateMatrixWorld(true);const out=[];window.D=[]
  const vis=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true}
  window.IM=new Map()
  const tex=t=>{if(!t||!t.image)return null;if(!IM.has(t.source.uuid))IM.set(t.source.uuid,t);return {id:t.source.uuid,rep:t.repeat.toArray(),off:t.offset.toArray(),rot:t.rotation,flipY:t.flipY,srgb:t.colorSpace}}
  w.scene.traverse(o=>{
   if(!o.isMesh||!vis(o)||!o.geometry.attributes.position)return
   const g=o.geometry,ms=[].concat(o.material)
   D.push(o)
   out.push({name:o.name,parent:o.parent.name,ud:Object.keys(o.userData),layer:o.userData.layer,matrix:o.matrixWorld.toArray(),im:!!o.isInstancedMesh,count:o.isInstancedMesh?o.count:g.instanceCount===Infinity?null:g.instanceCount,
    attrs:Object.fromEntries(Object.entries(g.attributes).map(([k,a])=>[k,[a.itemSize,a.count,a.array.constructor.name,!!a.isInterleavedBufferAttribute,a.normalized]])),index:g.index?.count??0,groups:g.groups,range:[g.drawRange.start,g.drawRange.count],
    mats:ms.map(m=>({name:m.name,type:m.type,color:m.color?.toArray(),rough:m.roughness,metal:m.metalness,vc:m.vertexColors,op:m.opacity,tr:m.transparent,side:m.side,alphaTest:m.alphaTest,emissive:m.emissive?.toArray(),ei:m.emissiveIntensity,map:tex(m.map),nmap:tex(m.normalMap),ns:m.normalScale?.toArray(),bmap:tex(m.bumpMap),bs:m.bumpScale,rmap:tex(m.roughnessMap),amap:tex(m.alphaMap)}))})
  });return out})
 for(let i=0;i<list.length;i++){
  const data=await p.evaluate(i=>{
   const o=D[i],g=o.geometry,r={}
   const b64=a=>{const u=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);let s='';for(let k=0;k<u.length;k+=32768)s+=String.fromCharCode(...u.subarray(k,k+32768));return btoa(s)}
   for(const [k,a] of Object.entries(g.attributes)){const f=new Float32Array(a.count*a.itemSize);for(let j=0;j<a.count;j++)for(let c=0;c<a.itemSize;c++)f[j*a.itemSize+c]=a.getComponent(j,c);r[k]=b64(f)}
   if(g.index)r.index=b64(Uint32Array.from(g.index.array))
   if(o.isInstancedMesh){r.instance=b64(o.instanceMatrix.array);if(o.instanceColor)r.instanceColor=b64(o.instanceColor.array)}
   return r},i)
  for(const [k,v] of Object.entries(data))fs.writeFileSync(`dump/${i}.${k}`,Buffer.from(v,'base64'))
 }
 const ims=await p.evaluate(()=>{const c=document.createElement('canvas'),out={}
  for(const [id,t] of IM){const im=t.image;c.width=im.width;c.height=im.height;const x=c.getContext('2d')
   if(im.data){const d=new Uint8ClampedArray(im.data);for(let i=3;i<d.length;i+=4)d[i]=d[i];const a=new ImageData(d,im.width,im.height);
     // keep alpha apart, because a canvas premultiplies
     const q=new Uint8ClampedArray(d);for(let i=3;i<q.length;i+=4)q[i]=255;x.putImageData(new ImageData(q,im.width,im.height),0,0);out[id]=c.toDataURL()
     for(let i=0;i<q.length;i+=4){q[i]=q[i+1]=q[i+2]=d[i+3]}x.putImageData(new ImageData(q,im.width,im.height),0,0);out[id+'_a']=c.toDataURL()}
   else{x.drawImage(im,0,0);out[id]=c.toDataURL()}}return out})
 for(const [k,v] of Object.entries(ims))fs.writeFileSync(`dump/${k}.png`,Buffer.from(v.split(',')[1],'base64'))
 const poses=await p.evaluate(async()=>{const o={};for(const s of document.querySelectorAll('[data-spot]')){s.click();s.click();await new Promise(r=>setTimeout(r,60));o[s.dataset.spot]=wandeling.pose};return o})
 fs.writeFileSync('dump/scene.json',JSON.stringify({list,light:spots.light,poses}))
 // Pictures of the walk itself, to compare
 await p.setViewportSize({width:1000,height:625})
 for(const s of ['tafel']){if(!poses[s])continue;await p.evaluate(v=>{wandeling.pose=v},poses[s]);await p.waitForTimeout(1500);await p.screenshot({path:`walk-${s}.jpg`,type:'jpeg'})}
 console.log(JSON.stringify(spots),JSON.stringify(poses));await b.close()
})()
