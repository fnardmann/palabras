'use strict';
const $=id=>document.getElementById(id);
const state={ai:false,intervals:[1,3,7,14,30,90],entries:[],edit:null,original:'',queue:[],index:0,direction:'de-es',practice:false,intensive:false,busy:false,recognition:null,run:0,game:{xp:0,combo:0,best:0,good:0},suggested:'again',dictatedAnswer:false,hintCount:0,hintUsed:false};
const tabs=['add','learn','library'];
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition;
const lang=code=>code==='es'?'es-ES':'de-DE';
function status(message='',error=false){$('status').textContent=message;$('status').classList.toggle('error',error);}
const api=localApi;
async function run(button,fn){if(button.disabled)return;button.disabled=true;try{status();await fn();}catch(e){status(e.message,true);}finally{button.disabled=false;}}
function speak(text,language,onDone){if(!text||!('speechSynthesis'in window)){onDone?.();return;}window.speechSynthesis.cancel();const u=new SpeechSynthesisUtterance(text);u.lang=language==='es'?($('speech-locale')?.value||'es-ES'):lang(language);u.rate=.87;if(onDone){let finished=false;const done=()=>{if(!finished){finished=true;onDone();}};u.onend=done;u.onerror=done;}window.speechSynthesis.speak(u);}
function stopSpeech(){clearAutoAdvance();clearAutoMic();abortRecognition();if('speechSynthesis'in window)window.speechSynthesis.cancel();}
function setVoiceHint(listening){$('voice-hint').textContent=listening?'Ich höre zu …':'Tippe zum Sprechen';}
function abortRecognition(){const rec=state.recognition;if(!rec)return;state.recognition=null;for(const b of document.querySelectorAll('.mic.listening')){b.classList.remove('listening');b.setAttribute('aria-pressed','false');}setVoiceHint(false);try{rec.abort();}catch{}if(!$('add').hidden)syncSave();}
function dictate(button,field,language,onResult){return improvedDictate(button,field,language,onResult);}
function selectTab(tab){stopSpeech();resetDraftRequest();if(tab!=='learn')endStudy();document.body.classList.toggle('adding',tab==='add');for(const t of tabs){$(t).hidden=t!==tab;const button=document.querySelector(`[data-tab="${t}"]`);button.classList.toggle('active',t===tab);if(t===tab)button.setAttribute('aria-current','page');else button.removeAttribute('aria-current');}status();window.scrollTo(0,0);if(tab==='add'){syncSave();scheduleTranslation();}if(tab==='library')loadEntries().catch(e=>status(e.message,true));refresh().catch(e=>status(e.message,true));}
document.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>selectTab(b.dataset.tab));
$('total-shortcut').onclick=()=>selectTab('library');
async function refresh(){const s=await api('/stats');$('total').textContent=s.total;$('due-count').textContent=s.directions['de-es'].due;renderDaily(s.game);if(!$('learn').hidden)await refreshProblems();}
function clearForm(){stopSpeech();resetDraftRequest();clearAlternatives($('source'));state.edit=null;state.original='';$('entry-form').reset();$('note-details').open=false;$('draft-title').textContent='Neue Karte';syncSave();}
function fillForm(entry){resetDraftRequest();$('language').value='es';syncLanguages();$('source').value=lowercaseSpanishWord(entry.es);$('target').value=entry.de;$('note').value=entry.note||'';$('context').value=entry.context||'';$('auto-context').checked=contextMode(entry)==='auto';$('note-details').open=!!(entry.note||entry.context||contextMode(entry)==='manual');state.original=entry.original||'';syncSave();}
function draftCard(){const source=$('source').value.trim(),target=$('target').value.trim();return $('language').value==='es'?{es:source,de:target}:{es:target,de:source};}
function matchingCards(cards,item,editId){return cards.filter(card=>card.id!==editId&&norm(card.es)===norm(item.es));}
function updateDraftContext(){
 const automatic=$('auto-context').checked,item=draftCard();
 if(automatic)$('context').value=item.es&&item.de?automaticContext(item):'';
 $('context-summary').textContent=$('context').value.trim()?(automatic?'Kontext (automatisch) & Notiz':'Kontext & Notiz'):'+ Kontext / Notiz';
}
$('context').addEventListener('input',()=>{$('auto-context').checked=false;updateDraftContext();});
$('auto-context').addEventListener('change',updateDraftContext);
function updateDuplicateWarning(){
 updateDraftContext();
 const warning=$('duplicate-warning'),item=draftCard();warning.hidden=true;warning.textContent='';
 if(!item.es)return;
 const matches=matchingCards(state.entries,item,state.edit);
 if(!matches.length)return;
 const identical=item.de&&matches.some(card=>duplicate(card,item));
 warning.textContent=identical?'Diese Karte existiert bereits. Sie kann nicht erneut gespeichert werden.':`„${matches[0].es}“ ist bereits als Karte gespeichert (${matches.map(card=>card.de).join(', ')}). Prüfe, ob du eine weitere Übersetzung anlegen möchtest.`;
 warning.hidden=false;
}
$('clear').onclick=()=>{clearForm();status();};
$('say-es').onclick=()=>speak($('language').value==='es'?$('source').value:$('target').value,'es');
$('generate').onclick=()=>generateTranslated(true);
$('mic-add').onclick=()=>dictate($('mic-add'),$('source'),$('language').value,()=>generateTranslated());
$('entry-form').onsubmit=async e=>{
 e.preventDefault();if(state.saving||state.recognition)return;
 const source=$('source').value.trim(),target=$('target').value.trim(),language=$('language').value;
 if(!source||!target)return;
 resetDraftRequest();state.saving=true;syncSave();status();
 try{
  const item={es:language==='es'?source:target,de:language==='de'?source:target,note:$('note').value,context:$('context').value,contextSource:$('auto-context').checked?'auto':'manual',original:state.original||source};
  // Read the latest cards before asking for confirmation, including changes from another tab.
  state.entries=await api('/entries');updateDuplicateWarning();
  const matches=matchingCards(state.entries,item,state.edit);
  if(matches.some(card=>duplicate(card,item)))throw Error('Diese Karte existiert bereits.');
  const existing=state.edit?state.entries.find(card=>card.id===state.edit):null;
  if(state.edit&&!existing)throw Error('Karte nicht mehr gefunden. Bitte die Sammlung neu laden.');
  if(existing&&(existing.es!==lowercaseSpanishWord(item.es)||existing.de!==capitalizeGermanNounWithArticle(item.de))){
   if(!confirm(`Diese Änderung überschreibt die bisherige Karte:\n${existing.es} → ${existing.de}\n\nNeu: ${item.es} → ${item.de}\n\nDer Lernstand beider Richtungen wird auf Phase 0 zurückgesetzt. Änderung speichern?`))return;
  }else if(!existing&&matches.length){
   if(!confirm(`„${item.es}“ ist bereits mit ${matches.map(card=>`„${card.de}“`).join(', ')} gespeichert. Eine weitere Karte mit „${item.de}“ anlegen?`))return;
  }
  await api('/entries'+(state.edit?'/'+state.edit:''),state.edit?'PUT':'POST',item);clearForm();await loadEntries();await refresh();status('Karte gespeichert.');
 }
 catch(err){status(err.message,true);}
 finally{state.saving=false;syncSave();}
};
async function loadEntries(){state.entries=await api('/entries');renderEntries();updateDuplicateWarning();renderWordPackPreview();}
let selectedWordPack=null;
function renderWordPackPreview(){
 const pack=selectedWordPack,preview=$('word-pack-preview');preview.hidden=!pack;
 for(const button of $('word-pack-list').querySelectorAll('button'))button.setAttribute('aria-pressed',String(button.dataset.pack===pack?.id));
 if(!pack)return;
 const existing=new Set(state.entries.map(card=>norm(card.es)));
 const missing=pack.entries.filter(([es])=>!existing.has(norm(es)));
 $('word-pack-name').textContent=pack.title;
 $('word-pack-count').textContent=`${missing.length} neue Karten · ${pack.entries.length-missing.length} bereits vorhanden (werden übersprungen)`;
 $('word-pack-add').disabled=!missing.length||!!state.importingPack;
 $('word-pack-random').disabled=!missing.length||!!state.importingPack;
 $('word-pack-add').textContent=missing.length?`Alle ${missing.length} hinzufügen`:'Alle vorhanden';
 const list=$('word-pack-entries');list.replaceChildren();
 for(const [es,de] of pack.entries){const item=node('li',`${de} → ${es}`);if(existing.has(norm(es)))item.className='word-pack-existing';list.append(item);}
}
function initWordPacks(){
 const list=$('word-pack-list');
 for(const pack of WORD_PACKS){const button=node('button','','word-pack-option');button.type='button';button.dataset.pack=pack.id;button.setAttribute('aria-pressed','false');button.append(node('strong',pack.title),node('small',`${pack.description} · ${pack.entries.length} Karten`));button.onclick=async()=>{selectedWordPack=pack;$('word-pack-result').textContent='';status();try{await loadEntries();renderWordPackPreview();}catch(e){status(e.message,true);}};list.append(button);}
 async function addFromPack(random=false){
  if(!selectedWordPack||state.importingPack)return;
  const pack=selectedWordPack;
  state.importingPack=true;$('word-pack-add').disabled=true;$('word-pack-random').disabled=true;$('word-pack-result').textContent='';
  try{
   const result=await api('/entries/pack','POST',{entries:pack.entries.map(([es,de])=>({es,de,category:pack.category})),random});
   await loadEntries();await refresh();
   const message=random?(result.selected?`Hinzugefügt: ${result.selected.de} → ${result.selected.es}`:'Alle Karten bereits vorhanden.'):`${result.added} Karten hinzugefügt${result.skipped?` · ${result.skipped} bereits vorhanden`:''}.`;
   if(selectedWordPack===pack)$('word-pack-result').textContent=message;
  }catch(e){status(e.message,true);if(selectedWordPack===pack)$('word-pack-result').textContent=e.message;}finally{state.importingPack=false;renderWordPackPreview();}
 }
 $('word-pack-add').onclick=()=>addFromPack(false);
 $('word-pack-random').onclick=()=>addFromPack(true);
}
initWordPacks();
function node(tag,text,cls){const n=document.createElement(tag);n.textContent=text;if(cls)n.className=cls;return n;}
function action(label,fn,title){const b=node('button',label,'quiet');b.title=title;b.setAttribute('aria-label',title);b.onclick=fn;return b;}
function libraryPhase(item,direction){return item.progress?.[direction]?.stage??0;}
function renderLibraryInsights(){
 const direction=$('library-direction').value,category=$('library-category').value;
 const {phases,days}=libraryInsights(state.entries,direction,category);
 const total=phases.reduce((a,b)=>a+b,0),maxPhase=Math.max(1,...phases);
 $('phase-summary').textContent=total+' Karten';
 const phaseChart=$('phase-chart');phaseChart.replaceChildren();
 phases.forEach((count,phase)=>{
  const bar=node('span','','phase-bar');bar.style.width=(count?Math.max(3,count/maxPhase*100):0)+'%';bar.dataset.phase=String(phase);
  const row=node('button','','phase-chart-row');row.type='button';row.title=`Phase ${phase} in der Liste anzeigen`;row.setAttribute('aria-label',`Phase ${phase}: ${count} Karten. Liste nach dieser Phase filtern.`);
  row.append(node('span',String(phase),'phase-chart-label'),node('span','','phase-chart-track'),node('strong',String(count)));
  row.children[1].append(bar);
  row.onclick=()=>{$('library-phase').value=String(phase);renderEntries();$('search').scrollIntoView({behavior:'smooth',block:'start'});};
  phaseChart.append(row);
 });
 const chart=$('activity-chart');chart.replaceChildren();
 const maxDay=Math.max(1,...days.map(d=>d.correct+d.wrong));
 const sums=days.reduce((a,d)=>({correct:a.correct+d.correct,wrong:a.wrong+d.wrong}),{correct:0,wrong:0});
 $('activity-summary').textContent=`${sums.correct} richtig · ${sums.wrong} falsch`;
 const formatter=new Intl.DateTimeFormat('de-DE',{day:'numeric',month:'numeric',timeZone:'UTC'});
 days.forEach((day,i)=>{
  const date=new Date(day.day*86400000),label=formatter.format(date),totalDay=day.correct+day.wrong;
  const col=node('div','','activity-day');col.title=`${label}: ${day.correct} richtig, ${day.wrong} falsch`;
  col.setAttribute('role','img');col.setAttribute('aria-label',col.title);
  const bars=node('div','','activity-bars');
  const correct=node('span','','activity-correct'),wrong=node('span','','activity-wrong');
  correct.style.height=(day.correct/maxDay*100)+'%';wrong.style.height=(day.wrong/maxDay*100)+'%';
  bars.append(correct,wrong);col.append(bars,node('small',i===0||i===days.length-1||i%3===0?label:'·'));
  chart.append(col);
 });
}
function statCell(label,value){const cell=node('div','','card-stat');cell.append(node('strong',String(value)),node('small',label));return cell;}
function showEntryStats(root,card){
 const stats=card.stats,summary=node('div','','card-stats-summary');
 summary.append(statCell('Gelernt',stats.total.attempts),statCell('Richtig',stats.total.correct),statCell('Falsch',stats.total.wrong));
 root.replaceChildren(summary);
 if(!stats.total.attempts){root.append(node('p','Noch keine Abfrage für diese Karte gespeichert.','subtle'));return;}
 for(const [direction,title] of [['de-es','Deutsch → Spanisch'],['es-de','Spanisch → Deutsch']]){
  const values=stats.byDirection[direction],line=node('div','','card-stats-direction');
  line.append(node('strong',title),node('span',`${values.attempts}× gelernt · ${values.correct} richtig · ${values.wrong} falsch`));
  root.append(line);
 }
 if(stats.total.practice)root.append(node('p',`Davon ${stats.total.practice}× frei geübt. Freies Üben verändert die Phase nicht.`,'subtle'));
}
function renderEntries(){renderLibraryInsights();const filter=$('search').value.toLocaleLowerCase();const category=$('library-category').value;const phase=$('library-phase')?.value??'all';const direction=$('library-direction')?.value??'de-es';const sort=$('library-sort')?.value??'newest';const items=state.entries.filter(x=>(category==='all'||cardCategory(x)===category)&&(phase==='all'||libraryPhase(x,direction)===Number(phase))&&[x.es,x.de,x.note,x.context].join(' ').toLocaleLowerCase().includes(filter));if(sort!=='newest')items.sort((a,b)=>(libraryPhase(a,direction)-libraryPhase(b,direction))*(sort==='phase-desc'?-1:1));const count=$('library-count');if(count)count.textContent=items.length+' von '+state.entries.length+' Karten';const root=$('entries'),unresolved=unresolvedContextIds(state.entries);root.replaceChildren();if(!items.length){root.append(node('p',filter||category!=='all'||phase!=='all'?'Keine Treffer.':'Noch keine Karten.','empty'));return;}for(const item of items){const el=node('article','','entry');const row=node('div','','sectionline');const words=node('button','','words entry-open');words.type='button';words.setAttribute('aria-expanded','false');words.setAttribute('aria-label',`Statistik für ${item.es} anzeigen`);words.append(node('strong',item.es),node('span',item.de),node('small',cardCategory(item)==='word'?'Wort':'Phrase','subtle'));const phases=node('div','','library-phases');const stage=libraryPhase(item,direction);const label=node('small','Phase '+stage,'library-phase selected');label.dataset.phase=String(stage);label.title=direction==='de-es'?'Deutsch → Spanisch':'Spanisch → Deutsch';phases.append(label);words.append(phases);const stats=node('div','','card-stats');stats.hidden=true;words.onclick=async()=>{if(!stats.hidden){stats.hidden=true;words.setAttribute('aria-expanded','false');words.setAttribute('aria-label',`Statistik für ${item.es} anzeigen`);return;}words.disabled=true;try{const card=await api('/entries/'+item.id);showEntryStats(stats,card);stats.hidden=false;words.setAttribute('aria-expanded','true');words.setAttribute('aria-label',`Statistik für ${item.es} ausblenden`);}catch(e){status(e.message,true);}finally{words.disabled=false;}};const buttons=node('div','','actions');buttons.append(action('🔊',()=>speak(item.es,'es'),'Vorlesen'),action('✎',()=>{selectTab('add');state.edit=item.id;fillForm(item);$('draft-title').textContent='Karte ändern';},'Bearbeiten'),action('×',()=>{if(confirm('Karte und ihren Lernfortschritt wirklich löschen?'))run(buttons.querySelector('button:last-child'),async()=>{await api('/entries/'+item.id,'DELETE');await loadEntries();await refresh();});},'Löschen'));row.append(words,buttons);el.append(row,stats);if(item.context){el.append(node('p',item.context,'entry-context'));}else if(unresolved.has(item.id)){el.append(node('p','Mehrere passende Vokabeln · Kontext noch offen','entry-context-open'));}if(item.note)el.append(node('p',item.note,'subtle'));root.append(el);}}
$('search').oninput=renderEntries;
$('library-category').onchange=renderEntries;
for(const id of ['library-phase','library-direction','library-sort']){const control=$(id);if(control)control.onchange=renderEntries;}
function renderDaily(game){
 const goal=10,n=game.todayCount;
 $('daily-streak').textContent='🔥 '+game.streak+(game.streak===1?' Tag':' Tage');
 $('daily-count').textContent=n+' / '+goal;
 $('total-xp').textContent=game.xp+' XP';
 $('daily-progress').style.width=Math.min(100,n/goal*100)+'%';
 $('daily-goal').setAttribute('aria-valuenow',String(Math.min(n,goal)));
 $('goal-message').textContent=n>=goal?'✓ Tagesziel erreicht!':'Dein Tagesziel: 10 Wiederholungen';
}
function resetGame(){state.game={xp:0,combo:0,best:0,good:0};}
function renderGame(){
 $('session-xp').textContent=state.intensive?'Intensivtraining · ohne XP':state.practice?'Frei üben · ohne XP':'⚡ '+state.game.xp+' XP';
 $('session-combo').textContent='🔥 '+state.game.combo+' in Folge';
}
function recordGame(rating){
 const g=state.game;if(!state.practice)g.xp+=reviewXP(rating);
 if(rating==='good'){g.good++;g.combo++;g.best=Math.max(g.best,g.combo);}else g.combo=0;
 renderGame();
}
function renderDone(){
 const root=$('done');root.replaceChildren();root.classList.toggle('game-complete',!!state.queue.length);
 if(!state.queue.length){root.textContent=state.intensive?'Keine Problemvokabeln in dieser Auswahl.':state.practice?'Keine Karten in dieser Auswahl. Füge Karten hinzu oder ändere die Kategorie.':'Keine fälligen Karten in dieser Auswahl. Du kannst trotzdem frei üben.';if(!state.practice)root.append(practiceAgainButton());return;}
 const g=state.game;root.append(node('div','🎉','game-finish-icon'),node('h2','Stark gemacht!'),node('p',state.queue.length+(state.intensive?' Antworten im Intensivtraining. Deine Treffer wurden gespeichert; die Lernphasen bleiben unverändert.':state.practice?' Karten zusätzlich geübt. Deine Treffer wurden gespeichert; die Lernphasen bleiben unverändert.':' Karten wiederholt. Jedes Üben zählt.'),'subtle'));

 const grid=node('div','','finish-grid');
 for(const [value,label] of [...(state.practice?[]:[['+'+g.xp,'XP']]),[Math.round(g.good/state.queue.length*100)+' %','Gewusst'],[String(g.best),'Beste Serie']]){
  const cell=node('div','');cell.append(node('strong',value),node('small',label));grid.append(cell);
 }root.append(grid,practiceAgainButton());
 if(state.intensive){const b=node('button','Problemvokabeln erneut trainieren','quiet');b.type='button';b.onclick=()=>startStudy(state.direction,true,true);root.append(b);}
}
function practiceAgainButton(){const b=node('button','Noch eine Runde frei üben','quiet');b.type='button';b.onclick=()=>startStudy(state.direction,true);return b;}
function current(){return state.queue[state.index];}
function questionLang(){return state.direction==='de-es'?'de':'es';}
function answerLang(){return state.direction==='de-es'?'es':'de';}
let autoAdvanceTimer=null;
function clearAutoAdvance(){clearTimeout(autoAdvanceTimer);autoAdvanceTimer=null;}
function scheduleAutoAdvance(){
 clearAutoAdvance();
 const token=state.run,index=state.index;
 autoAdvanceTimer=setTimeout(()=>{
  autoAdvanceTimer=null;
  if(token===state.run&&index===state.index&&!$('learn').hidden&&!$('session').hidden&&!$('feedback').hidden&&state.suggested==='good'&&!state.busy)rateCard('good');
 },2000);
}
let successAudio=null;
function prepareSuccessAudio(){
 try{
  const Audio=window.AudioContext||window.webkitAudioContext;
  if(!Audio)return;
  successAudio??=new Audio();
  if(successAudio.state==='suspended')successAudio.resume().catch(()=>{});
 }catch{}
}
function playSuccessSound(){
 try{
  if(!successAudio||successAudio.state!=='running')return;
  const start=successAudio.currentTime;
  // A soft, rising F-major chime with a short bell-like decay.
  for(const [frequency,offset] of [[349.23,0],[440,.09],[523.25,.18]]){
   for(const [multiple,volume] of [[1,.026],[2,.004]]){
    const oscillator=successAudio.createOscillator(),gain=successAudio.createGain();
    const at=start+offset;
    oscillator.type='sine';oscillator.frequency.value=frequency*multiple;
    gain.gain.setValueAtTime(.0001,at);
    gain.gain.exponentialRampToValueAtTime(volume,at+.008);
    gain.gain.exponentialRampToValueAtTime(.0001,at+.19);
    oscillator.connect(gain);gain.connect(successAudio.destination);
    oscillator.start(at);oscillator.stop(at+.2);
   }
  }
 }catch{}
}
let autoMicTimer=null,autoMicGeneration=0;
function clearAutoMic(){clearTimeout(autoMicTimer);autoMicTimer=null;autoMicGeneration++;}
function canAutoMic(){
 return !!Recognition&&$('auto-mic').checked&&!document.hidden&&!$('learn').hidden&&!$('session').hidden&&$('feedback').hidden&&!!current()&&!state.recognition&&!$('answer').value.trim();
}
async function handleDictatedAnswer({finalText,hypotheses,uncertain,failed,manualCheck}){
 state.dictatedAnswer=true;
 if(manualCheck){checkAnswer();return;}
 const token=state.run,index=state.index,item=current();
 if(!item||!$('feedback').hidden)return;
 try{
  if(token!==state.run||index!==state.index||current()!==item||$('answer').value.trim()!==finalText||state.recognition||state.busy||!$('feedback').hidden)return;
  const candidates=spokenCandidates(finalText,hypotheses);
  if(!failed&&compareAnswer(finalText,item.reference,state.direction).correct){checkAnswer();return;}
  const alternativeMatches=!failed&&candidates.slice(1).some(text=>compareAnswer(text,item.reference,state.direction).correct);
  showAlternatives($('answer'),candidates.slice(1),()=>{
   if(token!==state.run||index!==state.index||current()!==item||state.recognition||state.busy||!$('feedback').hidden)return;
   if(!failed&&compareAnswer($('answer').value,item.reference,state.direction).correct)checkAnswer();
   else status('Prüfe die erkannte Antwort oder sprich noch einmal.');
  });
  if(failed)status('Erkennung unterbrochen. Prüfe den Text oder sprich noch einmal.',true);
  else if(alternativeMatches)status('Mehrere Erkennungen möglich. Wähle, was du gesagt hast.');
  else status(uncertain||candidates.length>1?'Prüfe die erkannte Antwort oder wähle eine Variante.':'Prüfe die erkannte Antwort oder sprich noch einmal.');
 }catch(error){if(token===state.run&&index===state.index)status(error.message,true);}
}
function startAnswerMic(){dictate($('mic-answer'),$('answer'),answerLang(),handleDictatedAnswer);}
function queueAutoMic(delay=120){
 clearAutoMic();
 const token=autoMicGeneration,run=state.run,index=state.index;
 if(!canAutoMic())return;
 autoMicTimer=setTimeout(()=>{
  autoMicTimer=null;
  if(token===autoMicGeneration&&run===state.run&&index===state.index&&canAutoMic()&&!state.busy)startAnswerMic();
 },delay);
}
function readQuestionAndListen(){
 clearAutoMic();const token=autoMicGeneration,run=state.run,index=state.index;
 speak(current().question,questionLang(),()=>{
  if(token===autoMicGeneration&&run===state.run&&index===state.index)queueAutoMic();
 });
}
function studyMode(active){document.body.classList.toggle('studying',active);$('learn-setup').hidden=active;if(!active)document.body.classList.remove('reviewed');}
function endStudy(){stopSpeech();state.run++;state.queue=[];state.index=0;state.practice=false;state.intensive=false;$('session').hidden=true;$('done').hidden=true;studyMode(false);}
function revealNextHint(){const item=current();if(!item||!$('feedback').hidden)return;if(document.activeElement===$('answer'))$('answer').blur();const letters=Array.from(item.reference.trim());const positions=letters.flatMap((letter,index)=>/[\p{L}\p{N}]/u.test(letter)?[index]:[]);state.hintCount=Math.min(positions.length||letters.length,state.hintCount+1);state.hintUsed=true;const end=positions.length?positions[state.hintCount-1]+1:state.hintCount;$('answer-hint').textContent=letters.slice(0,end).join('')+(end<letters.length?'…':'');$('answer-hint').hidden=false;$('hint-action-label').textContent='Weiterer Buchstabe';$('reveal-hint').setAttribute('aria-label','Weiteren Buchstaben zeigen');$('reveal-hint').hidden=state.hintCount>=(positions.length||letters.length);}
$('reveal-hint').onclick=revealNextHint;
function showCard(){clearAutoAdvance();clearAutoMic();abortRecognition();document.body.classList.remove('reviewed');$('rating-actions').hidden=true;$('continue-actions').hidden=true;$('change-rating').hidden=false;$('change-rating').setAttribute('aria-expanded','false');$('change-rating').textContent='Bewertung ändern';$('continue-study').classList.remove('auto-advance');$('accept-spoken-answer').hidden=true;state.dictatedAnswer=false;state.hintCount=0;state.hintUsed=false;$('answer-hint').hidden=true;$('answer-hint').textContent='';$('reveal-hint').hidden=false;$('hint-action-label').textContent='Buchstabe zeigen';$('reveal-hint').setAttribute('aria-label','Ersten Buchstaben zeigen');$('feedback').classList.remove('correct','incorrect','assisted');$('flashcard').classList.remove('card-enter');renderGame();$('check-answer').hidden=false;clearAlternatives($('answer'));const item=current();$('feedback').hidden=true;$('answer').value='';$('answer').disabled=false;$('mic-answer').disabled=false;$('check-answer').disabled=false;$('done').hidden=true;if(!item){studyMode(false);$('session').hidden=true;$('done').hidden=false;renderDone();return;}studyMode(true);$('session').hidden=false;$('progress-text').textContent=`${state.intensive?'Versuch':'Karte'} ${state.index+1} von ${state.queue.length}`;$('stage').textContent=`${state.intensive?'Intensiv · ':state.practice?'Frei üben · ':''}${item.category==='word'?'Wort':'Phrase'}`;$('card-phase').textContent=`Phase ${item.stage}`;$('card-phase').dataset.phase=String(item.stage);const pct=Math.round(100*state.index/state.queue.length);$('progress-bar').style.width=pct+'%';$('session-progress').setAttribute('aria-valuenow',String(pct));$('question').textContent=item.question;$('card-context').textContent=item.context||'';$('card-context').hidden=!item.context;$('question-label').textContent=questionLang()==='de'?'DEUTSCH → SPANISCH':'SPANISCH → DEUTSCH';$('question').lang=questionLang();$('answer').lang=answerLang();setSpanishKeyboard($('answer'),answerLang()==='es');$('card-language').textContent=questionLang().toUpperCase();$('back-language').textContent=answerLang().toUpperCase();$('card-hint').textContent=answerLang()==='es'?'Sag die Übersetzung auf Spanisch.':'Sag die Übersetzung auf Deutsch.';$('flashcard').classList.remove('card-enter');void $('flashcard').offsetWidth;$('flashcard').classList.add('card-enter');window.scrollTo(0,0);$('next-good').textContent=state.practice?'Richtig':state.intervals[Math.min(item.stage,5)]+' Tage';document.querySelector('[data-rating="again"] small').textContent=state.practice?'Falsch':'10 Min.';document.querySelector('[data-rating="hard"] small').textContent=state.practice?'Unsicher':'1 Tag';if($('auto-read').checked)readQuestionAndListen();else queueAutoMic();}
function selectedLearnCategory(){return $('learn-words').checked?($('learn-phrases').checked?'all':'word'):($('learn-phrases').checked?'phrase':null);}
let problemRequest=0;
async function refreshProblems(){
 const request=++problemRequest,category=selectedLearnCategory(),direction=$('direction').value;
 const button=$('problem-start');button.disabled=true;
 try{
  const cards=category?await api('/problems?direction='+direction+'&category='+category):[];
  if(request!==problemRequest)return;
  $('problem-count').textContent=String(cards.length);
  $('problem-description').textContent=cards.length?'Karten mit mindestens zwei Fehlern unter den letzten fünf Antworten.':'Keine Problemvokabeln in dieser Auswahl.';
  const list=$('problem-list');list.replaceChildren();
  for(const item of cards.slice(0,5)){
   const row=node('li','','problem-row');
   const words=node('span','','problem-words');words.append(node('strong',item.question),node('small',item.reference));
   row.append(words,node('span',item.wrong+'/'+item.attempts+' falsch','problem-errors'));list.append(row);
  }
  $('problem-details').hidden=!cards.length;
  $('problem-more').textContent=cards.length>5?'+'+(cards.length-5)+' weitere Karten':'';
  $('problem-more').hidden=cards.length<=5;
  button.disabled=state.starting||!cards.length;
 }catch(e){if(request===problemRequest){$('problem-count').textContent='–';$('problem-description').textContent='Problemvokabeln konnten nicht geladen werden.';$('problem-details').hidden=true;}}
}
async function startStudy(direction=$('direction').value,practice=false,intensive=false){
  const category=selectedLearnCategory();if(!category){status('Wähle Wörter oder Phrasen aus.',true);return;}
 if(state.busy||state.starting){status('Die aktuelle Anfrage läuft noch.',true);return;}
 state.starting=true;$('start').disabled=true;$('practice-start').disabled=true;$('problem-start').disabled=true;$('due-shortcut').disabled=true;
 stopSpeech();const token=++state.run;state.direction=direction;state.practice=practice;state.intensive=intensive;$('direction').value=direction;status();
 try{const queue=await api((intensive?'/problems?':practice?'/practice?':'/due?')+'direction='+direction+'&category='+category);if(token!==state.run||$('learn').hidden)return;state.queue=queue;state.index=0;resetGame();showCard();}
 catch(e){if(token===state.run)status(e.message,true);}
 finally{state.starting=false;$('start').disabled=false;$('practice-start').disabled=false;$('due-shortcut').disabled=false;if(!$('learn').hidden)refreshProblems();}
}
$('start').onclick=()=>startStudy();
$('practice-start').onclick=()=>startStudy($('direction').value,true);
$('problem-start').onclick=()=>startStudy($('direction').value,true,true);
$('due-shortcut').onclick=()=>{selectTab('learn');$('learn-words').checked=true;$('learn-phrases').checked=true;startStudy('de-es');};
$('end-session').onclick=()=>{endStudy();status();refreshProblems();window.scrollTo(0,0);};
$('direction').onchange=()=>{endStudy();status();refreshProblems();};
for(const id of ['learn-words','learn-phrases'])$(id).onchange=e=>{if(!selectedLearnCategory()){e.target.checked=true;status('Wähle mindestens eine Kategorie aus.',true);return;}endStudy();status();refreshProblems();};
$('say-question').onclick=()=>{if(current()){clearAutoMic();abortRecognition();status();readQuestionAndListen();}};
$('say-solution').onclick=()=>speak($('solution').textContent,answerLang());
$('mic-answer').onclick=()=>{clearAutoMic();startAnswerMic();};
async function checkAnswer(reveal=false){if(state.busy||!current()||!$('feedback').hidden)return;clearAutoMic();if(state.recognition){if(reveal)abortRecognition();else{state.recognition.manualCheck=true;try{state.recognition.stop();}catch{}return;}}state.busy=true;const token=state.run;const item=current();const b=$('check-answer');b.disabled=true;try{const answer=$('answer').value.trim();if(!answer&&!reveal)throw Error('Gib eine Antwort ein.');if(!reveal)prepareSuccessAudio();status('Antwort wird geprüft …');const result=await api(`/entries/${item.id}/check`,'POST',{direction:state.direction,answer:reveal?'':answer});if(token!==state.run)return;const assistedCorrect=result.correct&&state.hintUsed;const unaidedCorrect=result.correct&&!state.hintUsed;$('verdict').textContent=result.correct?(state.hintUsed?'✓ Mit Hinweis gelöst':'✓ Richtig!'):reveal?'Das nächste Mal!':result.near?'Fast richtig – du entscheidest':'Noch nicht ganz.';$('verdict').className=assistedCorrect?'assisted':result.correct?'good':'bad';$('feedback-text').textContent=(result.correct&&state.hintUsed?'Du hast die Lösung mit Hilfe gefunden. '+(state.intensive?'Sie zählt noch nicht als gewusst.':state.practice?'Du kannst sie weiter üben.':'Diese Karte bleibt zum Wiederholen fällig.'):result.feedback)+(result.corrected&&result.corrected!==result.reference?' · Vorschlag: '+result.corrected:'');$('solution').textContent=result.reference;$('spoken-answer').textContent=reveal?'':('Deine Antwort: '+answer);$('review-context').textContent=result.context||'';$('review-context').hidden=!result.context;$('review-note').textContent=result.note;$('feedback').hidden=false;$('feedback').classList.add(assistedCorrect?'assisted':result.correct?'correct':'incorrect');state.suggested=unaidedCorrect?'good':'again';$('continue-study').textContent=unaidedCorrect?'Weiter · automatisch':state.practice?'Weiter':'Weiter · nochmal üben';$('continue-study').classList.toggle('auto-advance',unaidedCorrect);$('continue-study').classList.toggle('retry',!unaidedCorrect);$('continue-actions').hidden=!!result.near&&!state.hintUsed;$('rating-actions').hidden=!result.near||state.hintUsed;$('change-rating').hidden=state.practice||!!result.near||state.hintUsed;$('accept-spoken-answer').hidden=!!result.correct||!state.dictatedAnswer||reveal||state.hintUsed;$('check-answer').hidden=true;document.body.classList.add('reviewed');$('flashcard').classList.remove('card-enter');$('solution').lang=answerLang();$('answer').disabled=true;$('mic-answer').disabled=true;status();if(unaidedCorrect){playSuccessSound();scheduleAutoAdvance();}if($('auto-read').checked)speak(assistedCorrect?'Mit Hinweis gelöst.':result.correct?'Richtig.':result.near?'Fast richtig. Prüfe die Lösung.':result.feedback,'de');}catch(e){if(token===state.run)status(e.message,true);}finally{state.busy=false;if(token===state.run)b.disabled=!$('feedback').hidden;}}
$('check-answer').onclick=()=>checkAnswer();
$('flip-card').onclick=()=>checkAnswer(true);
$('answer').addEventListener('beforeinput',()=>{clearAutoMic();if(state.recognition)abortRecognition();});
$('answer').addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();checkAnswer();}});
$('change-rating').onclick=()=>{clearAutoAdvance();const open=$('rating-actions').hidden;$('rating-actions').hidden=!open;$('change-rating').setAttribute('aria-expanded',String(open));$('change-rating').textContent=open?'Bewertung ausblenden':'Bewertung ändern';};
$('continue-study').onclick=()=>rateCard(state.suggested);
$('accept-spoken-answer').onclick=()=>rateCard('good');
async function rateCard(rating){if(state.busy||!current()||$('feedback').hidden)return;if(state.hintUsed)rating='again';clearAutoAdvance();state.busy=true;const token=state.run,item=current();document.querySelectorAll('[data-rating],#continue-study,#change-rating,#accept-spoken-answer').forEach(x=>x.disabled=true);try{await api(`/entries/${item.id}/${state.practice?'practice':'review'}`,'POST',{direction:state.direction,rating,expected_reviews:item.reviews});if(token!==state.run)return;recordGame(rating);if(state.intensive)repeatProblemCard(state.queue,state.index,rating);state.index++;status();showCard();if(!state.practice||!current())refresh().catch(e=>{if(token===state.run)status(e.message,true);});}catch(e){if(token===state.run)status(e.message,true);}finally{state.busy=false;document.querySelectorAll('[data-rating],#continue-study,#change-rating,#accept-spoken-answer').forEach(x=>x.disabled=false);}}
document.querySelectorAll('[data-rating]').forEach(b=>b.onclick=()=>rateCard(b.dataset.rating));
async function init(){try{const c=await api('/config');state.ai=c.ai;state.intervals=c.intervals;$('ai-status').textContent='Lokal gespeichert';$('speech-status').textContent=Recognition?'Browser-Sprache verfügbar':'Tastaturdiktat nutzen';await normalizeExistingGermanNouns();await loadEntries();await refresh();}catch(e){status(e.message,true);}}
$('export-json').onclick=()=>run($('export-json'),exportJSON);
$('export-csv').onclick=()=>run($('export-csv'),exportCSV);
$('import-file').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{const r=await importFile(file);await loadEntries();await refresh();status(`${r.added} importiert, ${r.skipped} Dubletten übersprungen.`);}catch(err){status(err.message,true);}finally{e.target.value='';}};
$('persist').onclick=()=>run($('persist'),async()=>{const ok=await navigator.storage?.persist?.();status(ok?'Dauerhafter Speicher genehmigt. Backups weiterhin empfohlen.':'Browser hat dauerhaften Speicher nicht genehmigt. Bitte regelmäßig exportieren.');});
if('serviceWorker' in navigator) navigator.serviceWorker.register('/sw.js').catch(console.warn);
function initVoicePreference(){
 const controls=[$('auto-read'),$('session-auto-read')];
 const key='palabras.autoRead';
 let enabled=false;
 try{enabled=localStorage.getItem(key)==='true';}catch{}
 for(const control of controls){
  control.checked=enabled;
  control.addEventListener('change',()=>{
   enabled=control.checked;
   for(const other of controls)other.checked=enabled;
   try{localStorage.setItem(key,String(enabled));}catch{}
   if(!enabled&&'speechSynthesis' in window){window.speechSynthesis.cancel();if(!$('session').hidden&&$('feedback').hidden)queueAutoMic();}
  });
 }
}
function initAutoMicPreference(){
 const controls=[$('auto-mic'),$('session-auto-mic')],key='palabras.autoMic';
 let enabled=true;
 try{enabled=localStorage.getItem(key)!=='false';}catch{}
 for(const control of controls){
  control.checked=enabled;
  control.addEventListener('change',()=>{
   enabled=control.checked;
   for(const other of controls)other.checked=enabled;
   try{localStorage.setItem(key,String(enabled));}catch{}
   clearAutoMic();
   if(!$('session').hidden&&$('feedback').hidden){
    if(!enabled){abortRecognition();status();}
    else if(!('speechSynthesis'in window)||!window.speechSynthesis.speaking)queueAutoMic();
    else readQuestionAndListen();
   }
  });
 }
}
initVoicePreference();
initAutoMicPreference();
initEnhancements();
init();
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopSpeech();else{refresh().catch(()=>{});if(canAutoMic())queueAutoMic();}});
window.addEventListener('pagehide',stopSpeech);
