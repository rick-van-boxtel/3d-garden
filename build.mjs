import {interiorPage} from './model/interior/page.mjs'
import {roomPage} from './model/light/room-page.mjs'
import {lightPage} from './model/light/page.mjs'
import {pack} from './walk/pack.mjs'
import { build } from 'esbuild'
import { createHash } from 'node:crypto'
import { gzipSync } from 'node:zlib'
import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'

await build({entryPoints:['viewer.js'], bundle:true, minify:true, outfile:'viewer.min.js'})
// Deploy only the runtime assets. Keep Blender and source files outside the web root.
await mkdir('dist/renders',{recursive:true})
const images=(await readdir('renders')).filter(name=>name.endsWith('.webp'))
const assets=['index.html','contactschaduwen.html','gras.html','hout.html','vergelijk.css','vergelijk.js','manrope.woff2','viewer.css','viewer.min.js','garden.glb','LICENSES.txt',
              ...images.map(name=>'renders/'+name)]
await Promise.all(assets.map(name=>copyFile(name,'dist/'+name)))
await copyFile('model/maps/meubelhout.jpg','dist/meubelhout.jpg')
// Serve compressed bytes even on hosts that skip compression for binary assets.
const glb=await readFile('garden.glb')
await writeFile('dist/garden.glb.gz',gzipSync(glb,{level:6}))
await writeFile('dist/licht.html',await lightPage())
await writeFile('dist/woonkamer.html',await roomPage())
await writeFile('dist/daglicht.html',await interiorPage())
await mkdir('dist/maps',{recursive:true})
const maps=(await readdir('walk/maps')).filter(name=>name.endsWith('.webp'))
await Promise.all(maps.map(name=>copyFile('walk/maps/'+name,'dist/maps/'+name)))
// The walk loads a compact copy of the model. See walk/pack.mjs.
const compact=pack(glb)
await writeFile('dist/wandelen.bin',compact)
const zipped=gzipSync(compact,{level:9})
await writeFile('dist/wandelen.bin.gz',zipped)
// The light of bake.mjs, computed beforehand by bake-light.mjs.
await copyFile('walk/licht.bin.gz','dist/licht.bin.gz')
// The plainer versions for a headset, see lighter.mjs. Made by the same script.
await copyFile('walk/bril.bin.gz','dist/bril.bin.gz')
// Separate entry so the planner does not load the walk or its material maps.
await build({entryPoints:['walk/main.mjs'],bundle:true,minify:true,outfile:'dist/wandelen.js',
  define:{MODEL_SIZES:JSON.stringify({raw:compact.length,zipped:zipped.length})}})
// Give every file of the walk an address that changes with its contents. See walk/files.mjs.
const prints={}
async function print(name){
  prints[name]=createHash('sha256').update(await readFile('dist/'+name)).digest('hex').slice(0,12)
}
const stamp=text=>text.replace(/(href="|src="|url\()([\w./-]+)(?=["?)])/g,(all,open,name)=>prints[name]?open+name+'?v='+prints[name]:all)
await Promise.all(['wandelen.js','wandelen.bin','wandelen.bin.gz','licht.bin.gz','bril.bin.gz','meubelhout.jpg','manrope.woff2',
  ...maps.map(name=>'maps/'+name)].map(print))
await writeFile('dist/wandelen.css',stamp(await readFile('walk/style.css','utf8')))
await print('wandelen.css')
const list=JSON.stringify(Object.fromEntries(Object.entries(prints).sort(([a],[b])=>a<b?-1:1)))
await writeFile('dist/wandelen.html',stamp(await readFile('walk/index.html','utf8'))
  .replace('</head>',()=>`  <script id="files" type="application/json">${list}</script>\n</head>`))
// The parts that make the walk an app on a phone.
await Promise.all((await readdir('walk/app')).filter(name=>!name.endsWith('.svg')).map(name=>copyFile('walk/app/'+name,'dist/'+name)))
