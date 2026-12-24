import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {outdated,versioned} from './walk/files.mjs'

test('Een bestand krijgt een ander adres zodra de inhoud verandert',()=>{
  assert.equal(versioned('maps/a.webp',{'maps/a.webp':'1'}),'maps/a.webp?v=1')
  assert.notEqual(versioned('a',{a:'1'}),versioned('a',{a:'2'}))
  assert.equal(versioned('onbekend.webp',{}),'onbekend.webp')
})
test('Opruimen laat de bestanden van de huidige versie staan',()=>{
  assert.deepEqual(outdated(['a?v=1','b?v=1','a?v=2'],['a?v=2','b?v=1']),['a?v=1'])
})
test('De app verwijst naar pictogrammen met de opgegeven maat',()=>{
  const app=JSON.parse(readFileSync('walk/app/app.webmanifest'))
  assert.equal(app.start_url,'wandelen.html')
  for(const {src,sizes} of app.icons){
    assert.ok(existsSync('walk/app/'+src))
    const png=readFileSync('walk/app/'+src)
    assert.equal(png.readUInt32BE(16)+'x'+png.readUInt32BE(20),sizes)
  }
  assert.ok(app.icons.some(i=>i.purpose==='maskable'))
})
