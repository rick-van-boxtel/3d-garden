// Progress of the loading screen. Every step reports how far it is. The number and the
// bar always show the same value. The durations of the previous visit on this device set
// the length of each step, the values below are a first guess for a phone.
export const steps={
  fetch:['Model ophalen',3000],
  model:['Model uitpakken',400],
  house:['Huis en kamer opbouwen',300],
  garden:['Pergola en planten plaatsen',300],
  street:['Straat en buren neerzetten',600],
  light:['Zon en schaduw berekenen',700],
  indirect:['Licht laten weerkaatsen',2500],
  colour:['Materialen voorbereiden',900],
  picture:['Huis en tuin tekenen',1500],
}
const names=Object.keys(steps),memory='tuin33.laden'

export function durations(saved){
  const usual=Object.fromEntries(names.map(name=>[name,steps[name][1]]))
  try{
    const times=JSON.parse(saved)
    // Keep every step visible, also when it took no time at all.
    if(names.every(name=>times[name]>=0&&times[name]<120000))
      return Object.fromEntries(names.map(name=>[name,Math.max(60,times[name])]))
  }catch{/* No usable measurement. */}
  return usual
}
// Where the bar stands when a step starts and when it ends.
export function span(name,times=durations()){
  const total=names.reduce((n,key)=>n+times[key],0),i=names.indexOf(name)
  const before=names.slice(0,i).reduce((n,key)=>n+times[key],0)
  return [before/total,(before+times[name])/total]
}
// Servers may unpack the file on the way, so its first bytes tell which size to expect.
export const expected=(chunk,sizes)=>chunk[0]===0x1f&&chunk[1]===0x8b?sizes.zipped:sizes.raw

// Lets the browser draw. A hidden tab gets no animation frames, so carry on without them.
export const paint=()=>new Promise(done=>{
  document.hidden?setTimeout(done):requestAnimationFrame(()=>setTimeout(done))
})

export function loading(box){
  const number=box.querySelector('output'),label=box.querySelector('span'),bar=box.querySelector('.bar'),fill=bar.firstElementChild
  let saved=null
  try{saved=localStorage.getItem(memory)}catch{/* Storage is blocked. */}
  const times=durations(saved),took={}
  let shown=0,current='fetch',since=performance.now(),rest=0
  function show(value){
    shown=Math.max(shown,Math.min(1,value))
    const percent=Math.floor(shown*100+1e-6)
    number.textContent=percent+'%'
    bar.setAttribute('aria-valuenow',percent)
    fill.style.transform=`scaleX(${shown})`
  }
  function part(done){
    const [from,to]=span(current,times)
    show(from+(to-from)*Math.min(1,done))
  }
  function close(){
    const now=performance.now()
    took[current]=Math.round(now-since)
    since=now
  }
  return {
    part,
    step(name){
      close()
      current=name
      label.textContent=steps[name][0]
      part(0)
      rest=performance.now()
      return paint()
    },
    // Report from inside a long loop. Pauses only when the screen is due for an update.
    async pass(done){
      if(performance.now()-rest<40)return
      part(done)
      await paint()
      rest=performance.now()
    },
    async finish(){
      close()
      show(1)
      try{localStorage.setItem(memory,JSON.stringify(took))}catch{/* Storage is blocked. */}
      // Let 100% be seen before the garden appears.
      await paint()
      await new Promise(done=>setTimeout(done,180))
      box.hidden=true
    }
  }
}
