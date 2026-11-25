'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const handler=require('../api/translate.js');
test('translation endpoint validates inputs and uses free DeepL API',async()=>{
 const oldKey=process.env.DEEPL_API_KEY,oldFetch=global.fetch;
 let calls=0;
 process.env.DEEPL_API_KEY='test-only:fx';
 global.fetch=async(url,opts)=>{
  calls++;assert.equal(url,'https://api-free.deepl.com/v2/translate');
  assert.equal(opts.headers.Authorization,'DeepL-Auth-Key test-only:fx');
  const body=JSON.parse(opts.body);
  assert.equal(body.target_lang,body.source_lang==='ES'?'DE':'ES');
  return {ok:true,json:async()=>({translations:[{text:body.formality==='prefer_less'?'Hi':body.source_lang==='ES'?'Hallo':'Hola'}]})};
 };
 async function request(body,method='POST',origin='https://example.test'){
  const out={headers:{},setHeader(k,v){this.headers[k]=v;},status(n){this.code=n;return this;},json(value){this.body=value;return this;}};
  await handler({method,headers:{host:'example.test',origin,'content-type':'application/json'},body},out);return out;
 }
 try{
  const first=await request({text:'hola',source:'es'});assert.equal(first.body.translation,'Hallo');assert.deepEqual(first.body.alternatives,[{text:'Hi',label:'Informell'}]);
  assert.equal((await request({text:'Hallo',source:'de'})).body.translation,'Hola');
  assert.equal((await request({text:'hola',source:'en'})).code,400);
  assert.equal((await request({text:'a'.repeat(501),source:'es'})).code,400);
  assert.equal((await request({},'GET')).code,405);
  assert.equal((await request({text:'hola',source:'es'},'POST','https://other.test')).code,403);
  process.env.DEEPL_API_KEY='paid-key';
  assert.equal((await request({text:'hola',source:'es'})).code,503);
  assert.equal(calls,6);
 }finally{global.fetch=oldFetch;if(oldKey===undefined)delete process.env.DEEPL_API_KEY;else process.env.DEEPL_API_KEY=oldKey;}
});
