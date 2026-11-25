'use strict';
const translationCache=new Map();
let draftGeneration=0;
let translationAbort=null;
function invalidateTranslation(){draftGeneration++;translationAbort?.abort();translationAbort=null;}
function cleanTranslation(text){return text.replace(/&(?:amp|quot|apos|lt|gt|#39|#x27);/g,x=>({'&amp;':'&','&quot;':'"','&apos;':"'",'&lt;':'<','&gt;':'>','&#39;':"'",'&#x27;':"'"})[x]).trim();}
async function translatePhrase(text,source,signal){
 const target=source==='es'?'de':'es';
 if(!['es','de'].includes(source)||!text.trim())throw Error('Ungültige Eingabe.');
 if(new TextEncoder().encode(text).length>500)throw Error('Bitte kürzere Phrasen übersetzen (maximal 500 UTF-8-Bytes).');
 const key=source+':'+text;
 if(translationCache.has(key))return translationCache.get(key);
 const url=new URL('https://api.mymemory.translated.net/get');
 url.search=new URLSearchParams({q:text,langpair:source+'|'+target,mt:'1'});
 const response=await fetch(url,{signal,credentials:'omit',referrerPolicy:'no-referrer',cache:'no-store'});
 if(!response.ok)throw Error('Übersetzungsdienst momentan nicht verfügbar (HTTP '+response.status+').');
 const result=await response.json();
 const output=result.responseData?.translatedText;
 if(Number(result.responseStatus)!==200||result.quotaFinished||typeof output!=='string'||!output.trim()||/MYMEMORY WARNING|QUERY LENGTH LIMIT|INVALID LANGUAGE PAIR/i.test(output))throw Error('Übersetzung momentan nicht verfügbar oder Tageslimit erreicht.');
 const cleaned=cleanTranslation(output);
 if(!cleaned||cleaned.length>500)throw Error('Übersetzung ist leer oder zu lang.');
 translationCache.set(key,cleaned);if(translationCache.size>100)translationCache.delete(translationCache.keys().next().value);
 return cleaned;
}
function clearAlternatives(field){document.getElementById(field.id+'-alternatives')?.replaceChildren();}
function showAlternatives(field,alternatives,onSelect){
 const root=document.getElementById(field.id+'-alternatives');if(!root)return;
 root.replaceChildren();const unique=[...new Set(alternatives.map(a=>a.trim()).filter(a=>a&&a!==field.value))].slice(0,4);
 if(!unique.length)return;
 const label=document.createElement('small');label.textContent='Andere erkannte Varianten:';root.append(label);
 for(const variant of unique){const b=document.createElement('button');b.type='button';b.className='quiet speech-choice';b.textContent=variant;b.onclick=()=>{field.value=variant;clearAlternatives(field);field.dispatchEvent(new Event('input'));onSelect?.();};root.append(b);}
}
function improvedDictate(button,field,language,onResult){
 if(!Recognition){status('Spracherkennung nicht verfügbar. Nutze das Mikrofon der Android-Tastatur oder Chrome.',true);return;}
 if(state.recognition){state.recognition.stop();return;}
 if('speechSynthesis'in window)window.speechSynthesis.cancel();
 const rec=new Recognition();state.recognition=rec;rec.lang=language==='es'?($('speech-locale')?.value||'es-ES'):'de-DE';rec.interimResults=true;rec.continuous=false;rec.maxAlternatives=5;
 const previous=field.value;let finalParts=[],hypotheses=[],confidence=null,failed=false,heard='';
 clearAlternatives(field);button.classList.add('listening');button.setAttribute('aria-pressed','true');status('Ich höre zu … Tippe erneut, um zu beenden.');
 rec.onresult=e=>{
  if(state.recognition!==rec)return;
  const partial=[];finalParts=[];hypotheses=[];confidence=null;
  for(let i=0;i<e.results.length;i++){const item=e.results[i];if(!item.length)continue;partial.push(item[0].transcript.trim());if(item.isFinal){finalParts.push(item[0].transcript.trim());confidence=typeof item[0].confidence==='number'?item[0].confidence:null;if(e.results.length===1)for(let j=1;j<item.length;j++)hypotheses.push(item[j].transcript);}}
  heard=partial.join(' ').trim();if(heard)field.value=heard;
 };
 rec.onerror=e=>{failed=true;if(state.recognition!==rec)return;const messages={'not-allowed':'Mikrofonzugriff verweigert. Erlaube das Mikrofon in Chrome.','no-speech':'Keine Sprache erkannt. Sprich etwas näher am Mikrofon.','network':'Spracherkennungsdienst nicht erreichbar. Prüfe deine Internetverbindung.','audio-capture':'Kein Mikrofon verfügbar.','aborted':'Aufnahme abgebrochen.'};status(messages[e.error]||'Spracherkennung: '+e.error,true);};
 rec.onend=()=>{
  button.classList.remove('listening');button.setAttribute('aria-pressed','false');if(state.recognition!==rec)return;state.recognition=null;
  const finalText=finalParts.join(' ').trim();
  if(!finalText){field.value=heard||previous;if(!failed)status(heard?'Vorläufiger Text. Bitte prüfen und manuell übernehmen.':'Keine Sprache erkannt. Bitte erneut versuchen.',true);return;}
  field.value=finalText;field.dispatchEvent(new Event('input'));
  const uncertain=confidence!==null&&confidence>0&&confidence<0.6;
  const isAnswer=field.id==='answer';
  showAlternatives(field,hypotheses,isAnswer?null:onResult);
  if(failed||uncertain||(isAnswer&&hypotheses.some(x=>x.trim()!==finalText))){
    status('Bitte erkannten Text prüfen oder eine andere Variante wählen.');return;
  }
  status('Diktat übernommen.');onResult?.();
 };
 try{rec.start();}catch(e){state.recognition=null;button.classList.remove('listening');button.setAttribute('aria-pressed','false');status(e.message,true);}
}
async function generateTranslated(){
 const text=$('source').value.trim(),language=$('language').value;
 if(!text){status('Sprich oder schreibe zuerst ein Wort oder eine Phrase.',true);return;}
 invalidateTranslation();const generation=draftGeneration;const controller=new AbortController();translationAbort=controller;
 const target=language==='es'?'de':'es';$(language).value=text;$(target).value='';state.original=text;$('original').textContent='Ursprüngliche Eingabe: '+text;
 if(!$('auto-translate').checked){status('Automatische Übersetzung ist deaktiviert.');return;}
 const button=$('generate');button.disabled=true;status('Übersetze …');const timeout=setTimeout(()=>controller.abort(),12000);
 try{
  const output=await translatePhrase(text,language,controller.signal);
  if(generation!==draftGeneration||$('source').value.trim()!==text||$('language').value!==language)return;
  if(!$(target).value)$(target).value=output;
  status('Übersetzung eingefügt. Prüfe die Karte und speichere sie.');
 }catch(e){if(generation===draftGeneration)status(e.name==='AbortError'?'Übersetzung hat zu lange gedauert. Bitte erneut versuchen.':e.message+' Du kannst die Übersetzung manuell eingeben.',true);}
 finally{clearTimeout(timeout);if(generation===draftGeneration){button.disabled=false;translationAbort=null;}}
}
function resetDraftRequest(){invalidateTranslation();$('generate').disabled=false;}
function initEnhancements(){
 $('source').addEventListener('input',()=>{resetDraftRequest();clearAlternatives($('source'));});
 $('language').addEventListener('change',()=>{resetDraftRequest();clearAlternatives($('source'));});
 $('auto-translate').addEventListener('change',resetDraftRequest);
 $('answer').addEventListener('input',()=>clearAlternatives($('answer')));
 $('clear').addEventListener('click',resetDraftRequest);
 document.querySelectorAll('[data-tab]').forEach(b=>b.addEventListener('click',resetDraftRequest));
}
