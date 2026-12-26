'use strict';
const intervals=[1,3,7,14,30,90];
const directions=['de-es','es-de'];
const stamp=()=>new Date().toISOString();
const norm=s=>s.normalize('NFC').toLocaleLowerCase().replace(/[^\p{L}\p{N}\p{M}]+/gu,' ').trim();
const answerArticles={es:new Set(['el','la','los','las','un','una','unos','unas']),de:new Set(['der','die','das','den','dem','des','ein','eine','einen','einem','einer','eines'])};
function oneEditAway(a,b){
 if(Math.abs(a.length-b.length)>1)return false;
 let i=0,j=0,edits=0;
 while(i<a.length&&j<b.length){if(a[i]===b[j]){i++;j++;continue;}if(++edits>1)return false;if(a.length>b.length)i++;else if(b.length>a.length)j++;else{i++;j++;}}
 return edits+(a.length-i)+(b.length-j)===1;
}
function compareAnswer(answer,reference,direction){
 const actual=norm(String(answer||'')),expected=norm(reference);
 if(actual===expected)return {correct:true,near:false,feedback:'Richtig!'};
 if(!actual)return {correct:false,near:false,feedback:'Keine Antwort eingegeben.'};
 const language=direction==='de-es'?'es':'de';
 // Spanish stress marks do not change whether a spoken answer matches.
 // Preserve ñ and ü: they are different letters, not stress marks.
 const withoutSpanishAccent=s=>s.normalize('NFD').replace(/([aeiou])\u0301/gu,'$1').normalize('NFC');
 if(language==='es'&&withoutSpanishAccent(actual)===withoutSpanishAccent(expected))return {correct:true,near:false,feedback:'Richtig!'};
 const withoutMarks=s=>s.normalize('NFD').replace(/\p{M}/gu,'').normalize('NFC');
 let reason='';
 if(withoutMarks(actual)===withoutMarks(expected))reason='Akzent oder Umlaut';
 else{
  const stripArticle=s=>{const words=s.split(' ');return answerArticles[language].has(words[0])?words.slice(1).join(' '):s;};
  if(stripArticle(actual)&&stripArticle(actual)===stripArticle(expected))reason='Artikel';
  else if(actual.length>=5&&expected.length>=5&&oneEditAway(actual,expected))reason='ein Buchstabe';
 }
 return reason?{correct:false,near:true,feedback:`Fast richtig: Unterschied bei ${reason}. Prüfe die Lösung und entscheide selbst.`}:{correct:false,near:false,feedback:'Abweichend von der gespeicherten Antwort. Richtige Alternativen bitte selbst bewerten.'};
}
// Keep the recognizer's order. An alternative is a suggestion, not proof of what was said.
function spokenCandidates(primary,alternatives=[]){
 const seen=new Set(),candidates=[];
 for(const candidate of [primary,...alternatives]){
  if(typeof candidate!=='string')continue;
  const text=candidate.trim(),key=norm(text);
  if(!key||seen.has(key))continue;
  seen.add(key);candidates.push(text);
 }
 return candidates;
}
// Classify by Spanish text, not the length of the German translation.
const articles=new Set(['el','la','los','las','un','una','unos','unas','al','del']);
function inferCategory(es){
 const words=es.toLocaleLowerCase('es').match(/[\p{L}\p{M}\p{N}]+(?:[-’'][\p{L}\p{M}\p{N}]+)*/gu)||[];
 return words.length<=1||(words.length===2&&articles.has(words[0]))?'word':'phrase';
}
function cardCategory(c){return c.category==='word'||c.category==='phrase'?c.category:inferCategory(c.es);}
function lowercaseSpanishWord(text){return inferCategory(text)==='word'?text.toLocaleLowerCase('es'):text;}
function capitalizeGermanNounWithArticle(text){
 const match=/^(der|die|das|den|dem|des|ein|eine|einen|einem|einer|eines)(\s+)(\p{L})([\p{L}\p{M}-]*)$/iu.exec(text);
 return match?match[1]+match[2]+match[3].toLocaleUpperCase('de')+match[4]:text;
}
function shuffleCards(cards,random=Math.random){
 const result=cards.slice();
 for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}
 return result;
}
function dueCards(cards,d,category='all',now=stamp(),random=Math.random){
 return shuffleCards(cards.filter(c=>c.progress[d].due<=now&&(category==='all'||cardCategory(c)===category))
 .sort((a,b)=>a.progress[d].due.localeCompare(b.progress[d].due)).slice(0,50),random)
 .map(c=>({id:c.id,question:d==='de-es'?c.de:c.es,reference:d==='de-es'?c.es:c.de,category:cardCategory(c),stage:c.progress[d].stage,reviews:c.progress[d].reviews}));
}
function practiceCards(cards,d,category='all',random=Math.random){
 return shuffleCards(cards.filter(c=>category==='all'||cardCategory(c)===category),random)
 .map(c=>({id:c.id,question:d==='de-es'?c.de:c.es,reference:d==='de-es'?c.es:c.de,category:cardCategory(c),stage:c.progress[d].stage,reviews:c.progress[d].reviews}));
}
// Recent mistakes matter more than lifetime mistakes; three unaided successes clear the flag.
function problemCards(cards,d,category='all'){
 return cards.filter(c=>category==='all'||cardCategory(c)===category).flatMap(c=>{
  const recent=(Array.isArray(c.history)?c.history:[]).filter(r=>r&&r.direction===d&&['good','hard','again'].includes(r.rating)).slice(-5);
  const correct=recent.map(r=>typeof r.correct==='boolean'?r.correct:r.rating!=='again');
  const wrong=correct.filter(value=>!value).length;
  if(wrong<2||correct.slice(-3).every(Boolean))return [];
  return [{id:c.id,question:d==='de-es'?c.de:c.es,reference:d==='de-es'?c.es:c.de,category:cardCategory(c),stage:c.progress[d].stage,reviews:c.progress[d].reviews,wrong,attempts:correct.length}];
 }).sort((a,b)=>b.wrong/b.attempts-a.wrong/a.attempts||b.wrong-a.wrong);
}
// Repeat a difficult card after up to three other cards, at most three attempts per session.
function repeatProblemCard(queue,index,rating){
 const item=queue[index];
 if(!item||rating==='good'||queue.slice(0,index+1).filter(c=>c.id===item.id).length>=3)return;
 queue.splice(Math.min(index+4,queue.length),0,item);
}
const fresh=()=>({stage:0,due:stamp(),reviews:0,lapses:0});
const database=new Promise((resolve,reject)=>{const r=indexedDB.open('palabras',1);r.onupgradeneeded=()=>r.result.createObjectStore('cards',{keyPath:'id'});r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);});
async function tx(mode,fn){const db=await database;return new Promise((resolve,reject)=>{const t=db.transaction('cards',mode),s=t.objectStore('cards');let result, failure; t.oncomplete=()=>resolve(result);t.onabort=()=>reject(failure||t.error||Error('Speichern fehlgeschlagen'));t.onerror=()=>{};const r=s.getAll();r.onsuccess=()=>{try{result=fn(r.result,s);}catch(e){failure=e;t.abort();}};});}
const all=()=>tx('readonly',a=>a);
const normalizeExistingGermanNouns=()=>tx('readwrite',(cards,store)=>{for(const card of cards){const de=capitalizeGermanNounWithArticle(card.de);if(de!==card.de)store.put({...card,de});}});
function validate(x){if(!x||typeof x.es!=='string'||typeof x.de!=='string'||!norm(x.es)||!norm(x.de)||x.es.length>500||x.de.length>500)throw Error('Ungültige Karte: Spanisch und Deutsch erforderlich.');return {es:lowercaseSpanishWord(x.es.trim()),de:capitalizeGermanNounWithArticle(x.de.trim()),category:cardCategory(x),note:typeof x.note==='string'?x.note.slice(0,1000):'',original:typeof x.original==='string'?x.original.slice(0,500):''};}
const duplicate=(a,b)=>norm(a.es)===norm(b.es)&&norm(a.de)===norm(b.de);
function missingPackEntries(existing,entries){
 const spanish=new Set(existing.map(card=>norm(card.es))),missing=[];
 for(const entry of entries){const card=validate(entry);const key=norm(card.es);if(spanish.has(key))continue;spanish.add(key);missing.push(card);}
 return missing;
}
const reviewXP=rating=>rating==='good'?10:rating==='hard'?5:rating==='again'?2:0;
// Older backups only recorded the rating; a remembered or difficult answer counts as correct.
function cardStats(card){
 const totals=()=>({attempts:0,correct:0,wrong:0,practice:0});
 const byDirection=Object.fromEntries(directions.map(d=>[d,totals()])),total=totals();
 for(const entry of Array.isArray(card.history)?card.history:[]){
  if(!entry||!directions.includes(entry.direction)||!['good','hard','again'].includes(entry.rating))continue;
  const correct=typeof entry.correct==='boolean'?entry.correct:entry.rating!=='again';
  for(const stats of [total,byDirection[entry.direction]]){stats.attempts++;stats[correct?'correct':'wrong']++;if(entry.practice)stats.practice++;}
 }
 return {total,byDirection};
}
// Calendar days, not rolling 24-hour windows; DST does not break streaks.
function dayNumber(date){return Date.UTC(date.getFullYear(),date.getMonth(),date.getDate())/86400000;}
function libraryInsights(cards,direction,category='all',now=new Date(),span=14){
 const today=dayNumber(now),start=today-span+1;
 const phases=Array(7).fill(0),days=Array.from({length:span},(_,i)=>({day:start+i,correct:0,wrong:0}));
 for(const card of cards){
  if(category!=='all'&&cardCategory(card)!==category)continue;
  const stage=card.progress?.[direction]?.stage;
  if(Number.isInteger(stage)&&stage>=0&&stage<=6)phases[stage]++;
  for(const entry of Array.isArray(card.history)?card.history:[]){
   if(!entry||entry.direction!==direction||entry.practice||!['good','hard','again'].includes(entry.rating))continue;
   const date=new Date(entry.reviewed);
   if(!Number.isFinite(date.getTime())||date>now)continue;
   const index=dayNumber(date)-start;
   if(index<0||index>=span)continue;
   const correct=typeof entry.correct==='boolean'?entry.correct:entry.rating!=='again';
   days[index][correct?'correct':'wrong']++;
  }
 }
 return {phases,days};
}
function gameStats(cards,now=new Date()){
 const today=dayNumber(now), days=new Set();let xp=0,todayCount=0;
 for(const card of cards)for(const review of Array.isArray(card.history)?card.history:[]){
  if(!review||review.practice||!reviewXP(review.rating)||!review.reviewed)continue;
  const date=new Date(review.reviewed);if(!Number.isFinite(date.getTime())||date>now)continue;
  const day=dayNumber(date);days.add(day);xp+=reviewXP(review.rating);if(day===today)todayCount++;
 }
 let cursor=days.has(today)?today:today-1,streak=0;
 while(days.has(cursor)){streak++;cursor--;}
 return {xp,todayCount,streak};
}
async function localApi(path,method='GET',data){
 if(path==='/config')return {ai:false,intervals};
 if(path==='/entries'&&method==='GET')return (await all()).sort((a,b)=>b.created.localeCompare(a.created));
 if(path==='/stats'){const cards=await all();return {total:cards.length,game:gameStats(cards),directions:Object.fromEntries(directions.map(d=>[d,{due:cards.filter(c=>c.progress[d].due<=stamp()).length,mature:cards.filter(c=>c.progress[d].stage===6).length}]))};}
 if(path.startsWith('/due?')||path.startsWith('/practice?')||path.startsWith('/problems?')){const params=new URLSearchParams(path.split('?')[1]),d=params.get('direction'),category=params.get('category')||'all';if(!directions.includes(d)||!['all','word','phrase'].includes(category))throw Error('Ungültige Lernrichtung oder Kategorie.');const cards=await all();return path.startsWith('/problems?')?problemCards(cards,d,category):path.startsWith('/practice?')?practiceCards(cards,d,category):dueCards(cards,d,category);}
 if(path==='/entries/pack'&&method==='POST'){
  if(!Array.isArray(data?.entries)||data.entries.length>100)throw Error('Ungültiges Wortpaket.');
  const entries=data.entries.map(entry=>validate(entry));
  return tx('readwrite',(a,s)=>{const missing=missingPackEntries(a,entries);for(const x of missing){s.add({...x,id:crypto.randomUUID(),created:stamp(),progress:Object.fromEntries(directions.map(d=>[d,fresh()])),history:[]});}return {added:missing.length,skipped:entries.length-missing.length};});
 }
 if(path==='/entries'&&method==='POST')return tx('readwrite',(a,s)=>{const x=validate(data);if(a.some(c=>duplicate(c,x)))throw Error('Diese Karte existiert bereits.');const id=crypto.randomUUID();s.add({...x,id,created:stamp(),progress:Object.fromEntries(directions.map(d=>[d,fresh()])),history:[]});return {id};});
 const m=path.match(/^\/entries\/([^/]+)(?:\/(check|review|practice))?$/);if(!m)throw Error('Unbekannte Aktion');
 return tx(m[2]==='check'||method==='GET'?'readonly':'readwrite',(a,s)=>{const c=a.find(x=>x.id===m[1]);if(!c)throw Error('Karte nicht gefunden.');if(method==='DELETE'){s.delete(c.id);return {deleted:true};}if(method==='PUT'){const x=validate(data);if(a.some(y=>y.id!==c.id&&duplicate(y,x)))throw Error('Diese Karte existiert bereits.');if(c.es!==x.es||c.de!==x.de)for(const d of directions)Object.assign(c.progress[d],{stage:0,due:stamp()});s.put({...c,...x});return {id:c.id};}if(method==='GET'&&!m[2])return {...c,stats:cardStats(c)};const d=data.direction;if(!directions.includes(d))throw Error('Ungültige Lernrichtung.');if(m[2]==='check'){const reference=d==='de-es'?c.es:c.de,match=compareAnswer(data.answer,reference,d);return {...match,reference,corrected:reference,note:c.note,mode:'local'};}if(m[2]==='review'||m[2]==='practice'){const p=c.progress[d],at=stamp(),r=data.rating;if(!['again','hard','good'].includes(r))throw Error('Ungültige Bewertung.');if(m[2]==='review'&&(p.reviews!==data.expected_reviews||p.due>at))throw Error('Karte wurde bereits bewertet oder ist nicht fällig.');if(m[2]==='practice'){c.history.push({direction:d,rating:r,correct:r!=='again',reviewed:at,practice:true});s.put(c);return {recorded:true};}const before=p.stage;p.stage=r==='again'?0:r==='hard'?before:Math.min(6,before+1);p.due=new Date(Date.parse(at)+(r==='again'?600000:r==='hard'?86400000:intervals[p.stage-1]*86400000)).toISOString();p.reviews++;p.lapses+=Number(r==='again');c.history.push({direction:d,rating:r,correct:r!=='again',reviewed:at,stage_before:before,stage_after:p.stage,due:p.due});s.put(c);return {stage:p.stage,due:p.due};}throw Error('Unbekannte Aktion');});
}
function downloadFile(name,contents,type){const url=URL.createObjectURL(new Blob([contents],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function exportJSON(){downloadFile('palabras-backup.json',JSON.stringify({version:2,cards:(await all()).map(c=>({...c,category:cardCategory(c)}))},null,2),'application/json');}
async function exportCSV(){const quote=x=>'"'+String(x).replaceAll('"','""')+'"';const cell=x=>quote(/^[\s]*[=+\-@\t\r]/.test(x)?"'"+x:x);const lines=(await all()).map(c=>[c.es,c.de,c.note,cardCategory(c)].map(cell).join(','));downloadFile('palabras-vokabeln.csv','spanisch,deutsch,notiz,kategorie\r\n'+lines.join('\r\n'),'text/csv;charset=utf-8');}
function parseCSV(text){const rows=[];let row=[],v='',quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){v+='"';i++;}else if(c==='"')quoted=false;else v+=c;}else if(c==='"'&&!v)quoted=true;else if(c===','){row.push(v);v='';}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(v);if(row.some(Boolean))rows.push(row);row=[];v='';}else v+=c;}if(quoted)throw Error('CSV enthält ein nicht geschlossenes Anführungszeichen.');row.push(v);if(row.some(Boolean))rows.push(row);return rows;}
function validProgress(p){if(!p||!Number.isInteger(p.stage)||p.stage<0||p.stage>6||!Number.isFinite(Date.parse(p.due))||!Number.isInteger(p.reviews)||p.reviews<0||!Number.isInteger(p.lapses)||p.lapses<0)throw Error('Ungültiger Lernfortschritt im Backup.');return {stage:p.stage,due:new Date(p.due).toISOString(),reviews:p.reviews,lapses:p.lapses};}
async function importFile(file){if(file.size>20*1024*1024)throw Error('Datei zu groß (max. 20 MB).');const raw=(await file.text()).replace(/^\uFEFF/,'');let records;if(file.name.toLowerCase().endsWith('.csv')){const rows=parseCSV(raw);const head=rows.shift()?.map(x=>x.trim().toLowerCase());if(!head||!['spanisch','es','spanish'].includes(head[0])||!['deutsch','de','german'].includes(head[1]))throw Error('CSV benötigt Kopfzeile spanisch,deutsch,notiz.');const categoryIndex=head.findIndex(x=>['kategorie','category'].includes(x));records=rows.map(r=>({es:r[0],de:r[1],note:r[2]||'',category:categoryIndex<0?undefined:r[categoryIndex]}));}else{const j=JSON.parse(raw);if(j.version===2&&Array.isArray(j.cards))records=j.cards;else if(j.version===1&&Array.isArray(j.vocab)&&Array.isArray(j.progress)){records=j.vocab.map(c=>({...c,progress:Object.fromEntries(directions.map(d=>[d,j.progress.find(p=>p.vocab_id===c.id&&p.direction===d)||fresh()])),history:(j.review_log||[]).filter(p=>p.vocab_id===c.id)}));}else throw Error('Unbekanntes Backup-Format.');}const incoming=records.map(r=>({...validate(r),id:crypto.randomUUID(),created:Number.isFinite(Date.parse(r.created))?new Date(r.created).toISOString():stamp(),progress:Object.fromEntries(directions.map(d=>[d,r.progress?validProgress(r.progress[d]):fresh()])),history:Array.isArray(r.history)?r.history:[]}));return tx('readwrite',(a,s)=>{let added=0;for(const c of incoming){if(a.some(x=>duplicate(x,c)))continue;s.add(c);a.push(c);added++;}return {added,skipped:incoming.length-added};});}

