/* Kopiert das Spiel nach app/www. Die .json-Modelle bleiben draußen: Die App lädt die .glb-Dateien direkt. */
import { cpSync, rmSync, mkdirSync, readdirSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const hier = dirname(fileURLToPath(import.meta.url)), quelle = join(hier, '..'), ziel = join(hier, 'www');
rmSync(ziel, { recursive: true, force: true });
mkdirSync(ziel);
for (const n of ['index.html', 'manifest.webmanifest', 'css', 'js', 'lib', 'assets'])
  cpSync(join(quelle, n), join(ziel, n), { recursive: true, filter: f => !/assets[\\/][^\\/]+\.json$|LIESMICH\.md$/.test(f) });
const groesse = d => readdirSync(d, { withFileTypes: true }).reduce((s, e) => s + (e.isDirectory() ? groesse(join(d, e.name)) : statSync(join(d, e.name)).size), 0);
console.log(`www fertig: ${(groesse(ziel) / 1e6).toFixed(1)} MB`);
