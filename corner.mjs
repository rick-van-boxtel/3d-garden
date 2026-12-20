// Detail in plan, without the walls and roof. Use the actual tile outline.
// Limit very wide gaps so the corner stays legible when lawn dimensions change.
export function cornerDetail(shelter,post,cm){
  const {sideGap,rearGap,paving,parts,x,z,width,depth}=shelter
  const right=x+width,back=z+depth
  const corner=paving.find(([,a,b,c,d,,,cut])=>cut&&b>right-.01&&d>back-.01)
  const column=parts.find(([material,,b,,d,y])=>material==='Frame'&&y<0&&b>right-.01&&d>back-.01)
  const scale=320,edge=206
  const points=corner[7].vertices.slice(0,6).map(([a,b])=>
    [edge+(a-right)*scale,edge+(b-back)*scale].join(',')).join(' ')
  const w=(column[2]-column[1])*scale
  const x1=edge+Math.min(sideGap,.12)*scale,y1=edge+Math.min(rearGap,.12)*scale
  const p=post*scale
  const label=`Rechterachterhoek. Ongeveer ${cm(sideGap)} vrij rechts en ${cm(rearGap)} achter de overkapping.`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 300" role="img" aria-label="${label}" font-family="Manrope,sans-serif" font-weight="700" font-size="12" fill="#263e35" text-anchor="middle">
    <rect width="300" height="300" rx="14" fill="#f3f5ef"/>
    <polygon points="${points}" fill="#e1d6c3" stroke="#ad9d85"/>
    <text x="105" y="87" font-size="14">Hoektegel</text>
    <text x="105" y="105" font-weight="500">60 × 60 cm</text>
    <rect x="${edge-w}" y="${edge-w}" width="${w}" height="${w}" fill="#28322f"/>
    <path d="M108 153 H146 L184 187" stroke="#354d40" fill="none"/>
    <circle cx="184" cy="187" r="2.5" fill="#fff"/>
    <text x="103" y="157" text-anchor="end">Staander</text>
    <g fill="#bf9264" stroke="#956c48">
      <rect x="${x1+5}" y="14" width="22" height="${y1-14}"/>
      <rect x="14" y="${y1+5}" width="${x1-14}" height="22"/>
    </g>
    <text x="100" y="${y1+20}" fill="#342719">Achterschutting</text>
    <text transform="translate(${x1+20} 95) rotate(-90)" fill="#342719">Zijschutting</text>
    <rect x="${x1}" y="${y1}" width="${p}" height="${p}" rx="2" fill="#55615d"/>
    <g stroke="#99501e" stroke-width="1.5" fill="none">
      <path d="M206 182v10m0-5H${x1}m0-5v10M187 206v${y1-edge}m-5 0h10M182 206h10"/>
      <path d="M${(edge+x1)/2} 186V54h-18M186 ${(edge+y1)/2}H55v-17" stroke-width="1"/>
    </g>
    <g fill="#8a4418" text-anchor="end">
      <text x="${(edge+x1)/2-22}" y="58">≈ ${cm(sideGap)}</text>
      <text x="36" y="${(edge+y1)/2-22}" text-anchor="start">≈ ${cm(rearGap)}</text>
    </g>
    <text x="150" y="287" font-size="11" fill="#53645a">Bovenaanzicht zonder dak en wanden</text>
  </svg>`
}
