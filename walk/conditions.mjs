import {covers} from '../vines.mjs'
import {valid} from './calendar.mjs'

// Art direction for the walk only. Relative sky transmission is computed
// independently from the study, never from screen brightness.
export const skies={
  zon:{direct:1,diffuse:1,cloud:0},
  sluier:{direct:.38,diffuse:1.04,cloud:.56},
  bewolkt:{direct:0,diffuse:.84,cloud:1}
}
export function conditions(query,initial){
  const day=query.get('datum'),weather=query.get('weer'),cover=query.get('blad')
  return {
    date:valid(day)&&new Date(day).toISOString().startsWith(day)?day:initial,
    weather:Object.hasOwn(skies,weather)?weather:'zon',
    cover:Object.hasOwn(covers,cover)?cover:'verwacht'
  }
}
