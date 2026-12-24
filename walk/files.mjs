// build.mjs puts a list in the page with a fingerprint for every file the walk uses.
let list
const read=page=>page.querySelector('#files')?.textContent
export function files(){
  return list??=typeof document==='undefined'?{}:JSON.parse(read(document)??'{}')
}
// The address changes with the contents, so a stored copy is never out of date.
export const versioned=(name,all=files())=>all[name]?name+'?v='+all[name]:name
// Files in the store that this version of the walk does not use.
export const outdated=(stored,wanted)=>stored.filter(url=>!wanted.includes(url))

const box='tuin33.bestanden',page='wandelen.html'
async function latest(){
  const response=await fetch(page,{cache:'no-store'})
  if(!response.ok)return null
  const text=await response.clone().text()
  const found=read(new DOMParser().parseFromString(text,'text/html'))
  return found?{response,same:found===read(document)}:null
}
// Keep everything on the device for a visit without internet. The page goes last, so a
// stored page always has all its files.
async function keep(response,skip){
  const store=await caches.open(box),absolute=name=>new URL(name,location.href).href
  const names=Object.keys(files()).filter(name=>!skip.includes(name)).map(name=>absolute(versioned(name)))
  const present=(await store.keys()).map(request=>request.url)
  for(const url of names.filter(url=>!present.includes(url))){
    const found=await fetch(url,{cache:'force-cache'})
    if(!found.ok)throw Error(url+' '+found.status)
    await store.put(url,found)
  }
  await store.put(page,response)
  for(const url of outdated(present,[...names,absolute(page)]))await store.delete(url)
}
export function installable(button){
  let offer
  addEventListener('beforeinstallprompt',e=>{
    e.preventDefault()
    offer=e
    button.hidden=false
  })
  button.onclick=()=>{
    offer?.prompt()
    offer=null
    button.hidden=true
  }
  addEventListener('appinstalled',()=>button.hidden=true)
}
// Call this once the garden is visible, so it does not slow down loading.
export async function stayCurrent(notice,skip){
  if(!('serviceWorker' in navigator)||!files()[page.replace('html','js')])return
  const check=async()=>{
    const found=await latest()
    if(!found)return
    if(found.same)await keep(found.response,skip)
    else notice.hidden=false
  }
  let left=0
  notice.onclick=()=>location.reload()
  document.addEventListener('visibilitychange',async()=>{
    if(document.hidden){left=Date.now();return}
    const away=Date.now()-left
    if(away<60000)return
    await check().catch(()=>{/* No internet, try again next time. */})
    // After half an hour nobody is in the middle of comparing something.
    if(!notice.hidden&&away>1800000)location.reload()
  })
  try{
    await navigator.serviceWorker.register('sw.js')
    if(matchMedia('(display-mode: standalone)').matches)navigator.storage?.persist?.()
    await check()
  }catch{/* The walk works without a copy on the device. */}
}
