// Distances use metres. Each key is a tape measurement between two named anchors.
export function fields(b){
  return {
    depth:['Erfgrenzen','Tuindiepte',b.D,6.8,11,'Van achtergevel tot hart achterpaal.'],
    width:['Erfgrenzen','Tuinbreedte',b.X-b.left,9.5,11,'Van gaashek tot hart zijpaal. De haagzijde verschuift.'],
    fence:['Erfgrenzen','Schuttinghoogte',b.FH-.05,1.3,2.6,'Vanaf terrasniveau tot bovenkant van het scherm.'],
    gate:['Erfgrenzen','Poortbreedte',b.gate,.75,2,'Tussen de twee poortpalen.'],
    roof:['Gevel en deuren','Dakrand',b.H-.05,2.8,3.8,'Van terras tot bovenkant daktrim.'],
    height:['Gevel en deuren','Kozijnhoogte',b.doorTop-.05,2.1,2.8,'Van terras tot bovenkant van de kozijnen.'],
    garage:['Gevel en deuren','Garagedeur',b.greyEnd-b.grey,.75,1.35],
    fixed:['Gevel en deuren','Dubbel raam',b.fixed-b.glass,1.4,2.2],
    door:['Gevel en deuren','Tuindeur',b.middle-b.fixed,.7,1.2],
    pane:['Gevel en deuren','Zijlicht',b.end-b.middle,.6,1.2],
    terrace:['Terras en paden','Terrasbreedte',b.tx1-b.tx,6,7.6],
    length:['Terras en paden','Terrasdiepte',b.tz1-b.tz,2,4.5],
    path:['Terras en paden','Padbreedte',b.px1-b.px,.7,2],
    paving:['Terras en paden','Tegelvlak · breedte',1.88,1,2.4],
    apron:['Terras en paden','Tegelvlak · diepte',1.3,.8,2],
    lawnW:['Gazon en borders','Gazonbreedte',b.gx1-b.gx,3,7.5,'Vanaf de graskant van de opsluitband langs het pad tot de rechter grasrand.'],
    lawnD:['Gazon en borders','Gazondiepte',b.gz1-b.gz,2,8,'Vanaf de opsluitband tot de achterste grasrand.'],
    border:['Gazon en borders','Border langs terras',b.X-b.post/2-b.tx1,.1,.9],
  }
}
export const estimates=['depth','width','fence','gate','roof','height','lawnW','lawnD']
export function layout(b,edits){
  const spec=fields(b)
  for(const [key,value] of Object.entries(edits)){
    if(!Object.hasOwn(spec,key)||!Number.isFinite(value))throw Error('Ongeldig meetbestand.')
    const [,label,,lo,hi]=spec[key]
    if(value<lo||value>hi)throw Error(`${label} moet in dit model tussen ${lo*100} en ${hi*100} cm liggen.`)
  }
  const v=Object.fromEntries(Object.entries(spec).map(([k,f])=>[k,edits[k]??f[2]]))
  const D=v.depth,X=b.X,left=X-v.width,gateX=left+(b.gateX-b.left)
  const last=b.last+v.width-(b.X-b.left)+b.gate-v.gate
  const greyEnd=b.grey+v.garage,glass=b.glass,fixed=glass+v.fixed,middle=fixed+v.door,end=middle+v.pane
  const tx1=X-b.post/2-v.border,tx=tx1-v.terrace,tz1=b.tz+v.length
  const px=tx+.22,px1=px+v.path,gx=px1+b.edging,gz=tz1+b.drain+b.edging
  const gx1=edits.lawnW==null?b.gx1:gx+edits.lawnW
  const gz1=edits.lawnD==null?D-.09:gz+edits.lawnD
  if(left>0||px-v.paving<left+.03)throw Error('Het tegelvlak past niet tussen het pad en het gaashek.')
  if(end>b.W-.55||v.height>v.roof-.24)throw Error('Er blijft te weinig ruimte voor het metselwerk en de dakrand.')
  if(last<.45||D-v.apron-tz1<.6)throw Error('De poort of het tegelvlak past niet binnen deze erfgrenzen.')
  if(gx1>X-.05+1e-6||gz1>D-.05+1e-6)throw Error('Het gemeten gazon komt voorbij de schutting. Controleer gazon en erfgrenzen.')
  return {...b,D,X,left,gateX,last,gate:v.gate,greyEnd,glass,fixed,middle,end,pipe:greyEnd+.43,
    H:v.roof+.05,doorTop:v.height+.05,FH:v.fence+.05,tx1,tx,tz1,px,px1,gx,gz,gx1,gz1,paving:v.paving,apron:v.apron}
}

// Piecewise-linear coordinate maps keep shared edges together, without accumulating edits.
function axis(pairs){
  return x=>{
    for(let i=1;i<pairs.length;i++){
      const [a,c]=pairs[i-1],[b,d]=pairs[i]
      if(x<a)return x+c-a
      if(x<=b)return c+(x-a)*(d-c)/(b-a)
    }
    const [a,c]=pairs.at(-1)
    return x+c-a
  }
}
export function transforms(b,l){
  const fixed=x=>x
  const map=(...keys)=>axis(keys.map(k=>[b[k],l[k]]))
  const side=map('left','X'),depth=axis([[0,0],[b.D,l.D]])
  const fence=axis([[.05,.05],[b.FH,l.FH]])
  const gate=axis([[b.left,l.left],[b.gateX,l.gateX],[b.gateX+b.gate,l.gateX+l.gate],[b.X,l.X]])
  const wall=map('grey','greyEnd','pipe','glass','fixed','middle','end','W')
  const top=axis([[.05,.05],[b.doorTop,l.doorTop],[b.H-.13,l.H-.13]])
  return {
    Basis:[side,fixed,depth],
    Gevel:[wall,top,fixed],
    Woning:[fixed,axis([[0,0],[b.H-.12,l.H-.12],[b.H,l.H],[b.gutter,b.gutter]]),fixed],
    Buren:[fixed,fence,depth],Achter:[gate,fence,depth],
    Gaas:[side,fence,depth],Haag:[side,fixed,depth],
    Terras:[map('tx','px1','tx1'),fixed,map('tz','tz1','gz')],
    Pad:[axis([[b.px-1.88,l.px-l.paving],[b.px,l.px],[b.px1,l.px1]]),fixed,
      axis([[b.tz1,l.tz1],[b.D-.05-1.30,l.D-.05-l.apron],[b.D-.05,l.D-.05]])],
    Gazon:[map('px1','gx','gx1'),fixed,map('gz','gz1')],
    Gazon_Beton:[map('px1','gx'),fixed,axis([[b.gz,l.gz],[b.D-b.post/2,l.D-l.post/2]])]
  }
}

// The Blender export has one uncompressed, tightly packed position buffer per mesh.
// Rebuild its bounds as well, so external GLB tools frame the edited garden correctly.
export function fitModel(source,b,l){
  const data=source.slice(0), header=new DataView(data)
  const size=header.getUint32(12,true),offset=28+size
  const doc=JSON.parse(new TextDecoder().decode(new Uint8Array(data,20,size)))
  const maps=transforms(b,l)
  for(const node of doc.nodes){
    const axes=maps[node.name]??maps[node.name.split('_')[0]]
    if(!axes)continue
    for(const primitive of doc.meshes[node.mesh].primitives){
      const a=doc.accessors[primitive.attributes.POSITION],v=doc.bufferViews[a.bufferView]
      if(a.componentType!==5126||v.byteStride||a.type!=='VEC3')throw Error('Onverwacht 3D-formaat')
      const points=new Float32Array(data,offset+(v.byteOffset||0)+(a.byteOffset||0),3*a.count)
      for(let k=0;k<3;k++){
        let lo=Infinity,hi=-Infinity
        for(let i=k;i<points.length;i+=3){
          points[i]=axes[k](points[i])
          lo=Math.min(lo,points[i])
          hi=Math.max(hi,points[i])
        }
        a.min[k]=lo
        a.max[k]=hi
      }
    }
  }
  const encoded=new TextEncoder().encode(JSON.stringify(doc))
  const jsonSize=Math.ceil(encoded.length/4)*4
  const out=new Uint8Array(data.byteLength+jsonSize-size)
  out.set(new Uint8Array(data,0,20))
  out.fill(32,20,20+jsonSize)
  out.set(encoded,20)
  out.set(new Uint8Array(data,20+size),20+jsonSize)
  const view=new DataView(out.buffer)
  view.setUint32(8,out.length,true)
  view.setUint32(12,jsonSize,true)
  return out.buffer
}
