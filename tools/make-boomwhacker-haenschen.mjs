// Rendert die Demo „Hänschen klein“ im Boomwhacker-Notensatz (Notenköpfe
// in Röhren-Farben). Die Melodie stammt aus HAENSCHEN_KLEIN (veeh.js),
// dieselbe Quelle wie die Demo-MIDI in app.js.
// Aufruf: node tools/make-boomwhacker-haenschen.mjs (aus dem Repo-Root)
// Ausgabe: Quellen/Boomwhacker-Grafiken/haenschen-klein.svg
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { HAENSCHEN_KLEIN, NOTE_TO_STRING_25 } from '../web/js/veeh.js';
import { renderBoomwhackerNotensatz } from '../web/js/boomwhacker-notensatz.js';

const BASE_MIDI = 55; // Standard 25: Saite 1 = g

const noten = HAENSCHEN_KLEIN.map(([name, beats]) => (name === 'PAUSE'
  ? { pause: true, schlage: beats }
  : { midi: BASE_MIDI + NOTE_TO_STRING_25[name] - 1, schlage: beats }));

const svg = renderBoomwhackerNotensatz({
  titel: 'Hänschen klein',
  untertitel: 'Boomwhacker-Notensatz • C-Dur • 2/4 • diatonisches Set, '
    + 'schwarze Tasten als Chromatik-Fallback',
  noten,
  palette: 'diatonisch',
  takt: 2,
  zeitart: '2/4',
  systemBreite: 820,   // Umbruch in mehrere Notensysteme
});

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'Quellen', 'Boomwhacker-Grafiken');
mkdirSync(outDir, { recursive: true });
const out = join(outDir, 'haenschen-klein.svg');
writeFileSync(out, svg + '\n');
console.log('geschrieben: Quellen/Boomwhacker-Grafiken/haenschen-klein.svg ('
  + noten.filter((n) => !n.pause).length + ' Töne, '
  + noten.filter((n) => n.pause).length + ' Pausen)');