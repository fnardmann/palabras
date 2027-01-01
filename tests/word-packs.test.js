'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const context=vm.createContext({indexedDB:{open:()=>({})}});
for(const name of ['storage.js','word-packs.js'])vm.runInContext(fs.readFileSync(require.resolve('../public/static/'+name),'utf8'),context);
const evaluate=expression=>JSON.parse(vm.runInContext(`JSON.stringify(${expression})`,context));

test('starter packs include 24 body parts as words alongside the existing packs',()=>{
 const packs=evaluate('WORD_PACKS.filter(p=>p.category!=="phrase")');
 assert.deepEqual(packs.map(p=>p.entries.length),[11,7,12,17,11,24]);
 assert.equal(new Set(packs.flatMap(p=>p.entries.map(([es])=>es))).size,82);
 for(const pack of packs)for(const [es,de] of pack.entries){
  assert.ok(es&&de);
  assert.equal(evaluate(`cardCategory(validate(${JSON.stringify({es,de,category:pack.category})}))`),'word');
 }
});

test('pack import skips existing Spanish words even if the translation differs',()=>{
 const missing=evaluate(`missingPackEntries([{es:'el lunes',de:'Montag'},{es:'CERO',de:'Zero'}],[{es:'cero',de:'null'},{es:'el lunes',de:'der Montag'},{es:'uno',de:'eins'},{es:'UNO',de:'ein'}])`);
 assert.deepEqual(missing.map(item=>[item.es,item.de]),[['uno','eins']]);
});

test('everyday phrases import as phrases and skip duplicates without overwriting existing cards',()=>{
 const packs=evaluate('WORD_PACKS');
 const pack=packs.find(p=>p.id==='everyday-phrases');
 assert.ok(pack);
 assert.equal(pack.category,'phrase');
 assert.equal(pack.entries.length,24);
 assert.equal(new Set(packs.map(p=>p.id)).size,packs.length);
 assert.equal(new Set(evaluate('WORD_PACKS.flatMap(p=>p.entries.map(([es])=>norm(es)))')).size,106);
 const entries=pack.entries.map(([es,de])=>({es,de,category:pack.category}));
 const missing=evaluate(`missingPackEntries([{es:'¿QUÉ TAL?',de:'Schon vorhanden'}],${JSON.stringify(entries)})`);
 assert.equal(missing.length,23);
 assert.ok(missing.every(card=>card.category==='phrase'&&card.es&&card.de));
 assert.ok(!missing.some(card=>card.es==='¿Qué tal?'));
 assert.ok(missing.some(card=>card.es==='¿Puedes hablar más despacio?'&&card.de==='Kannst du langsamer sprechen?'));
});
