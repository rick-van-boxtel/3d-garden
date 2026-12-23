import {readFile} from 'node:fs/promises'
import {daylight} from '../../solar.mjs'
const read=name=>readFile(new URL(name,import.meta.url),'utf8')
const dates=JSON.parse(await read('dates.json'))
const lux=JSON.parse(await read('lux.json'))
const beam=JSON.parse(await read('beam.json'))
const css=await read('page.css')
const controls=await read('controls.js')
const locations=['Chaise bij de pui','Lange kant bank','Fauteuil','Eettafel']
const months=['Juni','Juli','Augustus','September','Oktober','November','December']
const growth={zomer:'Bijna volgroeid',september:'Volgroeid',herfst:'Gedeeltelijke bladval',november:'Laatste bladeren',winter:'Gesnoeid en kaal'}
const short={zomer:'21 jun',september:'1 sep',herfst:'21 okt',november:'21 nov',winter:'21 dec'}
const dateCSS=dates.map(({id})=>`
main:has(#${id}:checked) .dated:not(.${id}){display:none}
main:has(#${id}:checked) tr.${id}{background:#e5efdf}`).join('')
const choices=(group,title,items,selected)=>`<div class="choices ${group}" role="radiogroup" aria-label="${title}">
${Object.entries(items).map(([id,name])=>`<label><input id="${id}" type="radio" name="${group}" value="${id}" ${id===selected?'checked':''}><span>${name}</span></label>`).join('')}</div>`

async function images(offline){
 const shots=[]
 for(const {id} of dates)for(const light of ['grijs','zon'])for(const plan of ['nu','beide'])shots.push({id,light,plan})
 return (await Promise.all(shots.map(async({id,light,plan})=>{
  const url=`renders/salon-${light}-${plan}-${id}.webp`
  const src=offline?'data:image/webp;base64,'+(await readFile(url)).toString('base64'):url
  const alt=['Vanaf de eettafel',light==='grijs'?'bewolkt':'zon om 13.00 uur',plan==='nu'?'huidige tuin':'pergola en overkapping'].join(' · ')
  const first=light==='grijs'&&plan==='beide'&&id==='herfst'
  return `<img class="dated ${id} ${plan} ${light}" src="${src}" ${first?'fetchpriority="high"':'loading="lazy"'} width="1040" height="603" alt="${alt}">`
 }))).join('')
}

const rounded=n=>Math.round(n/5)*5
const retained=(day,i)=>Math.round(100*lux[day].design.lux[i]/lux.nu.lux[i])
const summary=({id,name,date})=>`<article class="dated ${id}">
 <small>${name} · ${growth[id]}</small>
 <h2>Wat verandert er binnen?</h2>
 <div class="number"><strong>${retained(id,1)}%</strong> daglicht over op de bank</div>
 <p>Op de lange kant van de bank gaat de lichtsterkte bij bewolking van circa <b>${rounded(lux.nu.lux[1])} naar ${rounded(lux[id].design.lux[1])} lux</b> bij 10.000 lux buiten.</p>
 <div class="number amber"><strong>${100-beam[id].design}%</strong> directe zon tegengehouden</div>
 <p>Over de hele dag valt er bij helder weer circa <b>${beam[id].design}%</b> van de huidige directe zon door de achterpui. De zon staat om 13.00 uur ongeveer ${Math.round(daylight('2026-'+date).position(780).altitude)}° boven de horizon.${id==='winter'?' Hij komt dan net langs de nok van de huizen achter de tuin.':''}</p>
 <p class="muted">Beide cijfers vergelijken de pergola en overkapping met de huidige tuin op dezelfde dag. Ze meten verschillende soorten licht.</p>
</article>`
function map(side,title){
 return `<figure class="map"><figcaption>${title}</figcaption>
 <div class="plan"><canvas id="${side}" width="270" height="370" aria-label="Lichtsterkte per plek · ${title}"></canvas>
 <svg viewBox="0 0 270 370" aria-hidden="true">
 <g stroke="#fff" fill="none" stroke-width="1.5" opacity=".8">
 <path d="M43 0H229" stroke-width="6"/><path d="M0 270H52V370"/>
 <rect x="1" y="47" width="22" height="129" rx="2"/><rect x="249" y="67" width="20" height="141" rx="2"/>
 <path d="M138 30H239V170H185V80H138Z"/><path d="M138 47H215V170M185 80H215"/>
 <circle cx="158" cy="114" r="20"/><circle cx="137" cy="133" r="14"/>
 <rect x="105" y="164" width="39" height="37" rx="11" transform="rotate(-17 125 181)"/>
 <rect x="193" y="223" width="54" height="110" rx="14"/>
 </g>${[[165,64],[198,120],[128,176],[215,278]].map(([x,y],i)=>`<circle cx="${x}" cy="${y}" r="13"/><text x="${x}" y="${y+5.5}">${i+1}</text>`).join('')}</svg>
 </div></figure>`
}

export async function interiorPage(offline=false){
 const styles=offline?css.replace('manrope.woff2','data:font/woff2;base64,'+(await readFile('manrope.woff2')).toString('base64')):css
 return `<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Daglicht bij de bank en eettafel · Tuin 33</title><link rel="icon" href="data:,">
<style>${styles}${dateCSS}</style></head>
<body><main>
<header><div class="brand"><svg width="36" height="36" viewBox="0 0 42 42" aria-hidden="true"><rect width="42" height="42" rx="12" fill="#194e3c"/><path fill="#dcef9d" d="M10 31Q3 10 32 9Q31 34 13 32L26 16Z"/></svg>Tuin 33</div>
${offline?'Lichtstudie':'<a href="woonkamer.html">Alle seizoenen</a>'}</header>
<small>Kaatsheuvel &nbsp; / &nbsp; De ingerichte woonkamer</small>
<h1>Hoe licht blijft het binnen?</h1>
<p class="intro">Kijk vanaf de eettafel naar de tuin. Vergelijk de huidige situatie met de pergola, de druif en de overkapping van 3 × 3 m.</p>
<nav>${choices('date','Datum',short,'herfst')}${choices('sky','Weer',{grijs:'Bewolkt',zon:'Zon · 13.00 uur'},'grijs')}</nav>
<div class="layout">
<figure>
 <div id="view">${await images(offline)}
 <label class="closeup"><input type="checkbox" id="closeup" aria-label="Inzoomen op de zithoek">
   <span>Bekijk zithoek</span><span>Hele kamer</span>
 </label>
 <span class="tag nu">Nu</span><span class="tag beide">Ontwerp</span>
 <div class="divider"></div><input id="line" type="range" min="0" max="100" value="50" aria-label="Aandeel huidige tuin links">
 </div>
 ${choices('mode','Vergelijking',{before:'Nu',compare:'Vergelijk',after:'Ontwerp'},'after')}
 <figcaption class="caption"><span class="hint">Schuif de lijn om het verschil te zien. </span>Zelfde camera, en per weertype dezelfde belichting op elke datum. De lampen zijn uit.</figcaption>
</figure>
<aside aria-live="polite">${dates.map(summary).join('')}</aside>
</div>

<section class="study">
<div>
<small>Bewolkte hemel · Radiance</small>
<h2>Hoeveel licht bereikt elke plek?</h2>
<p>Pas het buitenlicht aan voor een donkere of lichtere dag. Het rekenvoorbeeld start bij 10.000 lux buiten. Kies bovenaan de datum. De kaart toont het licht op 80 cm hoogte. De pui ligt bovenaan.</p>
<div class="interactive">
<label class="luxControl" for="level">Buitenlicht <output id="outdoor" for="level"></output></label>
<input id="level" type="range" min="1000" max="25000" step="500" value="10000">
<div class="scale"><span>Donkerder</span><span>Lichter</span></div>
${choices('cover','Bladgroei in de berekening',{young:'Eerste jaren',design:'Verwacht',full:'Heel dicht'},'design')}
</div>
<p class="muted">Deze instellingen veranderen alleen de berekening voor bewolking. De beelden bovenaan tonen de verwachte dichtheid van een volwassen druif. Heel dicht is de bovengrens, met een plant die nauwelijks wordt gesnoeid. In de eerste twee à drie jaar is er ongeveer een derde van dat blad.</p>
<div class="interactive"><table class="lux"><thead><tr><th>Plek</th><th>Nu</th><th>Ontwerp</th><th>Over</th></tr></thead>
<tbody>${locations.map((title,i)=>`<tr><th><span class="dot">${i+1}</span> ${title}</th>
<td>${rounded(lux.nu.lux[i])}</td><td>${rounded(lux.herfst.design.lux[i])}</td><td>${retained('herfst',i)}%</td></tr>`).join('')}</tbody></table>
<p class="muted">Lichtsterkte in lux, afgerond op 5 lux. De percentages zijn berekend vóór afronding.</p>
<p id="reading" aria-live="polite"></p></div>
</div>
<div class="interactive">
<div class="maps">${map('old','Nu')}${map('new','Ontwerp')}</div>
<div class="key"></div><div class="scale"><span>0</span><span>50</span><span>100</span><span>200</span><span>300</span><span>500+ lux</span></div>
<p class="muted">De kleurenschaal is voor beide kaarten gelijk. Grijze vlakken zijn muren, gordijnen en meubels die het meetvlak doorsnijden.</p>
</div>
<noscript><p>Open het bestand in een browser met JavaScript om de lichtkaarten en instellingen te gebruiken.</p></noscript>
</section>
<section class="annual">
<div><small>Directe zon · juni tot en met december</small>
<h2>Van zomerschaduw naar najaarslicht</h2>
<p>In juni, juli en augustus houdt het ontwerp samen ongeveer <b>${100-beam.summer.design}% van de directe zon</b> door de pui tegen. In de eerste jaren is dat circa <b>${100-beam.summer.young}%</b> en bij een heel dichte plant <b>${100-beam.summer.full}%</b>.</p>
<p>In september, oktober en november komt samen ongeveer <b>${beam.autumn.design}%</b> van de huidige directe zon binnen. Vooral de bladval in het najaar maakt verschil.</p>
<p>Deze percentages gelden bij dezelfde zonsterkte loodrecht op de stralen. Ze voorspellen geen binnentemperatuur of energiebesparing.</p></div>
<div><h3>Deel van de directe zon dat binnenkomt</h3>
${beam.months.map((m,i)=>`<div class="bar"><span>${months[i]}</span><div><i style="width:${m.design}%"></i></div><b>${m.design}%</b></div>`).join('')}
<p class="muted">Per maand is de tuin zonder bouwwerken 100%. Elke dag telt mee, ook de uren vóór en na 13.00 uur.</p></div></section>

<section><small>Toets de schatting thuis</small><h2>Wat betekent dit voor lezen op de bank?</h2>
<p>Een boek vraagt meer licht dan een gesprek. Gebruik bijvoorbeeld 300 lux als vergelijkingspunt voor lezen. Je eigen voorkeur kan hoger of lager liggen. Op een grijze dag kan een leeslamp nu al prettig zijn. Onder de pergola zul je die waarschijnlijk eerder aanzetten.</p>
<p>Meet op een egaal bewolkte dag op de lange kant van de bank, met de sensor horizontaal op 80 cm van de vloer, gordijnen open en lampen uit. Vul de huidige waarde in om de berekende verhouding voor die plek toe te passen.</p>
<div class="interactive manual"><label for="measured">Nu op de bank in lux</label><input id="measured" type="number" inputmode="decimal" min="1" max="200000" placeholder="Bijv. 250"><output for="measured" id="estimate" aria-live="polite"></output></div>
</section>
<details><summary>Hoe zijn de resultaten berekend?</summary>
<p>De foto's en de plattegrond zijn gebruikt voor de verhoudingen en inrichting. De camera, positie van het meubilair, kleuren, glaseigenschappen en het keukenraam zijn geschat. Een foto met automatische belichting is geen luxmeting. De render laat een benadering zien en geeft geen absolute helderheid weer.</p>
<p>Het model gebruikt een pui van circa 3,71 m, een pergola van 5,33 × 3,50 m met zeven latten en zes kabels, een volwassen druif met 40% minder blad dan een volledig dichtgegroeide plant, en de overkapping. Het keukenraam aan de voorzijde is geschat op 1,40 × 1,40 m, met een borstwering van 1 m en vrij zicht naar buiten. Schuttingen, tuin, keuken en gebouwen zijn vereenvoudigd.</p>
<p>Radiance 6 berekent licht via de achterpui en het keukenraam onder een standaard bewolkte CIE-hemel met vijf diffuse reflecties. Aangenomen zijn circa 75% lichtdoorlaat van het glas, 80% reflectie aan het plafond, 43–55% aan de wanden en 32% op de vloer. Het model benadert meubels met volumes. Elk meetpunt is het gemiddelde van vier nabijgelegen punten. De kaart heeft een raster van circa 30 cm en een lagere rekenprecisie. Het buitenlicht is een scenario, geen plaatselijke waarneming.</p>
<p>De directe zon is afzonderlijk berekend met de zonnestand in Kaatsheuvel, gevelrichting 182° volgens de kaart, en het vrije deel van de achterpui per tien minuten van juni tot en met december 2026. Naar invalshoek gewogen, met ondoorzichtige bladeren voor de directe bundel. De daglichtberekening laat bladeren ook diffuus licht doorgeven. Er is geen lokale weerreeks gebruikt. De kaart en percentages zijn indicatief, zonder toetsing aan bouwnormen.</p>
<p>De beelden uit Blender hebben per weertype één vaste belichting. De sterkte van zon en hemel volgt de zonhoogte om 13.00 uur, zodat een grijze dag in december donkerder is dan een grijze dag in juni. De tabel rekent wel op elke datum met hetzelfde buitenlicht, zodat je alleen het verschil door het ontwerp ziet. Op 1 september is het blad in deze simulatie iets dichter dan op 21 juni. Ras, snoei, groeijaar en herfstweer kunnen die timing veranderen.</p>
</details></main>
<script>const study=${JSON.stringify(lux)};\n${controls}</script></body></html>`
}
