// Coordinates refer to the unmodified Blender renders. Each endpoint is in metres.
// The plan uses X/Z, the two elevations X/height. The fence is viewed from the house.
export function guides(b){
  const plan='boven',wall='aanzicht',back='achterhek'
  const finish=.05,edge=b.D-b.post/2
  const postX=b.gateX+b.gate+b.post/2
  const postZ=2*b.post+22*.145+20*.05+b.post/2
  const horizontal=(view,x,x1,y,from,to,note,focus)=>
    ({view,a:[x,y],b:[x1,y],from,to,note,focus})
  const vertical=(view,x,y,y1,from,to,note,focus)=>
    ({view,a:[x,y],b:[x,y1],from,to,note,focus})
  return {
    roof:vertical(wall,4.24,finish,b.H,
      'Bovenkant van een terrastegel','Bovenkant van de zilveren daktrim',
      'Meet recht omhoog langs de uitbouw. Houd het nulpunt op tegelhoogte, ook boven de grindstrook.',[4.74,1.63,9.95]),
    height:vertical(wall,b.fixed+.045,finish,b.doorTop,
      'Bovenkant van een terrastegel','Bovenrand van het witte buitenkozijn',
      'Meet bij de glazen tuindeur tot waar het witte kozijn het metselwerk raakt. Begin op tegelhoogte.',[6.4,1.38,5.8]),
    lawnW:horizontal(plan,b.gx,b.gx1,5.55,
      'Grasrand na de opsluitband van 5 cm langs het pad','Laatste grasrand bij de zijschutting',
      'Meet dwars over het gras, evenwijdig aan de gevel. Laat een eventuele kale strook langs de schutting buiten de maat.',[5.72,5.66,8.6]),
    lawnD:vertical(plan,6.35,b.gz,b.gz1,
      'Begin van het gras ná de goot en opsluitband','Einde van het gras bij de achterschutting',
      'Meet in de richting van het pad. Alleen het gras telt mee.',[5.93,5.45,9.55]),
    depth:vertical(plan,postX,0,b.D,
      'Buitenkant van de gemetselde achtergevel','Midden van de poortpaal aan de graskant',
      'Begin vlak naast de regenpijp. Meet haaks tot de voorkant van de paal en tel de halve paaldikte erbij.',[4.64,4.2,11.85]),
    width:horizontal(plan,b.left,b.X,postZ,
      'De lijn van het gaashek, achter de haag','Midden van de paal in de zijschutting',
      'Houd het lint evenwijdig aan de achtergevel. Tel bij de binnenkant van de paal nog de halve paaldikte op.',[4.66,4.13,11.35]),
    fence:vertical(back,4.6,finish,b.FH,
      'Dezelfde hoogte als de terrastegels','Bovenrand van het scherm tussen de palen',
      'Zet de tegelhoogte over met een waterpas of laser. Meet tot de afdeklat en laat de punt van de paal buiten de maat.',[3.52,.99,5.2]),
    gate:horizontal(back,b.gateX+b.gate,b.gateX,1.28,
      'Binnenkant van de linker poortpaal','Binnenkant van de rechter poortpaal',
      'Kijk vanaf het huis en zet de poort open. Meet de vrije ruimte tussen de palen, inclusief de speling naast de deur.',[2.765,1.04,3.8]),
    garage:horizontal(wall,b.grey,b.greyEnd,1.43,
      'Buitenrand links van het grijze kozijn','Buitenrand rechts van het grijze kozijn',
      'Meet de volledige opening van metselwerk tot metselwerk.',[2.92,1.37,4.45]),
    pui:horizontal(wall,b.glass,b.end,1.55,
      'Linker buitenrand van de witte pui','Rechter buitenrand van de witte pui',
      'Meet de hele pui, inclusief kozijnen. Het verschil gaat in het model naar het dubbele raam.',[6.53,1.45,5.6]),
    fixed:horizontal(wall,b.glass,b.fixed,1.41,
      'Linker buitenrand van de pui','Begin van het deurvak',
      'Neem beide vaste ramen links van de tuindeur samen.',[6.3,1.42,5.3]),
    door:horizontal(wall,b.fixed,b.middle,1.48,
      'Linker grens van het deurvak','Rechter grens van het deurvak',
      'Meet het volledige vak in de pui, inclusief het kozijn.',[6.86,1.45,4.7]),
    pane:horizontal(wall,b.middle,b.end,1.48,
      'Rechter grens van het deurvak','Rechter buitenrand van de pui',
      'Meet het vaste deel rechts naast de tuindeur.',[7.24,1.45,4.7]),
    terrace:horizontal(plan,b.tx,b.tx1,1.55,
      'Eerste tegelrand aan de haagzijde','Laatste tegelrand aan de borderzijde',
      'Meet evenwijdig aan de gevel over de hele rij tegels.',[5.5,1.77,9.1]),
    length:vertical(plan,6.35,b.tz,b.tz1,
      'Eerste tegelrand na het grind','Laatste tegelrand vóór de goot',
      'Meet haaks op de gevel. Grind en goot vallen buiten de maat.',[5.98,1.78,7]),
    path:horizontal(plan,b.px,b.px1,5.3,
      'Klinkerrand aan de kant van de aarde','Klinkerrand aan de graskant',
      'Meet alleen de klinkers. Laat de opsluitband van 5 cm buiten de maat.',[2.8,5.22,4.1]),
    paving:horizontal(plan,b.px-1.88,b.px,7.53,
      'Buitenrand van het vlak naast de poort','Overgang naar het doorgaande pad',
      'Meet evenwijdig aan de achterschutting.',[1.83,7.54,4.1]),
    apron:vertical(plan,1.27,edge-1.3,edge,
      'Rand van het tegelvlak bij de aarde','Einde van het vlak bij de schutting',
      'Meet de klinkers en de lichte tegels samen.',[1.72,7.62,3.75]),
    border:horizontal(plan,b.tx1,b.X-b.post/2,1.65,
      'Buitenrand van de laatste terrastegel','Tuinzijde van de schuttingpaal',
      'Meet de vrije ruimte naast de tegels tot de binnenkant van de paal.',[8.94,1.65,2.4])
  }
}

export function projectGuide(guide,views){
  const {view,a,b,focus:[cx,cy,span]}=guide
  const [,target,size]=views[view]
  const top=view==='boven'
  const w=360,h=top?300:214
  const scale=w/span
  const project=([x,y])=>[
    w/2+(x-cx)*scale*(view==='achterhek'?-1:1),
    h/2+(y-cy)*scale*(top?1:-1)
  ]
  const [x,y]=project([target[0],target[top?1:2]])
  const imageWidth=size*scale
  const imageHeight=imageWidth*(top?1:view==='aanzicht'?.36:.625)
  return {w,h,x:x-imageWidth/2,y:y-imageHeight/2,imageWidth,imageHeight,start:project(a),end:project(b)}
}

export function diagram(guide,views,url,mini=false){
  const {w,h,x,y,imageWidth,imageHeight,start,end}=projectGuide(guide,views)
  const [x1,y1]=start,[x2,y2]=end
  const vertical=x1===x2
  const orange='#e9520c',ink='#143e32'
  const path=`M${x1} ${y1}L${x2} ${y2}`
  function endpoint([u,v],name){
    const dx=vertical?-28:0,dy=vertical?0:-27
    return `<g transform="translate(${u} ${v})">
      ${mini?'':`<path d="M0 0L${dx} ${dy}" stroke="white" stroke-width="2"/>
      <circle cx="${dx}" cy="${dy}" r="12" fill="${ink}" stroke="white" stroke-width="1.8"/>
      <text x="${dx}" y="${dy+4.4}" text-anchor="middle" fill="white" font-size="13" font-weight="800">${name}</text>`}
      <circle r="${mini?13:5.5}" fill="${orange}" stroke="white" stroke-width="${mini?5:2.5}"/>
    </g>`
  }
  const datum=!mini&&vertical&&guide.view!=='boven'
    ?`<path d="M0 ${y1}H${w}" stroke="#fff" stroke-dasharray="5 4" stroke-width="1.8"/>`:''
  return `<svg class="measureDiagram" viewBox="0 0 ${w} ${h}" xmlns="http://www.w3.org/2000/svg" ${mini?'aria-hidden="true"':`role="img" aria-label="Van A naar B. ${guide.from} tot ${guide.to.toLowerCase()}."`}>
    <image href="${url}" x="${x}" y="${y}" width="${imageWidth}" height="${imageHeight}" preserveAspectRatio="none"/>
    ${datum}
    <path d="${path}" stroke="white" stroke-width="${mini?19:7}"/>
    <path d="${path}" stroke="${orange}" stroke-width="${mini?11:3.8}"/>
    ${endpoint(start,'A')}${endpoint(end,'B')}
  </svg>`
}
