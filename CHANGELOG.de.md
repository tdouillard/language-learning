# Changelog

Eine Version pro Änderung, die man in der App bemerkt, die neueste zuerst. Eine Funktion erhöht die Minor-Version (0.x.0), eine Korrektur die Patch-Version (0.x.y). Dokumentation, CI und andere interne Änderungen haben keine Version. Die Version oben ist dieselbe wie in `package.json` und `package-lock.json`; die App zeigt sie unten auf der Einstellungsseite an.

Versionen vor 0.10.0 wurden nachträglich aus der Commit-Historie nummeriert: `package.json` nannte bis dahin 0.1.0, und die App zeigte ihre Version nicht an.

`CHANGELOG.md` (auf Englisch) ist die Quelle dieser Übersetzung.

## 0.12.0 - 2026-12-28

### Minor Changes

- Das Fenster Neuigkeiten zeigt die Änderungen in der Sprache der App: Englisch, Französisch, Deutsch oder Niederländisch.

## 0.11.0 - 2026-12-28

### Minor Changes

- Die Versionsangabe unten auf der Einstellungsseite öffnet das Fenster Neuigkeiten mit den Änderungen jeder Version.

### Patch Changes

- Du bleibst angemeldet, wenn die Sitzung erneuert wird, auch wenn die App in mehreren Tabs geöffnet ist.
- Abmelden meldet nur diesen Browser ab, nicht deine anderen Geräte.

## 0.10.0 - 2026-12-27

### Minor Changes

- Die App zeigt ihre Version unten auf der Einstellungsseite an.

## 0.9.1 - 2026-12-21

### Patch Changes

- Die Fragen des Sprachtests werden schneller erstellt. (`08f897e`)

## 0.9.0 - 2026-12-21

### Minor Changes

- Zu den Grammatikpunkten gibt es Spiele: Präteritum (past simple), Adjektivendungen, Komparative, Pronomen, Possessivpronomen, trennbare Verben und Wortstellung. Verb- und Adjektivformen werden mit ihren Bezeichnungen angezeigt. (`6247bda`)
- Regelkarten nutzen die Beispiele ihres eigenen Grammatikpunkts. Dialoge zeigen rechts die Sätze, die du sprichst, mit einer Schaltfläche, um die Übersetzung ein- oder auszublenden. (`6247bda`)

## 0.8.0 - 2026-12-21

### Minor Changes

- Niederländisch, Niveau A2: 743 neue Wörter in 18 thematischen Einheiten, mit Übersetzungen ins Englische und Deutsche, und ein Grammatikpunkt pro Lektion. Die neuen Wörter sind maschinell erstellt und warten auf die Prüfung durch Muttersprachler:innen. (`27f3cee`)
- Die A2-Dialoge sind in ihren thematischen Einheiten. (`27f3cee`)

## 0.7.0 - 2026-12-21

### Minor Changes

- Dialog-Lektionen: Eine Lektion kann ein Gespräch zwischen mehreren Sprechern sein, mit einer Karte, um es vor den Spielen zu lernen. Einheiten zeigen ihre Can-do-Ziele. (`83d6c31`)
- Niederländisch, Niveau A1 und A2, erste Runde: 12 Dialoge, 315 neue A1-Wörter und 8 A2-Grammatikpunkte. Die Inhalte sind maschinell erstellt und warten auf die Prüfung durch Muttersprachler:innen. (`83d6c31`)

## 0.6.0 - 2026-12-19

### Minor Changes

- Die Wörter im Schritt Lektion und die Antworten auf seine kurzen Tests bestimmen, wie oft sie dir erneut abgefragt werden. (`d4f169e`)
- Die Artikel-Chips auf den Regelkarten sind nach Artikel eingefärbt. (`d4f169e`)
- Jeder Spieltyp hat eine eigene Illustration zur Erklärung. (`d4f169e`)
- 49 neue Pixel-Sprites: Farben, Zahlen, Tiere, Zuhause und Körper. (`d4f169e`)

## 0.5.0 - 2026-12-19

### Minor Changes

- Erst lernen, dann testen: Eine empfohlene Sitzung beginnt mit einem Schritt Lektion (Wörter, Regeln und kurze Tests, einmal pro Lektion), danach kommen die Spiele. (`5e4e698`)
- Spiele haben drei Stufen: erkennen, abrufen und beurteilen. Abrufen und Beurteilen werden freigeschaltet, sobald die Lektion gemeistert ist. (`5e4e698`)
- Jedes Spiel hat einen kurzen Erklärungstext, in vier Sprachen. (`5e4e698`)

## 0.4.0 - 2026-12-19

### Minor Changes

- Jeder Bildschirm hat die obere Leiste mit dem Kontomenü des Hub. (`4f12d23`)

## 0.3.0 - 2026-12-18

### Minor Changes

- Wörter werden mit 1.203 Audioclips vorgelesen, und die Clips haben Untertitel. (`9b303cf`)
- Die Seite Spielen öffnet sich schneller. (`9b303cf`)
- Die Antworttasten von Pixel Blaster passen auf ein Handy im Hochformat. (`9b303cf`)
- Offline-Modus: Korrekturen an den zwischengespeicherten Dateien der App. (`9b303cf`)

## 0.2.2 - 2026-12-18

### Patch Changes

- Dungeon Doors: Die falschen Antworten sind nie eine andere richtige Form des Wortes. (`ccb019e`)
- Pixel Blaster im Hochformat auf dem Handy: Die Spuren sind in einem 2x2-Raster angeordnet. (`ccb019e`)

## 0.2.1 - 2026-12-18

### Patch Changes

- Seite Spielen: Gesperrte Lektionen werden mit gestricheltem Rahmen statt mit verblasstem Text gezeigt, damit man ihren Text gut lesen kann. (`01a8a8c`)

## 0.2.0 - 2026-12-18

### Minor Changes

- Jede Sprache hat 413 Wörter. (`ae173ed`)
- Ein Einstufungstest, der das passende Startniveau findet. (`ae173ed`)
- Eine Einführungskarte. (`ae173ed`)
- Die App hat eigene Icons, auch wenn sie auf dem Handy installiert ist. (`ae173ed`)
- Verbesserungen der Barrierefreiheit und mehrere Korrekturen in den Spielen. (`ae173ed`)

## 0.1.0 - 2026-12-18

### Minor Changes

- Erste Version: 20 Pixel-Art-Minispiele zum Sprachenlernen, in vier Themen (Videospiele, Comics, Thriller und Küche), mit Spaced Repetition, einem Weg aus Lektionen, einer Seite Fortschritt, Anmeldung mit dem Hub und einer App, die sich installieren lässt und offline funktioniert. (`7fa36a5`)
