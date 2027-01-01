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

// Context hints are deliberately local and pair-specific. Unknown collisions are not guessed.
const CONTEXT_GROUPS=[
 ["Weg|Pfad|Straße|Route|Wanderweg|Landstraße|Verbindungsstraße|Autobahn",{"camino":"Weg oder Strecke, z. B. zu einem Ziel","calle":"Straße innerhalb einer Ortschaft","carretera":"Überlandstraße zwischen Orten","sendero":"Schmaler Fuß- oder Wanderpfad","ruta":"Geplante Strecke oder Reiseroute","autopista":"Schnellstraße mit getrennten Fahrbahnen","vía":"Verkehrs- oder Verbindungsweg im allgemeinen Sinn","paseo":"Spaziergang oder Flanierweg","trayecto":"Zurückgelegte Strecke zwischen zwei Punkten"}],
 ["Bank",{"banco":"Geldinstitut oder Sitzbank (je nach Situation)","banquillo":"Kleine Sitzbank, z. B. beim Sport","entidad bancaria":"Geldinstitut"}],
 ["Schloss",{"castillo":"Burg oder historisches Schloss","palacio":"Prunkvoller Herrschaftssitz","cerradura":"Türschloss zum Abschließen","candado":"Vorhängeschloss"}],
 ["Schlüssel",{"llave":"Zum Öffnen einer Tür oder eines Schlosses","clave":"Passwort, Code oder entscheidender Hinweis"}],
 ["Glas",{"vaso":"Trinkgefäß, meist ohne Stiel","copa":"Trinkglas mit Stiel, z. B. für Wein","vidrio":"Das Material selbst","cristal":"Klarglas, Scheibe oder Kristall","tarro":"Glasbehälter mit Deckel"}],
 ["Karte|Karteikarte|Fahrkarte|Eintrittskarte|Ticket",{"tarjeta":"Karte aus Papier oder Kunststoff, z. B. zum Bezahlen","mapa":"Geografische Orientierung","carta":"Brief, Spielkarte oder Speisekarte","entrada":"Eintritt zu einer Veranstaltung","billete":"Fahrkarte oder Geldschein","boleto":"Fahr- oder Eintrittskarte (häufig Lateinamerika)","ficha":"Karteikarte oder Datensatz","menú":"Speisekarte bzw. Menü"}],
 ["Brief|Buchstabe",{"carta":"Geschriebene Nachricht zum Verschicken","letra":"Einzelnes Schriftzeichen"}],
 ["Gericht",{"plato":"Zubereitete Speise","juzgado":"Behörde oder Gericht erster Instanz","tribunal":"Gericht als rechtsprechendes Gremium"}],
 ["Platz|Ort|Stelle",{"plaza":"Öffentlicher Stadtplatz oder freie Stelle","sitio":"Bestimmte Stelle oder verfügbarer Platz","lugar":"Ort im allgemeinen Sinn","asiento":"Sitzplatz","puesto":"Arbeitsstelle oder Standplatz","espacio":"Verfügbarer Raum","localidad":"Ortschaft oder Sitzplatz bei Veranstaltungen"}],
 ["Zimmer|Raum",{"habitación":"Zimmer, insbesondere Schlafzimmer","cuarto":"Zimmer im Alltag","sala":"Größerer Raum, z. B. Wohnzimmer","espacio":"Raum im Sinne von Platz"}],
 ["Boden|Erde",{"suelo":"Untergrund oder Fußboden","tierra":"Erde, Erdreich oder Land","piso":"Fußboden; in Spanien auch Wohnung","terreno":"Grundstück oder Gelände"}],
 ["Feld",{"campo":"Landwirtschaftliche Fläche oder Themengebiet","terreno":"Gelände oder Grundstück","casilla":"Einzelnes Kästchen auf Formular oder Spielfeld"}],
 ["Laden|Geschäft",{"tienda":"Einzelhandelsgeschäft","negocio":"Geschäft als Unternehmen oder Tätigkeit","comercio":"Handel oder Handelsgeschäft","local":"Geschäftsraum"}],
 ["Arbeit|Job",{"trabajo":"Arbeit im allgemeinen Sinn","empleo":"Anstellung oder Beschäftigung","tarea":"Einzelne Aufgabe","obra":"Werk, Bauarbeit oder Kunstwerk"}],
 ["Zeit|Mal|Uhr|Stunde",{"tiempo":"Zeit allgemein, auch Wetter","vez":"Ein einzelnes Vorkommnis","hora":"Uhrzeit oder Zeitspanne von 60 Minuten","reloj":"Gerät zum Anzeigen der Zeit","rato":"Kurze Zeitspanne","momento":"Bestimmter Augenblick","época":"Längerer geschichtlicher Zeitraum"}],
 ["Ende|Schluss",{"fin":"Ende im allgemeinen Sinn","final":"Letzter Abschnitt, z. B. einer Geschichte","extremo":"Äußerstes Ende eines Gegenstands","conclusión":"Abschließendes Ergebnis oder Fazit"}],
 ["Mitte|Zentrum",{"centro":"Zentraler Punkt oder Stadtzentrum","mitad":"Eine von zwei Hälften","medio":"Mittlerer Bereich oder Mittel zum Zweck"}],
 ["Kopf|Chef",{"cabeza":"Körperteil","jefe":"Vorgesetzte Person","director":"Leitung einer Einrichtung"}],
 ["Schein|Zettel",{"billete":"Geldschein oder Fahrkarte","papel":"Papier oder einzelnes Blatt","nota":"Kurze schriftliche Mitteilung","certificado":"Offizieller Nachweis"}],
 ["Sprache|Zunge",{"lengua":"Sprache oder Körperteil im Mund","idioma":"Eine bestimmte menschliche Sprache","lenguaje":"Sprache als Kommunikationssystem"}],
 ["Welle",{"ola":"Welle im Wasser","onda":"Schwingung oder wellenförmige Ausbreitung"}],
 ["Hemd|Shirt|T-Shirt",{"camisa":"Hemd mit Knöpfen und meist Kragen","camiseta":"T-Shirt ohne durchgehende Knopfleiste","blusa":"Leichte Bluse"}],
 ["Mantel|Jacke",{"abrigo":"Warmer, meist längerer Mantel","chaqueta":"Kürzere Jacke","gabardina":"Leichter Regen- oder Trenchcoat"}],
 ["Fleisch|Rind|Schwein",{"carne":"Fleisch allgemein","ternera":"Kalb- oder junges Rindfleisch","cerdo":"Schwein oder Schweinefleisch","vaca":"Kuh oder Rind"}],
 ["essen|frühstücken|Mittagessen|Abendessen",{"comer":"Essen allgemein; in Spanien auch Mittag essen","desayunar":"Frühstücken","almorzar":"Mittag essen bzw. regional Zwischenmahlzeit","cenar":"Abends essen"}],
 ["trinken|nehmen",{"beber":"Flüssigkeit trinken","tomar":"Etwas zu sich nehmen, z. B. Getränk, Verkehrsmittel","coger":"Etwas greifen oder nehmen (in Spanien gebräuchlich)","agarrar":"Etwas festhalten oder greifen","recoger":"Etwas abholen oder aufheben","llevar":"Etwas mitnehmen oder tragen"}],
 ["kennen|wissen",{"conocer":"Mit Personen, Orten oder Dingen vertraut sein","saber":"Fakten wissen oder eine Fähigkeit beherrschen"}],
 ["sein",{"ser":"Identität, Eigenschaften oder Herkunft","estar":"Zustand oder Aufenthaltsort","haber":"Vorhandensein oder Hilfsverb, nicht persönliche Eigenschaft"}],
 ["gehen|fahren|laufen",{"ir":"Sich zu einem Ziel bewegen, unabhängig vom Verkehrsmittel","andar":"Zu Fuß gehen oder sich bewegen","caminar":"Zu Fuß einen Weg zurücklegen","correr":"Sich schnell zu Fuß bewegen","conducir":"Ein Fahrzeug selbst steuern","viajar":"Eine Reise unternehmen","marcharse":"Einen Ort verlassen","salir":"Hinausgehen oder ausgehen"}],
 ["kommen|ankommen",{"venir":"Sich zum Sprecher oder Bezugspunkt bewegen","llegar":"Ein Ziel erreichen","acudir":"An einem Ort erscheinen, z. B. zu einem Termin"}],
 ["bringen|tragen|mitnehmen",{"traer":"Etwas zum Sprecher oder Bezugspunkt hinbringen","llevar":"Etwas weg- oder mitnehmen; auch Kleidung tragen","portar":"Etwas bei sich tragen (eher formell)","cargar":"Etwas Schweres tragen oder beladen"}],
 ["machen|tun",{"hacer":"Etwas tun, herstellen oder erledigen","realizar":"Eine Tätigkeit oder einen Plan ausführen","crear":"Etwas Neues erschaffen","fabricar":"Ein Produkt herstellen"}],
 ["spielen",{"jugar":"Spiel oder Sport","tocar":"Musikinstrument spielen","actuar":"Eine Rolle spielen oder auftreten"}],
 ["sehen|schauen|ansehen|gucken",{"ver":"Mit den Augen wahrnehmen oder einen Film sehen","mirar":"Den Blick gezielt auf etwas richten","observar":"Etwas aufmerksam beobachten"}],
 ["hören|zuhören",{"oír":"Ein Geräusch wahrnehmen","escuchar":"Aufmerksam zuhören oder Musik hören"}],
 ["sprechen|reden|sagen",{"hablar":"Sprechen oder sich unterhalten","decir":"Etwas Bestimmtes sagen oder mitteilen","contar":"Eine Geschichte erzählen oder zählen","charlar":"Sich locker unterhalten"}],
 ["fragen|bitten|bestellen",{"preguntar":"Eine Frage stellen","pedir":"Um etwas bitten oder etwas bestellen","solicitar":"Etwas formell beantragen","encargar":"Etwas in Auftrag geben oder vorbestellen"}],
 ["antworten",{"responder":"Auf eine Frage oder Nachricht antworten","contestar":"Eine Frage beantworten bzw. ans Telefon gehen"}],
 ["warten|hoffen",{"esperar":"Auf etwas warten oder auf etwas hoffen","aguardar":"Warten (eher formell)","tener esperanza":"Zuversichtlich auf etwas hoffen"}],
 ["treffen|finden",{"encontrar":"Etwas finden oder zufällig jemanden treffen","encontrarse":"Sich treffen oder sich an einem Ort befinden","quedar":"Ein Treffen vereinbaren, sich verabreden","conocer":"Jemanden erstmals kennenlernen"}],
 ["bekommen|erhalten|erreichen",{"recibir":"Etwas zugeschickt oder übergeben bekommen","conseguir":"Etwas durch Bemühung erlangen","obtener":"Etwas erlangen (oft formeller)","alcanzar":"Ein Ziel oder einen bestimmten Wert erreichen"}],
 ["wechseln|ändern|tauschen",{"cambiar":"Etwas wechseln oder verändern","modificar":"Gezielt abändern","intercambiar":"Gegenseitig austauschen","sustituir":"Eine Sache durch eine andere ersetzen"}],
 ["versuchen|probieren",{"intentar":"Sich bemühen, etwas zu tun","probar":"Etwas ausprobieren oder kosten","tratar":"Sich bemühen, etwas zu tun"}],
 ["brauchen|benötigen",{"necesitar":"Etwas benötigen","hacer falta":"Etwas fehlt oder ist erforderlich","usar":"Etwas benutzen, nicht zwingend benötigen"}],
 ["bleiben",{"quedarse":"An einem Ort bleiben","permanecer":"Weiterhin in einem Zustand oder an einem Ort sein"}],
 ["lassen|verlassen",{"dejar":"Etwas zurücklassen oder zulassen","salir":"Aus einem Ort hinausgehen","abandonar":"Etwas aufgeben oder endgültig verlassen","irse":"Weggehen"}],
 ["passen",{"caber":"In einen verfügbaren Raum hineinpassen","quedar":"Kleidung steht oder sitzt einer Person","encajar":"Mechanisch oder sinngemäß in etwas hineinpassen","convenir":"Gelegen, passend oder vorteilhaft sein"}],
 ["stehen",{"estar de pie":"Aufrecht auf den Füßen stehen","estar":"Sich an einem Ort oder in einem Zustand befinden","poner":"Etwas hinstellen (Handlung)"}],
 ["sitzen",{"estar sentado":"In sitzender Position sein","sentarse":"Sich hinsetzen (Handlung)"}],
 ["liegen",{"estar tumbado":"In liegender Körperhaltung sein","estar":"Sich an einem Ort befinden","yacer":"Regungslos liegen (eher gehoben)"}],
 ["kosten|schmecken",{"costar":"Einen Preis haben oder Mühe bereiten","probar":"Eine Speise kosten oder etwas ausprobieren","saber":"Nach etwas schmecken","gustar":"Schmecken im Sinne von gefallen"}],
 ["lernen|studieren",{"aprender":"Wissen oder Fähigkeiten erwerben","estudiar":"Gezielt lernen, sich mit Stoff beschäftigen oder studieren"}],
 ["lehren|zeigen",{"enseñar":"Jemandem etwas beibringen oder zeigen","mostrar":"Etwas sichtbar machen oder präsentieren"}],
 ["öffnen|aufmachen",{"abrir":"Etwas öffnen, z. B. eine Tür","inaugurar":"Feierlich eröffnen"}],
 ["schließen|zumachen",{"cerrar":"Etwas schließen, z. B. Fenster oder Geschäft","clausurar":"Offiziell beenden oder schließen"}],
 ["anrufen|rufen",{"llamar":"Anrufen oder jemanden rufen","gritar":"Laut rufen oder schreien"}],
 ["anziehen|anziehen lassen|ziehen",{"vestirse":"Sich anziehen","poner":"Ein Kleidungsstück anziehen oder etwas an einen Ort legen","tirar":"An etwas ziehen oder werfen","atraer":"Anlocken oder anziehend wirken"}],
 ["ausziehen",{"quitarse":"Sich ein Kleidungsstück ausziehen","mudarse":"Den Wohnort wechseln","desvestirse":"Sich entkleiden"}],
 ["groß",{"grande":"Groß in Ausdehnung oder Bedeutung","alto":"Groß im Sinne von Körpergröße oder Höhe","mayor":"Älter oder größer im Vergleich"}],
 ["klein",{"pequeño":"Klein in Größe oder Umfang","bajo":"Niedrig oder klein in der Höhe","menor":"Jünger oder geringer im Vergleich"}],
 ["alt",{"viejo":"Alt, in Bezug auf Alter oder Zustand","antiguo":"Aus früherer Zeit oder ehemalig","mayor":"Älter, insbesondere bei Personen"}],
 ["neu",{"nuevo":"Neu im Vergleich zu vorher oder unbenutzt","reciente":"Erst vor kurzer Zeit entstanden","moderno":"Zeitgemäß oder modern"}],
 ["leicht",{"fácil":"Nicht schwierig","ligero":"Von geringem Gewicht","leve":"Von geringer Stärke, z. B. ein Schmerz"}],
 ["schwer",{"difícil":"Anspruchsvoll oder nicht einfach","pesado":"Von hohem Gewicht","grave":"Ernst oder schwerwiegend"}],
 ["schnell",{"rápido":"Mit hoher Geschwindigkeit","pronto":"Bald oder früh","deprisa":"In Eile, mit schnellem Tempo"}],
 ["gleich",{"igual":"Identisch oder gleichartig","mismo":"Derselbe oder genau gleiche","enseguida":"Sofort oder in Kürze"}],
 ["frei",{"libre":"Nicht gebunden, besetzt oder belegt","gratis":"Kostenlos","gratuito":"Ohne Kosten, oft bei Angeboten"}],
 ["richtig",{"correcto":"Sachlich oder sprachlich korrekt","cierto":"Wahr oder zutreffend","adecuado":"Passend oder angemessen"}],
 ["heiß|warm",{"caliente":"Warme oder heiße Temperatur eines Gegenstands","cálido":"Angenehm warm, z. B. Klima","caluroso":"Heiß, insbesondere Wetter oder Umgebung"}],
 ["kalt",{"frío":"Niedrige Temperatur","fresco":"Kühl oder angenehm frisch"}],
 ["süß",{"dulce":"Süß im Geschmack","mono":"Niedlich (umgangssprachlich in Spanien)","lindo":"Hübsch oder niedlich (häufig Lateinamerika)"}],
 ["sicher",{"seguro":"Gefahrlos oder gewiss","cierto":"Gewiss oder wahr","protegido":"Vor Gefahren geschützt"}],
 ["ruhig",{"tranquilo":"Gelassen, ohne Aufregung","silencioso":"Geräuscharm oder still","quieto":"Ohne Bewegung"}],
 ["hell",{"claro":"Hell in Farbe oder verständlich","luminoso":"Gut beleuchtet, voller Licht"}],
 ["dunkel",{"oscuro":"Wenig beleuchtet oder dunkle Farbe","tenebroso":"Unheimlich finster"}],
 ["schön",{"bonito":"Hübsch oder ansprechend","hermoso":"Sehr schön, oft ausdrucksstärker","guapo":"Gut aussehend, meist Personen"}],
 ["neu|jung",{"joven":"Von geringem Lebensalter","nuevo":"Neu im Sinne von kürzlich erworben"}]
];
function contextKeys(text,language){
 const articleSet=answerArticles[language];
 return String(text??'').split(/[;,/]/).map(part=>{
  const words=norm(part).split(' ');
  return (articleSet.has(words[0])&&words.length>1?words.slice(1):words).join(' ');
 }).filter(Boolean);
}
const CONTEXT_INDEX=new Map();
for(const [german,senses] of CONTEXT_GROUPS){
 for(const de of german.split('|').flatMap(word=>contextKeys(word,'de'))){
  if(!CONTEXT_INDEX.has(de))CONTEXT_INDEX.set(de,new Map());
  const group=CONTEXT_INDEX.get(de);
  for(const [es,hint] of Object.entries(senses))if(!group.has(es))group.set(es,hint);
 }
}
function automaticContext(card){
 if(cardCategory(card)!=='word')return '';
 const es=contextKeys(card.es,'es');
 // Different saved meanings with conflicting hints cannot safely get a single clue.
 const hints=new Set();
 for(const de of contextKeys(card.de,'de'))for(const word of es){
  const hint=CONTEXT_INDEX.get(de)?.get(word);
  if(hint)hints.add(hint);
 }
 return hints.size===1?[...hints][0]:'';
}
function contextMode(card){return card.contextSource==='manual'||(!card.contextSource&&typeof card.context==='string'&&card.context.trim())?'manual':'auto';}
function enrichContexts(cards){
 return cards.map(card=>{
  if(contextMode(card)==='manual')return card;
  const context=automaticContext(card);
  if(context===(card.context||''))return card;
  return {...card,context,contextSource:'auto'};
 });
}
function unresolvedContextIds(cards){
 const groups=new Map();
 for(const card of cards){
  if(cardCategory(card)!=='word')continue;
  for(const key of contextKeys(card.de,'de')){
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(card);
  }
 }
 const unresolved=new Set();
 for(const group of groups.values()){
  if(new Set(group.map(card=>card.id)).size<2||new Set(group.map(card=>contextKeys(card.es,'es').join('|'))).size<2)continue;
  for(const card of group)if(!card.context&&contextMode(card)==='auto')unresolved.add(card.id);
 }
 return unresolved;
}
function questionContext(card,direction){return direction==='de-es'?card.context||'':'';}

function shuffleCards(cards,random=Math.random){
 const result=cards.slice();
 for(let i=result.length-1;i>0;i--){const j=Math.floor(random()*(i+1));[result[i],result[j]]=[result[j],result[i]];}
 return result;
}
function dueCards(cards,d,category='all',now=stamp(),random=Math.random){
 return shuffleCards(cards.filter(c=>c.progress[d].due<=now&&(category==='all'||cardCategory(c)===category))
 .sort((a,b)=>a.progress[d].due.localeCompare(b.progress[d].due)).slice(0,50),random)
 .map(c=>({id:c.id,question:d==='de-es'?c.de:c.es,reference:d==='de-es'?c.es:c.de,category:cardCategory(c),context:questionContext(c,d),stage:c.progress[d].stage,reviews:c.progress[d].reviews}));
}
function practiceCards(cards,d,category='all',random=Math.random){
 return shuffleCards(cards.filter(c=>category==='all'||cardCategory(c)===category),random)
 .map(c=>({id:c.id,question:d==='de-es'?c.de:c.es,reference:d==='de-es'?c.es:c.de,category:cardCategory(c),context:questionContext(c,d),stage:c.progress[d].stage,reviews:c.progress[d].reviews}));
}
// Recent mistakes matter more than lifetime mistakes; three unaided successes clear the flag.
function problemCards(cards,d,category='all'){
 return cards.filter(c=>category==='all'||cardCategory(c)===category).flatMap(c=>{
  const recent=(Array.isArray(c.history)?c.history:[]).filter(r=>r&&r.direction===d&&['good','hard','again'].includes(r.rating)).slice(-5);
  const correct=recent.map(r=>typeof r.correct==='boolean'?r.correct:r.rating!=='again');
  const wrong=correct.filter(value=>!value).length;
  if(wrong<2||correct.slice(-3).every(Boolean))return [];
  return [{id:c.id,question:d==='de-es'?c.de:c.es,reference:d==='de-es'?c.es:c.de,category:cardCategory(c),context:questionContext(c,d),stage:c.progress[d].stage,reviews:c.progress[d].reviews,wrong,attempts:correct.length}];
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
// Atomic, idempotent migration: only the context properties of matching cards change.
const allWithContexts=()=>tx('readwrite',(cards,store)=>{const updated=enrichContexts(cards);updated.forEach((card,index)=>{if(card!==cards[index])store.put(card);});return updated;});
const normalizeExistingGermanNouns=()=>tx('readwrite',(cards,store)=>{for(const card of cards){const de=capitalizeGermanNounWithArticle(card.de);if(de!==card.de)store.put({...card,de});}});
function validate(x){if(!x||typeof x.es!=='string'||typeof x.de!=='string'||!norm(x.es)||!norm(x.de)||x.es.length>500||x.de.length>500)throw Error('Ungültige Karte: Spanisch und Deutsch erforderlich.');return {es:lowercaseSpanishWord(x.es.trim()),de:capitalizeGermanNounWithArticle(x.de.trim()),category:cardCategory(x),context:typeof x.context==='string'?x.context.trim().slice(0,200):'',contextSource:contextMode(x),note:typeof x.note==='string'?x.note.slice(0,1000):'',original:typeof x.original==='string'?x.original.slice(0,500):''};}
const duplicate=(a,b)=>norm(a.es)===norm(b.es)&&norm(a.de)===norm(b.de);
function missingPackEntries(existing,entries){
 const spanish=new Set(existing.map(card=>norm(card.es))),missing=[];
 for(const entry of entries){const card=validate(entry);const key=norm(card.es);if(spanish.has(key))continue;spanish.add(key);missing.push(card);}
 return missing;
}
// Random selection happens within the same transaction that checks for duplicates.
function selectPackEntries(existing,entries,randomOne=false,random=Math.random){
 const missing=missingPackEntries(existing,entries);
 return {selected:randomOne&&missing.length?[missing[Math.floor(random()*missing.length)]]:missing,skipped:entries.length-missing.length};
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
 if(path==='/entries'&&method==='GET')return (await allWithContexts()).sort((a,b)=>b.created.localeCompare(a.created));
 if(path==='/stats'){const cards=await all();return {total:cards.length,game:gameStats(cards),directions:Object.fromEntries(directions.map(d=>[d,{due:cards.filter(c=>c.progress[d].due<=stamp()).length,mature:cards.filter(c=>c.progress[d].stage===6).length}]))};}
 if(path.startsWith('/due?')||path.startsWith('/practice?')||path.startsWith('/problems?')){const params=new URLSearchParams(path.split('?')[1]),d=params.get('direction'),category=params.get('category')||'all';if(!directions.includes(d)||!['all','word','phrase'].includes(category))throw Error('Ungültige Lernrichtung oder Kategorie.');const cards=await allWithContexts();return path.startsWith('/problems?')?problemCards(cards,d,category):path.startsWith('/practice?')?practiceCards(cards,d,category):dueCards(cards,d,category);}
 if(path==='/entries/pack'&&method==='POST'){
  if(!Array.isArray(data?.entries)||data.entries.length>100||(data.random!==undefined&&typeof data.random!=='boolean'))throw Error('Ungültiges Wortpaket.');
  const entries=data.entries.map(entry=>validate(entry));
  return tx('readwrite',(a,s)=>{const {selected,skipped}=selectPackEntries(a,entries,data.random===true);for(const x of selected){s.add({...x,id:crypto.randomUUID(),created:stamp(),progress:Object.fromEntries(directions.map(d=>[d,fresh()])),history:[]});}return {added:selected.length,skipped,...(data.random===true?{selected:selected[0]?{es:selected[0].es,de:selected[0].de}:null}:{})};});
 }
 if(path==='/entries'&&method==='POST')return tx('readwrite',(a,s)=>{const x=validate(data);if(a.some(c=>duplicate(c,x)))throw Error('Diese Karte existiert bereits.');const id=crypto.randomUUID();s.add({...x,id,created:stamp(),progress:Object.fromEntries(directions.map(d=>[d,fresh()])),history:[]});return {id};});
 const m=path.match(/^\/entries\/([^/]+)(?:\/(check|review|practice))?$/);if(!m)throw Error('Unbekannte Aktion');
 return tx(m[2]==='check'||method==='GET'?'readonly':'readwrite',(a,s)=>{const c=a.find(x=>x.id===m[1]);if(!c)throw Error('Karte nicht gefunden.');if(method==='DELETE'){s.delete(c.id);return {deleted:true};}if(method==='PUT'){const x=validate(data);if(a.some(y=>y.id!==c.id&&duplicate(y,x)))throw Error('Diese Karte existiert bereits.');if(c.es!==x.es||c.de!==x.de)for(const d of directions)Object.assign(c.progress[d],{stage:0,due:stamp()});s.put({...c,...x});return {id:c.id};}if(method==='GET'&&!m[2])return {...c,stats:cardStats(c)};const d=data.direction;if(!directions.includes(d))throw Error('Ungültige Lernrichtung.');if(m[2]==='check'){const reference=d==='de-es'?c.es:c.de,match=compareAnswer(data.answer,reference,d);return {...match,reference,corrected:reference,note:c.note,context:c.context||'',mode:'local'};}if(m[2]==='review'||m[2]==='practice'){const p=c.progress[d],at=stamp(),r=data.rating;if(!['again','hard','good'].includes(r))throw Error('Ungültige Bewertung.');if(m[2]==='review'&&(p.reviews!==data.expected_reviews||p.due>at))throw Error('Karte wurde bereits bewertet oder ist nicht fällig.');if(m[2]==='practice'){c.history.push({direction:d,rating:r,correct:r!=='again',reviewed:at,practice:true});s.put(c);return {recorded:true};}const before=p.stage;p.stage=r==='again'?0:r==='hard'?before:Math.min(6,before+1);p.due=new Date(Date.parse(at)+(r==='again'?600000:r==='hard'?86400000:intervals[p.stage-1]*86400000)).toISOString();p.reviews++;p.lapses+=Number(r==='again');c.history.push({direction:d,rating:r,correct:r!=='again',reviewed:at,stage_before:before,stage_after:p.stage,due:p.due});s.put(c);return {stage:p.stage,due:p.due};}throw Error('Unbekannte Aktion');});
}
function downloadFile(name,contents,type){const url=URL.createObjectURL(new Blob([contents],{type}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
async function exportJSON(){downloadFile('palabras-backup.json',JSON.stringify({version:2,cards:(await all()).map(c=>({...c,category:cardCategory(c)}))},null,2),'application/json');}
async function exportCSV(){const quote=x=>'"'+String(x).replaceAll('"','""')+'"';const cell=x=>quote(/^[\s]*[=+\-@\t\r]/.test(x)?"'"+x:x);const lines=(await all()).map(c=>[c.es,c.de,c.note,cardCategory(c),c.context||'',contextMode(c)].map(cell).join(','));downloadFile('palabras-vokabeln.csv','spanisch,deutsch,notiz,kategorie,kontext,kontextmodus\r\n'+lines.join('\r\n'),'text/csv;charset=utf-8');}
function parseCSV(text){const rows=[];let row=[],v='',quoted=false;for(let i=0;i<text.length;i++){const c=text[i];if(quoted){if(c==='"'&&text[i+1]==='"'){v+='"';i++;}else if(c==='"')quoted=false;else v+=c;}else if(c==='"'&&!v)quoted=true;else if(c===','){row.push(v);v='';}else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(v);if(row.some(Boolean))rows.push(row);row=[];v='';}else v+=c;}if(quoted)throw Error('CSV enthält ein nicht geschlossenes Anführungszeichen.');row.push(v);if(row.some(Boolean))rows.push(row);return rows;}
function validProgress(p){if(!p||!Number.isInteger(p.stage)||p.stage<0||p.stage>6||!Number.isFinite(Date.parse(p.due))||!Number.isInteger(p.reviews)||p.reviews<0||!Number.isInteger(p.lapses)||p.lapses<0)throw Error('Ungültiger Lernfortschritt im Backup.');return {stage:p.stage,due:new Date(p.due).toISOString(),reviews:p.reviews,lapses:p.lapses};}
async function importFile(file){if(file.size>20*1024*1024)throw Error('Datei zu groß (max. 20 MB).');const raw=(await file.text()).replace(/^\uFEFF/,'');let records;if(file.name.toLowerCase().endsWith('.csv')){const rows=parseCSV(raw);const head=rows.shift()?.map(x=>x.trim().toLowerCase());if(!head||!['spanisch','es','spanish'].includes(head[0])||!['deutsch','de','german'].includes(head[1]))throw Error('CSV benötigt Kopfzeile spanisch,deutsch,notiz.');const categoryIndex=head.findIndex(x=>['kategorie','category'].includes(x));const contextIndex=head.findIndex(x=>['kontext','context'].includes(x)),modeIndex=head.findIndex(x=>['kontextmodus','contextsource'].includes(x));records=rows.map(r=>({es:r[0],de:r[1],note:r[2]||'',category:categoryIndex<0?undefined:r[categoryIndex],context:contextIndex<0?undefined:r[contextIndex],contextSource:modeIndex<0?undefined:r[modeIndex]}));}else{const j=JSON.parse(raw);if(j.version===2&&Array.isArray(j.cards))records=j.cards;else if(j.version===1&&Array.isArray(j.vocab)&&Array.isArray(j.progress)){records=j.vocab.map(c=>({...c,progress:Object.fromEntries(directions.map(d=>[d,j.progress.find(p=>p.vocab_id===c.id&&p.direction===d)||fresh()])),history:(j.review_log||[]).filter(p=>p.vocab_id===c.id)}));}else throw Error('Unbekanntes Backup-Format.');}const incoming=records.map(r=>({...validate(r),id:crypto.randomUUID(),created:Number.isFinite(Date.parse(r.created))?new Date(r.created).toISOString():stamp(),progress:Object.fromEntries(directions.map(d=>[d,r.progress?validProgress(r.progress[d]):fresh()])),history:Array.isArray(r.history)?r.history:[]}));return tx('readwrite',(a,s)=>{let added=0;for(const c of incoming){if(a.some(x=>duplicate(x,c)))continue;s.add(c);a.push(c);added++;}return {added,skipped:incoming.length-added};});}

