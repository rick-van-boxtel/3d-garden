import {west,east,front} from './house-plan.mjs'

// Small plan of house and garden, drawn from the same measurements and obstacles.
export function drawPlan(svg,L){
  const view=[L.left-.3,-front-.35,L.X-L.left+.6,L.D+front+.7]
  svg.setAttribute('viewBox',view.join(' '))
  const rect=(x1,x2,z1,z2,fill,more='')=>`<rect x="${x1}" y="${z1}" width="${x2-x1}" height="${z2-z1}" fill="${fill}" ${more}/>`
  svg.innerHTML=rect(L.left,L.X,0,L.D,'#c9d9ae','rx=".1"')+
    rect(L.px,L.px1,0,L.D,'#c3c1bb')+rect(L.tx,L.tx1,0,L.tz1,'#dcd5c8')+
    rect(L.left+.23,west,-L.garage,0,'#e4e6e0')+
    rect(west,east,-front,0,'#efe3cf','stroke="#304c40" stroke-width=".18"')+
    `<path d="M${L.glass} 0H${L.end}" stroke="#8fc0d6" stroke-width=".24"/>`+
    '<g class="boxes"></g>'+
    `<g font-size=".78" font-weight="750" fill="#193f31" text-anchor="middle"><text x="6.4" y="${-front+3.1}">Keuken</text><text x="7.4" y="-4.9">Kamer</text><text x="1.95" y="-3" fill="#74857b">Garage</text></g>`+
    '<g class="me"><path d="M0 0L-.75 -1.7A1.9 1.9 0 0 1 .75 -1.7Z" fill="#e8762466"/><circle r=".36" fill="#d85f13" stroke="#fff" stroke-width=".13"/></g>'
  return {
    boxes(list){
      svg.querySelector('.boxes').innerHTML=list.filter(([a,b,c,d])=>b-a>.1&&d-c>.1)
        .map(([a,b,c,d])=>rect(a,b,c,d,'#6d7f74','opacity=".55" rx=".08"')).join('')
    },
    // Forward is -z at yaw 0, which is up in this drawing.
    here({x,z,yaw}){
      svg.querySelector('.me').setAttribute('transform',`translate(${x} ${z}) rotate(${-yaw*180/Math.PI})`)
    },
    point(e){
      const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(svg.getScreenCTM().inverse())
      return [Math.min(L.X,Math.max(L.left,p.x)),Math.min(L.D,Math.max(-front,p.y))]
    }
  }
}
