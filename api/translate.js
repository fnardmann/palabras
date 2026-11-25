'use strict';
const rate=new Map();
const WINDOW=60000, LIMIT=30;
function allowed(ip,now=Date.now()){
 for(const [key,value] of rate)if(value.until<=now)rate.delete(key);
 let value=rate.get(ip);
 if(!value){if(rate.size>=10000)return false;value={until:now+WINDOW,count:0};rate.set(ip,value);}
 if(value.count>=LIMIT)return false;
 value.count++;return true;
}
module.exports=async function handler(req,res){
 res.setHeader('Cache-Control','no-store');
 res.setHeader('X-Content-Type-Options','nosniff');
 if(req.method!=='POST'){res.setHeader('Allow','POST');return res.status(405).json({error:'Nur POST erlaubt.'});}
 // Browser cross-origin requests are not permitted; this is not authentication.
 const origin=req.headers.origin;
 const host=req.headers.host;
 if(origin&&origin!=='https://'+host&&!(process.env.VERCEL_ENV==='development'&&origin==='http://'+host))return res.status(403).json({error:'Anfrage nicht erlaubt.'});
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers['content-type']||''))return res.status(415).json({error:'JSON erwartet.'});
 let body=req.body;
 if(typeof body==='string'){try{body=JSON.parse(body);}catch{return res.status(400).json({error:'Ungültige Anfrage.'});}}
 const text=typeof body?.text==='string'?body.text.trim():'';
 const source=body?.source;
 if(!text||Buffer.byteLength(text,'utf8')>500||!['es','de'].includes(source))return res.status(400).json({error:'Ungültige Sprache oder Eingabe (maximal 500 UTF-8-Bytes).'});
 const key=process.env.DEEPL_API_KEY?.trim();
 if(!key||!key.endsWith(':fx'))return res.status(503).json({error:'DeepL API Free ist noch nicht korrekt konfiguriert.'});
 const ip=String(req.headers['x-vercel-forwarded-for']||req.headers['x-forwarded-for']||req.socket?.remoteAddress||'unknown').split(',')[0].trim();
 if(!allowed(ip)){res.setHeader('Retry-After','60');return res.status(429).json({error:'Zu viele Anfragen. Bitte in einer Minute erneut versuchen.'});}
 try{
  const request=formality=>fetch('https://api-free.deepl.com/v2/translate',{
   method:'POST',headers:{Authorization:'DeepL-Auth-Key '+key,'Content-Type':'application/json'},
   body:JSON.stringify({text:[text],source_lang:source.toUpperCase(),target_lang:source==='es'?'DE':'ES',formality}),
   signal:AbortSignal.timeout(formality==='default'?5000:3500),redirect:'error'
  });
  const response=await request('default');
  if(!response.ok){
   if(response.status===456)return res.status(429).json({error:'Das kostenlose DeepL-Kontingent ist erschöpft.'});
   if(response.status===429)return res.status(429).json({error:'DeepL erhält zu viele Anfragen. Bitte erneut versuchen.'});
   if(response.status===403||response.status===401)return res.status(503).json({error:'DeepL-API-Schlüssel wird nicht akzeptiert.'});
   return res.status(502).json({error:'DeepL momentan nicht verfügbar.'});
  }
  const result=await response.json();
  const translation=result.translations?.[0]?.text;
  if(typeof translation!=='string'||!translation.trim()||translation.length>500)return res.status(502).json({error:'Ungültige Übersetzung von DeepL.'});
  // Request optional formality variants in parallel, retaining the primary on failure.
  const variants=await Promise.allSettled([['prefer_less','Informell'],['prefer_more','Formell']].map(async ([formality,label])=>{
   const r=await request(formality);if(!r.ok)return null;
   const t=(await r.json()).translations?.[0]?.text;
   return typeof t==='string'&&t.trim()&&t.length<=500?{text:t.trim(),label}:null;
  }));
  const seen=new Set([translation.trim()]);const alternatives=[];
  for(const v of variants){const option=v.status==='fulfilled'?v.value:null;if(option&&!seen.has(option.text)){seen.add(option.text);alternatives.push(option);}}
  return res.status(200).json({translation:translation.trim(),alternatives});
 }catch{return res.status(502).json({error:'DeepL momentan nicht erreichbar.'});}
};
