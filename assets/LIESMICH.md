# Eigene 3D-Modelle

Lege hier `.glb`-Dateien ab. Das Spiel lädt sie automatisch und ersetzt damit die Bauklotz-Figuren.

| Datei | Ersetzt | Hinweise |
|---|---|---|
| `dragon.glb` (Quelle) → `dragon.json` (glTF mit eingebetteten Daten, wird geladen) | den Drachen | mit Skelett und Animationen (Fliegen, Gleiten, Stehen, Feuer). Unter ca. 80.000 Dreiecke, Texturen 2K. |

Größe, Drehung, Maul- und Augenposition sowie die Animationsnamen stehen in `js/gfx.js` unter `MODELS`.
Nur Modelle verwenden, an denen du die Rechte hast (selbst gemacht, gekauft oder freie Lizenz wie CC0).

## Wachstum
`dragon.json` ist der Baby-Drache (Stufe 1–3), `dragon_adult.json` der erwachsene Drache ab Stufe 4
(`ADULT_LEVEL` in `js/gfx.js`). Knochen-Namen, Achsen und Kamera stehen je Modell in `MODELS`.
Die `.glb` sind die Originaldateien; geladen wird die `.json`-Fassung (glTF mit eingebetteten Daten).

## Sattel-Ansicht
`ride_baby.json` / `ride_adult.json`: Nahmodelle (Hals, Sattel, Flügelansätze) für die Reiter-Perspektive,
eingestellt in `RIDES` (`js/gfx.js`). Die Originale waren meshopt-komprimiert; die `.json` sind entpackt,
weil der Three.js-Loader ohne Zusatz-Decoder keine meshopt-Daten liest.

## Spielfigur
`rider.json` (Heldin, aus `rider.glb`) und `rider_m.json` (Held, aus `rider_m.glb`): Spielfigur zu Fuß, bei „Neues Spiel“ wählbar, mit den Animationen walk, look_around, cheer, angry_03.
Einstellungen in `HEROES` und `RIDER` (`js/gfx.js`).

## Laden
Das Spiel lädt zuerst die `.glb` (Original, klein; meshopt-komprimierte Dateien entpackt `lib/meshopt_decoder.js`).
Gibt es keine `.glb` (z. B. im Claude-Artifact), nimmt es die `.json`-Fassung. Das Menü wartet, bis Drache,
Sattel-Ansicht und Spielfigur geladen sind; es gibt keine Bauklotz-Platzhalter mehr.
