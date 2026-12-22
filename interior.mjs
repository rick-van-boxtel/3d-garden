import {styles} from './furniture.mjs'

// The stills are available even on devices without WebGL.
export function openInterior({initial,selected,renderURL,apply}){
  let zone=initial,detail=false
  const draft={...selected}
  const box=document.createElement('dialog')
  box.id='interior'
  box.setAttribute('aria-label','Inrichting en stijlen')
  box.innerHTML=`
    <div class="studyHead"><b>Inrichting</b>
      <div class="studySwitch" role="group" aria-label="Plek">
        <button data-zone="pergola">Pergola</button><button data-zone="shelter">Overkapping</button>
      </div>
      <button class="dismiss" aria-label="Sluiten">×</button>
    </div>
    <div class="studyPane">
      <figure>
        <img><figcaption></figcaption>
        <button class="closer"></button>
      </figure>
      <section>
        <small></small><h2></h2>
        <div class="studySwitch" role="group" aria-label="Stijl">
          ${Object.entries(styles).map(([id,s])=>`<button data-style="${id}">${s.title}</button>`).join('')}
        </div>
        <label><input type="checkbox" ${draft.pergola===draft.shelter?'checked':''}>Dezelfde stijl voor beide</label>
        <p class="finishNote" aria-live="polite"></p>
        <p class="fitNote"></p>
        <button class="usePlant">Bekijk in 3D</button>
        <button class="seeSeat">Controleer de plattegrond</button>
        <p class="fine">Vaste beelden met de oorspronkelijke tuinmaten. In 3D en op de plattegrond zie je je eigen maten.</p>
      </section>
    </div>`
  document.body.append(box)
  const find=s=>box.querySelector(s)
  function show(){
    const dining=zone==='pergola',key=draft[zone],style=styles[key]
    find('small').textContent=dining?'PERGOLA  ·  5,33 × 3,50 M':'OVERKAPPING  ·  3 × 3 M'
    find('h2').textContent=dining?'Tafelen met acht':'Soulac in de hoek'
    const prefix=dining?'tafel-':'lounge-'
    find('.closer').textContent=detail?'Overzicht':'Bekijk detail'
    find('figcaption').textContent=detail?
      (dining?'Tafelrand en vlechtwerk':'Soulac  ·  Ø 75 cm'):
      style.title+'  ·  '+(dining?'240 × 95 cm':'243 × 243 cm')
    find('img').alt=detail?
      (dining?'Afgerond tafelblad met olijfgroene stoelen van gevlochten koord':'Ronde houten tafel en zandkleurige kussens van de hoekbank'):
      (dining?'Tafel met acht stoelen onder de pergola':'Zandkleurige hoekbank met ronde tafel onder de overkapping')+' in de stijl '+style.title
    find('img').src=renderURL(prefix+(detail?'detail':key))
    find('.finishNote').textContent=style.note
    find('.fitNote').textContent=dining?
      'Vier stoelen per kant, met 60 cm per persoon. De kopse kanten blijven vrij. Probeer op de plattegrond ook de stoelen 30 cm uit te schuiven.':
      'Beide zijden zijn 243 cm lang. Tussen de zitkussens en de ronde Soulac-tafel (Ø 75 cm, 31,5 cm hoog) blijft circa 33 cm vrij.'
    for(const b of box.querySelectorAll('[data-zone]'))b.setAttribute('aria-pressed',String(b.dataset.zone===zone))
    for(const b of box.querySelectorAll('[data-style]'))b.setAttribute('aria-pressed',String(b.dataset.style===key))
  }
  function select(key){
    detail=false
    draft[zone]=key
    if(find('input').checked)draft.pergola=draft.shelter=key
    show()
  }
  for(const b of box.querySelectorAll('[data-zone]'))b.onclick=()=>{zone=b.dataset.zone;show()}
  for(const b of box.querySelectorAll('[data-style]'))b.onclick=()=>select(b.dataset.style)
  find('.closer').onclick=()=>{detail=!detail;show()}
  find('input').onchange=()=>select(draft[zone])
  find('.dismiss').onclick=()=>box.close()
  find('.usePlant').onclick=()=>box.close('3d')
  find('.seeSeat').onclick=()=>box.close('plan')
  box.onclose=()=>{
    box.remove()
    const closeup=zone==='pergola'?'tafel-detail':'lounge-detail'
    apply(box.returnValue?draft:null,box.returnValue==='plan',zone,detail?closeup:null)
  }
  show()
  box.showModal()
}
