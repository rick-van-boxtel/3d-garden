import {daylight,direction,facadeBearing} from '../../solar.mjs'

// Average clear and overcast sky for a solar altitude in degrees, in lux.
// Direct: Meinel's clear-day formula at 105 lm/W. Diffuse: 12% of the direct
// beam plus a small constant, at 130 lm/W. Overcast: Krochmann's fit for a CIE sky.
export function skyLight(altitude){
  const s=Math.max(Math.sin(altitude*Math.PI/180),.01)
  const mass=1/(s+.50572*(Math.max(altitude,0)+6.07995)**-1.6364)
  const beam=1353*.7**(mass**.678)
  return {sun:105*beam,sky:130*(.12*beam+5),overcast:300+21000*s}
}

// Light and sun direction in the garden frame at 13.00 local time.
export function roomSky(date,bearing=facadeBearing){
  const position=daylight(date).position(780)
  return {...skyLight(position.altitude),direction:direction(position,bearing)}
}
