'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const app=fs.readFileSync(require.resolve('../public/static/app.js'),'utf8');
const handler=app.slice(app.indexOf('async function handleDictatedAnswer('),app.indexOf('function startAnswerMic()'));
const storage=fs.readFileSync(require.resolve('../public/static/storage.js'),'utf8');

function setup(){
 const field={value:'perro'},feedback={hidden:true},calls={checked:0,variants:[],status:''};
 const card={reference:'gato'};
 const state={run:1,index:0,direction:'de-es',recognition:null,busy:false,dictatedAnswer:false};
 const ctx=vm.createContext({indexedDB:{open:()=>({})},state,$:id=>id==='answer'?field:feedback,
  current:()=>card,showAlternatives:(_field,variants,onSelect)=>{calls.variants=Array.from(variants);calls.select=onSelect;},
  status:message=>{calls.status=message;},checkAnswer:()=>{calls.checked++;}});
 vm.runInContext(storage,ctx);vm.runInContext(handler,ctx);
 return {field,feedback,calls,state,handle:result=>vm.runInContext('handleDictatedAnswer('+JSON.stringify(result)+')',ctx)};
}

test('a correct first transcript checks automatically',async()=>{
 const s=setup();s.field.value='gato';
 await s.handle({finalText:'gato',hypotheses:['pato'],uncertain:false,failed:false});
 assert.equal(s.calls.checked,1);
});

test('a correct alternative requires a tap and then checks',async()=>{
 const s=setup();
 await s.handle({finalText:'perro',hypotheses:['gato','pato'],uncertain:false,failed:false});
 assert.equal(s.calls.checked,0);
 assert.deepEqual(s.calls.variants,['gato','pato']);
 s.field.value='gato';s.calls.select();
 assert.equal(s.calls.checked,1);
});

test('a failed recognition cannot automatically check an alternative',async()=>{
 const s=setup();
 await s.handle({finalText:'perro',hypotheses:['gato'],uncertain:true,failed:true});
 s.field.value='gato';s.calls.select();
 assert.equal(s.calls.checked,0);
});

test('an old suggestion cannot check the next card',async()=>{
 const s=setup();
 await s.handle({finalText:'perro',hypotheses:['gato'],uncertain:false,failed:false});
 s.state.index=1;s.field.value='gato';s.calls.select();
 assert.equal(s.calls.checked,0);
});
