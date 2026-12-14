/*
 * Boomwhacker-Farbcodes: Tonhöhe → Farbe der zugehörigen Röhre.
 * Zwei Paletten (Quellen: Quellen/boomwhacker/, pixelweise gesampelt):
 *  - „chromatisch“: 13 Röhren c′–c″ vom Röhren-Foto (alle 12 Tonarten
 *    + oberes c″), satte Werte;
 *  - „diatonisch“:  8 Röhren c′–h′ (+c″) von der Tonleiter-Karte bzw.
 *    Quellen/boomwhacker/Boomwhacker.svg – dort ist g′ Teal und h′ Pink.
 * Die diatonische Palette kennt keine schwarzen Tasten; boomwhackerFarbe()
 * fällt für sie auf die chromatische Palette zurück (im Druck bekommen
 * Vorzeichen eine eigene Farbe, wie beim chromatischen Satz).
 *
 * Notennamen deutsch: h = international B, Striche: c′ = MIDI 60…71,
 * c″ = 72…83 (wie in den Vorlagen-Karten).
 */

// pc =Tonklasse ab c (0), deS/deB = deutsche Namen (Vorzeichen-Varianten),
// intl = internationale Bezeichnung wie in den Vorlagen, hex = Röhrenfarbe.
const E = (pc, deS, deB, intl, hex) => ({ pc, deS, deB, intl, hex });

export const PALETTE_CHROMATISCH = [
  E(0, 'c′', 'c′', 'C', '#E40043'),
  E(1, 'cis′', 'des′', 'C♯/D♭', '#E64415'),
  E(2, 'd′', 'd′', 'D', '#F08A00'),
  E(3, 'dis′', 'es′', 'D♯/E♭', '#FECE0A'),
  E(4, 'e′', 'e′', 'E', '#F7E80F'),
  E(5, 'f′', 'f′', 'F', '#D6D700'),
  E(6, 'fis′', 'ges′', 'F♯/G', '#88B912'),
  E(7, 'g′', 'g′', 'G', '#67B35B'),
  E(8, 'gis′', 'as′', 'G♯/A♭', '#4682BE'),
  E(9, 'a′', 'a′', 'A', '#49539B'),
  E(10, 'as′', 'b′', 'A♯/B', '#976BA8'),
  E(11, 'h′', 'h′', 'B', '#C05196'),
  E(12, 'c′′', 'c′′', 'C', '#E30141'),
];

export const PALETTE_DIATONISCH = [
  E(0, 'c′', 'c′', 'C', '#E31A47'),
  E(2, 'd′', 'd′', 'D', '#F89C1C'),
  E(4, 'e′', 'e′', 'E', '#FFF229'),
  E(5, 'f′', 'f′', 'F', '#D4E05A'),
  E(7, 'g′', 'g′', 'G', '#009C95'),
  E(9, 'a′', 'a′', 'A', '#5D4FA1'),
  E(11, 'h′', 'h′', 'H', '#CE3895'),
  E(12, 'c′′', 'c′′', 'C', '#E31A47'),
];

// Tonklasse → Buchstabe der Naturtöne (h = internationales B).
const LETTER_OF_PC = { 0: 'c', 2: 'd', 4: 'e', 5: 'f', 7: 'g', 9: 'a', 11: 'h' };

// Buchstabengrad der Notenzeile je Schreibung (für die Lage im Notenschlüssel:
// cis′ liegt auf c′-Linie, des′ auf d′-Space – das Vorzeichen verschiebt die
// Position nicht, die Schreibung schon).
const LETTER_SHARP = [0, 0, 1, 1, 2, 3, 3, 4, 4, 5, 5, 6];
const LETTER_FLAT = [0, 1, 1, 2, 2, 3, 4, 4, 5, 5, 6, 6];
const BLACK = new Set([1, 3, 6, 8, 10]);

const pcOf = (midi) => ((midi % 12) + 12) % 12;

// Oktavstriche deutsch: c′..b′ = MIDI 60..71 → ein′, c″.. → zwei′.
export function octavePrimes(midi) {
  return '′'.repeat(Math.max(0, Math.floor(midi / 12) - 4));
}

// Deutscher Name mit Oktavstrich; opts.vorzeichen 's'|'b' (Enharmonik-Wahl),
// opts.beide zeigt beide Schreibweisen („cis′/des′“).
export function boomwhackerNameDe(midi, { vorzeichen = 's', beide = false } = {}) {
  const pc = pcOf(midi);
  const primes = octavePrimes(midi);
  if (!BLACK.has(pc)) return LETTER_OF_PC[pc] + primes;
  const s = ['cis', 'dis', 'fis', 'gis', 'ais'][[1, 3, 6, 8, 10].indexOf(pc)] + primes;
  const f = ['des', 'es', 'ges', 'as', 'b'][[1, 3, 6, 8, 10].indexOf(pc)] + primes;
  if (beide) return `${s}/${f}`;
  return vorzeichen === 'b' ? f : s;
}

// Röhrenfarbe; diatonische Palette fällt für schwarze Tasten auf die
// chromatische zurück (siehe Kopfkommentar).
export function boomwhackerFarbe(midi, palette = 'diatonisch') {
  const pc = pcOf(midi);
  const list = palette === 'chromatisch' ? PALETTE_CHROMATISCH : PALETTE_DIATONISCH;
  const hit = list.find((e) => e.pc === pc);
  if (hit) return hit.hex;
  const fb = PALETTE_CHROMATISCH.find((e) => e.pc === pc);
  return fb ? fb.hex : null;
}

// Vorzeichen-Zeichen für die Notenzeile: '♯', '♭' oder null (natur).
export function boomwhackerVorzeichen(midi, accidental = 'sharp') {
  const pc = pcOf(midi);
  if (!BLACK.has(pc)) return null;
  return accidental === 'flat' ? '♭' : '♯';
}

// Buchstabengrad für die Zeilenlage (c-Linie = 0 je Oktave); schreibung
// 'sharp'|'flat' bestimmt die Linie (cis auf C-Position, des auf D-Position).
export function boomwhackerGrad(midi, schreibung = 'sharp') {
  const pc = pcOf(midi);
  const letter = schreibung === 'flat' ? LETTER_FLAT[pc] : LETTER_SHARP[pc];
  return (Math.floor(midi / 12) - 1) * 7 + letter;
}

// Umkehrung von midiPitchToVeeh (midi.js): Veeh-Name → MIDI-Nummer. Die
// Melodie-Events aller Konverter tragen Veeh-Namen („c'", „es", „h,"); der
// Boomwhacker-Renderer rechnet in MIDI-Nummern, deshalb diese Übersetzung.
// Oktav-Suffixe wie in midiPitchToVeeh: ',' = Oktave 2 (Solo 37), kein
// Suffix = Oktave 3, "'" = Oktave 4, "''" = Oktave 5.
const VEEH_PC = {
  c: 0, 'c#': 1, d: 2, eb: 3, e: 4, f: 5, 'f#': 6,
  g: 7, 'g#': 8, a: 9, b: 10, h: 11,
};

export function veehNameToMidi(name) {
  if (!name || name === 'PAUSE') return null;
  const s = String(name);
  let oct = 3;
  let base = s;
  if (s.endsWith(',')) { oct = 2; base = s.slice(0, -1); }
  else if (s.endsWith("''")) { oct = 5; base = s.slice(0, -2); }
  else if (s.endsWith("'")) { oct = 4; base = s.slice(0, -1); }
  const pc = VEEH_PC[base.toLowerCase()];
  return pc == null ? null : (oct + 1) * 12 + pc;
}

// Vorzeichen-Schreibweise aus den Veeh-Namen einer Melodie ableiten. Die
// Namen tragen das Vorzeichen der Quelle (Veeh-Harfe: 'es'/'b' = Bezeich-
// nungen, 'c#'/'f#'/'g#' = Kreuze). Überwiegen die Bezeichnungen, wird in
// Bezeichnungen gesetzt – sonst kollabieren enge Intervalle im Notensatz:
// mit Kreuz-Schreibweise landen Es und D beide auf Grad D (Dis = Es);
// zweistimmige Thirden würden wie benachbarte Sekunden notiert.
// Rückgabe: 'flat' | 'sharp' | 'none' (accidental des Renderers).
export function boomwhackerSchreibung(events) {
  let flat = 0, sharp = 0;
  for (const m of events || []) {
    if (!m || !m.note || m.note === 'PAUSE') continue;
    const base = String(m.note).replace(/[',]+$/, '').toLowerCase();
    if (base === 'es' || base === 'eb' || base === 'b') flat++;
    else if (base === 'c#' || base === 'f#' || base === 'g#') sharp++;
  }
  if (flat > sharp) return 'flat';
  if (sharp > flat) return 'sharp';
  return 'none';
}