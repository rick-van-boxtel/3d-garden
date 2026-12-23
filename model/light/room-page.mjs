import {readFile} from 'node:fs/promises'
import {daylight} from '../../solar.mjs'

const read=path=>readFile(new URL(path,import.meta.url),'utf8')
const seasons=JSON.parse(await read('seasons.json'))
const stats=JSON.parse(await read('room.json'))
const styles=await read('room.css')
const views={bank:'Vanaf de bank',kamer:'Midden in de kamer'}
const skies={zon:'Zonnig',grijs:'Bewolkt'}
const plans={beide:'Pergola + overkapping',pergola:'Alleen pergola'}
const notes={
 winter:'Rond het middaguur staat de zon achter de nok van de huizen achter de tuin. Kort na 13.00 uur komt hij erlangs en schijnt hij onder de voorbalk door de kamer in, tot ongeveer 16.25 uur.',
 maart:'De zon staat al hoger dan in december. De kale ranken laten nog veel licht tussen de balken door.',
 mei:'Het jonge blad geeft de eerste schaduw. In een koud voorjaar loopt de druif later uit en komt er meer zon binnen.',
 zomer:'De zon staat hoog. Het blad boven het terras houdt een groot deel van de middagzon uit de kamer.',
 herfst:'De zon staat lager en de druif verliest blad. Het moment van bladval verschilt per jaar.'
}
const bySeason=fn=>seasons.map(fn).join('')
const byPlan=fn=>Object.keys(plans).map(fn).join('')
const seasonCss=bySeason(({id})=>`
 main:has(#${id}:checked) .seasonal:not(.${id}){display:none}
 main:has(#${id}:checked) tr[data-season="${id}"]{background:#e5efde;font-weight:800}
`)
function options(group,label,choices,selected=Object.keys(choices)[0]){
 return `<div class="choices ${group}" role="radiogroup" aria-label="${label}">`+
  Object.entries(choices).map(([id,title])=>`<label><input type="radio" name="${group}" id="${id}" ${id===selected?'checked':''}><span>${title}</span></label>`).join('')+'</div>'
}

function seasonSelector(){
 const icons={
  winter:'M12 2v20M3.3 7l17.4 10M3.3 17 20.7 7M9 4l3 3 3-3M9 20l3-3 3 3M4 10l3-1-1-3M20 14l-3 1 1 3M4 14l3 1-1 3M20 10l-3-1 1-3',
  maart:'M12 21v-6C12 8 7 8 2 8c0 6 4 9 10 8m0-3C11 6 15 3 22 3c0 6-4 10-10 10M6 21h12',
  mei:'M12 21v-7m0 7c1-5 5-6 8-6-1 4-4 6-8 6Zm0-7C6 14 4 10 5 5l4 2 3-5 3 5 4-2c1 5-1 9-7 9Z',
  zomer:'M12 7a5 5 0 1 0 .01 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  herfst:'M5 17C1 7 12 6 20 3c0 9-2 17-11 16l-4-2Zm-2 5L15 10m-5 5v-4m0 4h5'
 }
 const choices=Object.fromEntries(seasons.map(({id,name,label})=>[id,
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[id]}"/></svg><b>${name}</b><em>${label.replace('maart','mrt').replace(/(\d+ )(.{3}).*/, '$1$2')}</em>`]))
 return options('season','Seizoen',choices,'zomer')
}

function results({id,label},key){
 const data=stats[id][key],values=[data.sun,data.east,data.west]
 const low=Math.min(...values),high=Math.max(...values)
 return `<article class="seasonal ${id} ${key}">
 <small>${label} · ${plans[key]}</small>
 <h2>Hoeveel licht blijft er over?</h2>
 <div class="grijs">
  <strong>≈ ${data.sky}%</strong>
  <h3>Hemellicht door de hele pui</h3>
  <p>Op een grijze dag komt er circa ${100-data.sky}% minder licht rechtstreeks uit de lucht door het glas.</p>
  <h3>Verder de kamer in</h3>
  ${[1,2,3,4].map(i=>`<div class="bar"><span>${i} m</span><div><i style="width:${data['m'+i]}%"></i></div><b>${data['m'+i]}%</b></div>`).join('')}
  <p>Gemiddeld over de kamerbreedte op 80 cm hoogte. Op elke afstand is de huidige situatie 100%.</p>
 </div>
 <div class="zon">
  <strong>≈ ${data.sun}%</strong>
  <h3>Directe zon door de hele pui</h3>
  <p>Over de hele dag komt er circa ${100-data.sun}% minder directe zon binnen bij een heldere hemel. De huidige situatie op dezelfde dag is 100%.</p>
  <h3>Wat zie je om 13.00 uur?</h3>
  <p>${notes[id]}</p>
  <p>Wijkt de gevelrichting op de kaart vijf graden af, dan ${low===high?`blijft het dagtotaal ${low}%`:`ligt het dagtotaal tussen ${low} en ${high}%`}.</p>
 </div>
 </article>`
}

function floorMap(day,key,label){
 const {minutes,map}=day[key]
 return `<figure class="${key}">
 <b>${label}</b>
 <img src="${map}" width="108" height="106" alt="Zonduur op de woonkamervloer · ${label}">
 <figcaption>Gem. ${minutes} min</figcaption></figure>`
}

function floor({id,label}){
 const day=stats[id]
 return `<section class="floor seasonal ${id}">
 <div><small>Heldere dag · ${label}</small>
 <h2>Hoe lang krijgt de vloer zon?</h2>
 <p>De pui ligt bovenaan de kaart. Warme kleuren laten zien waar de zon het langst op de vloer valt.</p>
 <p>Een plek op de vloer krijgt nu gemiddeld circa <b>${day.nu.minutes} minuten</b> zon. <span class="pergola">Met alleen de pergola is dat <b>${day.pergola.minutes} minuten</b>.</span><span class="beide">Met beide bouwwerken is dat <b>${day.beide.minutes} minuten</b>.</span> Dit gemiddelde over de eerste 5,30 m beschrijft de zonduur op de vloer. Ook als die vrijwel gelijk blijft, kunnen muren en plafond minder licht krijgen.</p></div>
 <div class="maps">
 ${floorMap(day,'nu','Nu')}${floorMap(day,'pergola','Alleen pergola')}${floorMap(day,'beide','Beide')}
 <div class="legend"><span>0 uur</span><i></i><span>5 uur of langer</span></div></div>
 </section>`
}

function overview(key){
 return `<section class="annual ${key}">
 <div><small>${plans[key]}</small>
 <h2>Van kale ranken tot een groen dak</h2>
 <p>Elke rij vergelijkt het ontwerp met de huidige tuin op diezelfde dag. Een lager percentage betekent meer beschutting. De hoeveelheid zon buiten verschilt per seizoen.</p>
 <p>De cijfers horen bij een volwassen druif die elke winter wordt gesnoeid, met 40% minder blad dan een plant die het hele dak dichtgroeit.</p></div>
 <table><thead><tr><th>Dag</th><th>Directe zon</th><th>Hemellicht</th></tr></thead><tbody>
 ${bySeason(({id,label})=>`<tr data-season="${id}"><th scope="row">${label}</th>${['sun','sky'].map(k=>`<td>${meter(stats[id][key][k])}</td>`).join('')}</tr>`)}
 </tbody></table></section>`
}

const meter=n=>`<div><i style="width:${n}%"></i></div>${n}%`
const lightTable=(title,rows)=>`<table><thead><tr><th>${title}</th><th>Directe zon</th><th>Hemellicht</th></tr></thead><tbody>
 ${rows.map(([name,{sun,sky},main])=>`<tr${main?' class="main"':''}><th scope="row">${name}</th><td>${meter(sun)}</td><td>${meter(sky)}</td></tr>`).join('')}
 </tbody></table>`

// How much the planting itself decides, always with both structures.
function foliage({id,label}){
 const day=stats[id],leafless=['winter','maart'].includes(id)
 const rows=[['Eerste jaren',day.jong],['Verwacht',day.beide,true],['Heel dicht',day.volBeide],['Blauwe regen',day.blauweregen.beide]]
 if(id==='mei')rows.splice(2,0,['Vroeg voorjaar',day.vroeg.beide],['Laat voorjaar',day.laat.beide])
 return `<section class="annual seasonal ${id}">
 <div><small>Pergola + overkapping · ${label}</small>
 <h2>${leafless?'Zonder blad telt vooral het hout':'Hoeveel scheelt het blad?'}</h2>
 ${leafless?`<p>Op deze dag is de plant kaal en gesnoeid. Leeftijd en plantkeuze maken dan bijna niets uit. De balken, de latten en de overkapping bepalen het verschil met nu.</p>`
 :`<p>In de eerste twee à drie jaar heeft een jonge druif naar schatting een derde van het blad van een heel dichte plant. Zo valt er op deze dag ongeveer ${day.jong.sun}% van de huidige directe zon binnen, tegenover ${day.beide.sun}% bij de verwachte volwassen plant.</p>
 <p>Heel dicht is de bovengrens, voor een plant die nauwelijks wordt gesnoeid.${id==='mei'?' Het voorjaar telt in mei net zo zwaar. Bij een vroeg voorjaar loopt het blad een week eerder uit dan gemiddeld, bij een laat voorjaar een week later.':''}</p>`}
 <p>Blauwe regen is gerekend met dezelfde snoei en 40% minder blad dan een volle plant.</p></div>
 ${lightTable('Plant',rows)}</section>`
}

function strip(){
 const kinds=[['Dicht tot de gevel','beide',true],['Eerste 60 cm open','open60'],['Eerste 1,20 m half blad','half120'],['Eerste 1,20 m open','open120']]
 const table=id=>`<div><h3>${seasons.find(s=>s.id===id).label}</h3>${lightTable('Strook',kinds.map(([name,key,main])=>[name,stats[id][key],main]))}</div>`
 const {zomer,herfst}=stats
 return `<section class="alternative">
<small>Ontwerpkeuze</small>
<h2>Een lichte strook langs de gevel</h2>
<p>Het blad vlak bij de pui houdt het meeste licht tegen. Laat je de eerste 1,20 m half begroeien, dan komt er op een grijze junidag <b>${zomer.half120.sky}%</b> van het huidige hemellicht door het glas in plaats van <b>${zomer.beide.sky}%</b>. De directe zon gaat dan van <b>${zomer.beide.sun}%</b> naar <b>${zomer.half120.sun}%</b>. Bij een volledig open strook is dat <b>${zomer.open120.sun}%</b>, waardoor je de zomerschaduw bij de pui grotendeels kwijt bent.</p>
<p>In oktober staat de zon laag genoeg om onder het blad door te schijnen. De strook verandert de directe zon dan nauwelijks, van ${herfst.beide.sun}% naar hooguit ${herfst.open120.sun}%. Het hemellicht neemt wel toe.</p>
<div class="strips">${table('zomer')}${table('herfst')}</div>
<p>Alle cijfers zijn met pergola, overkapping en een volwassen druif. Je maakt de strook door scheuten langs de gevel weg te snoeien. De latten en kabels blijven liggen.</p>
</section>`
}

// Every date has its own light, so all sixty combinations are separate renders.
async function roomImages(offline){
 const images=[]
 for(const {id} of seasons)for(const [view,location] of Object.entries(views))for(const [sky,weather] of Object.entries(skies)){
  for(const [plan,name] of Object.entries({nu:'Huidige tuin',...plans})){
   images.push({classes:[view,sky,plan,'seasonal',id],alt:[location,weather,name].join(' · ')})
  }
 }
 return (await Promise.all(images.map(async({classes,alt})=>{
  const [view,sky,plan,,id]=classes,path='renders/'+[view,sky,plan,id].join('-')+'.webp'
  const src=offline?'data:image/webp;base64,'+(await readFile(path)).toString('base64'):path
  const first=[view,sky,plan,id].join()==='bank,zon,beide,zomer'
  return `<img class="${classes.join(' ')}" src="${src}" ${first?'fetchpriority="high"':'loading="lazy"'} width="1000" height="520" alt="${alt}">`
 }))).join('')
}

export async function roomPage(offline=false){
 let css=styles
 if(offline)css=css.replace('manrope.woff2','data:font/woff2;base64,'+(await readFile('manrope.woff2')).toString('base64'))
 const winter=stats.winter
 return `<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Vier seizoenen in de woonkamer · Tuin 33</title><link rel="icon" href="data:,">
<style>${css}\n${seasonCss}</style></head>
<body><main>
<header><div class="brand"><svg width="36" height="36" viewBox="0 0 42 42" aria-hidden="true"><rect width="42" height="42" rx="12" fill="#194e3c"/><path fill="#dcef9d" d="M10 31Q3 10 32 9Q31 34 13 32L26 16Z"/></svg>Tuin 33</div>
${offline?'Lichtstudie':'<a href="./#bladerdak">Terug naar de tuin</a>'}</header>
<small>Kaatsheuvel &nbsp; / &nbsp; Vier seizoenen</small>
<h1>Daglicht in de woonkamer</h1>
${offline?'':'<p style="margin:-6px 0 18px"><a href="daglicht.html">Naar de ingerichte kamer en lichtmetingen in het model →</a></p>'}
${seasonSelector()}
<div class="layout">
<section>
<div class="controls">
${options('view','Kijkpositie',views)}
${options('weather','Lucht',skies)}
${options('plan','Ontwerp',plans)}
</div>
<figure>
<div class="scene">
${await roomImages(offline)}
<div class="line" aria-hidden="true"></div>
<input type="range" min="0" max="100" value="50" aria-label="Aandeel huidige tuin links in procenten">
<span class="tag before">Nu</span>
<span class="tag after"><span class="pergola">Pergola</span><span class="beide">Pergola + overkapping</span></span>
</div>
${options('mode','Beelden vergelijken',{before:'Nu',split:'Vergelijk',after:'Ontwerp'},'after')}
<figcaption><span class="hint">Schuif de lijn om te vergelijken. </span>
${bySeason(({id,label,foliage,date})=>`<span class="seasonal ${id}"><b>${label}</b><span class="zon"> · 13.00 uur · zonhoogte ${Math.round(daylight('2026-'+date).position(780).altitude)}°</span><span class="growth"> · ${foliage}</span></span>`)}
<br><span class="kamer">Staand op circa 4 m van de pui.</span><span class="bank">Zittend op circa 2,3 m van de pui.</span> Belichting is per weertype gelijk, ook tussen de seizoenen.</figcaption>
</figure>
</section>
<aside aria-live="polite">${bySeason(s=>byPlan(key=>results(s,key)))}
<p class="note">De percentages gaan over één deel van het daglicht. De beelden tonen ook weerkaatsing via het terras en de kamer. Hoe licht de kamer aanvoelt, kun je niet rechtstreeks uit de percentages aflezen.</p></aside>
</div>
${byPlan(overview)}
${bySeason(foliage)}
${bySeason(floor)}
${strip()}
<section class="alternative">
<small>Ontwerpkeuze</small>
<h2>Meer winterlicht met minder latten</h2>
<p>Met dezelfde buitenbalken en kale druivenranken laat een dak met 13 dunne kabels naar schatting <b>${winter.kabels.sky}%</b> van het huidige hemellicht door de pui, tegenover <b>${winter.pergola.sky}%</b> met 7 latten en 6 kabels. Op 2 m in de kamer is dat <b>${winter.kabels.m2}%</b> tegenover <b>${winter.pergola.m2}%</b>. Beide berekeningen zijn zonder overkapping. Je kunt de druif nog steeds tot de gevel leiden. Draagkracht en kabelspanning vragen apart onderzoek.</p>
</section>
<details><summary>Waar zijn de beelden en cijfers op gebaseerd?</summary>
<p>De vier glasvakken, open gordijnen, wanden en vloer zijn gemodelleerd aan de hand van de foto's en de plattegrond. De kamer is circa 5,40 m breed, met een geschatte plafondhoogte van 2,62 m en 35 cm geveldikte. Ooghoogtes zijn circa 1,57 m en 1,14 m. Meubels, losse tuinspullen, regenton en kunstlicht zijn weggelaten.</p>
<p>De pui is circa 3,71 m breed. De pergola van 5,33 × 3,50 m staat tegen de gevel. De zeven houten latten en zes kabels dragen een volwassen druif met 40% minder blad dan een volledig dichtgegroeide plant. Dat is een schatting voor een druif die elke winter wordt gesnoeid. Tussen half december en het uitlopen zijn alleen de stam en de vaste armen over. De overkapping meet 3 × 3 m. Schuttingen, haag en omliggende bebouwing zijn vereenvoudigd.</p>
<p>De beelden gebruiken een vaste camera per standpunt, circa 75% lichtdoorlaat van het glas en per weertype dezelfde belichting voor alle ontwerpen en seizoenen. Je ziet steeds 13.00 uur lokale tijd, inclusief zomertijd. De sterkte van zon en hemel volgt de zonhoogte op die dag. Een grijze dag in december is daardoor een stuk donkerder dan een grijze dag in juni. Zonnige en bewolkte beelden hebben elk een eigen belichting en zijn onderling niet te vergelijken. De haag en de omgeving blijven gelijk.</p>
<p>De percentages komen uit een afzonderlijke stralenberekening met de oorspronkelijke tuinmaten. Voor bewolking is een standaard bewolkte hemel van de CIE gebruikt. Voor directe zon is de inval door de pui elke tien minuten gewogen naar de invalshoek op vijf dagen in 2026 bij constante zonsterkte. De gevelrichting is 182° volgens de gebouwomtrek op de kaart en ook getest op 177° en 187°. De kaart is van © OpenStreetMap-bijdragers. De plattegronden van de omliggende huizen komen uit de BAG van het Kadaster. De nok achter de tuin (circa 10,80 m) is gemeten door 3DBAG in 2024 en door PDOK in 2025. Die twee metingen verschillen onderling enkele centimeters.</p>
<p>Bladeren tellen in de berekening als ondoorzichtig. Weerkaatsing, glascoatings, andere ramen, gordijnen en het werkelijke weer zijn buiten beschouwing gelaten. De snoei, de groeisnelheid en het moment van uitlopen zijn onzeker. Met de eerdere schatting van 10,30 m voor de nok achter de tuin verschilden deze percentages hooguit één procentpunt. De beelden op deze pagina zijn nog met die lagere nok gemaakt. De aparte terrasstudie gebruikt ook tuinmeubels, waardoor die cijfers afwijken.</p>
</details>
${offline?'':'<footer><a href="licht.html">Bekijk de zon op het terras door het jaar heen →</a></footer>'}
</main>
<script>
const range=document.querySelector('[type=range]')
function move(){
 range.parentElement.style.setProperty('--pos',range.value+'%')
 range.setAttribute('aria-valuetext',range.value+'% huidige tuin, '+(100-range.value)+'% ontwerp')
}
range.addEventListener('input',move)
move()
function openSeason(){
 const season=document.getElementById(location.hash.slice(1))
 if(season?.name==='season')season.checked=true
}
window.addEventListener('hashchange',openSeason)
openSeason()
</script></body></html>`
}
