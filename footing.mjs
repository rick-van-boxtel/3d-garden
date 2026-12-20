// Horizontal clearance only, measured from the widest part of a centred
// square footprint to the visible grass-side edges of the two kerbs.
export function footingSpace(L,pergola,width,shift=0){
  const [x,z]=pergola.posts[0]
  const side=x+shift-L.gx,front=z-L.gz
  const gap=d=>Math.round((d-width/2)*1000)/1000
  return {side,front,width,pathGap:gap(side),terraceGap:gap(front)}
}

export function footingPlan(L,pergola,width,shift,cm){
  const {side,front,pathGap,terraceGap}=footingSpace(L,pergola,width,shift)
  const scale=Math.min(500,235/(side+.15)), edge=L.edging*scale,channel=L.drain*scale
  const post=scale*.12
  const a=90,b=88, x=a+side*scale,y=b+front*scale,r=scale*width/2
  const note=n=>n<0?cm(-n)+' overlap':n===0?'Raakt band':cm(n)+' vrij'
  const color=n=>n<=0?'#a23c18':'#234f3d'
  const label=`Bij het pad ${note(pathGap)}, bij de goot ${note(terraceGap)}. Gemeten tot de opsluitbanden.`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 333" role="img" aria-label="${label}" font-size="13" font-weight="650" font-family="Manrope,DejaVu Sans,sans-serif" fill="#263e35" text-anchor="middle">
    <rect width="340" height="333" fill="#f3f5ef"/>
    <rect width="340" height="${b-edge-channel}" fill="#ede3d2"/>
    <text x="170" y="22">Terrastegels</text>
    <rect y="${b-edge-channel}" width="340" height="${channel}" fill="#505f60"/>
    <text x="200" y="${b-edge-channel/2+4}" font-size="${Math.min(13,channel*.8)}" fill="white">Goot · ${cm(L.drain)}</text>
    <rect y="${b-edge}" width="340" height="${edge}" fill="#c6c8c0"/>
    <text x="200" y="${b-edge/2+4}" font-size="${Math.min(13,edge*.8)}">Opsluitband · ${cm(L.edging)}</text>
    <rect x="0" y="${b-edge-channel}" width="${a-edge}" height="${274-b+edge+channel}" fill="#827566"/>
    <text fill="white" transform="translate(36 153) rotate(-90)">Klinkerpad</text>
    <rect x="${a-edge}" y="${b}" width="${edge}" height="${274-b}" fill="#c6c8c0"/>
    <text transform="translate(${a-edge/2+4} 181) rotate(-90)" font-size="${Math.min(13,edge*.8)}">Opsluitband · ${cm(L.edging)}</text>
    <rect x="${a}" y="${b}" width="${340-a}" height="${274-b}" fill="#dceace"/>
    <rect x="${x-r}" y="${y-r}" width="${2*r}" height="${2*r}" fill="#fff1d4" stroke="#a6652e" stroke-width="2" stroke-dasharray="5 3"/>
    ${pathGap<0?`<rect x="${x-r}" y="${y-r}" width="${-pathGap*scale}" height="${2*r}" fill="#c74521" opacity=".8"/>`:''}
    <rect x="${x-post/2}" y="${y-post/2}" width="${post}" height="${post}" rx="2" fill="#303c38"/>
    <g transform="translate(${x} ${y}) scale(${post/60})" fill="white">
      <text y="-4">Paal</text><text y="14" font-size="11">12 × 12</text>
    </g>
    <path d="M${a} ${y}H${x-r}M${a} ${y-6}v12M${x-r} ${y-6}v12M${x} ${b}V${y-r}M${x-6} ${b}h12M${x-6} ${y-r}h12" stroke="#99501e" stroke-width="2"/>
    <path d="M170 283V325" stroke="#c6c8c0"/>
    <text x="85" y="295">Band langs pad</text>
    <text x="255" y="295">Band bij goot</text>
    <text x="85" y="319" font-size="17" font-weight="800" fill="${color(pathGap)}">${note(pathGap)}</text>
    <text x="255" y="319" font-size="17" font-weight="800" fill="${color(terraceGap)}">${note(terraceGap)}</text>
  </svg>`
}
