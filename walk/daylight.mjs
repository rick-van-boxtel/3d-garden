import data from '../model/light/canopy.json' with {type:'json'}
import {dayOf} from './calendar.mjs'
import {skylight} from './house-plan.mjs'
import {present} from '../shade.mjs'

// Table values are percentages of shade. Sky values are per mille of the
// light left *after* the plant, so a ray blocked twice is only lost once.
function interpolate(x,points,values){
  const i=points.findIndex(v=>v>=x)
  if(i<0)return values.at(-1)
  if(!i)return values[0]
  const t=(x-points[i-1])/(points[i]-points[i-1])
  return values[i-1]+t*(values[i]-values[i-1])
}
const days=data.anchors.map(md=>dayOf('2026-'+md))
// The anchors straddle both Dutch clock changes in 2026. Never blend
// measurements from opposite sides, even if a later year changes on a different day.
const spring=days.indexOf(dayOf('2026-03-29')),fall=days.indexOf(dayOf('2026-10-25'))
function tableDay(date,offset){
  const d=dayOf('2026-'+date.slice(5))
  if(offset===120)return Math.max(days[spring],Math.min(d,days[fall-1]))
  return d<180?Math.min(d,days[spring-1]):Math.max(d,days[fall])
}

export function lightComparison(phase,plant,species,date,offset,{shade,position,size}){
  if(!phase)return {share:1,without:1,table:null}
  const without=skylight(phase,plant,species)
  const stand=present(shade,date)?(shade==='harmonica'?position:shade):null
  const key=!stand?'kaal':size==='heel'?'heel'+stand[0].toUpperCase()+stand.slice(1):stand
  const {sky,table}=data[species][key]
  const day=tableDay(date,offset)
  const atDensity=values=>interpolate(plant.leaves,data.ranks,values)
  return {
    without,share:without*(atDensity(sky)/1000),
    table:Math.round(atDensity(table.map(row=>interpolate(day,days,row))))
  }
}
