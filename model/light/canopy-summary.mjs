import fs from 'node:fs'
import assert from 'node:assert/strict'
const {cases,ranks,anchors}=JSON.parse(fs.readFileSync('cases.json'))
const options=['kaal','open','half','dicht','spandoek','heelOpen','heelHalf','heelDicht','heelSpandoek']
const result={ranks,anchors}
const read=file=>fs.readFileSync(file,'utf8').trim().split('\n').map(s=>s.split(',').map(Number))
for(const plant of ['druif','blauweregen']){
  const sky=read(plant+'-sky.csv'),sun=read(plant+'-sun.csv')
  const rows=result[plant]={}
  assert.equal(sun.length,ranks.length*anchors.length*24*cases.length)
  for(const name of options){
    const row=rows[name]={sky:[],table:[]}
    // Assume 10% light transmission by the cloth, as in shade-summary.py.
    function blend(samples,offset,column){
      const value=key=>samples[offset+cases.indexOf(key)][column]
      return .9*value(name)+.1*value('kaal')
    }
    for(const i of ranks.keys()){
      const offset=i*5*cases.length
      row.sky.push(Math.round(1000*blend(sky,offset,3)/sky[offset+cases.indexOf('kaal')][3]))
      row.table.push(anchors.map((_,j)=>{
        let lit=0
        for(let t=0;t<24;t++)lit+=blend(sun,((i*anchors.length+j)*24+t)*cases.length,7)
        return Math.round(100*(1-lit/24))
      }))
    }
  }
}
fs.writeFileSync(new URL('./canopy.json',import.meta.url),JSON.stringify(result)+'\n')
