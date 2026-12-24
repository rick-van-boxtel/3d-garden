// Computes the light of the garden beforehand and writes walk/licht.bin.gz. Run this with
// `npm run licht` after changing a shape in the house, the garden or the design. If you
// forget, the walk still shows the right light, but every first visit takes seconds longer.
// Needs a browser: npm install --no-save playwright && npx playwright install chromium.
import {createServer} from 'node:http'
import {readFile,writeFile} from 'node:fs/promises'
import {gzipSync} from 'node:zlib'
import {createRequire} from 'node:module'

const {chromium}=createRequire(import.meta.url)('playwright')
const types={html:'text/html',js:'text/javascript',css:'text/css',webp:'image/webp',jpg:'image/jpeg'}
const server=createServer(async(request,response)=>{
  const name=new URL(request.url,'http://localhost').pathname
  try{
    const bytes=await readFile('dist'+name)
    response.writeHead(200,{'content-type':types[name.split('.').pop()]??'application/octet-stream'}).end(bytes)
  }catch{response.writeHead(404).end()}
})
await new Promise(done=>server.listen(0,done))
const browser=await chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})
try{
  const page=await browser.newPage({viewport:{width:120,height:200}})
  page.on('pageerror',e=>{throw e})
  await page.goto(`http://localhost:${server.address().port}/wandelen.html?wind=uit`)
  await page.waitForFunction(()=>window.wandeling,null,{timeout:300000,polling:300})
  const text=await page.evaluate(async()=>{
    if(!wandeling.freshLight)return null
    let s=''
    const bytes=wandeling.freshLight()
    for(let i=0;i<bytes.length;i+=32768)s+=String.fromCharCode(...bytes.subarray(i,i+32768))
    return btoa(s)
  })
  if(!text)console.log('walk/licht.bin.gz past nog bij het model')
  else{
    const bytes=gzipSync(Buffer.from(text,'base64'),{level:9})
    await writeFile('walk/licht.bin.gz',bytes)
    console.log(`walk/licht.bin.gz vernieuwd, ${Math.round(bytes.length/1000)} kB`)
  }
}finally{
  await browser.close()
  server.close()
}
