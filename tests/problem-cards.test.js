'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const context=vm.createContext({indexedDB:{open:()=>({})},URLSearchParams});
vm.runInContext(fs.readFileSync(require.resolve('../public/static/storage.js'),'utf8'),context);
const evaluate=source=>JSON.parse(vm.runInContext('JSON.stringify('+source+')',context));
const card=(id,ratings,category='word',direction='de-es')=>({
 id,es:id,de:'Deutsch '+id,category,
 progress:{'de-es':{stage:2,reviews:7},'es-de':{stage:0,reviews:0}},
 history:ratings.map(r=>typeof r==='string'?{direction,rating:r}:r)
});
const select=(cards,d='de-es',category='all')=>evaluate(`problemCards(${JSON.stringify(cards)},'${d}','${category}')`);

test('problem cards use recent mistakes per direction and category, sorted by error rate',()=>{
 const cards=[card('single',['again']),card('recovered',['again','again','good','good','good']),
  card('forgotten',['again','again','good','good','good','good','again']),
  card('weak',['good','again','again']),card('hardest',['again','again']),
  card('phrase',['again','good','again'],'phrase'),card('reverse',['again','again'],'word','es-de')];
 assert.deepEqual(select(cards).map(c=>c.id),['hardest','weak','phrase']);
 assert.deepEqual(select(cards,'de-es','phrase').map(c=>c.id),['phrase']);
 assert.deepEqual(select(cards,'es-de').map(c=>c.id),['reverse']);
 assert.equal(select(cards)[0].wrong,2);
 assert.equal(select(cards)[0].attempts,2);
});

test('practice and explicitly corrected ratings are included consistently with card stats',()=>{
 const c=card('test',[{direction:'de-es',rating:'good',correct:false,practice:true},
  {direction:'de-es',rating:'again',correct:true},{direction:'de-es',rating:'again',practice:true}]);
 assert.equal(select([c])[0].wrong,2);
 assert.equal(select([c])[0].stage,2);
 assert.equal(select([c])[0].reference,'test');
});

test('retries are inserted after three other cards and limited to three attempts',()=>{
 const queue=evaluate("(()=>{const q=['a','b','c','d','e'].map(id=>({id}));repeatProblemCard(q,0,'again');repeatProblemCard(q,4,'again');repeatProblemCard(q,6,'again');return q.map(c=>c.id)})()");
 assert.deepEqual(queue,['a','b','c','d','a','e','a']);
 assert.deepEqual(evaluate("(()=>{const q=[{id:'a'}];repeatProblemCard(q,0,'again');repeatProblemCard(q,1,'again');repeatProblemCard(q,2,'again');return q.map(c=>c.id)})()"),['a','a','a']);
 assert.deepEqual(evaluate("(()=>{const q=[{id:'a'}];repeatProblemCard(q,0,'good');return q.map(c=>c.id)})()"),['a']);
});

test('intensive practice uses the existing history without altering the schedule or XP',async()=>{
 const stored=card('casa',['again','again']);
 stored.history.forEach(r=>r.reviewed='2020-01-01T10:00:00Z');
 context.stored=stored;
 vm.runInContext("tx=async (mode,fn)=>fn([stored],{put:()=>{}})",context);
 const before=JSON.stringify(stored.progress);
 const queue=await vm.runInContext("localApi('/problems?direction=de-es&category=word')",context);
 assert.equal(queue.length,1);
 for(let i=0;i<3;i++)await vm.runInContext("localApi('/entries/casa/practice','POST',{direction:'de-es',rating:'good'})",context);
 assert.equal(JSON.stringify(stored.progress),before);
 assert.equal(stored.history.length,5);
 assert.equal(stored.history[4].practice,true);
 assert.equal((await vm.runInContext("localApi('/problems?direction=de-es&category=word')",context)).length,0);
 assert.equal(vm.runInContext("gameStats([stored]).xp",context),4);
});
