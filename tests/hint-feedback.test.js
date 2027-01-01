'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const source=fs.readFileSync(require.resolve('../public/static/app.js'),'utf8');
const checkSource=source.split('\n').find(line=>line.startsWith('async function checkAnswer('));

async function feedback({correct,hintUsed,near=false}){
 const elements=new Map(),audio=[],state={busy:false,run:1,direction:'de-es',hintUsed,practice:false};
 function element(id){
  if(!elements.has(id)){
   const classes=new Set();
   elements.set(id,{classList:{add:(...args)=>args.forEach(c=>classes.add(c)),remove:(...args)=>args.forEach(c=>classes.delete(c)),toggle:(name,on)=>on?classes.add(name):classes.delete(name),contains:c=>classes.has(c)},hidden:id==='feedback',value:'camino',checked:id==='auto-read'});
  }
  return elements.get(id);
 }
 const context=vm.createContext({state,$:element,current:()=>({id:'1'}),document:{body:element('body')},clearAutoMic(){},prepareSuccessAudio(){},status(message,error){if(error)throw Error(message);},api:async()=>({correct,near,feedback:'Test',reference:'camino'}),answerLang:()=>'es',playSuccessSound:()=>audio.push('success'),scheduleAutoAdvance:()=>audio.push('advance'),speak:message=>audio.push(message)});
 vm.runInContext(checkSource,context);
 await vm.runInContext('checkAnswer()',context);
 return {elements,state,audio};
}
test('assisted correct answers get distinct amber feedback and retain their repeat rating',async()=>{
 const {elements,state,audio}=await feedback({correct:true,hintUsed:true});
 assert.equal(elements.get('feedback').classList.contains('assisted'),true);
 assert.equal(elements.get('feedback').classList.contains('correct'),false);
 assert.equal(elements.get('feedback').classList.contains('incorrect'),false);
 assert.equal(elements.get('verdict').className,'assisted');
 assert.equal(elements.get('verdict').textContent,'✓ Mit Hinweis gelöst');
 assert.equal(state.suggested,'again');
 assert.equal(elements.get('continue-study').classList.contains('retry'),true);
 assert.equal(elements.get('continue-study').classList.contains('auto-advance'),false);
 assert.deepEqual(audio,['Mit Hinweis gelöst.']);
});
test('unaided correct and wrong answers keep the existing presentation and behavior',async()=>{
 const correct=await feedback({correct:true,hintUsed:false});
 assert.equal(correct.elements.get('feedback').classList.contains('correct'),true);
 assert.equal(correct.elements.get('verdict').className,'good');
 assert.equal(correct.state.suggested,'good');
 assert.ok(correct.audio.includes('advance'));
 const wrong=await feedback({correct:false,hintUsed:true});
 assert.equal(wrong.elements.get('feedback').classList.contains('incorrect'),true);
 assert.equal(wrong.elements.get('verdict').className,'bad');
 assert.equal(wrong.state.suggested,'again');
});
test('next card resets all three feedback classes',()=>{
 const showCard=source.split('\n').find(line=>line.startsWith('function showCard('));
 assert.ok(showCard.includes("classList.remove('correct','incorrect','assisted')"));
});
