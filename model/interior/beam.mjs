// Feed the same visibility mesh as the unfurnished study. Time at the middle
// of each 10-minute interval, Dutch local time, for every day June–December.
import fs from 'node:fs'
import {daylight,direction,facadeBearing} from '../../solar.mjs'
import {stage} from '../../vines.mjs'
const rows=[],dates=[]
for(let day=Date.UTC(2026,5,1);day<Date.UTC(2027,0,1);day+=86400000){
 const date=new Date(day).toISOString().slice(0,10)
 const index=dates.push(date.slice(5))-1
 const solar=daylight(date),{growth,canes}=stage(date)
 for(let t=5;t<1440;t+=10){
  const pos=solar.position(t)
  const d=direction(pos,facadeBearing)
  if(pos.altitude>0&&d[2]>0)rows.push([facadeBearing,index,t,growth,+canes,...d].join(' '))
 }
}
fs.writeFileSync('sun.txt',rows.join('\n'))
fs.writeFileSync('dates.json',JSON.stringify(dates))
