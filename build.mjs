import { build } from 'esbuild'
import { copyFile, mkdir, readdir } from 'node:fs/promises'

await build({entryPoints:['viewer.js'], bundle:true, minify:true, outfile:'viewer.min.js'})
// Deploy only the runtime assets. Keep Blender and source files outside the web root.
await mkdir('dist/renders',{recursive:true})
const images=(await readdir('renders')).filter(name=>name.endsWith('.webp'))
const assets=['index.html','manrope.woff2','viewer.css','viewer.min.js','garden.glb','LICENSES.txt',
              ...images.map(name=>'renders/'+name)]
await Promise.all(assets.map(name=>copyFile(name,'dist/'+name)))
