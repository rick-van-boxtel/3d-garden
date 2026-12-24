import {interiorPage} from './model/interior/page.mjs'
import {roomPage} from './model/light/room-page.mjs'
import {lightPage} from './model/light/page.mjs'
import {pack} from './walk/pack.mjs'
import { build } from 'esbuild'
import { gzipSync } from 'node:zlib'
import { copyFile, mkdir, readdir, readFile, writeFile } from 'node:fs/promises'

await build({entryPoints:['viewer.js'], bundle:true, minify:true, outfile:'viewer.min.js'})
// Deploy only the runtime assets. Keep Blender and source files outside the web root.
await mkdir('dist/renders',{recursive:true})
const images=(await readdir('renders')).filter(name=>name.endsWith('.webp'))
const assets=['index.html','manrope.woff2','viewer.css','viewer.min.js','garden.glb','LICENSES.txt',
              ...images.map(name=>'renders/'+name)]
await Promise.all(assets.map(name=>copyFile(name,'dist/'+name)))
await copyFile('model/maps/meubelhout.jpg','dist/meubelhout.jpg')
// Serve compressed bytes even on hosts that skip compression for binary assets.
const glb=await readFile('garden.glb')
await writeFile('dist/garden.glb.gz',gzipSync(glb,{level:6}))
await writeFile('dist/licht.html',await lightPage())
await writeFile('dist/woonkamer.html',await roomPage())
await writeFile('dist/daglicht.html',await interiorPage())
await copyFile('walk/index.html','dist/wandelen.html')
await copyFile('walk/style.css','dist/wandelen.css')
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
// Separate entry so the planner does not load the walk or its material maps.
await build({entryPoints:['walk/main.mjs'],bundle:true,minify:true,outfile:'dist/wandelen.js',
  define:{MODEL_SIZES:JSON.stringify({raw:compact.length,zipped:zipped.length})}})
