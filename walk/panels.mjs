// Three buttons stay in view at the bottom. Each opens a low panel above them, so
// the garden remains visible while you compare. A panel remembers its last tab.
export function panels(onMap){
  const $=s=>document.querySelector(s)
  const bar=[...document.querySelectorAll('#open button')]
  const target=button=>button.getAttribute('aria-controls')
  let current=null
  for(const node of document.querySelectorAll('.sheet')){
    const tabs=[...node.querySelectorAll('.tab')]
    const show=tab=>{
      for(const b of tabs){
        b.setAttribute('aria-expanded',String(b===tab))
        $('#'+target(b)).hidden=b!==tab
      }
      node.scrollTop=0
    }
    for(const b of tabs)b.onclick=()=>show(b)
    if(tabs.length)show(tabs[0])
    node.querySelector('.close').onclick=()=>sheet(null)
  }
  function sheet(id){
    const previous=current
    current=id
    for(const node of document.querySelectorAll('.sheet'))node.hidden=node.id!==id
    for(const b of bar)b.setAttribute('aria-expanded',String(target(b)===id))
    document.body.classList.toggle('choosing',!!id)
    if(!id){
      if(previous)bar.find(b=>target(b)===previous).focus({preventScroll:true})
      return
    }
    $('#hint').hidden=true
    if(id==='places')onMap()
    $('#'+id).scrollTop=0
  }
  for(const b of bar)b.onclick=()=>sheet(current===target(b)?null:target(b))
  window.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&current&&!$('dialog').open&&!e.defaultPrevented)sheet(null)
  })
  return sheet
}
