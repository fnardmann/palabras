# Palabras

Aktuelle Version: **v0.14.1**

**Spanisch lernen mit eigenen Wörtern und Phrasen.** Palabras ist eine kleine Karteikarten-App für Deutsch ↔ Spanisch: Karten anlegen, per Sprache oder Tastatur beantworten und in sechs Lernphasen wiederholen.

[App öffnen](https://palabras-iota.vercel.app/)

## So sieht Palabras aus

### Lernen

Deutsch → Spanisch ist die voreingestellte Lernrichtung. Antworten lassen sich diktieren oder eintippen; die Karte kann auch umgedreht werden. Die aktuelle Lernphase steht oben rechts auf der Karte.

![Karteikarte mit der Frage „der Berg“ und Eingabe für die spanische Antwort](docs/screenshots/lernen.jpg)

Vor einer Runde wählst du Lernrichtung, Wörter und/oder Phrasen sowie Mikrofon und Vorlesen. Mit **Frei üben** kannst du auch dann weiterlernen, wenn heute keine Karte fällig ist. Diese Übung verändert weder Lernphasen noch Tagesziel oder XP. Unter **Problemvokabeln** kannst du gezielt schwierige Karten trainieren.

![Lernansicht mit Sprachrichtung, Auswahl für Wörter und Phrasen und freiem Üben](docs/screenshots/lerneinstellungen.jpg)

### Sammlung

Hier findest du deine Karten, suchst nach Begriffen und filterst nach Kategorie, Lernrichtung oder Phase. Das Beispiel zeigt **la montaña → der Berg**.

![Sammlung mit Beispielkarte und Filtern für Kategorie und Lernphase](docs/screenshots/sammlung.jpg)

## Was die App kann

- **Eigene Karten und Wortpakete:** einzelne Wörter, Artikel mit Wort und ganze Phrasen; die Kategorie wird automatisch aus dem spanischen Text erkannt. In der Sammlung kannst du Pakete für Zahlen 0–10, Wochentage, Monate, Farben, Fragewörter, Körperteile und 24 Alltagsphrasen vor dem Hinzufügen ansehen. Du kannst alle noch fehlenden Karten oder jeweils eine zufällig ausgewählte, noch nicht vorhandene Karte hinzufügen.
- **Übersetzen:** Spanisch ↔ Deutsch beim Anlegen über DeepL, falls die API eingerichtet ist. Vorschläge bleiben editierbar; die Übersetzung lässt sich abschalten.
- **Sprechen und hören:** Browser-Spracherkennung mit Live-Transkript und auswählbaren Alternativen; optionales Vorlesen. Du kannst jederzeit tippen. Die Erkennung hängt von Browser und Netzwerk ab und bewertet keine Aussprache.
- **Kontext automatisch:** Häufige mehrdeutige Wörter erhalten beim Öffnen der App oder beim Speichern neuer Karten kurze deutsche Bedeutungshinweise aus einer lokalen, gepflegten Regelsammlung. Sie erscheinen in Deutsch → Spanisch direkt unter dem Wort, ohne die Antwort vorwegzunehmen. Nicht abgedeckte Überschneidungen werden in der Sammlung markiert. Du kannst einen Kontext bearbeiten oder die Automatik für die einzelne Karte ausschalten. Der Lernfortschritt und vorhandene Notizen bleiben erhalten. Es fallen keine zusätzlichen API-Kosten an.
- **Wiederholen:** sechs Phasen mit Intervallen von 1, 3, 7, 14, 30 und 90 Tagen. Fällige Karten werden für die Runde gemischt. Hinweise decken schrittweise Buchstaben oder Silben auf. Mit Hinweis richtig gelöste Karten werden gelb angezeigt und bleiben zur Wiederholung fällig. Tagesziel, XP und Serie machen den Fortschritt sichtbar.
- **Intensivtraining:** Problemvokabeln werden anhand der letzten fünf bewerteten Antworten je Lernrichtung erkannt (mindestens zwei Fehler; drei richtige Antworten in Folge entfernen die Markierung). Die Auswahl berücksichtigt Wörter/Phrasen und zeigt die Fehlerquote. Falsche oder mit Hinweis gelöste Karten kommen nach bis zu drei anderen Karten erneut vor, maximal drei Versuche je Karte und Runde. Ergebnisse fließen in die Kartenhistorie ein, nicht in Lernphasen, XP oder Tagesziel.
- **Lernstatistik:** Die Sammlung zeigt Karten je Phase und richtige sowie falsche Wiederholungen der letzten 14 Tage. Einzelne Karten zeigen ihren Bewertungsverlauf einschließlich freiem Üben und Intensivtraining. Der Tagesverlauf berücksichtigt nur reguläre Wiederholungen.
- **Eigene Daten mitnehmen:** JSON-Backup für Karten und Lernstand, CSV für Karten. Der Import überspringt Dubletten.

## In einer Minute starten

1. [Palabras öffnen](https://palabras-iota.vercel.app/) und unter **Hinzufügen** ein Wort oder eine Phrase eingeben oder in **Sammlung → Wortbibliothek** ein Paket auswählen.
2. Die deutsche Übersetzung prüfen oder selbst eintragen und die Karte speichern.
3. Unter **Lernen** Richtung und Kartentyp auswählen und **Abfrage starten** drücken.
4. Unter **Sammlung** gelegentlich ein **JSON-Backup** herunterladen.

Die Karten und der Lernfortschritt liegen in **IndexedDB dieses Browsers**. Ein anderes Gerät oder Browserprofil hat zunächst eine leere Sammlung; über das JSON-Backup kannst du sie übertragen. Gelöschte Browserdaten lassen sich ohne Backup nicht wiederherstellen. Nach dem ersten Laden hält ein Service Worker die App für die Offline-Nutzung bereit; Übersetzung und Spracherkennung können weiterhin Internet benötigen.

## Lokal ausführen

Es gibt keinen Build-Schritt und keine Paketinstallation:

```bash
python3 -m http.server 8000 --directory public
```

Danach [http://localhost:8000](http://localhost:8000) öffnen. Beim einfachen Python-Server funktioniert die manuelle Karteneingabe; die Übersetzungsfunktion unter `/api/translate` ist dort nicht verfügbar.

Für Übersetzung lokal `vercel dev` verwenden und `DEEPL_API_KEY` als lokale Umgebungsvariable setzen. Auf Vercel: Repository importieren, Framework **Other**, Output Directory **`public`**, kein Build Command und `DEEPL_API_KEY` als serverseitige Umgebungsvariable. Den Schlüssel nie ins Frontend eintragen.

## Datenformat und Grenzen

JSON enthält Karten, Fortschritt je Lernrichtung und Bewertungsverlauf. Der Import unterstützt auch ältere Backups (v0.1 und v0.2). CSV verwendet UTF-8 und die Kopfzeile `spanisch,deutsch,notiz`; optional folgen `kategorie` mit `word` oder `phrase` sowie `kontext` und `kontextmodus` (`auto` oder `manual`). CSV enthält **keinen Lernfortschritt**. Für eine vollständige Wiederherstellung ein JSON-Backup in einen leeren Browser importieren.

Die DeepL-Funktion nutzt ausschließlich den Free-Endpunkt und begrenzt Eingaben auf 500 UTF-8-Bytes. Das instanzlokale Limit von 30 Anfragen pro Minute und IP ist kein umfassender Missbrauchsschutz. Alternative Übersetzungsvorschläge können zusätzliche DeepL-Anfragen und damit mehr Zeichenkontingent verbrauchen.

## Projektstruktur

- `public/index.html`, `public/static/`: Oberfläche und Browserlogik
- `public/sw.js`: Offline-Cache
- `api/translate.js`: serverseitige DeepL-Anbindung
- `tests/translate.test.js`: Tests für die Übersetzungsfunktion
