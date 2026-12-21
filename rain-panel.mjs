import {rainBalance,tankLitres} from './rain-layout.mjs'

export const rainImages={regenton:'Opstelling',regendak:'Dakafvoer',vulpunt:'Kraantje'}
export function rainPanel(active,check,miniatures){
  return `<details id="rainInfo" ${active?'open':''}>
    <summary>Afwatering en regenton</summary>
    ${check('collectRain','Regenton van '+tankLitres+' liter',active)}
    <p id="rainFit" hidden>Er is bij deze tuinmaten te weinig ruimte naast de overkapping.</p>
    <div id="rainDetails">
      <div class="designActions"><button id="atRain">Bij de ton</button><button id="atRoof">Boven het dak</button></div>
      <div class="stills concepts">${miniatures(rainImages)}</div>
      <section class="rainCalc">
        <label for="rainMm">Regen per bui <b id="rainAmount"></b></label>
        <input id="rainMm" type="range" min="0" max="60" value="10">
        <label>Ton vóór de bui <select id="rainStart"><option value="0">Leeg</option><option value="${tankLitres/2}">Halfvol</option><option value="${tankLitres}">Vol</option></select></label>
        <div id="rainBar" aria-hidden="true"><i></i><i></i></div>
        <output id="rainResult" aria-live="polite"></output>
        <p>Op 9 m² dak valt <b id="rainGross"></b>. Geschat met 80% opbrengst en 10 liter verbruik per week. Onder de kraan blijft wat water staan.</p>
      </section>
      <p><b>Van dak naar gieter</b><br>Het dak loopt af naar de poortzijde. Een bladvanger en vulautomaat met filter voeden de gesloten ton. Onder het kraantje is ca. 35 cm vrij.</p>
      <p><b>Als de ton vol is</b><br>De vulautomaat laat het water door de regenpijp verder stromen. De aparte nooduitloop boven het gras is voor een verstopte of overbelaste dakafvoer.</p>
      <p><b>Nog te controleren</b><br>De leiding onder de grond is nog niet ingetekend. Laat het type blokken onder de terrasgoot, het aansluitpunt, het hoogteverschil en de capaciteit voor extra dakwater controleren. Reken voor de afvoer met de volledige piekbui, ook als de ton al vol is.</p>
      <p><b>Voor kamerplanten</b><br>Controleer of de dakbedekking geschikt is voor opvang. Kies een lichtdichte ton met fijn gaas bij de ontluchting. Leid vuil water na droogte om, reinig het filter en giet op de potgrond. Laat de ton leeglopen bij vorstgevaar.</p>
    </div>
  </details>`
}

export function bindRain($,toggle,focus){
  $('collectRain').onchange=e=>toggle(e.target.checked)
  $('atRain').onclick=()=>focus('rain')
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
