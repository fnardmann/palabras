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

test('random pack selection is uniform over only missing cards, and all mode stays unchanged',()=>{
 const existing=[{es:'CERO',de:'Schon vorhanden'}];
 const entries=[{es:'cero',de:'null'},{es:'uno',de:'eins'},{es:'dos',de:'zwei'},{es:'UNO',de:'eins'}];
 const args=`${JSON.stringify(existing)},${JSON.stringify(entries)}`;
 assert.deepEqual(evaluate(`selectPackEntries(${args},true,()=>0).selected.map(c=>c.es)`),['uno']);
 assert.deepEqual(evaluate(`selectPackEntries(${args},true,()=>0.999999).selected.map(c=>c.es)`),['dos']);
 assert.deepEqual(evaluate(`selectPackEntries(${args},false).selected.map(c=>c.es)`),['uno','dos']);
 assert.equal(evaluate(`selectPackEntries(${args},true,()=>0).skipped`),2);
 assert.deepEqual(evaluate("selectPackEntries([{es:'uno'}],[{es:'uno',de:'eins'}],true).selected"),[]);
});

test('each random click adds at most one new card and full packs never overwrite existing progress',async()=>{
 const existing={es:'¿QUÉ TAL?',de:'Mein eigener Text',id:'existing',progress:{'de-es':{stage:4}},history:[{rating:'good'}]};
 const records=[existing];
 context.testRecords=records;
 let nextId=0;
 context.crypto={randomUUID:()=>String(++nextId)};
 vm.runInContext("tx=async (mode,fn)=>fn(testRecords,{add:card=>testRecords.push(card)})",context);
 const entries=[{es:'¿Qué tal?',de:"Wie geht's?",category:'phrase'},{es:'No lo sé.',de:'Ich weiß es nicht.',category:'phrase'},{es:'No pasa nada.',de:'Macht nichts.',category:'phrase'}];
 const request=()=>vm.runInContext(`localApi('/entries/pack','POST',{entries:${JSON.stringify(entries)},random:true})`,context);
 const first=await request();
 assert.equal(first.added,1);
 assert.equal(records.length,2);
 assert.equal(records[1].category,'phrase');
 assert.equal(records[1].progress['de-es'].stage,0);
 const second=await request();
 assert.equal(second.added,1);
 assert.notEqual(first.selected.es,second.selected.es);
 assert.equal(records.length,3);
 const final=await request();
 assert.equal(final.added,0);
 assert.equal(final.selected,null);
 assert.equal(records.length,3);
 assert.deepEqual(records[0],existing);
});
