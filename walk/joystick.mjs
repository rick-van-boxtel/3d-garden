// Round thumb button. Returns the push as [right, down], each between -1 and 1.
export function joystick(root,start){
  const knob=root.firstElementChild,push=[0,0]
  let id=null
  const set=(x,y)=>{
    push[0]=x
    push[1]=y
    const r=root.clientWidth*.27
    knob.style.transform=`translate(${x*r}px,${y*r}px)`
    start()
  }
  function read(e){
    const box=root.getBoundingClientRect(),r=box.width*.36
    let x=(e.clientX-box.left-box.width/2)/r,y=(e.clientY-box.top-box.height/2)/r
    const n=Math.hypot(x,y)
    if(n<.14)return set(0,0)
    if(n>1){x/=n;y/=n}
    set(x,y)
  }
  root.onpointerdown=e=>{
    if(id!==null)return
    id=e.pointerId
    root.setPointerCapture(id)
    read(e)
  }
  root.onpointermove=e=>{if(e.pointerId===id)read(e)}
  root.onlostpointercapture=e=>{if(e.pointerId===id){id=null;set(0,0)}}
  root.oncontextmenu=e=>e.preventDefault()
  return ()=>push
}
