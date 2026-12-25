# Drache 3D

Drachen-Strategiespiel im Browser (Three.js) mit fünf Städten: Serapolis, Myrthea, Falkenburg, Lumeria, Kazehama.

Mitten in jeder Stadt liegt ein Drache in Ketten. Jeder Stützpunkt des Ordens hält eine davon: finden (Auge), den Schild am Kristall zu Fuß ausschalten (Schild),
abbrennen (Flamme), dann reißt die Kette. Sind alle gesprengt, fliegt er mit dir in die nächste Stadt. Wie du vorgehst, entscheidest du selbst:
zu Fuß spionieren, Informanten anwerben, Verkleidungen kaufen oder schnell zuschlagen. Jede Stunde, die vergeht, rüstet die Stadt durch die Zeitalter auf
(Antike → Mittelalter → Dampfzeitalter → Moderne).

Daneben gibt es 60 Levels (zwölf je Stadt): Ringflug, Ballonjagd, Abbrennen, Schleichen, Eiersuche, Schiffe, Zeitangriff und zum Schluss je ein Drachenduell.
Jedes Level bringt bis zu drei Sterne und Gold. Mit Gold kauft man im Menü unter „Skins“ Schuppen, Rückenschmuck, Flammenfarben und Kleidung (nur Aussehen, keine Vorteile).

Nach einem geschafften Level kann man einen Freund herausfordern: Der eigene Flug steckt im geteilten Link und fliegt bei ihm als Geist mit. Dafür braucht es keinen Server.

## Starten
`index.html` über einen lokalen Webserver öffnen, z. B. `python3 -m http.server`, dann http://localhost:8000.

## Steuerung
Überall gilt: links bewegen, rechts schauen und zielen. Der Drache fliegt dorthin, wohin die Bildmitte zeigt; loslassen heißt schweben.

| Eingabe | Zu Fuß | Im Flug |
|---|---|---|
| W A S D | laufen | fliegen, bremsen, seitwärts |
| Maus (ins Bild klicken) | umsehen | umsehen, Flugrichtung, zielen |
| Linke Maustaste / F | F: Drachen rufen | Feuer |
| Rechte Maustaste / R | | Feuerball (ab Stufe 3) |
| Leertaste / C | | steigen / sinken |
| Umschalt | rennen | Turbo |
| E | aufsteigen, reden, Schild ausschalten, rasten | landen |
| Q (halten) | ausspähen | |
| G / H / T | | Looping / Rolle / Brüllen (ab Stufe 7) |
| V | | Ich- oder Außensicht |
| M / P | Karte / Pause | Karte / Pause |

Handy: links schieben zum Bewegen (ganz durchdrücken: rennen), rechts ziehen zum Umsehen. Feuerknopf halten und ziehen: speien und zielen.
Gamepad: linker Stick bewegt, rechter Stick schaut, RT Feuer, LT Turbo, RB Feuerball, A Aktion/steigen, B sinken und landen, X ausspähen/brüllen, Y Sicht.
Empfindlichkeit, Knopfgröße, Linkshänder, Zielhilfe und Grafik stehen in den Einstellungen.

## Aufbau
- `js/cities.js`: die fünf Städte (Geografie, Stützpunkte, Baustil)
- `js/world.js`: Gelände, Wasser, Himmel, gemeinsame Materialien, Wahrzeichen
- `js/town.js`: Häuserblöcke, Fassaden, Dächer, Bäume, Straßenleben, Stadtmauer, Drachenhort
- `js/effects.js`: Feuer, Rauch, Laternen, Möwen, Tageszeit
- `js/controls.js`: Eingabe (Touch, Maus, Tasten, Gamepad), Knöpfe, Einstellungen
- `js/story.js`: gefangener Drache, Bannketten, Schutzkuppeln, Kamerafahrten (Vorspann, Kette reißt, Befreiung), Lehrstück
- `js/guide.js`: Zielen und Zielhilfe, Auftrag in drei Zeichen (Auge, Schild, Flamme), Wegmarken, vorgemachte Gesten
- `js/actors.js`: Drache, Reiter, Wachen, Bürger, Stützpunkte, Geschütze, Schiffe
- `js/skins.js`: Profil (Gold, Sterne, gekaufte Sachen) und Aussehen von Drache, Flamme und Reiter
- `js/arten.js`: Drachenarten mit eigener Gestalt und eigenem Material (Kristall, Fels, Wald, Meer, Klötzchen, Fell, Federn, Uhrwerk, Vulkan, Knochen); Vorschaubilder in `assets/skins/`
- `js/kleider.js`: Kostüme des Reiters mit echten Teilen (Ritter, Waldgewand, Seeräuber, Sternenmagier, König, Drachenrüstung)
- `js/flammen.js`: Flammen mit eigener Form (Blüten, Eis, Gift, Lava, Sterne, Blitz, Geister, Sonnenstrahl) samt Feuerball und Einschlag; alle sind gleich stark
- `js/levels.js`: die 60 Levels, Wetter, Ringe, Eier, Drachenduelle, Ablauf und Anzeige im Level
- `js/duell.js`: Geisterflüge, Herausforderung per Link
- `js/menu.js`: Levelkarte, Ergebnis, Laden für das Aussehen
- `js/game.js`: Spielregeln, Flug, Kamera, Anzeige, Speicherstand
- `css/ui.css`: Gestaltung der Oberfläche
- `js/gfx.js`: Schatten, Himmelslicht, Leuchten, Farbstimmung, Grafikstufen, Laden eigener Modelle
- `assets/`: eigene 3D-Modelle (siehe `assets/LIESMICH.md`)
- `lib/`: Three.js r128 mit Water, GLTFLoader und Nachbearbeitung (MIT-Lizenz), Schriften (SIL Open Font License)
- `sw.js`: macht das Spiel auf der Webseite offline-fähig
- `alt-feuer-ueber-dem-tal.html`: erster Arcade-Prototyp

## iPhone-App
`app/` ist die Hülle für den App Store (Capacitor). Das ganze Spiel liegt in der App und läuft ohne Netz.

1. Mac mit Xcode und Node 22: `cd app && npm ci && npm run bau && npm run oeffnen`
2. In Xcode unter „Signing & Capabilities“ das eigene Apple-Team wählen, iPhone anschließen, starten.

Bei Änderungen in `app/` (oder von Hand unter „Actions“) baut GitHub die App ohne Signatur und startet sie einmal im Simulator (`.github/workflows/app.yml`), das Bild davon liegt beim Lauf unter „Artifacts“.
