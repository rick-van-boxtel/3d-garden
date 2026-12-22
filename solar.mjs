// Local daylight in Kaatsheuvel. Rounded to town scale, no geolocation requests.
const latitude=51.66, longitude=5.01
const rad=Math.PI/180
const localHour=new Intl.DateTimeFormat('nl-NL',{timeZone:'Europe/Amsterdam',hour:'2-digit',hourCycle:'h23'})

// Use the UTC offset at midday. DST switches before sunrise in the Netherlands.
export function daylight(date){
  const noon=Date.parse(date+'T12:00:00Z')
  const offset=(Number(localHour.format(noon))-12)*60
  const midnight=noon-43200000-offset*60000
  const lat=latitude*rad
  function position(minutes){
    // NOAA solar equations, Julian centuries from J2000.
    const t=((midnight+minutes*60000)/86400000-10957.5)/36525
    const l=((280.46646+t*(36000.76983+.0003032*t))%360)*rad
    const m=(357.52911+t*(35999.05029-.0001537*t))*rad
    const e=.016708634-t*(.000042037+.0000001267*t)
    const omega=(125.04-1934.136*t)*rad
    const center=Math.sin(m)*(1.914602-t*(.004817+.000014*t))+
      Math.sin(2*m)*(.019993-.000101*t)+Math.sin(3*m)*.000289
    const lambda=l+rad*(center-.00569-.00478*Math.sin(omega))
    const tilt=(23+(26+(21.448-t*(46.815+t*(.00059-.001813*t)))/60)/60+.00256*Math.cos(omega))*rad
    const dec=Math.asin(Math.sin(tilt)*Math.sin(lambda))
    const y=Math.tan(tilt/2)**2
    const eq=4/rad*(y*Math.sin(2*l)-2*e*Math.sin(m)+4*e*y*Math.sin(m)*Math.cos(2*l)
      -.5*y*y*Math.sin(4*l)-1.25*e*e*Math.sin(2*m))
    const hour=((minutes-offset+4*longitude+eq)/4-180)*rad
    const altitude=Math.asin(Math.sin(lat)*Math.sin(dec)+Math.cos(lat)*Math.cos(dec)*Math.cos(hour))/rad
    const azimuth=180+Math.atan2(Math.sin(hour),Math.cos(hour)*Math.sin(lat)-Math.tan(dec)*Math.cos(lat))/rad
    return {altitude,azimuth}
  }
  // Apparent sunrise/sunset: solar centre 0.833 degrees below the horizon.
  function crossing(start,end,rising){
    while(end-start>.01){
      const mid=(start+end)/2
      if((position(mid).altitude>-.833)===rising)end=mid
      else start=mid
    }
    return Math.round((start+end)/2)
  }
  return {position,rise:crossing(240,720,true),set:crossing(900,1440,false),offset}
}

// +Z looks from the house into the garden. +X is on the left looking out.
// Outward normal of the rear façade in degrees from north. Measured on the
// building outline in OpenStreetMap (181.6°), rounded.
export const facadeBearing=182
export function direction({azimuth,altitude},bearing){
  const angle=(azimuth-bearing)*rad, h=altitude*rad
  return [-Math.sin(angle)*Math.cos(h),Math.sin(h),Math.cos(angle)*Math.cos(h)]
}
export function timeText(minutes){
  return [Math.floor(minutes/60),minutes%60].map(n=>String(n).padStart(2,'0')).join(':')
}
