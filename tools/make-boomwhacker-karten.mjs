// Erzeugt die vier Boomwhacker-Referenzkarten als SVGs (Notensätze mit
// Röhren-Farben, deutsche Notennamen).
// Aufruf: node tools/make-boomwhacker-karten.mjs (aus dem Repo-Root)
// Ausgabe: Quellen/Boomwhacker-Grafiken/{chromatisch,tonleiter,kreuz-vorzeichen,
//          b-vorzeichen}.svg
//Paletten: chromatisch = Röhren-Foto; diatonisch = Tonleiter-Karte/
//Boomwhacker.svg (g′ teal, h′ pink).
import { mkdirSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { renderBoomwhackerNotensatz } from '../web/js/boomwhacker-notensatz.js';

const outDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'Quellen', 'Boomwhacker-Grafiken');
mkdirSync(outDir, { recursive: true });

const viertel = (midis) => midis.map((midi) => ({ midi, schlage: 1 }));
const C = 60; // c′

const karten = [
  ['chromatisch.svg', {
    titel: 'Boomwhacker chromatisch (c′ – c″)',
    untertitel: '13 Röhren – Farben wie das chromatische Röhren-Set (Röhren-Foto)',
    noten: viertel(Array.from({ length: 13 }, (_, i) => C + i)),
    palette: 'chromatisch',
    accidental: 'none',
    labelBeide: true,
    takt: 0,
  }],
  ['tonleiter.svg', {
    titel: 'Boomwhacker Tonleiter (c′ – c″)',
    untertitel: '8 Röhren – Farben wie diatonisches Set (Tonleiter-Karte / Boomwhacker.svg)',
    noten: viertel([60, 62, 64, 65, 67, 69, 71, 72]),
    palette: 'diatonisch',
    takt: 0,
  }],
  ['kreuz-vorzeichen.svg', {
    titel: 'Boomwhacker – Kreuz-Vorzeichen',
    untertitel: 'die fünf erhöhten Töne des chromatischen Sets',
    noten: viertel([61, 63, 66, 68, 70]),
    palette: 'chromatisch',
    accidental: 'sharp',
    takt: 0,
  }],
  ['b-vorzeichen.svg', {
    titel: 'Boomwhacker – Be-Vorzeichen',
    untertitel: 'die fünf senkten Töne des chromatischen Sets',
    noten: viertel([61, 63, 66, 68, 70]),
    palette: 'chromatisch',
    accidental: 'flat',
    takt: 0,
  }],
];

for (const [datei, opts] of karten) {
  writeFileSync(join(outDir, datei), renderBoomwhackerNotensatz(opts) + '\n');
  console.log('geschrieben: Quellen/Boomwhacker-Grafiken/' + datei);
}