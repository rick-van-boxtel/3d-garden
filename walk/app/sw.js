// Lets the installed app open fast and without internet, see "Als app" in walk/README.md.
// The page always comes from the network first, so a new version shows right away. All its
// files carry a fingerprint in their address (?v=), so a stored copy is never out of date.
const box='tuin33.bestanden',page='wandelen.html',patience=4000

self.addEventListener('install',()=>self.skipWaiting())
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()))
self.addEventListener('fetch',e=>{
  const {request}=e,url=new URL(request.url)
  if(request.method!=='GET'||url.origin!==location.origin)return
  if(request.mode==='navigate')e.respondWith(url.pathname.endsWith('/'+page)?walk(request):other(request))
  else if(url.searchParams.has('v'))e.respondWith(file(request))
})

async function file(request){
  const store=await caches.open(box),found=await store.match(request.url)
  if(found)return found
  const response=await fetch(request)
  if(response.status===200)await store.put(request.url,response.clone()).catch(()=>{/* Storage is full. */})
  return response
}
async function walk(request){
  const stored=await(await caches.open(box)).match(page)
  if(!stored)return other(request)
  const fresh=fetch(request).then(r=>r.status<500?r:stored,()=>stored)
  return Promise.race([fresh,new Promise(done=>setTimeout(done,patience,stored))])
}
const other=request=>fetch(request).catch(()=>new Response(`<!doctype html><html lang="nl"><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>Geen internet · Tuin 33</title>
<body style="margin:0;min-height:100vh;display:grid;place-content:center;justify-items:center;gap:16px;padding:24px;box-sizing:border-box;text-align:center;background:#214f3b;color:#fff;font:600 17px/1.5 sans-serif">
Deze pagina heeft internet nodig.<a href="${page}" style="background:#d5efaa;color:#193f31;padding:12px 20px;border-radius:12px;text-decoration:none">Naar de wandeling</a>`,
  {status:503,headers:{'content-type':'text/html; charset=utf-8'}}))
