# Palabras v0.3 — Local First
Statische PWA, keine Server-Datenbank und keine Build-Abhängigkeiten.

## Lokal
`python3 -m http.server 8000 --directory public` und http://localhost:8000 öffnen.

## Vercel
Privates GitHub-Repo mit diesem Verzeichnis erstellen. In Vercel importieren, Framework Other, Output Directory `public`, kein Build Command. Alternativ `npx vercel --prod` im Projektordner ausführen (Login erforderlich).

## Daten
IndexedDB speichert Karten, Lernfortschritt je Richtung und Bewertungsverlauf. JSON-Export enthält alle Daten; Import unterstützt v0.1 JSON sowie v0.2 JSON. CSV: Kopfzeile `spanisch,deutsch,notiz` (Komma, UTF-8); Lernfortschritt wird nicht in CSV exportiert. Import ergänzt fehlende Karten, vorhandene Dubletten bleiben unverändert. Für vollständige Wiederherstellung in einem leeren Browser importieren. Browserdaten sind an Origin und Browserprofil gebunden; regelmäßig JSON sichern. Dauerhafter Speicher kann angefragt werden, ist aber nicht garantiert.

Service Worker hält die App nach erfolgreicher Erstinstallation offline verfügbar. Spracherkennung kann Internet benötigen und ist browserabhängig. Android: Chrome → Zum Startbildschirm hinzufügen. Wiederholungsintervalle: 1, 3, 7, 14, 30, 90 Tage. Automatische ES↔DE-Übersetzung mit kleinem Offline-Wortschatz, danach über Googles undokumentierten Web-Übersetzungsendpunkt und als Rückfall ausschließlich passende maschinelle MyMemory-Treffer (Internet, Anbieterlimits, keine garantierte Verfügbarkeit; Text wird extern verarbeitet). Bei Fehlern bleibt das Zielfeld leer. Übersetzung bleibt editierbar und kann abgeschaltet werden. Verbesserte Browser-Spracherkennung mit Live-Text, bis zu fünf Alternativen und Auswahl von Spanien/Mexiko. Keine akustische Aussprachebewertung; Antworten per Textvergleich plus Selbstbewertung. Keine API-Schlüssel im Frontend speichern.
