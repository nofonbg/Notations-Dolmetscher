/*
 * Boomwhacker-Notensatz: 5-liniger Notenschlüssel mit Notenköpfen in
 * Röhren-Farben (siehe boomwhacker.js). Reine SVG-String-Funktion – kein
 * DOM, in Node testbar wie veeh.js.
 *
 * Notenzeichen als Bravura-Glyphen (SMuFL, siehe smufl.js): Notenköpfe,
 * Schlüssel, Vorzeichen, Pausen und Fahnen sind Text-Glyphen aus der
 * Schrift „Bravura" (Positionen aus der SMuFL-Spezifikation); Schäfte,
 * Balken, Taktstriche, Hilfslinien, Bindungen und Punktchen bleiben
 * Linien/Pfade/Kreise (wie es die SMuFL-Spezifikation vorsieht).
 *
 * noten: [{ midi, schlage } | { pause: true, schlage }]
 *   schlage in Vierteln (0.5 = Achtel, 1 = Viertel).
 * Layout wie in den Vorlagen-Karten: Taktstriche, farbige Köpfe + Schäfte,
 * deutsche Notennamen unter dem Notensystem. Mit systemBreite > 0 wird die
 * Melodie auf mehrere Systeme umgebrochen (lange Melodien wie „Hänschen
 * klein“); Taktzahlen laufen über die Systeme hinweg weiter.
 * Mit balken: true werden aufeinanderfolgende Achtel (zu 2ern) und
 * Sechzehntel (zu 4ern) zu Balkengruppen verbunden (ohne Fahnen); ein Item
 * mit tie: true wird mit der vorherigen Note durch einen Bindungsbogen
 * verbunden (Werte addieren sich, z. B. 1/8 + 1/16 = punktierte 1/8).
 * Mit stimmen: [{ label, noten }] werden mehrere Stimmen je als eigener
 * beschrifteter System-Block gerendert (z. B. Merge aus zwei Stimmen –
 * das Notensystem ist je Stimme eindimmig).
 * Zweistimmig in EINEM System: ein Item kann ein `zweite`-Objekt tragen
 * ({ midi, schlage }) – der Ton der zweiten Stimme am gleichen Onset wird
 * am gleichen x gezeichnet, Stimme 1 mit aufwärtsigem Schaft, Stimme 2 mit
 * abwärtsigem. Gleicher Ton in beiden Stimmen (Unisono): ein Kopf mit
 * beiden Hälsen (aufwärts + abwärts). Ein Item mit `stimme2: true` ist
 * selbst ein Ton der zweiten Stimme ohne Partner – Schaft abwärts. Solche
 * Items werden nie gebalkt.
 * Mit dunkel: true wird die Seite dunkel gerendert (Beamer/digitale Tafel):
 * weiß → schwarz, alle schwarzen System-Elemente (Linien, Schlüssel,
 * Taktzahlen, Vorzeichen, Balken, Pausen, Taktstriche) → weiß; die
 * Röhren-Farben der Noten bleiben unverändert.
 * Mit schwarzweiss: true wird der Normal-Notensatz in Schwarzweiß gesetzt
 * (Köpfe/Schäfte/Fahnen in System-Farbe statt Röhren-Farben) – im dunklen
 * Modus entsprechend weiß auf schwarz.
 */

import {
  boomwhackerFarbe, boomwhackerNameDe, boomwhackerVorzeichen, boomwhackerGrad,
} from './boomwhacker.js';
import { glyphText, glyphWidthSp, glyphCenterSp } from './smufl.js';

const SP = 16;            // Linienabstand
const Y0 = 170;           // y der tiefsten Linie (e′, Grad 30) im 1. System
const PITCH = 150;        // Abstand der Systeme
const STEM = 52;          // Schaftlänge (~3 Linienabstände wie im Notstich)
const ZEITART_SIZE = 36;  // Taktart-Zahlen (~2 Linienabstände)
// Bravura-Glyphen (smufl.js): Kopfbreite in sp, Schaftansatz am Kopf (die
// SMuFL-Anker stemUpSE/stemDownNW liegen auf Kopfmitte ± 0.168 sp und an
// der Kopfseite ± 0.59 sp).
const HEAD_W = 1.18;       // Kopfbreite noteheadBlack/Half in sp
const HEAD_W_GANZ = 1.688; // Kopfbreite noteheadWhole in sp
const HEAD_EDGE = HEAD_W / 2;   // halbe Kopfbreite in sp
const STEM_DY = 0.168;     // Schaftansatz-Versatz von der Kopfmitte in sp

// Tonart-Vorzeichen hinter dem Schlüssel: natürliche Tonhöhen der Sieben
// Buchstaben (c..b) und die Vorzeichen-Reihen der Tonarten (Bezeichnungen
// fallen b e a d g c f, Kreuze f c g d a e b – als Buchstaben-Indizes
// 0 = c .. 6 = b).
const NAT_PC = [0, 2, 4, 5, 7, 9, 11];
const FLAT_REIHE = [6, 2, 5, 1, 4, 0, 3];
const SHARP_REIHE = [3, 0, 4, 1, 5, 2, 6];
// Zeilenlage je Buchstabe im Violinschlüssel (Grad, e′ = 30): jedes Vorzeichen
// sitzt auf seiner Buchstaben-Linie/-Zone; die Reihen zickzacken dadurch
// automatisch (Bezeichnungen ab der mittleren Linie abwärts, Kreuze aufwärts).
const VZ_DEG = [35, 36, 37, 31, 32, 33, 34]; // c d e f g a b

// Buchstabe (0 = c .. 6 = b) eines Tons in der gewählten Schreibweise.
function gradBuchstabe(midi, schreibung) {
  return ((boomwhackerGrad(midi, schreibung) % 7) + 7) % 7;
}
// Abweichung eines Tons von seiner natürlichen Höhe (−6..+6; negativ =
// Bezeichnung, positiv = Kreuz) – in der gewählten Schreibweise gelesen.
function abweichung(midi, schreibung) {
  const b = gradBuchstabe(midi, schreibung);
  const d = ((((midi % 12) - NAT_PC[b]) % 12) + 12) % 12;
  return d > 6 ? d - 12 : d;
}
// Tonart-Vorzeichen aus dem Material aller Noten ableiten: übernahm die
// vertauschten Buchstaben eine ganzzahlige Reihen-Präfix der Bezeichnungs-
// oder Kreuz-Reihe, sind sie die Tonart; sonst bleibt das Material ohne
// Tonart (alle Vorzeichen an den Noten). Rückgabe: [{ letter, alt }] in
// Reihen-Folge (leer = keine Tonart).
function tonartVorzeichen(midis, schreibung) {
  const flach = new Set(), kurz = new Set();
  for (const midi of midis) {
    const d = abweichung(midi, schreibung);
    if (d === 0) continue;
    const b = gradBuchstabe(midi, schreibung);
    if (d < 0) flach.add(b); else kurz.add(b);
  }
  const pruefe = (reihe, set) => {
    if (!set.size) return null;
    for (let k = 1; k <= reihe.length; k++) {
      const prefix = reihe.slice(0, k);
      // gleiche Größe + Teilmenge der Menge = Mengengleichheit
      if (prefix.length === set.size && prefix.every((l) => set.has(l))) return prefix;
    }
    return null;
  };
  const f = pruefe(FLAT_REIHE, flach);
  const s = pruefe(SHARP_REIHE, kurz);
  if (f && (!s || f.length >= s.length)) {
    return f.map((letter) => ({ letter, alt: 'flat' }));
  }
  if (s) return s.map((letter) => ({ letter, alt: 'sharp' }));
  return [];
}
// Vorzeichen für einen einzelnen Ton unter der Tonart: null (kein Zeichen –
// der Ton gehört zur Tonart), '♭'/'♯' (Abweichung) oder '♮' (Tonart-Vorzeichen
// aufgehoben).
function notenvorzeichen(midi, schreibung, schluessel) {
  const b = gradBuchstabe(midi, schreibung);
  const d = abweichung(midi, schreibung);
  const sig = schluessel.find((v) => v.letter === b);
  if (d === 0) return sig ? '♮' : null;
  const alt = d < 0 ? 'flat' : 'sharp';
  if (sig && sig.alt === alt) return null;
  return alt === 'flat' ? '♭' : '♯';
}

const yOf = (deg, dy) => Y0 - (deg - 30) * (SP / 2) + dy;
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

// Punktierte Werte (1,5-fach): Punkt hinter Kopf bzw. Pause.
const isDotted = (s) => s === 0.375 || s === 0.75 || s === 1.5 || s === 3 || s === 6;
// Horizontaler Vorrücken eines Items; punktierte Werte bekommen Platz für
// den Punkt, einzelne Items können adv überschreiben (Wertecha-Blatt).
// Zweistimmige Items (zweite) brauchen den Platz des breiteren Partners.
const advBasis = (n) => (n.pause ? 30 : 20 + 28 * n.schlage + (isDotted(n.schlage) ? 10 : 0));
const advOf = (n) => (n.adv != null ? n.adv
  : Math.max(advBasis(n), n.zweite ? advBasis(n.zweite) : 0));

// Pausenzeichen nach Wert als Bravura-Glyphe (schwarz – Pausen haben keine
// Röhrenfarbe; fg ist die System-Strichfarbe, im dunklen Modus weiß):
// Positionierung wie in der SMuFL-Spezifikation (und gemessen an
// MuseScore-Referenzen): die ganze Pause hängt an der vierten Linie
// (Registerpunkt y=0 dort), alle anderen Pausen sitzen auf der Mittellinie
// (Registerpunkt y=0 dort). Der Punkt punktierter Werte wird im Aufrufer
// daneben gesetzt.
function restPath(cx, dy, schlage, fg) {
  const name = schlage >= 3.999 ? 'restWhole'
    : schlage >= 1.999 ? 'restHalf'
      : schlage >= 0.999 ? 'restQuarter'
        : schlage >= 0.499 ? 'rest8th'
          : schlage >= 0.249 ? 'rest16th' : 'rest32nd';
  const y = schlage >= 3.999 ? yOf(36, dy) : yOf(34, dy);
  return glyphText(name, cx - glyphCenterSp(name) * SP, y, SP, fg);
}

// Senkrechter Taktstrich über die volle Notenzeile.
const barLine = (x, dy, fg) => `<line x1="${x}" y1="${yOf(38, dy)}" x2="${x}"
  y2="${yOf(30, dy)}" stroke="${fg}" stroke-width="2"/>`;

// Fahnen-Glyphe am Schaftende: der Registerpunkt (y=0) sitzt am Schaftende
// (SMuFL), die Glyphe wölbt sich rechts vom Schaft – bei aufwärtsigem Schaft
// hängt sie nach unten, bei abwärtsigem zeigt sie nach oben. Die Bravura-
// Fahnen sind Combined-Glyphen: alle Fahnen eines Wertes stecken in EINER
// Glyphe (16tel = 2 Fahnen, 32tel = 3), stapeln braucht es nicht. Viertel
// und länger (grund >= 1) haben keine Fahne.
function flagGlyph(sx, sy, up, farbe, grund) {
  if (grund >= 0.999) return '';
  const name = grund < 0.1875 ? (up ? 'flag32ndUp' : 'flag32ndDown')
    : grund < 0.375 ? (up ? 'flag16thUp' : 'flag16thDown')
      : (up ? 'flag8thUp' : 'flag8thDown');
  return glyphText(name, sx, sy, SP, farbe);
}

// Vorzeichen-Glyphen: ♭/♮/♯ als Bravura-Glyphen mit dem Registerpunkt auf
// der Tonhöhe (SMuFL-Positionierung; die Glyphen sind dafür entworfen, dass
// die Tinte korrekt auf Linie/Zone sitzt – gemessen an MuseScore-Referenzen).
const VZ_GLYPH = { '♭': 'accidentalFlat', '♯': 'accidentalSharp', '♮': 'accidentalNatural' };
const vzGlyph = (vz, x, y, fg) => glyphText(VZ_GLYPH[vz], x, y, SP, fg);

// Balkengruppen für die Option `balken`: aufeinanderfolgende gleiche Werte
// ohne Taktstrich dazwischen – Achtel zu zweiteln, Sechzehntel zu vierteln;
// der Rest bleibt unifahnt. Punktierte Werte und gebundene Noten (tie)
// werden nie gebalkt – ein Bindungsbogen darf keinen Balken kreuzen.
function beamGroupsOf(sys) {
  // Zweistimmige Items (zweite/stimme2) bleiben unifahnt: ein Balken
  // hätte zwei Schaftrichtungen pro x-Position – die Fahnen übernehmen.
  const groesse = (n) => (!n.pause && !n.tie && !n.zweite && !n.stimme2
    && !isDotted(n.schlage)
    ? (n.schlage === 0.25 ? 4 : n.schlage === 0.5 ? 2 : 0) : 0);
  const groups = [];
  let i = 0;
  while (i < sys.length) {
    const g = groesse(sys[i].n);
    if (!g) { i++; continue; }
    let j = i;
    while (j < sys.length && sys[j].markX == null && groesse(sys[j].n) === g) j++;
    // Volle Gruppen herausschneiden (4er/2er); der Rest bleibt unifahnt.
    for (let s = i; s + g <= j; s += g) {
      const members = [];
      for (let k = 0; k < g; k++) members.push(s + k);
      groups.push(members);
    }
    // i MUSS vorrücken: steht auf sys[i] ein Taktstrich dahinter (markX !=
    // null), endet die innere Bedingung sofort und j bliebe auf i – dann
    // lief die Schleife ins Leere (Unendlichkeit). Die Note bleibt unifahnt
    // (ein Balken darf keinen Taktstrich kreuzen), die Suche geht weiter.
    i = j > i ? j : i + 1;
  }
  return groups;
}

// Eine Stimme in Systeme aufteilen (Breite abschätzend: Vorrücken +
// Taktzusatz). Taktstriche werden je Stimme neu gezählt (beatAcc startet
// bei 0 – ein zweiter Stimmen-Block beginnt wieder bei Takt 1).
// Der Zeilenumbruch sitzt auf einer Taktgrenze: überläuft die Breite, wird
// nicht an der überlaufenden Note geschnitten, sondern am letzten Taktende
// der aktuellen Gruppe – alles dahinter wandert ins nächste System. So
// endet jede Zeile mit einem Taktstrich (kein offenes Ende). Findet sich in
// der Gruppe kein Taktende (sehr langer Takt, takt = 0), wird wie bisher
// vor der Note geschnitten.
function packIntoSysteme(noten, { takt, systemBreite }) {
  const groups = [[]];
  const barAfter = noten.map(() => false);
  const werte = new Array(noten.length);
  let beatAcc = 0;
  noten.forEach((n, i) => {
    let extra = 0;
    if (takt > 0) {
      beatAcc += n.schlage;
      if (beatAcc >= takt - 1e-9) { extra = 14; beatAcc -= takt; barAfter[i] = true; }
    }
    werte[i] = advOf(n) + extra;
  });
  let sysW = 0;
  noten.forEach((n, i) => {
    const cur = groups[groups.length - 1];
    if (systemBreite > 0 && cur.length && sysW + werte[i] > systemBreite) {
      let cut = -1;
      for (let k = cur.length - 1; k >= 0; k--) {
        if (barAfter[cur[k]]) { cut = k; break; }
      }
      if (cut >= 0 && cut < cur.length - 1) {
        // Am Taktende schneiden: der Rest der Gruppe startet das nächste
        // System (die Zeile endet auf einem Taktstrich).
        const rest = cur.splice(cut + 1);
        groups.push(rest);
        sysW = rest.reduce((s, idx) => s + werte[idx], 0);
      } else {
        groups.push([]);
        sysW = 0;
      }
    }
    groups[groups.length - 1].push(i);
    sysW += werte[i];
  });
  return { groups, barAfter };
}

// Ein Notensystem (Zeile Noten) als SVG-Fragment; lieferte Elemente mit
// absoluten x-Werten zurück. dy = vertikaler Versatz des Systems.
function renderSystem(sys, { dy, schreibung, palette, accidental, labelBeide, notennamen, farben, balken, fg, bg, txt, schluessel }) {
  const out = [];
  // Balken (nur mit Option balken): gemeinsame Schaftendinge, Schaft bis
  // zum Balken, keine Fahnen; der Balken selbst wird später gezeichnet.
  const beamInfo = new Map();   // System-Index -> { y, x0, x1, up }
  if (balken) {
    for (const members of beamGroupsOf(sys)) {
      let minDeg = Infinity;
      for (const k of members) minDeg = Math.min(minDeg, boomwhackerGrad(sys[k].n.midi, schreibung));
      const up = minDeg <= 34;
      const stemEnd = (k) => {
        const deg = boomwhackerGrad(sys[k].n.midi, schreibung);
        return up ? yOf(deg, dy) - STEM : yOf(deg, dy) + STEM;
      };
      const ys = members.map(stemEnd);
      const y = up ? Math.min(...ys) : Math.max(...ys);
      // Ein gemeinsames Objekt pro Gruppe: die Balken-Zeichnung gruppiert
      // danach ueber die Objekt-Identitaet der Eintraege.
      const info = { y, up };
      for (const k of members) beamInfo.set(k, info);
    }
  }
  let prev = null;   // vorherige Note (cx, y) für Bindungen (n.tie)
  for (const [si, it] of sys.entries()) {
    const { n, cx, markX } = it;
    if (n.pause) {
      out.push(restPath(cx, dy, n.schlage, fg));
      if (isDotted(n.schlage)) {
        // Punkt rechts vom Pausenzeichen, auf dessen Höhe
        const yR = n.schlage >= 3.999 ? yOf(36, dy) + 5
          : n.schlage >= 1.999 ? yOf(34, dy) - 5
            : Y0 - 32 + dy;
        out.push(`<circle cx="${cx + 14}" cy="${yR}" r="3" fill="${fg}"/>`);
      }
      // Eine Pause kann einen Takt abschließen – der Taktstrich hinter ihr
      // muss gezeichnet werden (wie hinter einer Note).
      if (markX != null) out.push(barLine(markX, dy, fg));
      // Beschriftung (z. B. im Wertecha-Blatt): Wert unter dem Notensystem.
      if (n.name) {
        out.push(`<text x="${cx}" y="${Y0 + 42 + dy}" font-size="15" fill="${txt}"
          text-anchor="middle">${esc(n.name)}</text>`);
      }
      prev = null;   // eine Pause unterbricht jede Bindung
      continue;
    }
    const deg = boomwhackerGrad(n.midi, schreibung);
    const y = yOf(deg, dy);
    const farbe = farben[n.midi % 12] || fg;
    const beam = beamInfo.get(si) || null;
    // Zweistimmig in einem System: Stimme 1 zeigt aufwärts, Stimme 2
    // (zweite/stimme2) abwärts – sonst greift die Regel „unterhalb der
    // Mittellinie aufwärts".
    const up = beam ? beam.up : (n.zweite ? true : n.stimme2 ? false : deg <= 34);

    // Hilfslinien (unterhalb: Grade 28/26…, oberhalb: 40/42…)
    for (let d = 28; d >= deg && deg < 30; d -= 2) {
      out.push(`<line x1="${cx - 10}" y1="${yOf(d, dy)}" x2="${cx + 10}" y2="${yOf(d, dy)}" stroke="${fg}" stroke-width="2"/>`);
    }
    for (let d = 40; d <= deg && deg > 38; d += 2) {
      out.push(`<line x1="${cx - 10}" y1="${yOf(d, dy)}" x2="${cx + 10}" y2="${yOf(d, dy)}" stroke="${fg}" stroke-width="2"/>`);
    }

    // Vorzeichen vor dem Kopf: im Tonart-Modus nur Abweichungen von der
    // Vorzeichen vor dem Kopf: im Tonart-Modus nur Abweichungen von der
    // Tonart (plus ♮ an natürlichen Tönen, deren Tonart-Vorzeichen
    // aufgehoben ist); sonst wie bisher alle Schwarz-Töne der gewählten
    // Schreibweise.
    const vz = schluessel != null
      ? notenvorzeichen(n.midi, schreibung, schluessel)
      : (accidental !== 'none'
        ? boomwhackerVorzeichen(n.midi, accidental === 'flat' ? 'flat' : 'sharp')
        : null);
    if (vz) {
      // Glyphe rechtsbündig vor dem Kopf (Kopflinie − 8 − Glyphenbreite)
      out.push(vzGlyph(vz, cx - 8 - glyphWidthSp(VZ_GLYPH[vz]) * SP, y, fg));
    }

    // Bindung (n.tie): Bogen von der vorherigen Note zu dieser – die Werte
    // werden addiert (1/8 + 1/16 = punktierte 1/8). Der Bogen liegt unter
    // aufwärtsigen, über abwärtsigen Schäften.
    if (n.tie && prev) {
      const tx0 = prev.cx + 12, tx1 = cx - 12;
      const ty0 = prev.y + (up ? -2 : 2), ty1 = y + (up ? -2 : 2);
      const bulge = up ? 14 : -14;
      out.push(`<path d="M ${tx0} ${ty0} Q ${(tx0 + tx1) / 2} ${Math.max(ty0, ty1) + bulge} ${tx1} ${ty1}"
        fill="none" stroke="${fg}" stroke-width="2"/>`);
    }

    // Kopf + Schaft (+ Fahnen): halbe und ganze Noten als hohler Kopf,
    // die ganze Noten haben keinen Schaft
    const hohl = n.schlage >= 1.999;
    const ganz = n.schlage >= 3.999;
    // Kopf als Glyphe, zentriert auf (cx, y); halbe Note hohl (die Glyphe
    // noteheadHalf ist ein Ring – das Loch zeigt den Seitengrund), ganze
    // Note ohne Schaft.
    const kopf = ganz ? 'noteheadWhole' : hohl ? 'noteheadHalf' : 'noteheadBlack';
    const kopfW = ganz ? HEAD_W_GANZ : HEAD_W;
    out.push(glyphText(kopf, cx - kopfW / 2 * SP, y, SP, farbe));
    if (!ganz) {
      const sx = up ? cx + HEAD_EDGE * SP : cx - HEAD_EDGE * SP;
      const sy0 = up ? y - STEM_DY * SP : y + STEM_DY * SP;
      const sy1 = beam ? beam.y : (up ? y - STEM : y + STEM);
      out.push(`<line x1="${sx}" y1="${sy0}" x2="${sx}" y2="${sy1}" stroke="${farbe}" stroke-width="2.2"/>`);
      if (!beam) {
        // Fahne am Grundwert (punktierte Werte halten ihren Punkt)
        const grund = isDotted(n.schlage) ? n.schlage / 1.5 : n.schlage;
        out.push(flagGlyph(sx, sy1, up, farbe, grund));
      }
    }
    // Punkt hinter punktierten Werten (in der Zwischenraum über/unter dem Kopf)
    if (isDotted(n.schlage)) {
      out.push(`<circle cx="${cx + kopfW / 2 * SP + 8}"
        cy="${deg % 2 === 0 ? y - 8 : y}" r="3" fill="${fg}"/>`);
    }

    // Notename unter dem System: expliziter n.name (z. B. Wertecha-Blatt)
    // oder automatischer Name aus der Palette. Zweistimmige Items (zweite)
    // tragen nur den Namen von Stimme 1 – der zweite Ton am gleichen x
    // bekommt keinen eigenen Namen (zwei Namen überlappen würden).
    const name = n.name != null ? n.name : boomwhackerNameDe(n.midi, {
      vorzeichen: accidental === 'flat' ? 'b' : 's', beide: labelBeide,
    });
    if (n.name != null || notennamen) {
      out.push(`<text x="${cx}" y="${Y0 + 42 + dy}" font-size="15" fill="${txt}" text-anchor="middle">${esc(name)}</text>`);
    }

    // Zweite Stimme am gleichen Onset (zweistimmiger Notensatz in einem
    // System). Unisono (gleicher Ton): EIN Kopf mit beiden Hälsen –
    // Stimme 1 aufwärts (schon oben gezeichnet), Stimme 2 abwärts am
    // gleichen Kopf. Verschiedene Töne: eigener Kopf am gleichen x (bei
    // gleichem TonGrad leicht nach links versetzt), Schaft abwärts.
    if (n.zweite) {
      const z = n.zweite;
      if (z.midi === n.midi) {
        // Unisono: zweiter Schaft abwärts am gleichen Kopf (linke Seite)
        const zganz = z.schlage >= 3.999;
        if (!zganz && !ganz) {
          const zsx = cx - kopfW / 2 * SP;
          const zsy1 = y + STEM;
          out.push(`<line x1="${zsx}" y1="${y + STEM_DY * SP}" x2="${zsx}" y2="${zsy1}" stroke="${farbe}" stroke-width="2.2"/>`);
          const zgrund = isDotted(z.schlage) ? z.schlage / 1.5 : z.schlage;
          out.push(flagGlyph(zsx, zsy1, false, farbe, zgrund));
        }
        // Weicht der Wert der zweiten Stimme ab (punktiert vs. nicht),
        // bekommt ihr Schaft den eigenen Punkt (unter dem Kopf, rechts
        // vom Punkt des aufwärtsigen Hälse).
        if (isDotted(z.schlage) && !isDotted(n.schlage)) {
          out.push(`<circle cx="${cx + kopfW / 2 * SP + 8}" cy="${y + 12}" r="3" fill="${fg}"/>`);
        }
      } else {
      const zdeg = boomwhackerGrad(z.midi, schreibung);
      const zy = yOf(zdeg, dy);
      const zx0 = zdeg === deg ? cx - 11 : cx; // Unisono: Kopf versetzen
      const zfarbe = farben[z.midi % 12] || fg;
      for (let d = 28; d >= zdeg && zdeg < 30; d -= 2) {
        out.push(`<line x1="${zx0 - 10}" y1="${yOf(d, dy)}" x2="${zx0 + 10}" y2="${yOf(d, dy)}" stroke="${fg}" stroke-width="2"/>`);
      }
      for (let d = 40; d <= zdeg && zdeg > 38; d += 2) {
        out.push(`<line x1="${zx0 - 10}" y1="${yOf(d, dy)}" x2="${zx0 + 10}" y2="${yOf(d, dy)}" stroke="${fg}" stroke-width="2"/>`);
      }
      const vz2 = schluessel != null
        ? notenvorzeichen(z.midi, schreibung, schluessel)
        : (accidental !== 'none'
          ? boomwhackerVorzeichen(z.midi, accidental === 'flat' ? 'flat' : 'sharp')
          : null);
      if (vz2) {
        out.push(vzGlyph(vz2, zx0 - 8 - glyphWidthSp(VZ_GLYPH[vz2]) * SP, zy, fg));
      }
      const zhohl = z.schlage >= 1.999;
      const zganz = z.schlage >= 3.999;
      const zkopf = zganz ? 'noteheadWhole' : zhohl ? 'noteheadHalf' : 'noteheadBlack';
      const zkopfW = zganz ? HEAD_W_GANZ : HEAD_W;
      out.push(glyphText(zkopf, zx0 - zkopfW / 2 * SP, zy, SP, zfarbe));
      if (!zganz) {
        const zsx = zx0 - zkopfW / 2 * SP;
        const zsy1 = zy + STEM;
        out.push(`<line x1="${zsx}" y1="${zy + STEM_DY * SP}" x2="${zsx}" y2="${zsy1}" stroke="${zfarbe}" stroke-width="2.2"/>`);
        const zgrund = isDotted(z.schlage) ? z.schlage / 1.5 : z.schlage;
        out.push(flagGlyph(zsx, zsy1, false, zfarbe, zgrund));
      }
      if (isDotted(z.schlage)) {
        out.push(`<circle cx="${zx0 + zkopfW / 2 * SP + 8}"
          cy="${zdeg % 2 === 0 ? zy - 8 : zy}" r="3" fill="${fg}"/>`);
      }
      } // else: verschiedene Töne – eigener Kopf
    }

    // Taktstrich hinter der Note
    if (markX != null) out.push(barLine(markX, dy, fg));

    prev = { cx, y };
  }
  // Balken zeichnen (über den Schaftenden): dicker Strich zwischen den
  // äußersten Schäften der Gruppe
  if (beamInfo.size) {
    const groups = new Map();
    for (const [k, info] of beamInfo) {
      if (!groups.has(info)) groups.set(info, []);
      groups.get(info).push(k);
    }
    for (const [info, members] of groups) {
      const first = sys[members[0]];
      const last = sys[members[members.length - 1]];
      const sx0 = (info.up ? first.cx + 8 : first.cx - 8) - 2;
      const sx1 = (info.up ? last.cx + 8 : last.cx - 8) + 2;
      const y = info.up ? info.y : info.y - 5;
      out.push(`<rect x="${sx0}" y="${y}" width="${sx1 - sx0}" height="5" fill="${fg}"/>`);
    }
  }
  return out.join('\n');
}

/**
 * Taktart ('6/8') → Schläge pro Takt in Viertel-Einheiten – der Einheit,
 * in der der Renderer Notenwerte zählt (`schlage`: 1 = Viertel). 6/8 ist
 * sechs Achtel = drei Viertel; 2/4 = 2, 4/4 = 4, 3/8 = 1.5. Der Zähler
 * allein ('6/8' → 6) wäre falsch: Taktstriche dann nur alle zwei Takte.
 * Ungültige Eingabe → `fallback`.
 */
export function taktAusZeitart(zeitart, fallback = 4) {
  const m = /^\s*(\d+)\s*\/\s*(\d+)\s*$/.exec(String(zeitart ?? ''));
  if (!m) return fallback;
  const zaehler = Number(m[1]);
  const nenner = Number(m[2]);
  if (!(zaehler > 0 && nenner > 0)) return fallback;
  return (zaehler * 4) / nenner;
}

export function renderBoomwhackerNotensatz(opts = {}) {
  const {
    titel = '', untertitel = '', noten = [],
    palette = 'diatonisch',
    accidental = 'none',          // 'sharp' | 'flat' | 'none'
    labelBeide = false,
    takt = 4,                     // Schläge pro Takt; 0 = keine Taktstriche
    notennamen = true,
    systemBreite = 0,             // 0 = ein langes System; sonst Umbruch
    zeitart = null,               // z. B. '2/4' – wird in jedem System gezeigt
    systeme = null,               // explizite Gruppen von Noten-Indizes
    systemLabel = null,           // Überschrift je System (z. B. Wertecha-Blatt)
    stimmen = null,               // [{ label, noten }] – je Stimme eigene
                                  // System-Blöcke mit Überschrift (Merge aus
                                  // zwei Stimmen; Notensystem je Stimme
                                  // eindimmig, Taktstriche je Stimme neu
                                  // gezählt)
    pitch = PITCH,                // vertikaler Abstand der Systeme
    balken = false,               // Achtel/Sechzehntel zu Gruppen balken
    vorzeichenImSchluessel = false, // Tonart-Vorzeichen hinter dem Schlüssel;
                                   // Abweichungen einzeln an den Noten
    dunkel = false,               // dunkle Seite: weiß → schwarz, System-Schwarz → weiß
    schwarzweiss = false,         // Schwarzweiß-Notensatz: keine Röhren-Farben
  } = opts;

  const schreibung = accidental === 'flat' ? 'flat' : 'sharp';
  // Röhren-Farben je Tonhöhe; bei schwarzweiss bleibt die Karte leer, sodass
  // renderSystem für alle Items auf die System-Farbe (fg) zurückfällt.
  const farben = {};
  if (!schwarzweiss) {
    for (let midi = 48; midi <= 96; midi++) {
      farben[midi % 12] = boomwhackerFarbe(midi, palette);
    }
  }

  // System-Farben (dunkler Modus für Beamer/digitale Tafel: die Seite wird
  // schwarz, alle schwarzen System-Elemente – Linien, Schlüssel, Taktzahlen,
  // Vorzeichen, Balken, Pausen, Taktstriche – weiß; die Röhren-Farben der
  // Noten bleiben unverändert, gelb leuchtet auf Schwarz besonders).
  const fg = dunkel ? '#fff' : '#000';
  const bg = dunkel ? '#000' : '#ffffff';
  const titelFill = dunkel ? '#f2f2f2' : '#111';
  const untFill = dunkel ? '#bbb' : '#555';
  const labelFill = dunkel ? '#ddd' : '#333';
  const txt = dunkel ? '#ddd' : '#222';

  // 1) In Systeme aufteilen (Breite abschätzend: Vorrücken + Taktzusatz).
  //    `stimmen` (z. B. Merge aus zwei Stimmen): je Stimme eigene System-
  //    Blöcke mit Überschrift, Taktstriche je Stimme neu gezählt; die
  //    Notenlisten hängen aneinander (`alle`) – System-Indizes zeigen
  //    darauf. `systeme` legt die Gruppen explizit fest (Wertecha-Blatt) –
  //    dann zählt nur noch die Taktstrich-Logik, das Gruppieren entfällt.
  const explizit = !!(systeme && systeme.length);
  const alle = [];
  const barAfter = [];
  const groups = [];
  const sysLabels = [];
  const groupBasis = []; // Start-Index (in `alle`) je System – Taktzahlen
                         // zählen je Stimmen-Block neu bei Takt 1
  if (stimmen && stimmen.length) {
    for (const st of stimmen) {
      const basis = alle.length;
      const stNoten = st.noten || [];
      const pack = packIntoSysteme(stNoten, { takt, systemBreite });
      // Block-Abschluss: letzte Note der Stimme bekommt einen Taktstrich
      // dahinter (wie ein Zeilenzug-Ende), auch wenn sie mitten im Takt
      // endet – der Block liest sich damit als abgeschlossener Notenzug.
      if (stNoten.length) pack.barAfter[stNoten.length - 1] = true;
      alle.push(...stNoten);
      barAfter.push(...pack.barAfter);
      pack.groups.forEach((idxs, gi) => {
        groups.push(idxs.map((i) => basis + i));
        groupBasis.push(basis);
        sysLabels.push(gi === 0 ? st.label || null : null);
      });
    }
  } else {
    alle.push(...noten);
    const pack = packIntoSysteme(noten, { takt, systemBreite });
    barAfter.push(...pack.barAfter);
    if (explizit) groups.push(...systeme.map((idxs) => idxs.slice()));
    else groups.push(...pack.groups);
    groups.forEach(() => groupBasis.push(0));
  }

  // Taktzahl zu Beginn jedes Systems (über dem Schlüssel): fortlaufende
  // Zählung der Taktstriche, je Stimmen-Block neu bei 1. Explizite Systeme
  // (Wertecha-Blatt) haben keine eigene Taktzählung.
  const taktNummern = [];
  if (!explizit && takt > 0) {
    const pref = [0]; // Präfixsumme der Taktenden
    for (let i = 0; i < barAfter.length; i++) {
      pref.push(pref[i] + (barAfter[i] ? 1 : 0));
    }
    groups.forEach((idxs, gi) => {
      taktNummern.push(1 + pref[idxs[0]] - pref[groupBasis[gi]]);
    });
  }

  // Tonart-Vorzeichen aus dem Material aller Noten (beide Stimmen): über-
  // nimmt eine Reihen-Präfix die vertauschten Buchstaben, stehen sie als
  // Tonart hinter dem Schlüssel – sonst null (Vorzeichen wie bisher an den
  // Noten). Der Notenstart rückt je Vorzeichen um 18 nach rechts.
  let schluessel = null;
  if (vorzeichenImSchluessel && accidental !== 'none') {
    const midis = [];
    for (const n of alle) {
      if (n.pause) continue;
      midis.push(n.midi);
      if (n.zweite) midis.push(n.zweite.midi);
    }
    schluessel = tonartVorzeichen(midis, schreibung);
  }
  const xNoten = 120 + (schluessel ? schluessel.length * 18 : 0);

  // 3) Jedes System separat layouten (x ab Notenstart, Taktstritte aus barAfter).
  const systems = groups.map((idxs) => {
    let x = xNoten;
    return idxs.map((i) => {
      const n = alle[i];
      const adv = advOf(n);
      const cx = x;
      x += adv;
      const markX = barAfter[i] ? cx + adv / 2 + 6 : null;
      if (barAfter[i]) x += 14;
      return { n, cx, markX, adv };
    });
  });
  const width = Math.round(Math.max(...systems.map((s) => {
    const last = s[s.length - 1];
    return last.markX != null ? last.markX + 34 : last.cx + last.adv + 46;
  })) + 20);
  // Vertikaler Systemabstand: abwärtsige Schäfte (Stimme 2 bzw. der zweite
  // Schaft im Unisono) dürfen die oberste Linie des folgenden Systems nicht
  // berühren. Die Fahne wächst vom Schaftende nach oben, tiefster Punkt ist
  // also das Schaftende (Kopf-y + STEM); 22 px bleiben als Luft darüber.
  let pitchTiefster = 0;
  for (const n of alle) {
    if (n.pause) continue;
    const dm = n.stimme2 ? n.midi : (n.zweite ? n.zweite.midi : null);
    if (dm == null) continue;
    const ende = yOf(boomwhackerGrad(dm, schreibung), 0) + STEM + 22;
    pitchTiefster = Math.max(pitchTiefster, ende);
  }
  const zeilenabstand = systems.length > 1
    ? Math.max(pitch, pitchTiefster - yOf(38, 0) + 8)
    : pitch;
  const height = Y0 + 82 + (systems.length - 1) * zeilenabstand;

  // Systeme bis zum rechten Taktstrich strecken (Notenabstände gleichmäßig
  // verteilen), damit jedes System sauber am senkrechten Strich endet.
  // Ende der Streckung: der Zeilenumbruch sitzt auf einer Taktgrenze
  // (packIntoSysteme), endet das letzte Item also auf einem Takt, liegt sein
  // Taktstrich auf rightEdge (Systemschluss = Taktstrich); nur ein Umbruch
  // ohne Taktende in der Gruppe (sehr langer Takt) endet 22 vor rightEdge.
  // Der Zug pro Lücke ist gedeckelt (MAX_ZUG): fast volle Systeme bleiben
  // justiert. Das LETZTE System wird nicht auf volle Breite gezogen, solange
  // es deutlich unterüllt ist (großer Restspalt): ein kurzer Reststrich bleibt
  // in natürlichem Abstand linksbündig – Notenschnitt-Praxis (MuseScore usw.).
  // Ist es schon fast voll (Restspalt klein), wird auch es justiert.
  const MAX_ZUG = 60;
  const rightEdge = width - 30;
  for (const [si, sys] of systems.entries()) {
    const last = sys[sys.length - 1];
    const contentEnd = last.markX != null ? last.markX : last.cx + last.adv;
    const slack = (rightEdge - (last.markX != null ? 0 : 22)) - contentEnd;
    const fastVolle = slack < 0.3 * (rightEdge - xNoten);
    if (slack > 4 && sys.length > 1 && (si < systems.length - 1 || fastVolle)) {
      const extra = Math.min(slack / (sys.length - 1), MAX_ZUG);
      let x = xNoten;
      for (const it of sys) {
        it.cx = x;
        // Der 14er-Abstand hinter einem Taktstrich bleibt erhalten – sonst
        // rutscht jedes System mit Taktstrichen kürzer als das letzte und
        // die rechten Rändern stehen nicht glatt.
        x += it.adv + extra + (it.markX != null ? 14 : 0);
        if (it.markX != null) it.markX = it.cx + it.adv / 2 + 6;
      }
    }
  }

  const p = [];
  p.push(`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Helvetica, Arial, sans-serif">`);
  p.push(`<rect width="${width}" height="${height}" fill="${bg}"/>`);
  if (titel) p.push(`<text x="24" y="40" font-size="22" font-weight="bold" fill="${titelFill}">${esc(titel)}</text>`);
  if (untertitel) p.push(`<text x="24" y="62" font-size="13" fill="${untFill}">${esc(untertitel)}</text>`);

  systems.forEach((sys, si) => {
    const dy = si * zeilenabstand;
    // Systemüberschrift über dem Notensystem (z. B. im Wertecha-Blatt)
    const lbl = sysLabels[si] || (systemLabel ? systemLabel[si] : null);
    if (lbl) {
      p.push(`<text x="20" y="${yOf(38, dy) - 14}" font-size="16" font-weight="bold"
        fill="${labelFill}">${esc(lbl)}</text>`);
    }
    // Taktzahl zu Beginn der Zeile, direkt über dem Schlüssel (fortlaufende
    // Taktzählung wie im Notstich)
    if (taktNummern[si] != null) {
      p.push(`<text x="26" y="${yOf(38, dy) - 18}" font-size="15" fill="${txt}">${taktNummern[si]}</text>`);
    }
    // Die Notenzeile endet beim Taktstrich des letzten Items (Taktschluss);
    // endet sie mitten im Takt, endet sie wenigstens kurz hinter der Note.
    const last = sys[sys.length - 1];
    const endBar = last.markX != null;
    const x0 = 20;
    const x1 = endBar ? last.markX : last.cx + last.adv + 22;
    for (let i = 0; i < 5; i++) {
      const y = yOf(30 + i * 2, dy);
      p.push(`<line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="${fg}" stroke-width="2"/>`);
    }
    // Violinschlüssel zu Beginn jedes Systems (wie im Notstich) als
    // Bravura-Glyphe: der Registerpunkt sitzt auf der g′-Linie (zweite
    // Linie, Grad 32) – so umschlingt die Spirale die zweite Linie, wie
    // es die SMuFL-Spezifikation vorsieht.
    p.push(glyphText('gClef', 26, yOf(32, dy), SP, fg));
    // Tonart-Vorzeichen hinter dem Schlüssel (je Buchstabe auf seiner
    // Linie/-Zone, in Reihen-Folge); eng am Schlüssel (dessen Tinte bei
    // dieser Größe bei x≈69 endet), damit die Taktart nicht an die ersten
    // Noten stößt.
    if (schluessel) {
      schluessel.forEach((v, i) => {
        const name = v.alt === 'flat' ? 'accidentalFlat' : 'accidentalSharp';
        p.push(glyphText(name, 74 + i * 18, yOf(VZ_DEG[v.letter], dy), SP, fg));
      });
    }
    // Taktart-Zahlen (z. B. 2/4) hinter dem Schlüssel, ebenfalls je System
    if (zeitart) {
      const [oben, unten] = String(zeitart).split('/');
      const xZeit = 80 + (schluessel ? schluessel.length * 18 : 0);
      p.push(`<text x="${xZeit}" y="${yOf(34, dy) + 2}" font-size="${ZEITART_SIZE}" font-weight="bold" fill="${fg}">${esc(oben)}</text>`);
      p.push(`<text x="${xZeit}" y="${yOf(30, dy) - 2}" font-size="${ZEITART_SIZE}" font-weight="bold" fill="${fg}">${esc(unten)}</text>`);
    }
    p.push(renderSystem(sys, {
      dy, schreibung, palette, accidental, labelBeide, notennamen, farben, balken,
      fg, bg, txt, schluessel,
    }));
    // Systemende: der Taktstrich des Taktschlusses steht bereits im System
    // (renderSystem). Endet das letzte Item mitten im Takt, holt ihn hier
    // eine Linie nach. Im letzten System folgt der starke Schlussstrich –
    // auch wenn das Stück mitten im Takt endet (Taktschluss immer).
    if (si === systems.length - 1 && takt > 0) {
      if (!endBar) p.push(barLine(x1, dy, fg));
      p.push(`<line x1="${x1 + 8}" y1="${yOf(38, dy)}" x2="${x1 + 8}"
        y2="${yOf(30, dy)}" stroke="${fg}" stroke-width="6"/>`);
    }
  });

  p.push('</svg>');
  return p.join('\n');
}