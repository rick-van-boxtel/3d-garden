import {rainBalance,tankLitres} from './rain-layout.mjs'

export const rainImages={'ton-achter':'Opstelling','ton-border':'Nooduitloop','ton-bank':'Vanaf bank','ton-dak':'Dakafvoer'}
export const frontImages={regenton:'Opstelling',vulpunt:'Kraantje',vanafbank:'Vanaf bank',regendak:'Dakafvoer'}
export function rainPanel(active,check,miniatures,options){
  return `<details id="rainInfo" ${active?'open':''}>
    <summary>Afwatering en regenton</summary>
    ${check('collectRain','Regenton van '+tankLitres+' liter',active)}
    <div id="rainPosition" class="designActions" role="group" aria-label="Plaats van de regenton">
      <button data-position="rear">Achterschutting</button>
      <button data-position="front">Bij terras</button>
    </div>
    <p id="rainFit" hidden>Bij deze tuinmaten past de combinatie van ton en border hier niet. Probeer de andere plek.</p>
    <div id="rainDetails">
      <div class="designActions"><button id="atRain">Overzicht</button><button id="atTank">Ton</button><button id="atBench">Vanaf bank</button><button id="atRoof">Dak</button></div>
      <div class="rainOptions">
        ${check('showCover','Ombouw',options.cover)}
        ${check('showBorder','Bloemenborder',options.border)}
      </div>
      <div id="rearViews" class="stills concepts">${miniatures(rainImages)}</div>
      <div id="frontViews" class="stills concepts">${miniatures(frontImages)}</div>
      <p id="rainRoute"></p>
      <p>De ombouw van ca. 72 × 78 cm is 1,20 m hoog. Het dichte schot aan de bankzijde schermt de ton af. Voor onderhoud zijn een afneembaar deksel en zijpaneel voorzien.</p>
      <p>Aan de terraskant staat als zomervoorbeeld een compacte witte pluimhortensia met siergras. Zet de border uit om het zicht zonder groen te beoordelen.</p>
      <p>De regenpijp staat <b id="rainReach"></b> van de terrasgoot, in een rechte lijn. De werkelijke leiding moet om de funderingen heen.</p>
      <section class="rainCalc">
        <label for="rainMm">Regen per bui <b id="rainAmount"></b></label>
        <input id="rainMm" type="range" min="0" max="60" value="10">
        <label>Ton vóór de bui <select id="rainStart"><option value="0">Leeg</option><option value="${tankLitres/2}">Halfvol</option><option value="${tankLitres}">Vol</option></select></label>
        <div id="rainBar" aria-hidden="true"><i></i><i></i></div>
        <output id="rainResult" aria-live="polite"></output>
        <p>Op 9 m² dak valt <b id="rainGross"></b>. Geschat met 80% opbrengst en 10 liter verbruik per week. Onder de kraan blijft wat water staan.</p>
      </section>
      <p><b>Van dak naar gieter</b><br>Het dak loopt af naar de regenpijp bij de ton. Een bladvanger en vulautomaat met filter voeden de gesloten ton. Het kraantje zit aan de gazonkant, ca. 35 cm boven het gras.</p>
      <p><b>Als de ton vol is</b><br>De vulautomaat laat water door de regenpijp verder stromen, mogelijk naar de infiltratieblokken bij de goot. De aparte nooduitloop werkt alleen als het water op het dak te hoog komt.</p>
      <p><b>Nog te controleren</b><br>De leiding onder de grond is nog niet ingetekend. Laat het type blokken onder de terrasgoot, het aansluitpunt, het hoogteverschil en de capaciteit voor extra dakwater controleren. Reken voor de afvoer met de volledige piekbui, ook als de ton al vol is.</p>
      <p><b>Voor kamerplanten</b><br>Controleer of de dakbedekking geschikt is voor opvang. Kies een lichtdichte ton met fijn gaas bij de ontluchting. Leid vuil water na droogte om, reinig het filter en giet op de potgrond. Laat de ton leeglopen bij vorstgevaar.</p>
    </div>
  </details>`
}

export function syncRain($,active,options,layout){
  $('rainPosition').hidden=!active
  $('rainFit').hidden=!active||!!layout
  $('rainDetails').hidden=!layout
  for(const btn of $('rainPosition').children)
    btn.setAttribute('aria-pressed',String(options.position===btn.dataset.position))
  if(!layout)return
  $('rearViews').hidden=!layout.rear
  $('frontViews').hidden=layout.rear
  $('rainReach').textContent='≈ '+layout.reach.toFixed(1).replace('.',',')+' m'
  $('rainRoute').textContent=layout.rear?
    'De ton staat langs de achterschutting aan de poortkant. De nooduitloop zit aan de terraskant boven de keien achter de bloemen. De keien breken de straal. De afvoer van het water uit de border moet nog worden bepaald.':
    'In de vorige opstelling staat de ton bij de bloemen aan de terraskant. De nooduitloop wijst naar het gazon aan de poortkant.'
}

export function bindRain($,toggle,focus,change){
  for(const btn of $('rainPosition').children)btn.onclick=()=>toggle(true,btn.dataset.position)
  $('atTank').onclick=()=>focus('tank')
  $('collectRain').onchange=e=>toggle(e.target.checked)
  $('atRain').onclick=()=>focus('rain')
  $('atBench').onclick=()=>focus('bench')
  $('showCover').onchange=e=>change('cover',e.target.checked)
  $('showBorder').onchange=e=>change('border',e.target.checked)
  $('atRoof').onclick=()=>focus('roof')
  const update=()=>{
    const mm=+$('rainMm').value,stored=+$('rainStart').value
    const {gross,captured,level,bypass}=rainBalance(mm,stored)
    const litres=n=>Math.round(n)+' L'
    $('rainGross').textContent=litres(gross)
    $('rainAmount').textContent=mm+' mm'
    $('rainBar').children[0].style.width=100*stored/tankLitres+'%'
    $('rainBar').children[1].style.width=100*captured/tankLitres+'%'
    $('rainResult').innerHTML=`<b>≈ ${litres(level)} in de ton</b> · ${(level/10).toLocaleString('nl-NL',{maximumFractionDigits:1})} weken<br>${litres(captured)} erbij · ${litres(bypass)} langs de ton`
  }
  $('rainMm').oninput=$('rainStart').onchange=update
  update()
}
