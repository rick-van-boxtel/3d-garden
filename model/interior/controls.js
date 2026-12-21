const el=id=>document.getElementById(id)
const selected=group=>document.querySelector('input[name="'+group+'"]:checked').value
const round=n=>Math.round(n/5)*5
const nf=new Intl.NumberFormat('nl-NL')
const scale=[0,50,100,200,300,500]
const colors=[[26,41,61],[53,86,118],[79,143,147],[182,198,146],[249,208,108],[255,243,193]]
function tone(lux){
 if(lux<0)return '#777d80'
 let i=0
 while(i<scale.length-2&&lux>=scale[i+1])i++
 const t=Math.min(1,(lux-scale[i])/(scale[i+1]-scale[i]))
 return 'rgb('+colors[i].map((c,k)=>Math.round(c+(colors[i+1][k]-c)*t)).join(',')+')'
}
function plot(id,values,level){
 const canvas=el(id),ctx=canvas.getContext('2d')
 const small=document.createElement('canvas')
 small.width=18
 small.height=25
 const g=small.getContext('2d')
 values.forEach((v,i)=>{
  g.fillStyle=tone(v<0?v:v*level)
  g.fillRect(i%18,Math.floor(i/18),1,1)
 })
 ctx.drawImage(small,0,0,canvas.width,canvas.height)
}
function update(){
 const day=selected('date')
 const proposed=study[day][selected('cover')]
 const level=Number(el('level').value)/10000
 el('outdoor').value=nf.format(10000*level)+' lux'
 for(const [id,layout] of [['old',study.nu],['new',proposed]])plot(id,study.fields[layout.grid],level)
 document.querySelectorAll('.lux tbody tr').forEach((row,i)=>{
  const before=study.nu.lux[i],after=proposed.lux[i]
  row.cells[1].textContent=round(before*level)
  row.cells[2].textContent=round(after*level)
  row.cells[3].textContent=Math.round(100*after/before)+'%'
 })
 const current=Number(el('measured').value)
 const ratio=proposed.lux[1]/study.nu.lux[1]
 const date=document.querySelector('article.'+day+' small').textContent.split(' · ')[0]
 el('estimate').value=current>0&&current<=200000?'Schatting voor '+date+' bij hetzelfde buitenlicht is circa '+nf.format(Math.round(current*ratio))+' lux.':''
 const value=round(proposed.lux[1]*level)
 el('reading').textContent='Op '+date+' komt de lange kant van de bank in dit scenario uit op circa '+value+' lux. '+(value<300?'Dat ligt onder het gekozen leesniveau van 300 lux.':'Daarmee haal je het gekozen leesniveau van 300 lux.')
}
function move(){
 const x=el('line').value
 el('view').style.setProperty('--pos',x+'%')
 el('line').setAttribute('aria-valuetext',x+'% huidige tuin, '+(100-x)+'% ontwerp')
}
function loadDate(){
 const target=el(location.hash.slice(1))
 if(target?.name==='date')target.checked=true
 update()
}
el('line').addEventListener('input',move)
for(const input of document.querySelectorAll('[name=date],[name=cover],#measured,#level'))input.addEventListener('input',update)
window.addEventListener('hashchange',loadDate)
move()
loadDate()
