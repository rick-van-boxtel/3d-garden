import {readFile} from 'node:fs/promises'

// The page can be opened on its own. Native radio buttons select precomputed days
// without downloading the garden model or requiring JavaScript or WebGL.
const days=JSON.parse(await readFile(new URL('days.json',import.meta.url)))
const styles=await readFile(new URL('page.css',import.meta.url),'utf8')
const seasons=['winter','winter','winter','april','mei','zomer','zomer','zomer','zomer']
const descriptions={
  winter:'Kale ranken tussen de houten latten',
  april:'Eerste blaadjes langs de ranken',
  mei:'Jonge scheuten over het hele dak',
  zomer:'Een doorlopend bladerdak van de voorbalk tot bij de gevel'
}
const radios=days.map(({date},i)=>`<input class="day" type="radio" name="dag" id="d${i}" ${i===5?'checked':''} aria-label="${date}">`).join('')
const labels=days.map(({date},i)=>`<label for="d${i}">${date.replace('maart','mrt').slice(0,6)}</label>`).join('')
const switchDay=days.map((_,i)=>`
#d${i}:checked ~ nav label[for=d${i}]{background:#194e3c;color:white}
#d${i}:focus-visible ~ nav label[for=d${i}]{outline:3px solid #d99032}
#d${i}:checked ~ .panels .day${i}{display:block}
#d${i}:checked ~ .panels .${seasons[i]}{display:block}
`).join('')
const image=(key,src)=>`<figure class="${key}"><img width="1296" height="810" src="${src}" alt="${descriptions[key]}"><figcaption>${descriptions[key]}</figcaption></figure>`
const stat=(n,label)=>`<div class="stat"><strong>${n}%</strong><span>${label}</span></div>`
const tableRow=(title,key,d)=>`<tr><th scope="row">${title}</th><td>${d.direct[key]}%</td><td>${d.sky[key]}%</td><td>${d.shade[key]}%</td></tr>`
function panel(d,i){
 const range=[d.east[6],d.direct[6],d.west[6]]
 return `<article class="day${i}">
  <small>${d.date} · Kaatsheuvel</small>
  <h2>${i<=2?'Zon tussen de ranken':i<=4?'Het dak groeit dicht':'Schaduw bij de pui'}</h2>
  <div class="stats">${stat(d.direct[6],'directe zon door de pui')}${stat(d.shade[6],'schaduw op tafel')}</div>
  <p>100% is de hoeveelheid directe zon die op deze dag via de pui binnenkomt zonder pergola, overkapping of tuinmeubels. De schaduw is het gemiddelde deel van het tafelblad tussen 12 en 16 uur.</p>
  <p class="note">${i>=5?`Met de eerdere open strook kwam circa ${d.direct[9]}% van de directe zon binnen. Met een doorlopend begroeid dak op datzelfde hogere frame is dat ${d.direct[11]}%.`:i===4?'Het tijdstip waarop het blad uitloopt kan per jaar verschillen. In mei heeft dat veel invloed op de schaduw.':`Zonder klimplant zou met dezelfde latten en kabels ${d.direct[2]}% van de directe zon binnenkomen. Ook de kale ranken geven wat schaduw.`}</p>
 </article>
 <section class="day${i} compare">
  <h2>Wat bereikt de woonkamervloer?</h2>
  <p>De achterpui ligt bovenaan. De kleur geeft aan hoeveel uur de zon op elk stukje vloer valt bij onbewolkt weer.</p>
  <div class="maps">${d.maps.map((src,j)=>`<div><b>${j?'Met pergola en lounge':'Bestaande tuin'}</b><img alt="Zonduur op de vloer, gemiddeld ${d.minutes[j]} minuten per punt" src="${src}"><span>Gem. ${d.minutes[j]} min per punt</span></div>`).join('')}</div>
  <div class="legend">0 uur<i></i>5 uur of meer</div>
 </section>
 <section class="day${i} variants">
  <h2>Drie doorlopende daken</h2>
  <p>Op alle drie groeit dezelfde bladverliezende klimplant over de volle diepte. Alleen de dragers tussen de balken verschillen.</p>
  <table><thead><tr><th>Dragers</th><th>Zon via<br>de pui</th><th>Hemellicht<br>op 2 m</th><th>Schaduw<br>op tafel</th></tr></thead>
  <tbody>${tableRow('13 latten',5,d)}${tableRow('7 latten + 6 kabels',6,d)}${tableRow('13 kabels',7,d)}</tbody></table>
  <p>Hemellicht is het directe licht van de bewolkte hemel op 80 cm hoogte, 2 m binnen de gevel. De bestaande tuin is 100%.</p>
  <p>Als de kaartrichting vijf graden afwijkt, komt met zeven latten circa ${[...new Set([Math.min(...range),Math.max(...range)])].join(' tot ')}% van de directe zon via de pui binnen.</p>
 </section>`
}
const template=`<!doctype html>
<html lang="nl"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<link rel="icon" href="data:,">
<title>Zon in huis · Tuin 33</title>
<style>${styles}\n${switchDay}</style></head>
<body><main>
<header><div class="brand"><svg viewBox="0 0 42 42" width="38" height="38" aria-hidden="true"><rect width="42" height="42" rx="12" fill="#194e3c"/><path fill="#dcef9d" d="M10 31Q3 10 32 9Q31 34 13 32L26 16Z"/></svg>Tuin 33</div>LINK</header>
<h1>Een groen dak tot aan de gevel</h1>
<p class="intro">Zeven houten latten met daartussen zes fijne kabels. In de zomer vormt het blad één geheel, in de winter zie je de houten lijnen terug.</p>
ROOM
${radios}<nav aria-label="Kies een dag">${labels}</nav>
<div class="panels">IMAGES${days.map(panel).join('')}</div>
<section class="year">
 <h2>Het jaar in één oogopslag</h2>
 <p>Directe zon door de pui per dag, vergeleken met de bestaande tuin. Een kortere balk betekent minder zon binnen.</p>
 ${days.map(d=>`<div class="bar"><span>${d.date}</span><div><i style="width:${d.direct[6]}%"></i></div><b>${d.direct[6]}%</b></div>`).join('')}
</section>
<details><summary>Hoe zeker is deze uitkomst?</summary>
<p>Dit zijn modeluitkomsten voor 2026 op basis van de oorspronkelijke tuinmaten. De richting is 182° vanaf het noorden volgens de gebouwomtrek op de kaart, met extra berekeningen op 177° en 187°. De pergola is 5,33 × 3,50 m, de bovenkant ligt circa 2,77 m boven het terras. Het eerdere alternatief met 1,60 m open ruimte en 13 kabels lag 25 cm hoger. De datumkeuze gebruikt de oorspronkelijke maten, ook als je de 3D-tuin op dit apparaat hebt aangepast.</p>
<p>De referentie is de tuin zonder nieuwe constructies of meubels. Het ontwerp bevat de pergola, de overkapping van 3 × 3 m, de hoekbank, de tafel en acht stoelen. Schuttingen, de haag en de huizen, garages en bergingen eromheen tellen mee. Hun plek komt uit de BAG van het Kadaster, de hoogte uit metingen van 3DBAG en PDOK. De woonkamer is gemodelleerd als een lege vloer van circa 5,40 × 5,30 m. De vloerkaarten zijn berekend in vakken van 5 cm.</p>
<p>Elke tien minuten is de directe zon berekend uit de zonnestand en het beschenen glasoppervlak, gewogen naar de invalshoek. De zonsterkte loodrecht op de stralen is constant gehouden. Voor hemellicht is het CIE-model voor een bewolkte hemel gebruikt. Andere ramen, glascoatings, reflecties, gordijnen en weersgegevens ontbreken. De percentages zeggen niets rechtstreeks over binnentemperatuur of totale helderheid.</p>
<p>De seizoensbeelden zijn illustraties van een volwassen druif die elke winter wordt gesnoeid. De cijfers horen bij de gekozen datum. Op 21 juni laat het model circa ${days[5].direct[6]}% van de directe zon door. Bij een heel dichte, nauwelijks gesnoeide plant is dat ${days[5].direct[10]}%. In de eerste jaren komt er aanzienlijk meer binnen. De kabels en balken zijn schematisch. Bevestiging, kabelspanning en belasting door wind en nat blad moeten nog technisch worden beoordeeld.</p>
</details><footer>Tuin 33 &nbsp; / &nbsp; Lichtstudie · Indicatieve waarden</footer></main></body></html>`

export async function lightPage(standalone=false){
 const images=await Promise.all(Object.keys(descriptions).map(async key=>{
   const url='renders/blad-'+key+'.webp'
   return image(key,standalone?'data:image/webp;base64,'+(await readFile(url)).toString('base64'):url)
 }))
 let html=template.replace('ROOM',standalone?'':'<p style="margin:22px 0 28px"><a href="woonkamer.html">Daglicht in de woonkamer · Vier seizoenen →</a></p>').replace('LINK',standalone?'Lichtstudie':'<a href="./#bladerdak">Bekijk in 3D</a>').replace('IMAGES',()=>images.join(''))
 if(standalone)html=html.replace('manrope.woff2','data:font/woff2;base64,'+(await readFile('manrope.woff2')).toString('base64'))
 return html
}
