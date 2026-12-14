// Rendert ein Wertecha-Blatt: die komplette chromatische Tonleiter
// (c′ bis c″, inkl. aller schwarzen Tasten) in allen Notenwerten
// (1/16 bis ganze Noten, je auch punktiert) plus alle Pausenzeichen –
// Notenköpfe in Röhren-Farben (chromatische Palette).
// Aufruf: node tools/make-boomwhacker-wertecha.mjs (aus dem Repo-Root)
// Ausgabe: Quellen/Boomwhacker-Grafiken/wertecha-chromatisch.svg
//          + Kopie als SVG und PNG auf dem Desktop
import { mkdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { renderBoomwhackerNotensatz } from '../web/js/boomwhacker-notensatz.js';

// Chromatische Tonleiter c′ bis c″ (MIDI 60–72)
const TOENE = [60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72];

// Notenwerte: Schläge, Systemüberschrift, optionaler Breiteoverrides.
// Breite der weiteren Werte bleibt beim Renderer-Standard (20 + 28 × Schläge
// + 10 für den Punkt); Halbe/Ganze bekommen eine straffere Breite, damit
// 13 Töne noch in ein System passen.
const WERTE = [
  { schlage: 0.25, label: 'Sechzehntelnoten (1/16)' },
  { schlage: 0.375, label: 'Punktierte Sechzehntelnoten' },
  { schlage: 0.5, label: 'Achtelnoten (1/8)' },
  { schlage: 0.75, label: 'Punktierte Achtelnoten' },
  { schlage: 1, label: 'Viertelnoten (1/4)' },
  { schlage: 1.5, label: 'Punktierte Viertelnoten' },
  { schlage: 2, label: 'Halbe Noten (1/2)', adv: 70 },
  { schlage: 3, label: 'Punktierte Halbe Noten', adv: 80 },
  { schlage: 4, label: 'Ganze Noten (1/1)', adv: 72 },
  { schlage: 6, label: 'Punktierte Ganze Noten', adv: 80 },
];

const noten = [];
const systeme = [];
const systemLabel = [];

for (const w of WERTE) {
  const start = noten.length;
  for (const midi of TOENE) {
    noten.push({ midi, schlage: w.schlage, ...(w.adv != null ? { adv: w.adv } : {}) });
  }
  systeme.push(TOENE.map((_, k) => start + k));
  systemLabel.push(w.label);
}

// Bindungen (Ties): zwei gleich hohe Noten, die über einen Bogen verbunden
// werden – klingen wie ein punktierter Wert. Zwei Zeilen:
// 1/8 + 1/16 (= punktierte 1/8) und 1/16 + 1/16 (= 1/8), über die ganze
// chromatische Tonleiter.
const BINDUNGEN = [
  { label: 'Verbunden: 1/8 + 1/16 (klingt wie punktierte 1/8)', erste: 0.5, zweite: 0.25 },
  { label: 'Verbunden: 1/16 + 1/16 (klingt wie 1/8)', erste: 0.25, zweite: 0.25 },
];
for (const b of BINDUNGEN) {
  const start = noten.length;
  const idxs = [];
  for (const midi of TOENE) {
    noten.push({ midi, schlage: b.erste, adv: 40 });
    noten.push({ midi, schlage: b.zweite, tie: true, adv: 36 });
    idxs.push(noten.length - 2, noten.length - 1);
  }
  systeme.push(idxs);
  systemLabel.push(b.label);
}

// Pausen: alle Werte (einfach und punktiert), abwechselnd der Länge nach
const PAUSEN = [
  { schlage: 0.25, name: '1/16' },
  { schlage: 0.375, name: '1/16 ·' },
  { schlage: 0.5, name: '1/8' },
  { schlage: 0.75, name: '1/8 ·' },
  { schlage: 1, name: '1/4' },
  { schlage: 1.5, name: '1/4 ·' },
  { schlage: 2, name: '1/2' },
  { schlage: 3, name: '1/2 ·' },
  { schlage: 4, name: '1/1' },
  { schlage: 6, name: '1/1 ·' },
];
const startP = noten.length;
for (const p of PAUSEN) {
  noten.push({ pause: true, schlage: p.schlage, name: p.name, adv: 70 });
}
systeme.push(PAUSEN.map((_, k) => startP + k));
systemLabel.push('Pausen (Pausenzeichen)');

const svg = renderBoomwhackerNotensatz({
  titel: 'Chromatische Tonleiter – alle Notenwerte',
  untertitel: 'c′ bis c″ in Röhrenfarben (chromatische Palette), '
    + 'einfache und punktierte Werte, verbunden (Balken und Bindungen), '
    + 'inklusive aller Pausen',
  noten,
  palette: 'chromatisch',
  accidental: 'sharp',
  takt: 0,             // Wertecha-Blatt: keine Taktstriche
  notennamen: true,    // Notennamen (c′, Cis, …) unter jedem Kopf
  systeme,
  systemLabel,
  balken: true,        // Achtel zu 2ern, Sechzehntel zu 4ern balken
});

// Ausgabe nach Quellen/Boomwhacker-Grafiken (lokal, nicht im Repo) …
const repoOut = join(dirname(fileURLToPath(import.meta.url)), '..', 'Quellen',
  'Boomwhacker-Grafiken', 'wertecha-chromatisch.svg');
mkdirSync(dirname(repoOut), { recursive: true });
writeFileSync(repoOut, svg + '\n');

// … und als SVG + PNG auf den Desktop
const desktop = join(homedir(), 'Desktop');
const svgDesktop = join(desktop, 'chromatische-tonleiter-notenwerte.svg');
const pngDesktop = join(desktop, 'chromatische-tonleiter-notenwerte.png');
writeFileSync(svgDesktop, svg + '\n');
// Inkscape CLI: unter macOS meist nicht im PATH, sondern im App-Bundle
const INKSCAPE = process.env.INKSCAPE
  || '/Applications/Inkscape.app/Contents/MacOS/inkscape';
execFileSync(INKSCAPE, [
  svgDesktop, '--export-type=png', '--export-width=1888', '-o', pngDesktop,
], { stdio: 'inherit' });

console.log('geschrieben: Quellen/Boomwhacker-Grafiken/wertecha-chromatisch.svg ('
  + noten.length + ' Items, ' + systeme.length + ' Systeme)');
console.log('Desktop: ' + svgDesktop);
console.log('Desktop: ' + pngDesktop);
