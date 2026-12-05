'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');

const context=vm.createContext({indexedDB:{open:()=>({})}});
vm.runInContext(fs.readFileSync(require.resolve('../public/static/storage.js'),'utf8'),context);
const evaluate=history=>JSON.parse(vm.runInContext(`JSON.stringify({stats:cardStats({history:${JSON.stringify(history)}}),game:gameStats([{history:${JSON.stringify(history)}}],new Date('2026-12-05T12:00:00'))})`,context));

test('older reviews and free practice count per direction, while practice earns no XP',()=>{
 const {stats,game}=evaluate([
  {direction:'de-es',rating:'good',reviewed:'2026-12-05T10:00:00'},
  {direction:'de-es',rating:'again',reviewed:'2026-12-05T11:00:00'},
  {direction:'es-de',rating:'hard',reviewed:'2026-12-05T11:30:00',practice:true},
  {direction:'de-es',rating:'again',correct:false,reviewed:'2026-12-05T11:40:00',practice:true}
 ]);
 assert.deepEqual(stats.total,{attempts:4,correct:2,wrong:2,practice:2});
 assert.deepEqual(stats.byDirection['de-es'],{attempts:3,correct:1,wrong:2,practice:1});
 assert.deepEqual(stats.byDirection['es-de'],{attempts:1,correct:1,wrong:0,practice:1});
 assert.equal(game.xp,12);
 assert.equal(game.todayCount,2);
});
