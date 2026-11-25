'use strict';
const $=id=>document.getElementById(id);
const state={ai:false,intervals:[1,3,7,14,30,90],entries:[],edit:null,original:'',queue:[],index:0,direction:'de-es',busy:false,recognition:null,run:0};
const tabs=['add','learn','library'];
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
const lang=code=>code==='es'?'es-ES':'de-DE';
function status(message='',error=false){$('status').textContent=message;$('status').classList.toggle('error',error);}
const api=localApi;
async function run(button,fn){if(button.disabled)return;button.disabled=true;try{status();await fn();}catch(e){status(e.message,true);}finally{button.disabled=false;}}
function speak(text,language){if(!text||!('speechSynthesis'in window))return;window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=lang(language);u.rate=.87;window.speechSynthesis.speak(u);}
function stopSpeech(){if(state.recognition){state.recognition.abort();state.recognition=null;}if('speechSynthesis'in window)window.speechSynthesis.cancel();}
function dictate(button,field,language,onResult){return improvedDictate(button,field,language,onResult);}
function selectTab(tab){stopSpeech();resetDraftRequest();document.body.classList.toggle('adding',tab==='add');for(const t of tabs){$(t).hidden=t!==tab;document.querySelector(`[data-tab="${t}"]`).classList.toggle('active',t===tab);}status();if(tab==='add'){syncSave();scheduleTranslation();}if(tab==='library')loadEntries().catch(e=>status(e.message,true));refresh().catch(e=>status(e.message,true));}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>selectTab(b.dataset.tab));
async function refresh(){const s=await api('/stats');$('total').textContent=s.total;$('due-count').textContent=s.directions['de-es'].due;$('mature').textContent=s.directions['de-es'].mature;}
function clearForm(){stopSpeech();resetDraftRequest();clearAlternatives($('source'));state.edit=null;state.original='';$('entry-form').reset();$('note-details').open=false;$('draft-title').textContent='Neue Karte';syncSave();}
function fillForm(entry){resetDraftRequest();$('language').value='es';syncLanguages();$('source').value=entry.es;$('target').value=entry.de;$('note').value=entry.note||'';$('note-details').open=!!entry.note;state.original=entry.original||'';syncSave();}
$('clear').onclick=()=>{clearForm();status();};
$('say-es').onclick=()=>speak($('language').value==='es'?$('source').value:$('target').value,'es');
$('generate').onclick=()=>generateTranslated(true);
$('mic-add').onclick=()=>dictate($('mic-add'),$('source'),$('language').value,()=>generateTranslated());
$('entry-form').onsubmit=async e=>{
 e.preventDefault();if(state.saving||state.recognition)return;
 const source=$('source').value.trim(),target=$('target').value.trim(),language=$('language').value;
 if(!source||!target)return;
 resetDraftRequest();state.saving=true;syncSave();status();
 try{const item={es:language==='es'?source:target,de:language==='de'?source:target,note:$('note').value,original:state.original||source};await api('/entries'+(state.edit?'/'+state.edit:''),state.edit?'PUT':'POST',item);clearForm();await refresh();status('Karte gespeichert.');}
 catch(err){status(err.message,true);}
 finally{state.saving=false;syncSave();}
};
async function loadEntries(){state.entries=await api('/entries');renderEntries();}
function node(tag,text,cls){const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;}
function action(label,fn,title){const b=node('button',label,'quiet');b.title=title;b.setAttribute('aria-label',title);b.onclick=fn;return b;}
function renderEntries(){const filter=$('search').value.toLocaleLowerCase();const items=state.entries.filter(x=>[x.es,x.de,x.note].join(' ').toLocaleLowerCase().includes(filter));const root=$('entries');root.replaceChildren();if(!items.length){root.append(node('p',filter?'Keine Treffer.':'Noch keine Karten.','empty'));return;}for(const item of items){const el=node('article','','entry');const row=node('div','','sectionline');const words=node('div','','words');words.append(node('strong',item.es),node('span',item.de));const buttons=node('div','','actions');buttons.append(action('🔊',()=>speak(item.es,'es'),'Vorlesen'),action('✎',()=>{selectTab('add');state.edit=item.id;fillForm(item);$('draft-title').textContent='Karte ändern';},'Bearbeiten'),action('×',()=>{if(confirm('Karte und ihren Lernfortschritt wirklich löschen?'))run(buttons.querySelector('button:last-child'),async()=>{await api('/entries/'+item.id,'DELETE');await loadEntries();await refresh();});},'Löschen'));row.append(words,buttons);el.append(row);if(item.note)el.append(node('p',item.note,'subtle'));root.append(el);}}
$('search').oninput=renderEntries;
function current(){return state.queue[state.index];}
function questionLang(){return state.direction==='de-es'?'de':'es';}
function answerLang(){return state.direction==='de-es'?'es':'de';}
function showCard(){clearAlternatives($('answer'));const item=current();$('feedback').hidden=true;$('answer').value='';$('answer').disabled=false;$('mic-answer').disabled=false;$('check-answer').disabled=false;$('done').hidden=true;if(!item){$('session').hidden=true;$('done').hidden=false;$('done').textContent=state.queue.length?`Geschafft! ${state.queue.length} Karten wiederholt. Starte später eine neue Abfrage.`:'Keine fälligen Karten. Füge neue hinzu oder lerne in der anderen Richtung.';return;}$('session').hidden=false;$('progress-text').textContent=`Karte ${state.index+1} von ${state.queue.length}`;$('stage').textContent=`Phase ${item.stage} / 6`;$('progress-bar').style.width=(100*state.index/state.queue.length)+'%';$('question').textContent=item.question;$('next-good').textContent=state.intervals[Math.min(item.stage,5)]+' Tage';if($('auto-read').checked)speak(item.question,questionLang());}
$('start').onclick=()=>run($('start'),async()=>{if(state.busy)throw Error('Die aktuelle Anfrage läuft noch.');stopSpeech();state.run++;state.direction=$('direction').value;state.queue=await api('/due?direction='+state.direction);state.index=0;showCard();});
$('direction').onchange=()=>{stopSpeech();state.run++;state.queue=[];$('session').hidden=true;$('done').hidden=true;};
$('say-question').onclick=()=>{if(current())speak(current().question,questionLang());};
$('say-solution').onclick=()=>speak($('solution').textContent,answerLang());
$('mic-answer').onclick=()=>dictate($('mic-answer'),$('answer'),answerLang(),()=>{if($('auto-check').checked)checkAnswer();});
async function checkAnswer(){if(state.busy||!current()||!$('feedback').hidden)return;state.busy=true;const token=state.run;const item=current();const b=$('check-answer');b.disabled=true;try{const answer=$('answer').value.trim();if(!answer)throw Error('Gib eine Antwort ein.');status('Antwort wird geprüft …');const result=await api(`/entries/${item.id}/check`,'POST',{direction:state.direction,answer});if(token!==state.run)return;$('verdict').textContent=result.correct?'Richtig!':result.mode==='ai'?'Noch nicht ganz.':'Abweichende Antwort';$('verdict').className=result.correct?'good':'bad';$('feedback-text').textContent=result.feedback+(result.corrected&&result.corrected!==result.reference?' · Vorschlag: '+result.corrected:'');$('solution').textContent=result.reference;$('review-note').textContent=result.note;$('feedback').hidden=false;$('answer').disabled=true;$('mic-answer').disabled=true;status();if($('auto-read').checked)speak(result.correct?'Richtig.':result.feedback,'de');}catch(e){if(token===state.run)status(e.message,true);}finally{state.busy=false;if(token===state.run)b.disabled=!$('feedback').hidden;}}
$('check-answer').onclick=checkAnswer;
document.querySelectorAll('[data-rating]').forEach(b=>b.onclick=async()=>{if(state.busy||!current()||$('feedback').hidden)return;state.busy=true;const token=state.run,item=current();document.querySelectorAll('[data-rating]').forEach(x=>x.disabled=true);try{const r=await api(`/entries/${item.id}/review`,'POST',{direction:state.direction,rating:b.dataset.rating,expected_reviews:item.reviews});if(token!==state.run)return;state.index++;showCard();status('Nächste Wiederholung: '+new Date(r.due).toLocaleString('de-DE',{dateStyle:'medium',timeStyle:'short'}));await refresh();}catch(e){status(e.message,true);}finally{state.busy=false;document.querySelectorAll('[data-rating]').forEach(x=>x.disabled=false);}});
async function init(){try{const c=await api('/config');state.ai=c.ai;state.intervals=c.intervals;$('ai-status').textContent='Lokal gespeichert';$('speech-status').textContent=Recognition?'Browser-Sprache verfügbar':'Tastaturdiktat nutzen';await refresh();}catch(e){status(e.message,true);}}
$('export-json').onclick=()=>run($('export-json'),exportJSON);
$('export-csv').onclick=()=>run($('export-csv'),exportCSV);
$('import-file').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{const r=await importFile(file);await loadEntries();await refresh();status(`${r.added} importiert, ${r.skipped} Dubletten übersprungen.`);}catch(err){status(err.message,true);}finally{e.target.value='';}};
$('persist').onclick=()=>run($('persist'),async()=>{const ok=await navigator.storage?.persist?.();status(ok?'Dauerhafter Speicher genehmigt. Backups weiterhin empfohlen.':'Browser hat dauerhaften Speicher nicht genehmigt. Bitte regelmäßig exportieren.');});
if('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(console.warn);
initEnhancements();
init();
