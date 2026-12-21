import {readFile} from 'node:fs/promises'

const stats=JSON.parse(await readFile(new URL('room.json',import.meta.url)))
const styles=await readFile(new URL('room.css',import.meta.url),'utf8')
const views={kamer:'Midden in de kamer',bank:'Vanaf de bank'}
const skies={grijs:'Bewolkt',zon:'Winterzon'}
const plans={pergola:'Alleen pergola',beide:'Pergola + overkapping'}

function options(group,label,choices){
 return `<div class="choices ${group}" role="radiogroup" aria-label="${label}">`+
  Object.entries(choices).map(([id,title],i)=>`<label><input type="radio" name="${group}" id="${id}" ${i===0?'checked':''}><span>${title}</span></label>`).join('')+'</div>'
}

function results(key){
 const data=stats[key],values=[data.sun,data.east,data.west]
 return `<article class="${key}">
 <small>${plans[key]} · indicatie</small>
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
  <p>Over de hele dag komt er circa ${100-data.sun}% minder directe zon binnen bij een heldere hemel. De huidige situatie is 100%.</p>
  <h3>Waar valt de zon?</h3>
  <p>Het beeld toont de situatie om 13.00 uur. Kijk naar de vloer en de schaduw van de kozijnen. De lage zon kan onder de voorbalk door komen.</p>
  <p>Bij drie geschatte gevelrichtingen varieert het dagtotaal van ${Math.min(...values)} tot ${Math.max(...values)}%.</p>
 </div>
 </article>`
}

function floorMap(key,label){
 const {minutes,map}=stats[key]
 return `<figure class="${key}">
 <b>${label}</b>
 <img src="${map}" width="108" height="106" alt="Zonduur op de woonkamervloer · ${label}">
 <figcaption>Gem. ${minutes} min</figcaption></figure>`
}

export async function roomPage(offline=false){
 let css=styles,images=''
 if(offline)css=css.replace('manrope.woff2','data:font/woff2;base64,'+(await readFile('manrope.woff2')).toString('base64'))
 for(const [view,location] of Object.entries(views)){
  for(const [sky,weather] of Object.entries(skies)){
   for(const [plan,name] of Object.entries({nu:'Huidige tuin',...plans})){
    const path='renders/'+[view,sky,plan].join('-')+'.webp'
    const src=offline?'data:image/webp;base64,'+(await readFile(path)).toString('base64'):path
    images+=`<img class="${view} ${sky} ${plan}" src="${src}" width="1120" height="582" alt="${location} · ${weather} · ${name}">`
   }
  }
 }
 return `<!doctype html>
<html lang="nl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Winterlicht in de woonkamer · Tuin 33</title><link rel="icon" href="data:,">
<style>${css}</style></head>
<body><main>
<header><div class="brand"><svg width="36" height="36" viewBox="0 0 42 42" aria-hidden="true"><rect width="42" height="42" rx="12" fill="#194e3c"/><path fill="#dcef9d" d="M10 31Q3 10 32 9Q31 34 13 32L26 16Z"/></svg>Tuin 33</div>
${offline?'Lichtstudie':'<a href="./#bladerdak">Terug naar de tuin</a>'}</header>
<small>Kaatsheuvel &nbsp; / &nbsp; 21 december</small>
<h1>Winterlicht in de woonkamer</h1>
<div class="layout">
<section>
<div class="controls">
${options('view','Kijkpositie',views)}
${options('weather','Winterlicht',skies)}
${options('plan','Ontwerp',plans)}
</div>
<figure>
<div class="scene">
${images}
<div class="line" aria-hidden="true"></div>
<input type="range" min="0" max="100" value="50" aria-label="Aandeel huidige tuin links in procenten">
<span class="tag before">Nu</span>
<span class="tag after"><span class="pergola">Pergola</span><span class="beide">Beide</span></span>
</div>
${options('mode','Beelden vergelijken',{split:'Vergelijk',before:'Nu',after:'Ontwerp'})}
<figcaption><span class="hint">Schuif de lijn of kies een volledig beeld. </span><span class="kamer">Staand op circa 4 m van de pui.</span><span class="bank">Zittend op circa 2,3 m van de pui.</span> <span class="zon">Zon om 13.00 uur.</span> Vaste belichting per vergelijking.</figcaption>
</figure>
</section>
<aside>${results('pergola')}${results('beide')}
<p class="note">Dit is één deel van het daglicht. De beelden tonen ook weerkaatsing via het terras en de kamer. Hoe licht de kamer aanvoelt, kun je niet rechtstreeks uit de percentages aflezen.</p></aside>
</div>
<section class="floor">
<div><small>Directe zon · 21 december</small>
<h2>Hoe lang krijgt de vloer zon?</h2>
<p>Op een heldere dag kan de lage zon onder de pergola door schijnen. Kijk hoeveel zon de vloer gedurende de dag ontvangt. De pui ligt bovenaan de kaart.</p>
<p>Een plek op de vloer krijgt nu gemiddeld circa <b>${stats.nu.minutes} minuten</b> zon. <span class="pergola">Met alleen de pergola is dat <b>${stats.pergola.minutes} minuten</b>.</span><span class="beide">Met beide bouwwerken is dat <b>${stats.beide.minutes} minuten</b>.</span> Dit gemiddelde over de eerste 5,30 m beschrijft de zonduur op de vloer. Ook als die vrijwel gelijk blijft, kunnen muren en plafond minder licht krijgen.</p></div>
<div class="maps">
${floorMap('nu','Nu')}${floorMap('pergola','Alleen pergola')}${floorMap('beide','Beide')}
<div class="legend"><span>0 uur</span><i></i><span>5 uur</span></div></div>
</section>
<section class="alternative">
<small>Ontwerpkeuze</small>
<h2>Meer winterlicht met minder latten</h2>
<p>Met dezelfde buitenbalken en kale druivenranken laat een dak met 13 dunne kabels naar schatting <b>${stats.kabels.sky}%</b> van het huidige hemellicht door de pui, tegenover <b>${stats.pergola.sky}%</b> met 7 latten en 6 kabels. Op 2 m in de kamer is dat <b>${stats.kabels.m2}%</b> tegenover <b>${stats.pergola.m2}%</b>. Beide berekeningen zijn zonder overkapping. Je kunt de druif nog steeds tot de gevel leiden. Draagkracht en kabelspanning vragen apart onderzoek.</p>
</section>
<details><summary>Waar zijn de beelden en cijfers op gebaseerd?</summary>
<p>De vier glasvakken, open gordijnen, wanden en vloer zijn gemodelleerd aan de hand van de foto's en de plattegrond. De kamer is circa 5,40 m breed, met een geschatte plafondhoogte van 2,62 m en 35 cm geveldikte. Ooghoogtes zijn circa 1,57 m en 1,14 m. Meubels, losse tuinspullen, regenton en kunstlicht zijn weggelaten.</p>
<p>De pui is circa 3,71 m breed. De pergola van 5,33 × 3,50 m staat tegen de gevel. De zeven houten latten en zes kabels dragen een volwassen, bladloze druif. De tweede variant voegt de overkapping van 3 × 3 m toe. Schuttingen, haag en omliggende bebouwing zijn vereenvoudigd. De beelden gebruiken een vaste camera per standpunt, circa 75% lichtdoorlaat van het glas en dezelfde belichting voor alle ontwerpen.</p>
<p>De percentages komen uit een afzonderlijke stralenberekening met de oorspronkelijke tuinmaten. Voor bewolking is een standaard bewolkte hemel van de CIE gebruikt. Voor directe zon is de inval door de pui elke tien minuten gewogen naar de invalshoek op 21 december 2026 bij constante zonsterkte. De gevelrichting is geschat op 185° en ook getest op 170° en 200°.</p>
<p>De berekening houdt geen rekening met weerkaatsing, glascoatings, andere ramen, gordijnen of het werkelijke weer. Het zijn relatieve modelwaarden voor één winterdag. De exacte snoei, gevelrichting en hoogtes van de omliggende huizen zijn onzeker. De jaarlijkse lichtstudie gebruikt ook tuinmeubels, waardoor die cijfers afwijken.</p>
</details>
${offline?'':'<footer><a href="licht.html">Bekijk de lichtstudie door het jaar heen →</a></footer>'}
</main>
<script>
const range=document.querySelector('[type=range]')
function move(){
 range.parentElement.style.setProperty('--pos',range.value+'%')
 range.setAttribute('aria-valuetext',range.value+'% huidige tuin, '+(100-range.value)+'% ontwerp')
}
range.addEventListener('input',move)
move()
</script></body></html>`
}
