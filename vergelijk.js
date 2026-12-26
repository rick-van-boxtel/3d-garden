// All views and the anchor navigation also work in script-free viewers.
if(CSS.supports('clip-path','inset(0)')){
  const links=[...document.querySelectorAll('nav a')]
  const sections=[...document.querySelectorAll('section')]
  const modes=document.createElement('div')
  modes.className='modes'
  const slider=document.createElement('input')
  slider.type='range'
  slider.setAttribute('aria-label','Verplaats de scheidslijn')
  const handle=document.createElement('span')
  handle.className='handle'
  let active
  function split(value){
    slider.value=value
    slider.setAttribute('aria-valuetext',value+'% '+modes.firstChild.textContent+', '+(100-value)+'% '+modes.lastChild.textContent)
    active.style.setProperty('--split',value+'%')
    handle.hidden=value<6||value>94
    for(const button of modes.children){
      const on=button.value==='50'?value>0&&value<100:Number(button.value)===value
      button.setAttribute('aria-pressed',String(on))
    }
  }
  for(const [text,value] of [['Voor',100],['Vergelijk',50],['Na',0]]){
    const button=document.createElement('button')
    button.textContent=text
    button.value=value
    button.onclick=()=>split(value)
    modes.append(button)
  }
  slider.oninput=()=>split(slider.valueAsNumber)
  function show(){
    const current=links.find(link=>link.hash===location.hash)||links[0]
    for(const link of links){
      if(link===current)link.setAttribute('aria-current','location')
      else link.removeAttribute('aria-current')
    }
    for(const section of sections)section.hidden='#'+section.id!==current.hash
    active=document.querySelector(current.hash+' .pair')
    const captions=active.querySelectorAll('figcaption')
    modes.firstChild.textContent=captions[0].textContent
    modes.lastChild.textContent=captions[1].textContent
    active.append(handle,slider)
    active.after(modes)
    split(50)
  }
  document.body.classList.add('enhanced')
  document.querySelector('#help').textContent='Sleep de lijn of tik op de knoppen onder het beeld.'
  for(const link of links)link.onclick=event=>{
    event.preventDefault()
    try{history.replaceState(null,'',link.hash)}catch{location.hash=link.hash}
    show()
  }
  window.addEventListener('hashchange',show)
  show()
}
