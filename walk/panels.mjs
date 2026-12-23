export function panels(onMap){
  const $=s=>document.querySelector(s)
  let current=null,page='quick'
  const trigger=id=>$('[aria-controls="'+id+'"]')
  const headings={quick:'Daglicht',calendar:'Datum en afspelen',canopy:'Klimplant en lichtinval',cover:'Tijdelijke schaduw',garden:'Moestuin'}
  function show(next,focus=true){
    const previous=page
    page=next
    for(const node of document.querySelectorAll('#light .page'))node.hidden=node.id!==next
    $('#return').hidden=next==='quick'
    $('#lightTitle').textContent=headings[next]
    // Keep a single time control, including its current value and handlers.
    $(next==='calendar'?'#exactTime':'#quickTime').append($('#timeTrack'))
    $('#light').scrollTop=0
    if(focus)(next==='quick'&&previous!=='quick'?trigger(previous):$('#lightTitle')).focus({preventScroll:true})
  }
  function sheet(id){
    const previous=current
    current=id
    for(const node of document.querySelectorAll('.sheet'))node.hidden=node.id!==id
    for(const b of document.querySelectorAll('#open button'))b.setAttribute('aria-expanded',String(b.getAttribute('aria-controls')===id))
    $('#open').hidden=$('#stick').hidden=!!id
    if(!id){
      if(previous)trigger(previous).focus({preventScroll:true})
      return
    }
    $('#hint').hidden=true
    if(id==='places'){
      onMap()
      $('#places').scrollTop=0
      $('#placesTitle').focus({preventScroll:true})
    }else{
      show('quick',false)
      $('#lightTitle').focus({preventScroll:true})
    }
  }
  for(const b of document.querySelectorAll('#open button'))b.onclick=()=>sheet(b.getAttribute('aria-controls'))
  for(const b of document.querySelectorAll('.options button'))b.onclick=()=>show(b.getAttribute('aria-controls'))
  for(const b of document.querySelectorAll('.sheet .close'))b.onclick=()=>sheet(null)
  $('#return').onclick=()=>show('quick')
  window.addEventListener('keydown',e=>{
    if(e.key!=='Escape'||!current||$('dialog').open||e.defaultPrevented)return
    if(current==='light'&&page!=='quick')show('quick')
    else sheet(null)
  })
  return sheet
}
