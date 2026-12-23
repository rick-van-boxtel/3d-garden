import {daylight,timeText} from './solar.mjs'
import {sampleDates} from './vines.mjs'
import {seatRay,seatTrack,canopyHeight} from './seat.mjs'

const months=['April','Mei','Juni','Augustus']
export const plants={druif:'Druif',blauweregen:'Blauwe regen'}
const notes={
  druif:[
    'De knoppen lopen uit. De houten ranken en balken laten nog veel zon door.',
    'De nieuwe scheuten krijgen brede bladeren. Leid ze eerst naar de plek boven je stoel.',
    'Tussen de grote bladeren verschijnen kleine, groenige bloemen. Houd openingen waar je ochtendzon wilt.',
    'De trossen beginnen te kleuren. Houd de ruimte boven tafel vrij van rijp fruit.'
  ],
  blauweregen:[
    'De slingerende takken zijn nog goed zichtbaar. De eerste geveerde bladeren komen uit.',
    'Bij een bloeirijpe plant kunnen de bloemtrossen onder de voorbalk hangen. De bloei varieert per jaar.',
    'Na de bloei vormen de vele kleine deelblaadjes samen een dicht bladerdek.',
    'De lange scheuten vragen zomersnoei. Houd goot, regenpijp en de aansluiting met de gevel vrij.'
  ]
}
const metres=n=>n.toFixed(2).replace('.',',')+' m'
const group=(items,name)=>`<div class="studySwitch" role="group" aria-label="${name}">${items.map(txt=>`<button>${txt}</button>`).join('')}</div>`
const days=[['03-21','21 maart'],['04-15','15 april'],['05-15','15 mei'],['06-21','21 juni'],['07-21','21 juli'],['08-15','15 augustus'],['09-15','15 september']]
const slider=(key,title,min,max,step,value)=>`<label for="${key}">${title}<output id="${key}Value"></output></label>
  <input id="${key}" type="range" min="${min}" max="${max}" step="${step}" value="${value}">`

export function openStudy({mode,initialKind,initialMonth,p,bearing,renderURL,apply}){
  const box=document.createElement('dialog')
  box.id='plantStudy'
  box.setAttribute('aria-label','Pergola en zon op je zitplek')
  let kind=initialKind,month=initialMonth
  const seat=Math.min(1.5,p.depth-.3)
  box.innerHTML=`
    <div class="studyHead"><b>Tuin 33</b>${group(['Planten','Zitplek'],'Onderwerp')}<button class="dismiss" aria-label="Sluiten">×</button></div>
    <div class="studyPane plantPane">
      <figure><img id="plantShot" alt=""><figcaption></figcaption></figure>
      <section>
        <small>PERGOLA · 5,33 × 3,50 M</small>
        <h2>Hoe groen wordt het?</h2>
        ${group(Object.values(plants),'Klimplant')}
        ${group(months,'Maand')}
        <p id="plantNote" aria-live="polite"></p>
        <button class="usePlant">Bekijk in 3D</button>
        <button class="seeSeat">Waar helpt blad boven mijn stoel? →</button>
        <p class="fine">Vaste beelden van volwassen planten bij gelijk licht. De groei en bloei zijn voorbeelden. In 3D zie je je eigen maten en gekozen pergola.</p>
      </section>
    </div>
    <div class="studyPane seatPane">
      <figure>
        <svg viewBox="0 0 380 295" role="img" aria-label="Zitplek en inval van de zon in bovenaanzicht">
          <rect x="30" y="12" width="320" height="17" rx="3" fill="#795f49"/>
          <text x="190" y="24" fill="white" text-anchor="middle" font-size="12">Achtergevel</text>
          <rect id="roofOutline" fill="#e1eddb" stroke="#264838" stroke-width="4"/>
          <path id="studyRails" stroke="#b89971" stroke-width="3" opacity=".65"/>
          <path id="studyTrack" fill="none" stroke="#a6661a" stroke-dasharray="3 4" stroke-width="2"/>
          <path id="studyRay" stroke="#dd7108" stroke-width="2.5"/>
          <g id="studyChair"><circle r="9" fill="#1a503c" stroke="white" stroke-width="2"/><text y="-15" text-anchor="middle" font-size="13" fill="#18412f">Zitplek</text></g>
          <circle id="studySpot" r="8" fill="#f1920e" stroke="white" stroke-width="2"/>
          <g fill="#295041" font-size="12" text-anchor="middle"><g id="studyFront"><text x="190" y="264">Voorbalk aan het gras</text><text x="190" y="283">${metres(p.width)} × ${metres(p.depth)}</text></g>
          <text x="14" y="136" transform="rotate(-90 14 136)">Pad</text><text x="367" y="136" transform="rotate(90 367 136)">Schutting</text></g>
        </svg>
        <p id="seatAnswer" aria-live="polite"></p>
      </figure>
      <section>
        <small>KAATSHEUVEL · 2026</small><h2>Zon op je zitplek</h2>
        <label>Dag<select id="seatDay">${days.map(([d,title])=>`<option value="${d}">${title}</option>`).join('')}</select></label>
        ${slider('seatTime','Lokale tijd',540,1020,15,840)}
        ${slider('seatDistance','Stoel vanaf de gevel',50,Math.floor((p.depth-.15)*10)*10,10,Math.round(seat*10)*10)}
        ${slider('seatAngle','Richting naar de tuin',0,359,1,bearing)}
        <button class="resetSeat">Herstel instellingen</button>
        <p class="fine">De stippellijn volgt het zonlicht naar je gezicht van 09.00 tot 17.00 uur. De stip geeft aan waar blad op dat tijdstip de straal kan onderscheppen.</p>
        <details><summary>Uitgangspunten</summary><p>Je zit in het midden, met je gezicht op 1,20 m hoogte. Bladhoogte ≈ ${metres(canopyHeight(p))}. De beginrichting komt uit de zonstudie, standaard 182° volgens de kaart. Aanpassingen hier zijn tijdelijk. Deze tekening houdt geen rekening met bewolking, bladgroei, latten of omliggende gebouwen.</p></details>
        <details><summary>Voorjaarszon in Kaatsheuvel</summary><p>In mei is de gemiddelde dagelijkse zonnestraling hier al ongeveer 92% van die in juni. De etmaaltemperatuur is gemiddeld 13,7 °C in mei en 16,9 °C in juni. Dat maakt mei een goede maand om de gewenste schaduw te testen.</p><p><a href="https://github.com/rivm-syso/COVID-seasonality/blob/main/data/mean_weatherNL/result%20%2815%29.txt" target="_blank" rel="noopener noreferrer">KNMI-daggegevens via RIVM</a> · Gilze-Rijen, 2000–2022.</p></details>
      </section>
    </div>`
  document.body.append(box)
  const find=s=>box.querySelector(s)
  const groups=box.querySelectorAll('.studySwitch')
  function choose(i,index){
    Array.from(groups[i].children).forEach((b,j)=>b.setAttribute('aria-pressed',String(j===index)))
  }
  function bind(i,fn){
    Array.from(groups[i].children).forEach((b,j)=>b.onclick=()=>fn(j))
  }
  function photo(){
    const img=find('#plantShot')
    const label=plants[kind]+' · '+months[month].toLowerCase()
    img.src=renderURL(kind+sampleDates[month].slice(0,2))
    img.alt='Pergola met '+label.toLowerCase()
    find('figcaption').textContent=label
    find('#plantNote').textContent=notes[kind][month]
    choose(1,Object.keys(plants).indexOf(kind))
    choose(2,month)
  }
  const scale=Math.min(320/p.width,210/p.depth)
  const X=x=>190+(x-p.width/2)*scale,Y=z=>32+scale*z
  function attr(id,attrs){
    for(const [key,value] of Object.entries(attrs))find('#'+id).setAttribute(key,value)
  }
  attr('roofOutline',{x:X(0),y:Y(p.wallGap),width:scale*p.width,height:Y(p.depth)-Y(p.wallGap)})
  attr('studyFront',{transform:'translate(0 '+(Y(p.depth)-242)+')'})
  attr('studyRails',{d:p.parts.filter(([m])=>m.startsWith('Eik')).map(([,x,x1,z,z1])=>'M'+X((x+x1)/2-p.x)+' '+Y(z)+'V'+Y(z1)).join('')})
  const day=find('#seatDay'),clock=find('#seatTime'),distance=find('#seatDistance'),angle=find('#seatAngle')
  function draw(){
    const sun=daylight('2026-'+day.value),t=+clock.value,z=distance.value/100,a=+angle.value
    const q=seatRay(sun.position(t),a,p,z)
    find('#seatTimeValue').textContent=timeText(t)
    find('#seatDistanceValue').textContent=metres(z)
    find('#seatAngleValue').textContent=a+'°'
    attr('studyChair',{transform:'translate(190 '+Y(z)+')'})
    attr('studyTrack',{d:seatTrack(sun,a,p,z).map(pt=>(pt.move?'M':'L')+X(pt.x)+' '+Y(pt.z)).join('')})
    attr('studyRay',{d:q?.hit?'M190 '+Y(z)+'L'+X(q.x)+' '+Y(q.z):''})
    attr('studySpot',{visibility:q?.hit?'visible':'hidden'})
    let answer=q?'De straal gaat langs de pergola. Blad op het dak houdt deze zon niet tegen.':'De zon staat onder de horizon.'
    if(q?.hit){
      attr('studySpot',{cx:X(q.x),cy:Y(q.z)})
      const dx=q.x-p.width/2
      answer='Hier helpt blad op circa '+metres(q.z)+' vanaf de gevel, '+(Math.abs(dx)<.12?'rond het midden.':metres(Math.abs(dx))+' uit het midden richting '+(dx>0?'de schutting.':'het pad.'))
    }
    find('#seatAnswer').textContent=answer
  }
  function tab(i){
    choose(0,i)
    find('.plantPane').hidden=i!==0
    find('.seatPane').hidden=i!==1
    if(i===0)photo()
    else draw()
    box.scrollTop=0
  }
  bind(0,tab)
  bind(1,i=>{kind=Object.keys(plants)[i];photo()})
  bind(2,i=>{month=i;day.value=sampleDates[month];photo()})
  day.value=sampleDates[month]
  for(const field of [day,clock,distance,angle])field.oninput=draw
  find('.resetSeat').onclick=()=>{
    for(const el of [clock,distance,angle])el.value=el.defaultValue
    day.value=sampleDates[month]
    draw()
  }
  find('.seeSeat').onclick=()=>tab(1)
  find('.dismiss').onclick=()=>box.close()
  find('.usePlant').onclick=()=>box.close('apply')
  box.onclose=()=>{
    box.remove()
    apply(box.returnValue==='apply'?{kind,month}:null)
  }
  tab(mode==='zitplek'?1:0)
  groups[0].querySelector('[aria-pressed=true]').autofocus=true
  box.showModal()
}
