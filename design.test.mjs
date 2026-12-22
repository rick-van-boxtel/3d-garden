import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {design} from './design.mjs'
import {layout} from './measurements.mjs'
import {designLayer} from './design-layer.mjs'
import {cornerDetail} from './corner.mjs'
import {footingSpace,footingPlan} from './footing.mjs'
import {Group,Box3,Mesh,BufferGeometry,Float32BufferAttribute,MeshBasicMaterial,Raycaster,Vector3} from 'three'
import {leafFraction,covers} from './vines.mjs'

const base=JSON.parse(readFileSync('layout.json'))
const near=(a,b)=>assert.ok(Math.abs(a-b)<.00001)
test('Pergola staat in het gras en laat pad, goot en regenpijp vrij',()=>{
  const {pergola:p}=design(base)
  assert.ok(p.valid)
  near(p.width,5.78)
  near(p.depth,3.50)
  for(const [,z] of p.posts)near(z-base.gz,.20)
  near(p.x,base.px1)
  near(p.x+p.width,base.tx1)
  for(const [,x,x1,z,z1,y,y1] of p.parts){
    assert.ok(x>=base.px1&&x1<=base.tx1&&z1<=p.depth)
    if(y<base.doorTop)assert.ok(z>base.gz&&z1<base.gz+.3)
    if(z<.105)assert.ok(x1<base.pipe-.045||x>base.pipe+.045)
    assert.ok(y1<base.H)
  }
})
test('Vier randbalken op twee palen, alleen smalle latten tussen gevel en voorbalk',()=>{
  const wide=design(base,2),narrow=design(base,2,true)
  assert.deepEqual(wide.shelter,narrow.shelter)
  near(wide.pergola.width-narrow.pergola.width,.45)
  near(narrow.pergola.x-base.pipe-.045,.11)
  near(wide.pergola.wallGap-.057-.045,.048)
  for(const p of [wide.pergola,narrow.pergola]){
    assert.ok(p.valid)
    near(p.x+p.width,base.tx1)
    near(p.depth,3.5)
    const rails=p.parts.filter(([m,,,,,y])=>m==='Frame'&&y>0)
    assert.equal(rails.length,4)
    const [wall,front,left,right]=rails
    near(wall[3],p.wallGap)
    near(front[4],p.depth)
    near(left[1],p.x)
    near(right[2],base.tx1)
    for(const rail of [left,right]){
      near(rail[3],wall[4])
      near(rail[4],front[3])
    }
    for(const [x,z] of p.posts){
      assert.ok(x-.06>=base.gx&&x+.06<=base.gx1)
      assert.ok(z-.06>=front[3]-1e-6&&z+.06<=front[4])
      near(z-base.gz,.20)
    }
    const slats=p.parts.filter(([m])=>m.startsWith('Eik'))
    assert.equal(slats.length,p.compact?13:14)
    for(const [,x,x1,z,z1,y,y1] of slats){
      assert.ok(x>left[2]&&x1<right[1])
      near(x1-x,.05)
      near(y1-y,.10)
      near(z,wall[4])
      near(z1,front[3])
    }
  }
})
test('Alleen de brede pergola houdt de gevelbalk met afstandhouders vóór de regenpijp',()=>{
  for(const L of [base,layout(base,{garage:1.12,path:1.35,length:3.3})]){
    const narrow=design(L,0,true).pergola,wide=design(L).pergola
    const brackets=p=>p.parts.filter(([material])=>material==='Voet')
    const back=p=>Math.min(...p.parts.filter(([material])=>material==='Frame').map(part=>part[3]))
    near(back(narrow),0)
    assert.equal(brackets(narrow).length,0)
    near(narrow.pipeClearance,.11)
    near(back(wide),.15)
    assert.equal(brackets(wide).filter(part=>part[3]===0).length,4)
    assert.equal(brackets(wide).filter(part=>part[4]===wide.wallGap).length,4)
    near(wide.pipeClearance,.048)
  }
})
test('De smalle variant volgt de ingemeten gevel en laat beide banden vrij',()=>{
  for(const L of [base,layout(base,{path:1.35,length:3.3})]){
    const p=design(L,0,true).pergola
    near(p.x,L.pipe+.155)
    const space=footingSpace(L,p,.16)
    near(space.terraceGap,.12)
    near(space.pathGap,p.x+.06-L.gx-.08)
    assert.ok(space.pathGap>0)
  }
})
test('De poer houdt rekening met beide vaste banden en verandert de pergola niet',()=>{
  for(const L of [base,layout(base,{path:1.35,length:3.3})]){
    const {pergola:p}=design(L)
    const [x,z]=p.posts[0]
    near(x-L.px1,.15)
    near(z-L.gz,.20)
    for(const [size,side,front] of [[.15,.025,.125],[.16,.02,.12],[.2,0,.1],[.3,-.05,.05]]){
      for(const shift of [0,.10]){
        const space=footingSpace(L,p,size,shift)
        near(space.pathGap,side+shift)
        near(space.terraceGap,front)
      }
    }
    assert.match(footingPlan(L,p,.2,0,String),/Raakt band/)
    assert.match(footingPlan(L,p,.3,0,String),/overlap/)
    assert.deepEqual(p.posts[0],[x,z])
  }
})
test('Dak blijft 3 × 3 m in de grashoek bij gewijzigde tuindiepte',()=>{
  for(const depth of [7.6,8.44,9.1]){
    const L=layout(base,{depth}), {shelter:s}=design(L)
    assert.ok(s.valid)
    near(s.z+s.depth,depth-.10)
    near(s.x+s.width,L.X-.10)
    near(s.sideGap,.05)
    near(s.rearGap,.05)
    near(s.width,3)
    near(s.depth,3)
    assert.ok(s.x>L.px1&&s.z>L.gz)
    if(depth===8.44)near(s.z-L.tz1,2.26)
  }
  assert.equal(design(layout(base,{lawnD:2.9})).shelter.valid,false)
})
test('De interactieve geometrie volgt de buitenmaten na opnieuw opbouwen',()=>{
  const layer=designLayer(new Group())
  for(const length of [3,3.4]){
    const sketch=design(layout(base,{length}))
    layer.rebuild(sketch)
    for(const [id,item] of Object.entries(sketch)){
      const bounds=new Box3()
      for(const child of layer.root.children.filter(o=>o.userData.design===id&&!o.userData.vine&&!o.userData.stone)){
        assert.ok(child.castShadow&&child.receiveShadow)
        bounds.expandByObject(child)
      }
      near(bounds.min.x,item.x)
      near(bounds.max.x,item.x+item.width)
      near(bounds.min.z,item.z)
      near(bounds.max.z,item.z+item.depth)
      near(bounds.max.y,item.height+.05)
    }
  }
})

test('De twee dichte schuttingwanden sluiten aan op de tegelvloer en de ligger',()=>{
  const {shelter:s}=design(base)
  const walls=s.parts.filter(([name,,,,,y,top])=>name==='Voet'&&y===.05&&top===s.clear+.05)
  assert.equal(walls.length,2)
  near(walls[0][2]-walls[0][1],2.76)
  near(walls[1][4]-walls[1][3],2.76)
  near(walls[0][4],s.z+3)
  near(walls[1][2],s.x+3)
  assert.equal(s.paving.length,25)
  for(const [name,x,x1,z,z1,,y] of s.paving){
    assert.ok(name.startsWith('Keramiek'))
    near(x1-x,.594)
    near(z1-z,.594)
    near(y,.05)
  }
})
test('De staptegels sluiten aan op de deur en volgen de beschikbare ruimte',()=>{
  for(const depth of [7.6,8.44,9.7]){
    const L=layout(base,{depth}),{shelter:s,pergola:p}=design(L)
    if(depth===8.44){
      near(s.z-p.depth,1.84)
      near(s.gap,2.15)
      near(s.joint,.25)
      near(s.margin,.225)
      near(s.pitch,.65)
      assert.equal(s.steps.length,3)
    }
    let previous=L.gz
    for(const [,x,x1,z,z1] of s.steps){
      near(z-previous,previous===L.gz?s.margin:s.joint)
      near(x1-x,.6)
      near((x+x1)/2,(L.fixed+L.middle)/2)
      near(z1-z,.4)
      assert.ok(x>s.x+.19&&x1<s.x+2.81&&z>L.gz&&z1<s.z)
      previous=z1
    }
    near(s.z-previous,s.margin)
  }
})
test('Alle zes staanders gaan door de grond en de vloer is eromheen gesneden',()=>{
  const sketch=design(base),layer=designLayer(new Group())
  const {shelter:s,pergola:p}=sketch
  assert.equal(p.posts.length,2)
  assert.equal(s.posts.length,4)
  for(const item of [s,p]){
    const buried=item.parts.filter(part=>part[5]<0)
    assert.equal(buried.length,item.posts.length)
    for(const [x,z] of item.posts){
      assert.ok(buried.some(([,a,b,c,d,,top])=>a===x-.06&&b===x+.06&&c===z-.06&&d===z+.06&&top>2))
    }
    assert.ok(!item.parts.some(([name,,,,,low])=>name==='Voet'&&low<.05))
  }
  assert.equal(s.paving.filter(tile=>tile[7]).length,4)
  layer.rebuild(sketch)
  const floor=layer.root.children.filter(o=>o.userData.stone)
  const hit=(x,z)=>new Raycaster(new Vector3(x,1,z),new Vector3(0,-1,0)).intersectObjects(floor)[0]
  for(const [x,z] of s.posts){
    assert.equal(hit(x,z),undefined)
    const dx=x<s.x+1.5?1:-1,dz=z<s.z+1.5?1:-1
    near(x-dx*.06,dx===1?s.x:s.x+3)
    near(z-dz*.06,dz===1?s.z:s.z+3)
    for(const [a,b] of [[dx,0],[0,dz]]){
      assert.equal(hit(x-a*.065,z-b*.065),undefined)
      near(hit(x+a*.064,z+b*.064).point.y,.047)
      near(hit(x+a*.08,z+b*.08).point.y,.05)
    }
    near(hit(x+dx*.17,z+dz*.10).point.y,.05)
  }
})
test('De L-vormige hoektegels blijven binnen het vlak van de palen, ook bij een kleiner gazon',()=>{
  const s=design(layout(base,{lawnW:5.95,lawnD:5})).shelter
  assert.ok(s.sideGap>.05&&s.rearGap>.05)
  near(s.sideGap,base.X-base.post/2-(s.x+3))
  near(s.rearGap,base.D-base.post/2-(s.z+3))
  for(const [,x,x1,z,z1,,,cut] of [...s.paving,...s.joints]){
    assert.ok(x>=s.x-1e-8&&x1<=s.x+3+1e-8&&z>=s.z-1e-8&&z1<=s.z+3+1e-8)
    if(!cut)continue
    const outline=cut.vertices.slice(0,6)
    const area=outline.reduce((sum,[a,b],i)=>{
      const [c,d]=outline[(i+1)%6]
      return sum+(a*d-b*c)/2
    },0)
    near(Math.abs(area),.594**2-.125**2)
  }
})
test('Het hoekdetail toont de twee afstanden tot de binnenkant van de schuttingpaal',()=>{
  const cm=n=>Math.round(n*100)+' cm'
  const detail=edits=>cornerDetail(design(layout(base,edits)).shelter,base.post,cm)
  assert.match(detail({}),/5 cm vrij rechts en 5 cm achter/)
  assert.match(detail({lawnW:5.95,lawnD:5}),/18 cm vrij rechts en 20 cm achter/)
})
test('Twee tegels met gelijke stroken gras geven een langere stap',()=>{
  const s=design(base,2).shelter
  assert.equal(s.steps.length,2)
  assert.equal(s.cutouts.length,3)
  near(s.pitch,.85)
  near(s.margin,s.joint)
  near(s.margin,.45)
  const short=design(layout(base,{depth:7.6}),3).shelter
  assert.ok(short.steps.length<3)
})
test('In de plattegrond blijven de tegels zichtbaar, in de winter alleen kale ranken',()=>{
  const layer=designLayer(new Group())
  layer.rebuild(design(base))
  const meshes=layer.root.children, leaves=meshes.find(o=>o.material.vertexColors)
  layer.display(true,true,1,true)
  assert.ok(meshes.every(o=>o.visible===!(o.userData.roof||o.userData.vine)))
  layer.display(true,true,1)
  assert.ok(meshes.every(o=>o.visible))
  assert.equal(leaves.geometry.drawRange.count,leaves.geometry.index.count)
  layer.display(true,true,0)
  assert.equal(leaves.geometry.drawRange.count,0)
  assert.ok(meshes.some(o=>o.userData.vine&&o.visible&&o!==leaves))
  layer.display(true,true,0,false,true)
  assert.ok(meshes.every(o=>o.visible===!o.userData.vine))
  layer.display(true,true,1)
  assert.ok(meshes.every(o=>o.visible))
})

test('Volle zomer, kale winter en geleidelijke bladwissel',()=>{
  for(const date of ['2026-01-01','2026-12-21'])near(leafFraction(date),0)
  for(const date of ['2026-08-15','2026-09-25'])near(leafFraction(date),covers.verwacht)
  for(const date of ['2026-05-01','2026-10-25']){
    assert.ok(leafFraction(date)>0&&leafFraction(date)<1)
  }
})
test('Gras onder de staptegels en vloer verdwijnt en kan weer terug',()=>{
  const scene=new Group(),g=new BufferGeometry(),s=design(base).shelter
  const blade=(x,z)=>[x,.046,z,x+.003,.046,z,x,.075,z]
  g.setAttribute('position',new Float32BufferAttribute([
    ...blade(s.pathX,s.steps[0][3]+.15),...blade(4,4),...blade(s.x+1,s.z+1)
  ],3))
  g.setIndex([0,1,2,3,4,5,6,7,8])
  scene.add(new Mesh(g,new MeshBasicMaterial({name:'Spriet0'})))
  const layer=designLayer(scene)
  layer.rebuild(design(base))
  layer.display(true,true,1)
  assert.equal(g.drawRange.count,3)
  assert.deepEqual([...g.index.array.slice(0,3)],[3,4,5])
  layer.display(true,false,1)
  assert.deepEqual([...g.index.array],[0,1,2,3,4,5,6,7,8])
})
