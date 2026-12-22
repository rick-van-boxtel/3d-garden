import {rainSet} from '../rain.mjs'
import {readFileSync} from 'node:fs'
import {design} from '../design.mjs'
import {detailCameras,styledParts,placement,finishes,diningSet,loungeSet,accents} from '../furniture.mjs'

const L=JSON.parse(readFileSync(new URL('../layout.json',import.meta.url)))
const rain=process.argv.includes("regenwater-voor")?"front":process.argv.includes("regenwater")
const plan=design(L,0,true,process.argv.includes("lichtstudie"),rain),style=process.argv[2]
const furniture=placement(L,plan)
const batches=[]
for(const [key,item] of Object.entries(plan)){
  const parts=key==='pergola'?diningSet(furniture.dining):loungeSet(furniture.lounge)
  parts.push(...accents(item,key,style))
  if(item.rain)parts.push(...rainSet(item))
  for(const {material,geometry} of parts){
    const data=Object.fromEntries(['position','normal','uv'].map(k=>[k,Buffer.from(geometry.attributes[k].array.buffer).toString('base64')]))
    batches.push({key,material,...data})
  }
  item.parts=styledParts(item,key,style)
}
console.log(JSON.stringify({batches,finishes,plan,details:detailCameras(furniture)}))
