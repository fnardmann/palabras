'use strict';
// Small, curated starter sets. Entries are imported as ordinary cards, without a network request.
const WORD_PACKS=[
 {id:'numbers-0-10',title:'Zahlen 0–10',description:'Die ersten elf Zahlen',entries:[
  ['cero','null'],['uno','eins'],['dos','zwei'],['tres','drei'],['cuatro','vier'],['cinco','fünf'],['seis','sechs'],['siete','sieben'],['ocho','acht'],['nueve','neun'],['diez','zehn']]},
 {id:'weekdays',title:'Wochentage',description:'Montag bis Sonntag',entries:[
  ['el lunes','der Montag'],['el martes','der Dienstag'],['el miércoles','der Mittwoch'],['el jueves','der Donnerstag'],['el viernes','der Freitag'],['el sábado','der Samstag'],['el domingo','der Sonntag']]},
 {id:'months',title:'Monate',description:'Januar bis Dezember',entries:[
  ['enero','der Januar'],['febrero','der Februar'],['marzo','der März'],['abril','der April'],['mayo','der Mai'],['junio','der Juni'],['julio','der Juli'],['agosto','der August'],['septiembre','der September'],['octubre','der Oktober'],['noviembre','der November'],['diciembre','der Dezember']]},
 {id:'colors',title:'Farben',description:'17 Farben · Grundformen (z. B. rojo → roja)',entries:[
  ['rojo','rot'],['azul','blau'],['verde','grün'],['amarillo','gelb'],['naranja','orange'],['rosa','rosa'],['morado','lila'],['violeta','violett'],['negro','schwarz'],['blanco','weiß'],['gris','grau'],['marrón','braun'],['beige','beige'],['turquesa','türkis'],['celeste','hellblau'],['dorado','golden'],['plateado','silbern']]},
 {id:'question-words',title:'Fragewörter',description:'11 häufige Fragen',category:'word',entries:[
  ['qué','was'],['quién','wer'],['cuándo','wann'],['dónde','wo'],['adónde','wohin'],['de dónde','woher'],['cómo','wie'],['por qué','warum'],['cuál','welcher'],['cuánto','wie viel'],['cuántos','wie viele']]},
 {id:'body-parts',title:'Körperteile',description:'24 Körperteile · mit Artikel',category:'word',entries:[
  ['la cabeza','der Kopf'],['el pelo','das Haar'],['la cara','das Gesicht'],['el ojo','das Auge'],['la oreja','das Ohr'],['la nariz','die Nase'],['la boca','der Mund'],['el diente','der Zahn'],['la lengua','die Zunge'],['el cuello','der Hals'],['el hombro','die Schulter'],['el brazo','der Arm'],['el codo','der Ellenbogen'],['la mano','die Hand'],['el dedo','der Finger'],['el pecho','die Brust'],['la espalda','der Rücken'],['el vientre','der Bauch'],['la cadera','die Hüfte'],['la pierna','das Bein'],['la rodilla','das Knie'],['el pie','der Fuß'],['el dedo del pie','der Zeh'],['el corazón','das Herz']]},
 {id:'everyday-phrases',title:'Alltagsphrasen',description:'Gespräche, Nachfragen, Restaurant und unterwegs',category:'phrase',entries:[
  ['¿Qué tal?','Wie geht\'s?'],
  ['¿De dónde eres?','Woher kommst du?'],
  ['¿A qué te dedicas?','Was machst du beruflich?'],
  ['¡Hasta luego!','Bis später!'],
  ['No pasa nada.','Macht nichts.'],
  ['Me parece bien.','Klingt gut.'],
  ['No lo sé.','Ich weiß es nicht.'],
  ['No lo entiendo.','Ich verstehe es nicht.'],
  ['¿Puedes repetirlo?','Kannst du das wiederholen?'],
  ['¿Puedes hablar más despacio?','Kannst du langsamer sprechen?'],
  ['¿Qué significa eso?','Was bedeutet das?'],
  ['¿Cómo se dice eso en español?','Wie sagt man das auf Spanisch?'],
  ['¿Me puedes ayudar?','Kannst du mir helfen?'],
  ['¿Cuánto cuesta?','Wie viel kostet das?'],
  ['¿Se puede pagar con tarjeta?','Kann man mit Karte bezahlen?'],
  ['La cuenta, por favor.','Die Rechnung, bitte.'],
  ['¿Hay una mesa libre?','Gibt es einen freien Tisch?'],
  ['¿Me puedes traer un vaso de agua?','Kannst du mir ein Glas Wasser bringen?'],
  ['¿Dónde está el baño?','Wo ist die Toilette?'],
  ['¿Cómo llego al centro?','Wie komme ich ins Zentrum?'],
  ['¿Está lejos de aquí?','Ist es weit von hier?'],
  ['Me he perdido.','Ich habe mich verlaufen.'],
  ['¿A qué hora sale el tren?','Um wie viel Uhr fährt der Zug ab?'],
  ['¿Cuánto se tarda?','Wie lange dauert es?']]
 }
];
