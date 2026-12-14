/*
 * SMuFL-Glyphentabelle (Bravura) für den Boomwhacker-Notensatz.
 *
 * Daten: Codepoints aus der SMuFL-Glyphnamen-Referenz (smufl.org),
 * Bounding-Boxen aus web/fonts/Bravura.json (gleiche Werte wie die
 * fontTools-Messung der CFF-Konturen). Einheiten: Staff-Spaces (sp);
 * 1 sp = 0.25 em, also font-size in px = 4 · sp.
 *
 * Die Boxen beschreiben die Tinte der Glyphe relativ zu ihrem
 * Registerpunkt (0,0): SMuFL-Originale = Baseline der Text-Zeichnung
 * (x=0 links, y=0 Basislinie). Positionierungsregeln (aus der SMuFL-
 * Spezifikation + gemessen an MuseScore-Referenzen):
 *  - Notenköpfe: zentriert auf y=0 (Tonhöhe); Schaftansätze über die
 *    SMuFL-Anker stemUpSE [1.18, 0.168] / stemDownNW [0, -0.168].
 *  - Schlüssel gClef: Originale auf der g′-Linie (zweite Linie).
 *  - Vorzeichen: Originale auf der Tonhöhe des Notennamens (die Glyphen
 *    sind dafür entworfen, z. B. Bezeichnung wächst über den Originale).
 *  - Pausen: ganze Pause hängt an der vierten Linie (y=0 dort), alle
 *    anderen sitzen/auf der Mittellinie (y=0 dort).
 *  - Fahnen: Originale am Schaftende; Combined-Glyphen tragen alle
 *    Fahnen eines Werts in EINER Glyphe (16tel = 2, 32tel = 3 Fahnen).
 *
 * Lizenz: Bravura ist Open Font License (SIL OFL 1.1), siehe
 * web/fonts/OFL.txt.
 */

// Glyphe: [Codepoint, bBox in sp: [x0, y0, x1, y1]]
export const GLYPHS = {
  gClef: [0xE050, [0.0, -2.632, 2.684, 4.392]],
  noteheadWhole: [0xE0A2, [0.0, -0.5, 1.688, 0.5]],
  noteheadHalf: [0xE0A3, [0.0, -0.5, 1.18, 0.5]],
  noteheadBlack: [0xE0A4, [0.0, -0.5, 1.18, 0.5]],
  accidentalFlat: [0xE260, [0.0, -0.7, 0.904, 1.756]],
  accidentalNatural: [0xE261, [0.0, -1.34, 0.672, 1.364]],
  accidentalSharp: [0xE262, [0.0, -1.392, 0.996, 1.4]],
  restWhole: [0xE4E3, [0.0, -0.54, 1.128, 0.036]],
  restHalf: [0xE4E4, [0.0, -0.008, 1.128, 0.568]],
  restQuarter: [0xE4E5, [0.004, -1.5, 1.08, 1.492]],
  rest8th: [0xE4E6, [0.0, -1.004, 0.988, 0.696]],
  rest16th: [0xE4E7, [0.0, -2.0, 1.28, 0.716]],
  rest32nd: [0xE4E8, [0.0, -2.0, 1.452, 1.704]],
  flag8thUp: [0xE240, [0.0, -3.24, 1.056, 0.036]],
  flag8thDown: [0xE241, [0.0, -0.056, 1.224, 3.232]],
  flag16thUp: [0xE242, [0.0, -3.252, 1.116, 0.008]],
  flag16thDown: [0xE243, [0.0, -0.036, 1.164, 3.248026]],
  flag32ndUp: [0xE244, [0.0, -3.248, 1.044, 0.596]],
  flag32ndDown: [0xE245, [0.0, -0.688, 1.092, 3.248]],
};

// Glyphen-Zeichen als numerische Referenz (&#x…;) – UTF-8-unabhängig.
export const glyphChar = (name) => `&#x${GLYPHS[name][0].toString(16).toUpperCase()};`;

// Breite einer Glyphe in sp (Tinte x1 − x0).
export const glyphWidthSp = (name) => {
  const [, bb] = GLYPHS[name];
  return bb[2] - bb[0];
};

// Horizontaler Tinten-Mittelpunkt in sp – für Zentrierung auf einem x.
export const glyphCenterSp = (name) => {
  const [, bb] = GLYPHS[name];
  return (bb[0] + bb[2]) / 2;
};

// SVG-Text-Element mit einer Glyphe: (x, y) = Registerpunkt in px,
// sp = Linienabstand in px (Font-Size = 4 · sp).
export function glyphText(name, x, y, sp, fill) {
  const r = (v) => Math.round(v * 100) / 100;
  return `<text x="${r(x)}" y="${r(y)}" font-family="Bravura" `
    + `font-size="${r(4 * sp)}" fill="${fill}">${glyphChar(name)}</text>`;
}

