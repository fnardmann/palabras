'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const context=vm.createContext({indexedDB:{open:()=>({})}});
vm.runInContext(fs.readFileSync(require.resolve('../public/static/storage.js'),'utf8'),context);
const evaluate=expression=>JSON.parse(vm.runInContext(`JSON.stringify(${expression})`,context));
const run=(fn,value)=>evaluate(`${fn}(${JSON.stringify(value)})`);

test('known ambiguous words get pair-specific German clues without revealing the Spanish answer',()=>{
 const cards=[
  {id:'1',es:'el camino',de:'der Weg'},
  {id:'2',es:'la calle',de:'die Straße'},
  {id:'3',es:'la carretera',de:'Straße'},
  {id:'4',es:'el sendero',de:'Weg'},
  {id:'5',es:'saber',de:'wissen'},
  {id:'6',es:'conocer',de:'kennen'},
  {id:'7',es:'el gato',de:'die Katze'},
  {id:'8',es:'la carretera',de:'Fahrzeug'},
  {id:'9',es:'jugar',de:'spielen'},
  {id:'10',es:'tocar',de:'spielen'},
  {id:'11',es:'tocar la guitarra',de:'Gitarre spielen'}
 ];
 const result=run('enrichContexts',cards);
 for(const id of ['1','2','3','4','5','6','9','10'])assert.ok(result.find(c=>c.id===id).context);
 assert.match(result[1].context,/Ortschaft/);
 assert.match(result[2].context,/Überland/);
 assert.notEqual(result[0].context,result[3].context);
 assert.notEqual(result[8].context,result[9].context);
 for(const index of [6,7,10])assert.equal(result[index].context,undefined);
 assert.ok(result[4].context&&!result[4].context.includes('saber'));
});
test('migration preserves scheduling, history, notes and manual context and is idempotent',()=>{
 const old={id:'a',es:'el camino',de:'Weg',note:'Eigene Notiz',progress:{'de-es':{stage:3,due:'2027-01-03',reviews:6,lapses:1}},history:[{rating:'good'}]};
 const manual={...old,id:'b',context:'Mein eigener Hinweis',contextSource:'manual'};
 const off={...old,id:'c',context:'',contextSource:'manual'};
 const legacyManual={...old,id:'d',context:'Mein alter Hinweis'};
 const result=run('enrichContexts',[old,manual,off,legacyManual]);
 assert.deepEqual(result[0],{...old,context:'Weg oder Strecke, z. B. zu einem Ziel',contextSource:'auto'});
 assert.deepEqual(result.slice(1),[manual,off,legacyManual]);
 assert.deepEqual(run('enrichContexts',result),result);
 assert.deepEqual(run('enrichContexts',[{...result[0],de:'die Katze'}])[0],{...result[0],de:'die Katze',context:''});
});
test('unknown collisions are marked, never fabricated, and ignored for explicit opt-out',()=>{
 const cards=[{id:'a',es:'primera',de:'der Begriff'},{id:'b',es:'segunda',de:'Begriff'},{id:'c',es:'tercera',de:'Begriff',contextSource:'manual',context:''},{id:'d',es:'la calle',de:'Straße'},{id:'e',es:'la carretera',de:'Straße'}];
 const result=run('enrichContexts',cards);
 assert.equal(result[0].context,undefined);
 assert.equal(result[1].context,undefined);
 assert.deepEqual(evaluate(`Array.from(unresolvedContextIds(${JSON.stringify(result)}))`),['a','b']);
});
test('context is shown in German to Spanish practice only, including problem cards',()=>{
 const card={id:'1',es:'la calle',de:'die Straße',context:'Innerhalb einer Ortschaft',contextSource:'manual',progress:{'de-es':{stage:3,due:'2026-01-01',reviews:4},'es-de':{stage:1,due:'2026-01-01',reviews:2}},history:[{direction:'de-es',rating:'again'},{direction:'de-es',rating:'again'}]};
 const cards=JSON.stringify([card]);
 for(const fn of ['dueCards','practiceCards','problemCards']){
  const forward=evaluate(`${fn}(${cards},'de-es')`);
  assert.equal(forward[0].context,card.context);
 }
 for(const fn of ['dueCards','practiceCards'])assert.equal(evaluate(`${fn}(${cards},'es-de')`)[0].context,'');
 const saved=run('validate',{es:'camino',de:'Weg',context:'Meine Erklärung',contextSource:'manual'});
 assert.equal(saved.context,'Meine Erklärung');
 assert.equal(saved.contextSource,'manual');
});

test('automatic migration writes only changed records and leaves existing progress untouched',async()=>{
 const records=[{id:'one',es:'la carretera',de:'Straße',progress:{'de-es':{stage:4,reviews:12}},history:[{rating:'good'}]},{id:'two',es:'gato',de:'Katze'}];
 const writes=[];
 context.testCards=records;
 context.testWrites=writes;
 vm.runInContext("tx=async (mode,fn)=>fn(testCards,{put:card=>testWrites.push(card)})",context);
 const enriched=await vm.runInContext('allWithContexts()',context);
 assert.equal(writes.length,1);
 assert.equal(writes[0].id,'one');
 assert.equal(writes[0].progress['de-es'].stage,4);
 assert.equal(writes[0].history.length,1);
 context.testCards=enriched;
 writes.length=0;
 await vm.runInContext('allWithContexts()',context);
 assert.equal(writes.length,0);
});
