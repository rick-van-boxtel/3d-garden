// The walk itself from exactly the same place, to compare.
const {chromium}=require('playwright'),fs=require('fs')
process.chdir(process.env.STILL??'/tmp/still')
;(async()=>{
 const b=await chromium.launch({args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
 const p=await b.newPage({viewport:{width:640,height:400}})
 await p.goto('http://localhost:3111/wandelen.html?datum=2027-08-29&plek=tafel&wind=uit')
 await p.waitForFunction('window.wandeling',null,{timeout:500000})
 await p.evaluate(()=>{const s=document.querySelector('#time');s.value=1100;s.dispatchEvent(new Event('input'))});await p.waitForTimeout(3000)
 for(const [n,w,h,t,shift] of [['breed',1600,1003,[6.15,3.9],.02],['staand',860,1787,[6.3,3.9],.12]]){
  const u=await p.evaluate(({w,h,t,shift})=>{const {renderer:r,scene:s}=wandeling;r.setAnimationLoop(null)
   let c;s.traverse(o=>{if(o.isPerspectiveCamera)c=o});const e=[5.35,1.36,.42]
   wandeling.pose={x:e[0],z:e[2],yaw:Math.atan2(-(t[0]-e[0]),-(t[1]-e[2])),pitch:0,sit:e[1]-.05};r.setPixelRatio(1);r.setSize(w,h,false)
   const n=.04,W=36/21*n,H=W*h/w,o=shift*W;c.updateProjectionMatrix=()=>{};c.projectionMatrix.makePerspective(-W/2,W/2,H/2+o,-H/2+o,n,110);c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
   s.updateMatrixWorld(true);r.render(s,c);r.render(s,c);return r.domElement.toDataURL('image/jpeg',.93)},{w,h,t,shift})
  fs.writeFileSync(`walk_${n}.jpg`,Buffer.from(u.split(',')[1],'base64'))
 }
 await b.close()})()
