// Calendar days as 'yyyy-mm-dd', without time zones.
const day=86400000
export const first=2026,last=2045
const parse=date=>Date.parse(date+'T00:00:00Z')
const format=time=>new Date(time).toISOString().slice(0,10)
export const daysIn=year=>(Date.UTC(year+1,0,1)-Date.UTC(year,0,1))/day
export const dateOf=(year,number)=>format(Date.UTC(year,0,number))
export const dayOf=date=>(parse(date)-Date.UTC(+date.slice(0,4),0,1))/day+1
export const valid=date=>/^\d{4}-\d\d-\d\d$/.test(date)&&!isNaN(parse(date))&&
  +date.slice(0,4)>=first&&+date.slice(0,4)<=last
// First and last day of summer time: from the last Sunday of March up to the day
// before the last Sunday of October.
export function summer(year){
  const sunday=month=>{
    const end=new Date(Date.UTC(year,month,31))
    return dayOf(format(end-end.getUTCDay()*day))
  }
  return [sunday(2),sunday(9)-1]
}
// Stops at the ends of the calendar.
export function shift(date,days){
  const next=format(parse(date)+days*day)
  return valid(next)?next:date
}
const written=options=>{
  const f=new Intl.DateTimeFormat('nl-NL',{timeZone:'UTC',...options})
  return date=>f.format(parse(date)).replaceAll('.','')
}
export const short=written({day:'numeric',month:'short'})
export const long=written({weekday:'short',day:'numeric',month:'long',year:'numeric'})

// Hold UTC across a Dutch clock change, including the interpolated ray in the
// year animation. Only a discrete seasonal comparison can opt into wall time.
export function shiftedClock(minutes,fromOffset,toOffset,fixedClock=false){
  return fixedClock?minutes:minutes+toOffset-fromOffset
}
