'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const context=vm.createContext({indexedDB:{open:()=>({})}});
for(const name of ['storage.js','word-packs.js'])vm.runInContext(fs.readFileSync(require.resolve('../public/static/'+name),'utf8'),context);
const evaluate=expression=>JSON.parse(vm.runInContext(`JSON.stringify(${expression})`,context));

test('starter packs contain 11 numbers, 7 weekdays and 12 months without repeated Spanish cards',()=>{
 const packs=evaluate('WORD_PACKS');
 assert.deepEqual(packs.map(p=>p.entries.length),[11,7,12]);
 assert.equal(new Set(packs.flatMap(p=>p.entries.map(([es])=>es))).size,30);
 for(const pack of packs)for(const [es,de] of pack.entries){
  assert.ok(es&&de);
  assert.equal(evaluate(`cardCategory(validate(${JSON.stringify({es,de})}))`),'word');
 }
});

test('pack import skips existing Spanish words even if the translation differs',()=>{
 const missing=evaluate(`missingPackEntries([{es:'el lunes',de:'Montag'},{es:'CERO',de:'Zero'}],[{es:'cero',de:'null'},{es:'el lunes',de:'der Montag'},{es:'uno',de:'eins'},{es:'UNO',de:'ein'}])`);
 assert.deepEqual(missing.map(item=>[item.es,item.de]),[['uno','eins']]);
});
