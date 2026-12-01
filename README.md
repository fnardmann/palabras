# Palabras v0.3 — Local First
Statische PWA, keine Server-Datenbank und keine Build-Abhängigkeiten.

## Lokal
`python3 -m http.server 8000 --directory public` und http://localhost:8000 öffnen.

## Vercel
Privates GitHub-Repo mit diesem Verzeichnis erstellen. In Vercel importieren, Framework Other, Output Directory `public`, kein Build Command. Alternativ `npx vercel --prod` im Projektordner ausführen (Login erforderlich).

## Daten
IndexedDB speichert Karten, Lernfortschritt je Richtung und Bewertungsverlauf. JSON-Export enthält alle Daten; Import unterstützt v0.1 JSON sowie v0.2 JSON. CSV: Kopfzeile `spanisch,deutsch,notiz` (Komma, UTF-8); Lernfortschritt wird nicht in CSV exportiert. Import ergänzt fehlende Karten, vorhandene Dubletten bleiben unverändert. Für vollständige Wiederherstellung in einem leeren Browser importieren. Browserdaten sind an Origin und Browserprofil gebunden; regelmäßig JSON sichern. Dauerhafter Speicher kann angefragt werden, ist aber nicht garantiert.

Service Worker hält die App nach erfolgreicher Erstinstallation offline verfügbar. Spracherkennung kann Internet benötigen und ist browserabhängig. Android: Chrome → Zum Startbildschirm hinzufügen. Wiederholungsintervalle: 1, 3, 7, 14, 30, 90 Tage. Automatische ES↔DE-Übersetzung über die offizielle DeepL API Free. Die Vercel-Funktion `/api/translate` verwendet `DEEPL_API_KEY` ausschließlich serverseitig. Bei Fehlern bleibt das Zielfeld leer. Der lokale Python-HTTP-Server unterstützt nur manuelle Karten; für API-Tests `vercel dev` mit entsprechender lokaler Umgebungsvariable verwenden. Die öffentliche API ist auf 500 UTF-8-Bytes pro Anfrage begrenzt und besitzt ein instanzlokales Rate Limit (30 Anfragen/Minute/IP); dies ist kein vollständiger Missbrauchsschutz. Der Free-Endpunkt verhindert eine versehentliche Nutzung der kostenpflichtigen API. Übersetzung bleibt editierbar und kann abgeschaltet werden. Verbesserte Browser-Spracherkennung mit Live-Text, bis zu fünf Alternativen und Auswahl von Spanien/Mexiko. Keine akustische Aussprachebewertung; Antworten per Textvergleich plus Selbstbewertung. Keine API-Schlüssel im Frontend speichern.

## v0.5
Kompakte Eingabe mit automatischer Übersetzung nach 1,2 Sekunden Tipp-Pause, optionaler Notiz und festem Speicherbutton. DeepL liefert standardmäßig eine Übersetzung pro Aufruf; zwei zusätzliche Aufrufe mit `prefer_less` und `prefer_more` liefern bei Unterschieden auswählbare Varianten. Dies kann das Zeichenkontingent bis zu dreimal so schnell verbrauchen. Die gewählte Variante ersetzt die Standardübersetzung der Karte; Datenformat und Lernfortschritt bleiben unverändert.

## v0.9
Fällige Karten werden pro Runde zufällig gemischt (maximal 50, älteste zuerst ausgewählt). Lern- und Sammlungsfilter: alle, Wörter oder Phrasen. Einzelne spanische Wörter sowie Artikel + Wort werden automatisch als Wort erkannt; andere Mehrwortausdrücke als Phrase. Die Kategorie kann beim Anlegen und Bearbeiten manuell gewählt werden. Bestehende Karten werden ohne Änderung ihres Fortschritts automatisch einsortiert. JSON und CSV enthalten die Kategorie; ältere Backups bleiben importierbar. CSV hat optional die vierte Spalte `kategorie` (`word` oder `phrase`).
