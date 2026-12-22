'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const context=vm.createContext({indexedDB:{open:()=>({})}});
vm.runInContext(fs.readFileSync(require.resolve('../public/static/storage.js'),'utf8'),context);
const compare=(answer,reference,direction='de-es')=>vm.runInContext('compareAnswer('+JSON.stringify(answer)+','+JSON.stringify(reference)+','+JSON.stringify(direction)+')',context);

test('ordinary spelling and punctuation remain correct',()=>{
 assert.equal(compare('  ¡La MONTAÑA! ','la montaña').correct,true);
});
test('single Spanish vocabulary is stored lowercase while sentences retain capitals',()=>{
 const normalize=text=>vm.runInContext('lowercaseSpanishWord('+JSON.stringify(text)+')',context);
 assert.equal(normalize('GATO'),'gato');
 assert.equal(normalize('LA MONTAÑA'),'la montaña');
 assert.equal(normalize('¡Buenos días, Madrid!'),'¡Buenos días, Madrid!');
 assert.equal(normalize('Hola'),'hola');
});
test('German article plus noun is capitalized without guessing ambiguous words',()=>{
 const normalize=text=>vm.runInContext('capitalizeGermanNounWithArticle('+JSON.stringify(text)+')',context);
 assert.equal(normalize('die katze'),'die Katze');
 assert.equal(normalize('Der hund'),'Der Hund');
 assert.equal(normalize('ein schönes Haus'),'ein schönes Haus');
 assert.equal(normalize('schlafen'),'schlafen');
 assert.equal(normalize('Schlafen'),'Schlafen');
 assert.equal(normalize('schön'),'schön');
 assert.equal(normalize('laufen nach Hause'),'laufen nach Hause');
});
test('Spanish accent marks are accepted in either direction',()=>{
 for(const [answer,reference] of [
  ['protección solar','proteccion solar'],
  ['proteccion solar','protección solar'],
  ['canción','cancion'],
  ['camión','camion']
 ]){
  const result=compare(answer,reference);
  assert.equal(result.correct,true);
  assert.equal(result.near,false);
 }
});
test('distinct letters, articles and one-letter differences request self assessment',()=>{
 for(const [answer,reference,direction] of [
  ['montana','montaña','de-es'],
  ['pinguino','pingüino','de-es'],
  ['schon','schön','es-de'],
  ['montaña','la montaña','de-es'],
  ['die Katze','der Katze','es-de'],
  ['montaña','montañaS','de-es']
 ]){
  const result=compare(answer,reference,direction);
  assert.equal(result.correct,false);
  assert.equal(result.near,true);
 }
});
test('different meanings and larger differences remain incorrect',()=>{
 for(const [answer,reference] of [['gato','perro'],['perro','pero'],['montana','la montaña']]){
  const result=compare(answer,reference);
  assert.equal(result.correct,false);
  assert.equal(result.near,false);
 }
});

test('spoken alternatives retain order and ignore duplicate punctuation or casing',()=>{
 const candidates=vm.runInContext("spokenCandidates('¡GATO!', ['gato', 'perro', ' Perro ', 'la gata'])",context);
 assert.deepEqual(Array.from(candidates),['¡GATO!','perro','la gata']);
});

