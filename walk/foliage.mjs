import * as T from 'three'

// How fresh or golden the leaves of the climber are on a date.
export function seasonalTint(date){
  const month=Number(date.slice(5,7)),day=Number(date.slice(8))
  const t=month+(day-1)/31
  return {fresh:1-T.MathUtils.smoothstep(t,5,7),gold:T.MathUtils.smoothstep(t,9.5,11.4)}
}

// Apply a subtle winter cast to both grass layers and the hedge. Start from
// the original colour every time so the calendar can run in either direction.
export function gardenColors(root,extra,cold={value:0}){
  const materials=new Set(extra)
  root.traverse(o=>{
    if(o.isMesh&&/^(Gazon_(Gras|Spriet))/.test(o.name))materials.add(o.material)
  })
  const paints=[...materials].map(m=>{
    const summer=m.color.clone()
    const winter=summer.clone().multiply(/^Blad/.test(m.name)?
      new T.Color(.95,.78,.95):new T.Color(1.19,.84,.93))
    // See lighter.mjs.
    m.userData.varies=true
    return {m,summer,winter}
  })
  return date=>{
    const t=Number(date.slice(5,7))+(Number(date.slice(8))-1)/31
    const winter=1-T.MathUtils.smoothstep(t,3,5.5)+T.MathUtils.smoothstep(t,9.5,12)
    // The bronze of the ivy in plants.mjs.
    cold.value=T.MathUtils.clamp(winter,0,1)
    for(const {m,summer,winter:shade} of paints)m.color.lerpColors(summer,shade,winter)
  }
}
