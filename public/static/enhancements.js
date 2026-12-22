'use strict';
const translationCache=new Map();
let draftGeneration=0;
let translationAbort=null;
let translateTimer=null;
let displayedOptions=[];
let optionsField='target';
function invalidateTranslation(){draftGeneration++;clearTimeout(translateTimer);translateTimer=null;translationAbort?.abort();translationAbort=null;}
async function translatePhrase(text,source,signal){
 if(!['es','de'].includes(source)||!text.trim())throw Error('Ungültige Eingabe.');
 if(new TextEncoder().encode(text).length>500)throw Error('Bitte kürzere Phrasen übersetzen (maximal 500 UTF-8-Bytes).');
 const key=source+':'+text;
 if(translationCache.has(key))return translationCache.get(key);
 const response=await fetch('/api/translate',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({text,source}),signal,cache:'no-store'});
 let result;try{result=await response.json();}catch{throw Error('Übersetzungsdienst momentan nicht verfügbar.');}
 if(!response.ok)throw Error(result.error||'Übersetzungsdienst momentan nicht verfügbar.');
 const output=result.translation;
 if(typeof output!=='string'||!output.trim()||output.length>500)throw Error('Ungültige Übersetzung.');
 const options=[{text:output.trim(),label:'Standard'},...(Array.isArray(result.alternatives)?result.alternatives:[]).filter(x=>x&&typeof x.text==='string'&&x.text.trim()&&x.text.length<=500&&['Informell','Formell'].includes(x.label))];
 const unique=options.filter((x,i)=>options.findIndex(y=>y.text.trim()===x.text.trim())===i);
 translationCache.set(key,unique);if(translationCache.size>100)translationCache.delete(translationCache.keys().next().value);
 return unique;
}
function clearAlternatives(field){document.getElementById(field.id+'-alternatives')?.replaceChildren();}
function lowercaseSpanishField(field){
 const lowered=lowercaseSpanishWord(field.value);
 if(lowered===field.value)return;
 const start=field.selectionStart,end=field.selectionEnd;
 field.value=lowered;
 field.setSelectionRange(start,end);
}
function normalizeGermanField(field){
 const normalized=capitalizeGermanNounWithArticle(field.value);
 if(normalized===field.value)return;
 const start=field.selectionStart,end=field.selectionEnd;
 field.value=normalized;
 field.setSelectionRange(start,end);
}
function normalizeDraftField(field){if(field.lang==='es')lowercaseSpanishField(field);else normalizeGermanField(field);}
function showAlternatives(field,alternatives,onSelect){
 const root=document.getElementById(field.id+'-alternatives');if(!root)return;
 root.replaceChildren();const unique=spokenCandidates(field.value,alternatives).slice(1,5);
 if(field.id==='answer'){const hint=document.createElement('small');hint.textContent='Erkanntes Diktat: Prüfe oder korrigiere den Text vor der Bewertung.';root.append(hint);}
 if(!unique.length)return;
 const label=document.createElement('small');label.textContent='Andere erkannte Varianten:';root.append(label);
 for(const variant of unique){const b=document.createElement('button');b.type='button';b.className='quiet speech-choice';b.textContent=variant;b.onclick=()=>{field.value=variant;clearAlternatives(field);field.dispatchEvent(new Event('input'));onSelect?.();};root.append(b);}
}
function improvedDictate(button,field,language,onResult){
 if(!Recognition){status('Spracherkennung nicht verfügbar. Nutze das Mikrofon der Android-Tastatur oder Chrome.',true);return;}
 if(state.recognition){state.recognition.stop();return;}
 if('speechSynthesis'in window)window.speechSynthesis.cancel();
 const rec=new Recognition();state.recognition=rec;rec.lang=language==='es'?($('speech-locale')?.value||'es-ES'):'de-DE';rec.interimResults=true;rec.continuous=false;rec.maxAlternatives=5;
 const previous=field.value; if(field.id==='source'){resetDraftRequest();syncSave();} let finalParts=[],hypotheses=[],confidence=null,failed=false,heard='';
 clearAlternatives(field);button.classList.add('listening');button.setAttribute('aria-pressed','true');if(field.id==='answer')setVoiceHint(true);status('Ich höre zu … Tippe erneut, um zu beenden.');
 rec.onresult=e=>{
  if(state.recognition!==rec)return;
  const partial=[];finalParts=[];hypotheses=[];confidence=null;
  for(let i=0;i<e.results.length;i++){const item=e.results[i];if(!item.length)continue;partial.push(item[0].transcript.trim());if(item.isFinal){finalParts.push(item[0].transcript.trim());confidence=typeof item[0].confidence==='number'?item[0].confidence:null;if(e.results.length===1)for(let j=1;j<item.length;j++)hypotheses.push(item[j].transcript);}}
  heard=partial.join(' ').trim();if(heard)field.value=heard;
 };
 rec.onerror=e=>{failed=true;if(state.recognition!==rec)return;const messages={'not-allowed':'Mikrofonzugriff verweigert. Erlaube das Mikrofon in Chrome.','no-speech':'Nichts gehört. Tippe erneut auf das Mikrofon oder schreibe deine Antwort.','network':'Spracherkennungsdienst nicht erreichbar. Prüfe deine Internetverbindung.','audio-capture':'Kein Mikrofon verfügbar.','aborted':'Aufnahme abgebrochen.'};status(messages[e.error]||'Spracherkennung: '+e.error,e.error!=='no-speech');};
 rec.onend=()=>{
  if(state.recognition!==rec)return;button.classList.remove('listening');button.setAttribute('aria-pressed','false');state.recognition=null;if(field.id==='answer')setVoiceHint(false);if(field.id==='source')syncSave();
  let finalText=finalParts.join(' ').trim();
  if(!finalText){
   field.value=heard||previous;
   if(field.id==='source'&&field.value!==previous)field.dispatchEvent(new Event('input'));
   if(field.id==='answer'&&rec.manualCheck&&field.value.trim()){onResult?.({finalText:field.value.trim(),hypotheses:[],uncertain:true,failed,manualCheck:true});return;}
   if(!failed)status(heard?'Vorläufiger Text. Bitte prüfen und manuell übernehmen.':'Keine Sprache erkannt. Bitte erneut versuchen.',true);
   return;
  }
  field.value=finalText;field.dispatchEvent(new Event('input'));finalText=field.value.trim();
  const uncertain=confidence!==null&&confidence>0&&confidence<0.6;
  if(field.id==='answer'){
   onResult?.({finalText,hypotheses,uncertain,failed,manualCheck:!!rec.manualCheck});
   return;
  }
  showAlternatives(field,hypotheses,onResult);
  if(failed||uncertain){status('Bitte erkannten Text prüfen oder eine andere Variante wählen.');return;}
  status(field.id==='source'&&!$('auto-translate').checked?'Diktat übernommen. Automatische Übersetzung ist ausgeschaltet; aktiviere sie unten oder tippe auf „Übersetzen“.':'Diktat übernommen.');onResult?.();
 };
 try{rec.start();}catch(e){state.recognition=null;if(field.id==='source')syncSave();button.classList.remove('listening');button.setAttribute('aria-pressed','false');if(field.id==='answer')setVoiceHint(false);status(e.message,true);}
}
function syncSave(){const valid=$('source').value.trim()&&$('target').value.trim();$('save-card').disabled=!valid||!!state.saving||!!state.recognition;updateDuplicateWarning();}
function setSpanishKeyboard(field,spanish){field.setAttribute('autocapitalize',spanish?'none':'sentences');field.setAttribute('autocorrect',spanish?'off':'on');field.spellcheck=!spanish;}
function syncLanguages(){const es=$('language').value==='es';$('source-label').textContent=es?'Spanisch':'Deutsch';$('target-label').textContent=es?'Deutsch':'Spanisch';$('source').lang=es?'es':'de';$('target').lang=es?'de':'es';setSpanishKeyboard($('source'),es);setSpanishKeyboard($('target'),!es);}
function showTranslationOptions(options=[],field='target'){
 options=options.map(option=>({...option,text:$(field).lang==='es'?lowercaseSpanishWord(option.text):capitalizeGermanNounWithArticle(option.text)}));
 displayedOptions=options;
 optionsField=field;
 if(field==='source')$('source-alternatives').insertAdjacentElement('afterend',$('translation-options'));
 else $('target').parentElement.insertAdjacentElement('afterend',$('translation-options'));
 const root=$('translation-choices');root.replaceChildren();$('translation-options').hidden=options.length<2;
 if(options.length<2)return;
 for(const option of options){const button=document.createElement('button');button.type='button';button.textContent=option.text;button.title=option.label;button.setAttribute('aria-label',option.label+': '+option.text);button.setAttribute('aria-pressed',String($(field).value.trim()===option.text.trim()));button.onclick=()=>{$(field).value=option.text;normalizeDraftField($(field));updateSelection();syncSave();};root.append(button);}
}
function updateSelection(){Array.from($('translation-choices').children).forEach((b,i)=>b.setAttribute('aria-pressed',String($(optionsField).value.trim()===displayedOptions[i].text.trim())));}
function resetDraftRequest(){invalidateTranslation();$('generate').disabled=false;showTranslationOptions();}
function scheduleTranslation(){clearTimeout(translateTimer);if($('auto-translate').checked&&$('source').value.trim()&&!$('target').value.trim()&&!$('add').hidden)translateTimer=setTimeout(generateTranslated,1200);}
function sourceChanged(){normalizeDraftField($('source'));resetDraftRequest();$('target').value='';state.original=$('source').value.trim();clearAlternatives($('source'));status($('auto-translate').checked?'':'Automatische Übersetzung ist ausgeschaltet. Aktiviere sie unten oder tippe auf „Übersetzen“.');syncSave();scheduleTranslation();}
async function generateTranslated(force=false){
 const reverse=force&&!$('source').value.trim()&&!!$('target').value.trim();
 const input=reverse?'target':'source',output=reverse?'source':'target';
 const selectedLanguage=$('language').value;
 const text=$(input).value.trim(),language=reverse?(selectedLanguage==='es'?'de':'es'):selectedLanguage;
 if(!text){syncSave();return;}
 if(!force&&!$('auto-translate').checked)return;
 if(!force&&$('target').value.trim())return;
 invalidateTranslation();const generation=draftGeneration;const controller=new AbortController();translationAbort=controller;
 const previous=$(output).value;
 state.original=text;
 const button=$('generate');button.disabled=true;status('Übersetze …');const timeout=setTimeout(()=>controller.abort(),12000);
 try{
  const options=await translatePhrase(text,language,controller.signal);
  if(generation!==draftGeneration||$(input).value.trim()!==text||$('language').value!==selectedLanguage)return;
  if($(output).value===previous){$(output).value=options[0].text;normalizeDraftField($(output));}
  showTranslationOptions(options,output);status();syncSave();
 }catch(e){if(generation===draftGeneration)status(e.name==='AbortError'?'Übersetzung hat zu lange gedauert.':e.message+' Du kannst die Übersetzung manuell eingeben.',true);}
 finally{clearTimeout(timeout);if(generation===draftGeneration){button.disabled=false;translationAbort=null;syncSave();}}
}
function initEnhancements(){
 // Browsers can restore a previously unchecked form control despite the checked HTML default.
 $('auto-translate').checked=true;
 syncLanguages();syncSave();
 $('source').addEventListener('input',sourceChanged);
 $('language').addEventListener('change',()=>{stopSpeech();syncLanguages();sourceChanged();});
 $('auto-translate').addEventListener('change',()=>{invalidateTranslation();$('generate').disabled=false;if($('auto-translate').checked){status();scheduleTranslation();}else status('Automatische Übersetzung ist ausgeschaltet. Tippe auf „Übersetzen“ für eine einzelne Übersetzung.');});
 $('target').addEventListener('input',()=>{normalizeDraftField($('target'));if(optionsField==='source')resetDraftRequest();else updateSelection();syncSave();});
 $('answer').addEventListener('input',()=>{if($('answer').lang==='es'&&current()?.category==='word')lowercaseSpanishField($('answer'));clearAlternatives($('answer'));});
}
