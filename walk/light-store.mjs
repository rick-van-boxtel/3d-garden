// Where the outcome of bake.mjs is kept: the file that the build ships and, for a garden
// with its own measurements, the storage of this device.
const box='tuin33.licht',place='licht'

// Some servers unpack the file on the way, so look at the first bytes. This stays away from
// Blobs: Chrome sometimes fails to read one of several megabytes back.
export async function unzipped(bytes){
  if(bytes[0]!==0x1f||bytes[1]!==0x8b)return bytes
  const open=new Response(bytes).body.pipeThrough(new DecompressionStream('gzip'))
  return new Uint8Array(await new Response(open).arrayBuffer())
}
export function lightStore(url){
  // Start right away, the file is needed as soon as the model stands.
  const shipped=fetch(url).then(r=>r.ok?r.arrayBuffer():null).then(b=>b&&unzipped(new Uint8Array(b))).catch(()=>null)
  return {
    sources:[()=>shipped,async()=>{
      try{
        const found=await(await caches.open(box)).match(place)
        return found?new Uint8Array(await found.arrayBuffer()):null
      }catch{return null}
    }],
    async save(bytes){
      try{await(await caches.open(box)).put(place,new Response(bytes))}catch{/* Compute it again next time. */}
    }
  }
}
