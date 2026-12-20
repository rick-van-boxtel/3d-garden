import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {design} from './design.mjs'
import {vines} from './vines.mjs'
import {lightPage} from './model/light/page.mjs'

const L=JSON.parse(readFileSync('layout.json'))
test('Geleidekabels vervangen om en om een lat binnen hetzelfde frame',()=>{
  const base=design(L,0,true).pergola
  const p=design(L,0,true,true).pergola
  assert.deepEqual(p.posts,base.posts)
  assert.equal(p.wireCount,6)
  assert.equal(p.slatCount,7)
  const wires=p.parts.filter(([m])=>m==='Metaal')
  assert.equal(wires.length,6)
  for(const [,a,b,z,w] of wires){
    assert.ok(Math.abs((b-a)-.004)<1e-8)
    assert.equal(z,.12)
    assert.equal(w,p.depth-.17)
  }
  const {leaves}=vines(p)
  for(let i=0;i<6;i++)assert.ok(leaves.some(([,rank,[[x,z,h]]])=>h>p.height&&z>=i*.55&&z<(i+1)*.55))
})
test('De lichtstudie werkt zonder scripts en bevat alle datums en kaarten',async()=>{
  const html=await lightPage()
  assert.doesNotMatch(html,/<script/i)
  assert.equal(html.match(/type="radio"/g).length,9)
  assert.equal(html.match(/data:image\/png;base64,/g).length,18)
  assert.ok(html.includes('href="./#bladerdak"'))
  const days=JSON.parse(readFileSync('model/light/days.json'))
  for(const day of days){
    assert.equal(day.direct[0],100)
    assert.ok(day.direct[6]<=day.direct[2])
    assert.ok(day.minutes[1]<=day.minutes[0])
    assert.ok(html.includes(day.date))
  }
  assert.ok(days[5].direct[6]<days[5].direct[9])
  assert.ok(days[2].direct[6]>days[5].direct[6])
})
