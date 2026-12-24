import {covers,lastYear} from '../vines.mjs'
import {covers as shades,sizes,stands} from '../shade.mjs'
import {styles} from '../vegetable-plan.mjs'
import {defaults,floors,looks,screens} from '../style-plan.mjs'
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
  const shade=query.get('schaduw'),position=query.get('stand'),size=query.get('grootte'),year=Number(query.get('jaar'))
  const choice=(options,name,standard)=>Object.hasOwn(options,query.get(name))?query.get(name):standard
  return {
    date:valid(day)&&new Date(day).toISOString().startsWith(day)?day:initial,
    weather:Object.hasOwn(skies,weather)?weather:'zon',
    cover:Object.hasOwn(covers,cover)?cover:'verwacht',
    shade:Object.hasOwn(shades,shade)?shade:null,
    position:Object.hasOwn(stands,position)?position:'dicht',
    spot:query.get('plek'),
    garden:Object.hasOwn(styles,query.get('moestuin'))?query.get('moestuin'):'stuc-schors',
    look:choice(looks,'stijl',defaults.look),
    floor:choice(floors,'vloer',defaults.floor),
    screen:choice(screens,'zicht',defaults.screen),
    // Only for comparing: the wheelie bins without a screen.
    bare:query.get('scherm')==='kort',
    size:Object.hasOwn(sizes,size)?size:'heel',
    year:Number.isInteger(year)&&year>0&&year<=lastYear?year:null
  }
}
