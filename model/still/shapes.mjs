// Leaf outlines and paving that the path traced still shares with the walk.
import {readFileSync,writeFileSync} from 'node:fs'
import {design} from '../../design.mjs'
import {shapes} from '../../walk/leaf-maps.mjs'
const work=process.env.STILL??'/tmp/still'
const L=JSON.parse(readFileSync(new URL('../../layout.json',import.meta.url)))
writeFileSync(work+'/shapes.json',JSON.stringify(shapes))
writeFileSync(work+'/cut.json',JSON.stringify(design(L,0,true,true).shelter.cutouts))
