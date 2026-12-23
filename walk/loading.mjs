// Progress of the loading screen. Downloading is measured in bytes. The steps after it
// keep the browser busy, so each one announces itself first and the bar glides on in CSS.

const share=.62                // part of the bar for the download
// Steps after the download, with a rough duration in milliseconds on a phone.
export const steps={
  model:['Model uitpakken',500],
  house:['Huis en kamer opbouwen',300],
  garden:['Pergola en planten plaatsen',300],
  street:['Straat en buren neerzetten',900],
  light:['Zon en schaduw berekenen',1000],
  picture:['Eerste beeld tekenen',1300],
}
const total=Object.values(steps).reduce((n,[,time])=>n+time,0)

// Where the bar stands when a step starts and when it ends.
export function span(name){
  let before=0
  for(const [key,[,time]] of Object.entries(steps)){
    if(key===name)return [before,before+time].map(n=>share+(1-share)*n/total)
    before+=time
  }
}
// Servers may unpack the file on the way, so its first bytes tell which size to expect.
export const expected=(chunk,sizes)=>chunk[0]===0x1f&&chunk[1]===0x8b?sizes.zipped:sizes.raw

export function loading(box){
  const number=box.querySelector('output'),label=box.querySelector('span'),bar=box.querySelector('.bar'),fill=bar.firstElementChild
  let shown=0,goal=0,frame
  function count(){
    // Count on instead of jumping, but never run ahead of the real progress.
    shown+=Math.max(.002,(goal-shown)*.16)
    if(shown>=goal)shown=goal
    const text=Math.round(shown*100)+'%'
    if(number.textContent!==text){
      number.textContent=text
      bar.setAttribute('aria-valuenow',Math.round(shown*100))
    }
    frame=shown<goal?requestAnimationFrame(count):0
  }
  function to(value,ahead=value,time=250){
    goal=Math.max(goal,value)
    fill.style.transitionDuration=time+'ms'
    fill.style.transform=`scaleX(${Math.max(goal,ahead)})`
    if(!frame)frame=requestAnimationFrame(count)
  }
  return {
    download(part){to(share*Math.min(1,part))},
    // Resolves once the new text and the start of the movement are on the screen.
    step(name){
      const [from,end]=span(name)
      label.textContent=steps[name][0]
      to(from,end,steps[name][1])
      return new Promise(done=>{
        const next=()=>setTimeout(done)
        // A hidden tab gets no animation frames. Carry on without them.
        document.hidden?next():requestAnimationFrame(()=>requestAnimationFrame(next))
      })
    },
    finish(){
      cancelAnimationFrame(frame)
      number.textContent='100%'
      box.hidden=true
    }
  }
}
