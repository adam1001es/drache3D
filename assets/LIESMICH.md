# Eigene 3D-Modelle

Lege hier `.glb`-Dateien ab. Das Spiel lädt sie automatisch und ersetzt damit die Bauklotz-Figuren.

| Datei | Ersetzt | Hinweise |
|---|---|---|
| `dragon.glb` (Quelle) → `dragon.json` (glTF mit eingebetteten Daten, wird geladen) | den Drachen | mit Skelett und Animationen (Fliegen, Gleiten, Stehen, Feuer). Unter ca. 80.000 Dreiecke, Texturen 2K. |

Größe, Drehung, Maul- und Augenposition sowie die Animationsnamen stehen in `js/gfx.js` unter `MODELS`.
Nur Modelle verwenden, an denen du die Rechte hast (selbst gemacht, gekauft oder freie Lizenz wie CC0).
