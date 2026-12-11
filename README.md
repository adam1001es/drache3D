# Drache 3D

Prototyp eines Drachen-Strategiespiels im Browser (Three.js). Erste Stadt: **Istanbul**.

Der Orden der Drachenjäger hat die Städte der Welt befestigt. Du und dein junger Drache greift seine Stützpunkte an. Wie, entscheidest du selbst:
zu Fuß spionieren, Informanten anwerben, Verkleidungen kaufen oder direkt angreifen. Jede Stunde, die vergeht, rüstet die Stadt durch die Zeitalter auf
(Antike → Mittelalter → Dampfzeitalter → Moderne).

## Starten
`index.html` über einen lokalen Webserver öffnen, z. B. `python3 -m http.server`, dann http://localhost:8000.

## Steuerung
| Taste | Zu Fuß | Im Flug |
|---|---|---|
| W A S D | laufen | steigen, sinken, lenken |
| Shift | rennen | Turbo |
| Maus ziehen | Kamera drehen | umsehen |
| E | aufsteigen, reden, rasten | landen |
| Q (halten) | Gebäude ausspähen | |
| F | Drachen rufen | |
| Leertaste | | Feuer |
| R / T | | Feuerball (ab Stufe 3) / Brüllen (ab Stufe 7) |
| V | | Ich- oder Außenperspektive |
| M | Karte | Karte |

Auf dem Handy: links ziehen zum Bewegen, rechts ziehen zum Umsehen, Knöpfe für die Aktionen.

## Aufbau
- `js/world.js`: Gelände, Wasser, Himmel, Tageszeit, Stadt und Wahrzeichen
- `js/actors.js`: Drache, Reiter, Wachen, Bürger, Stützpunkte, Geschütze, Schiffe
- `js/game.js`: Spielregeln, Steuerung, Oberfläche, Speicherstand
- `js/gfx.js`: Schatten, Himmelslicht, Leuchten, Farbstimmung, Grafikstufen, Laden eigener Modelle
- `assets/`: eigene 3D-Modelle (siehe `assets/LIESMICH.md`)
- `lib/`: Three.js r128 mit Water, Sky, GLTFLoader und Nachbearbeitung (MIT-Lizenz)
- `alt-feuer-ueber-dem-tal.html`: erster Arcade-Prototyp
