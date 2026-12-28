# Changelog

Één versie per wijziging die gebruikers kunnen zien, de nieuwste bovenaan. Een nieuwe functie verhoogt de minor-versie (0.x.0), een oplossing verhoogt de patch-versie (0.x.y). Documentatie, CI en andere interne wijzigingen krijgen geen versie. De versie bovenaan is dezelfde als in `package.json` en `package-lock.json`; de app toont die onderaan de instellingenpagina.

Versies vóór 0.10.0 zijn achteraf genummerd, op basis van de commitgeschiedenis: `package.json` vermeldde tot dan 0.1.0, en de app toonde zijn versie niet.

`CHANGELOG.md` (in het Engels) is de bron van deze vertaling.

## 0.12.0 - 2026-12-28

### Minor Changes

- Het paneel Wat is er nieuw toont de wijzigingen in de taal van de app: Engels, Frans, Duits of Nederlands.

## 0.11.0 - 2026-12-28

### Minor Changes

- Het versienummer onderaan de instellingenpagina opent het paneel Wat is er nieuw, met de wijzigingen van elke versie.

### Patch Changes

- Je blijft ingelogd wanneer de sessie wordt verlengd, ook als de app in meerdere tabbladen open staat.
- Uitloggen logt alleen deze browser uit, niet je andere apparaten.

## 0.10.0 - 2026-12-27

### Minor Changes

- De app toont zijn versie onderaan de instellingenpagina.

## 0.9.1 - 2026-12-21

### Patch Changes

- De vragen van de niveautest worden sneller samengesteld. (`08f897e`)

## 0.9.0 - 2026-12-21

### Minor Changes

- Grammaticapunten komen met spellen: verleden tijd (past simple), uitgangen van bijvoeglijke naamwoorden, vergrotende trap, voornaamwoorden, bezittelijke voornaamwoorden, scheidbare werkwoorden en woordvolgorde. Vormen van werkwoorden en bijvoeglijke naamwoorden worden getoond met hun label. (`6247bda`)
- Regelkaarten gebruiken de voorbeelden van hun eigen grammaticapunt. Dialogen tonen rechts de zinnen die je zegt, met een knop om de vertaling te tonen of te verbergen. (`6247bda`)

## 0.8.0 - 2026-12-21

### Minor Changes

- Nederlands, niveau A2: 743 nieuwe woorden in 18 thematische eenheden, met vertalingen in het Engels en Duits, en één grammaticapunt per les. De nieuwe woorden zijn machinaal geschreven en wachten op controle door een moedertaalspreker. (`27f3cee`)
- De A2-dialogen staan in hun thematische eenheden. (`27f3cee`)

## 0.7.0 - 2026-12-21

### Minor Changes

- Dialooglessen: een les kan een gesprek tussen sprekers zijn, met een kaart om het te leren voordat de spellen beginnen. Eenheden tonen hun can-do-doelen. (`83d6c31`)
- Nederlands, niveau A1 en A2, eerste ronde: 12 dialogen, 315 nieuwe A1-woorden en 8 A2-grammaticapunten. De inhoud is machinaal geschreven en wacht op controle door een moedertaalspreker. (`83d6c31`)

## 0.6.0 - 2026-12-19

### Minor Changes

- De woorden in de stap Les en de antwoorden op de snelle checks daar bepalen hoe vaak ze je opnieuw worden gevraagd. (`d4f169e`)
- Lidwoordchips op regelkaarten hebben een kleur per lidwoord. (`d4f169e`)
- Elk speltype heeft een eigen uitlegillustratie. (`d4f169e`)
- 49 nieuwe pixelsprites: kleuren, getallen, dieren, thuis en lichaam. (`d4f169e`)

## 0.5.0 - 2026-12-19

### Minor Changes

- Eerst leren, dan toetsen: een aanbevolen sessie begint met een stap Les (woorden, regels en snelle checks, één keer per les), daarna komen de spellen. (`5e4e698`)
- Spellen hebben drie niveaus: herkennen, ophalen en beoordelen. Ophalen en beoordelen worden vrijgespeeld naarmate de les wordt beheerst. (`5e4e698`)
- Elk spel heeft een korte uitleg, in vier talen. (`5e4e698`)

## 0.4.0 - 2026-12-19

### Minor Changes

- Elk scherm heeft de bovenbalk met het accountmenu van de Hub. (`4f12d23`)

## 0.3.0 - 2026-12-18

### Minor Changes

- Woorden worden voorgelezen met 1.203 audioclips, en de clips hebben ondertitels. (`9b303cf`)
- De pagina Spelen opent sneller. (`9b303cf`)
- De antwoordknoppen van Pixel Blaster passen op een telefoon die rechtop wordt gehouden. (`9b303cf`)
- Offlinemodus: correcties aan de gecachte bestanden van de app. (`9b303cf`)

## 0.2.2 - 2026-12-18

### Patch Changes

- Dungeon Doors: de foute keuzes zijn nooit een andere juiste vorm van het woord. (`ccb019e`)
- Pixel Blaster op een telefoon die rechtop wordt gehouden: de banen zijn in een raster van 2x2 gelegd. (`ccb019e`)

## 0.2.1 - 2026-12-18

### Patch Changes

- Pagina Spelen: vergrendelde lessen krijgen een gestreepte rand in plaats van vervaagde tekst, zodat hun tekst goed leesbaar blijft. (`01a8a8c`)

## 0.2.0 - 2026-12-18

### Minor Changes

- Elke taal heeft 413 woorden. (`ae173ed`)
- Een niveautest om het juiste startniveau te vinden. (`ae173ed`)
- Een introductiekaart. (`ae173ed`)
- De app heeft eigen iconen, ook wanneer hij op een telefoon is geïnstalleerd. (`ae173ed`)
- Verbeteringen voor toegankelijkheid en verschillende oplossingen in de spellen. (`ae173ed`)

## 0.1.0 - 2026-12-18

### Minor Changes

- Eerste versie: 20 pixelart-minispellen om talen te leren, in vier thema's (videogames, strips, thriller en keuken), met spaced repetition, een pad van lessen, een voortgangspagina, inloggen met de Hub en een app die je kunt installeren en die offline werkt. (`7fa36a5`)
