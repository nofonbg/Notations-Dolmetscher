/**
 * export-musicxml.js – MusicXML-Exporter für die neutrale Score-IR (score.js).
 *
 * Teil des „Dolmetschens": jedes IR-Stimme wird als eigener <part> geschrieben
 * (part-list + <part id="P1"…>). Der eigene MusicXML-Parser (musicxml.js) ist
 * die Referenz für die Schreibweise – Round-Trip garantiert:
 *
 *   - <divisions> 480 (Divisionen je Viertel); <duration> = Schläge × 480,
 *     gerundet – der Parser liest NUR <duration> (Typ/Punkte/Tuplet-Angaben
 *     sind für externe MusikXML-Leser und werden von uns ignoriert).
 *   - Notenwerte mit <type> + <dot/>; nicht darstellbare Dauern werden
 *     zerlegt: mehrere aneinander gebundene Noten (<tie>/<tied> – der Parser
 *     ignoriert sie, externe Leser sehen eine echte Bindung) oder ein Ton
 *     mit <time-modification> (Tuplet).
 *   - Noten über dem Taktstrich: Zerschnitt + <tie type="start"/> /
 *     <tie type="stop"/>.
 *   - Akkorde: jeder Ton ein <note>-Element mit <chord/> vor <pitch>; die
 *     Dauer steht bei allen auf dem Wert des Haupttons (der Parser schiebt
 *     die Zeit nur beim Hauptton).
 *   - <alter> explizit, sobald der Ton nicht auf Natur steht (auch wenn er
 *     dem Tonart-Vorzeichen entspricht – MuseScore leitet ein fehlendes
 *     <alter> nicht zuverlässig aus dem Vorzeichen ab und klingt sonst einen
 *     halben Ton daneben). <accidental> nur bei Abweichung vom Vorzeichen
 *     ( Natur-Ton in einer Vorzeichen-Tonart).
 *   - Pausen: <rest/> + Dauer; Lücken werden aufgefüllt, alle Parts teilen
 *     die Taktstruktur.
 *   - Taktart: <time> im ersten Takt und bei jedem Wechsel (der Parser
 *     vererbt sie über Takte hinweg). <key><fifths> nur wenn gesetzt.
 *   - Tempo: <sound tempo="…"> im ersten Takt (nur wenn tempoBpm gesetzt).
 *   - Titel: <movement-title> (nur wenn gesetzt); Stimmenname = <part-name>.
 *
 * Rückgabe: MusicXML-Text (string).
 */
import { normalizeScore, measuresOf, midiToSpelling, fifthsAlterMap } from './score.js';

const DIVISIONS = 480;
const EPS = 1e-6;
const round6 = (x) => Math.round(x * 1e6) / 1e6;

/** Notenwert N (4 = Viertel) → MusicXML-Typname. */
const TYPE_NAMES = { 1: 'whole', 2: 'half', 4: 'quarter', 8: 'eighth', 16: '16th', 32: '32nd', 64: '64th' };

/** Darstellbare Dauer-Schemata: Notenwert N × Punkte (0–2), absteigend. */
const REP = [];
for (const N of [1, 2, 4, 8, 16, 32, 64]) {
  for (const dots of [0, 1, 2]) {
    REP.push({ v: (4 / N) * (2 - Math.pow(2, -dots)), N, dots });
  }
}
REP.sort((a, b) => b.v - a.v);

/** Exaktes Schema für Schläge d finden (oder null). */
function findDirectIn(d, rep) {
  for (const r of rep) if (Math.abs(r.v - d) < EPS) return r;
  return null;
}

/** Zerlegung von d in mehrere gebundene Noten; sonst null. */
function tiePartsIn(d, rep) {
  let budget = 20000;
  const rec = (rem, depth) => {
    if (budget-- <= 0) return null;
    if (Math.abs(rem) < EPS) return [];
    if (rem < 0.0625 - EPS || depth > 6) return null;
    for (const r of rep) {
      if (r.v > rem + EPS) continue;
      const sub = rec(rem - r.v, depth + 1);
      if (sub) return [r, ...sub];
    }
    return null;
  };
  return rec(d, 0);
}

/**
 * Tuplet-Lösung für d: ein Ton der Größe N mit <time-modification> a/b
 * (a Töne im Zeitmaß von b): Dauer = (b/a)·(4/N) → N = 4b/(d·a), N eine
 * Zweierpotenz 1–64. Kleinstes a+b zuerst.
 */
function tupletFor(d) {
  const POW2 = new Set([1, 2, 4, 8, 16, 32, 64]);
  for (let sum = 5; sum <= 18; sum++) {
    for (let a = 2; a <= 9; a++) {
      const b = sum - a;
      if (b < 2 || b > 9) continue;
      const N = (4 * b) / (d * a);
      const Nr = Math.round(N);
      if (Math.abs(N - Nr) < 1e-3 && POW2.has(Nr)) return { a, b, N: Nr };
    }
  }
  return null;
}

/** XML-Text escapen. */
const esc = (s) => String(s)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;').replace(/'/g, '&apos;');

/**
 * Ereignisse einer Stimme zu Onset-Gruppen zusammenfassen (Schema wie in
 * export-abc.js / export-lilypond.js): [{ t, dur, main, tones }].
 */
function groupsOf(voice) {
  const groups = [];
  for (const e of voice.events) {
    const last = groups[groups.length - 1];
    if (last && Math.abs(e.t - last.t) < EPS) {
      last.tones.push(e);
      if (!e.chord && e.dur > 0 && !last.main) last.main = e;
    } else {
      groups.push({ t: e.t, dur: 0, main: (!e.chord && e.dur > 0) ? e : null, tones: [e] });
    }
  }
  for (let i = 0; i < groups.length; i++) {
    const g = groups[i];
    if (!g.main) g.main = g.tones.find((e) => e.dur > 0) || g.tones[0];
    g.dur = g.main && g.main.dur > 0
      ? g.main.dur
      : (i + 1 < groups.length ? round6(groups[i + 1].t - g.t) : 0);
  }
  return groups;
}

/**
 * Score-IR → MusicXML-Text (score-partwise).
 *
 * @param {object} score neutrale IR (siehe score.js)
 * @param {object} [opts] (reserviert)
 * @returns {string}
 */
export function exportMusicXml(score, opts = {}) {
  const s = normalizeScore(score);
  if (!s.voices.length) throw new Error('Score hat keine Stimmen');
  const meta = s.meta;
  const keyFifths = meta.keyFifths !== undefined && meta.keyFifths !== null ? meta.keyFifths : null;
  const keyMap = keyFifths !== null ? fifthsAlterMap(keyFifths) : {};
  const measures = measuresOf(s);
  if (!measures.length) throw new Error('Score hat keine Noten (leere Zeitleiste)');

  const lines = [];
  lines.push('<?xml version="1.0" encoding="UTF-8"?>');
  lines.push('<score-partwise version="3.1">');
  if (meta.title) lines.push(`  <movement-title>${esc(meta.title)}</movement-title>`);
  lines.push('  <part-list>');
  s.voices.forEach((voice, vi) => {
    const nm = voice.name || `Stimme ${voice.id}`;
    lines.push(`    <score-part id="P${vi + 1}"><part-name>${esc(nm)}</part-name></score-part>`);
  });
  lines.push('  </part-list>');

  s.voices.forEach((voice, vi) => {
    lines.push(`  <part id="P${vi + 1}">`);
    const groups = groupsOf(voice);
    // Vorzeichen-Regeln für <pitch>/<accidental>:
    // - <alter> wird IMMER explizit geschrieben, sobald der Ton vom
    //   Naturzustand abweicht – auch dann, wenn er dem Tonart-Vorzeichen
    //   entspricht. MuseScore leitet ein fehlendes <alter> NICHT zuverlässig
    //   aus dem Vorzeichen ab (Verifiziert per CLI: ein E ohne <alter> in
    //   B-/E-Vorzeichen klingt als E nat – eine_halber-Ton-Fehler).
    // - <accidental> (Notations-Hinweis) nur bei Abweichung vom Vorzeichen
    //   (natürliches E in B-/E-Vorzeichen → <accidental>natural</accidental>).
    const keyDefault = (step) => keyMap[String(step).toUpperCase()] ?? 0;
    const ACC_NAMES = {
      '-2': 'double-flat', '-1': 'flat', 0: 'natural', 1: 'sharp', 2: 'double-sharp',
    };

    // Notation eines Tons: {step, alter, octave} (IR-Schreibweise oder aus
    // MIDI über die Tonart abgeleitet).
    const spellingOf = (tone) => {
      if (tone.step !== undefined && tone.octave !== undefined) {
        return { step: String(tone.step).toUpperCase(), alter: tone.alter || 0, octave: tone.octave };
      }
      const sp = midiToSpelling(tone.midi, keyFifths);
      return { step: String(sp.step).toUpperCase(), alter: sp.alter, octave: sp.octave };
    };

    // Ein Notenkopf als <pitch>-Block (Großbuchstabe = MusicXML-Standard).
    const pitchXml = (sp) => {
      const alterXml = sp.alter !== keyDefault(sp.step) || sp.alter !== 0
        ? `<alter>${sp.alter}</alter>` : '';
      return `        <pitch><step>${sp.step}</step>${alterXml}<octave>${sp.octave}</octave></pitch>`;
    };

    // <accidental>-Zeile (nach <dot/>, vor <time-modification>) oder ''.
    const accidentalXml = (sp) => {
      if (!sp || sp.alter === keyDefault(sp.step)) return '';
      const name = ACC_NAMES[String(sp.alter)];
      return name ? `        <accidental>${name}</accidental>` : '';
    };

    // Dauer-Pläne: direkt (Typ + Punkte), Zerlegt (Bindung) oder Tuplet.
    const plansFor = (d, isRest) => {
      const direct = findDirectIn(d, REP);
      if (direct) return [{ parts: [direct], tuplet: null }];
      const tie = tiePartsIn(d, REP);
      if (tie) {
        return isRest
          ? tie.map((r) => ({ parts: [r], tuplet: null }))
          : [{ parts: tie, tuplet: null }];
      }
      const tup = tupletFor(d);
      if (tup) return [{ parts: [{ v: 4 / tup.N, N: tup.N, dots: 0 }], tuplet: tup }];
      throw new Error(`Dauer nicht darstellbar in MusicXML: ${d} Schläge`);
    };

    // Ein <note>-Element (Zeilen), Bindung nur für den Hauptton. d =
    // tatsächliche Dauer (Schläge) – bei Tupletten weicht sie von der
    // notierten Dauer r.v ab (r.v = 4/N); <duration> muss die tatsächliche
    // Dauer tragen (MuseScore-Konvention).
    const noteLines = (toneOrNull, r, tuplet, stop, start, isChordTone, d) => {
      const ticks = Math.max(1, Math.round((tuplet ? d : r.v) * DIVISIONS));
      const sp = toneOrNull ? spellingOf(toneOrNull) : null;
      const L = ['      <note>'];
      if (isChordTone) L.push('        <chord/>');
      if (sp) L.push(pitchXml(sp));
      else L.push('        <rest/>');
      L.push(`        <duration>${ticks}</duration>`);
      // Spec-Reihenfolge (DTD): <tie> steht DIREKT nach <duration> – vor
      // <voice>/<type>/<dot>/<accidental>. MuseScore validiert strikt und
      // meldet sonst „Element tie is not defined in this scope".
      if (!isChordTone) {
        if (stop) L.push('        <tie type="stop"/>');
        if (start) L.push('        <tie type="start"/>');
      }
      L.push('        <voice>1</voice>');
      L.push(`        <type>${TYPE_NAMES[r.N]}</type>`);
      for (let k = 0; k < (r.dots || 0); k++) L.push('        <dot/>');
      const acc = accidentalXml(sp); // Spec-Reihenfolge: nach <dot/>, vor Tuplett
      if (acc) L.push(acc);
      if (tuplet) {
        L.push('        <time-modification>');
        L.push(`          <actual-notes>${tuplet.a}</actual-notes>`);
        L.push(`          <normal-notes>${tuplet.b}</normal-notes>`);
        L.push(`          <normal-type>${TYPE_NAMES[r.N]}</normal-type>`);
        L.push('        </time-modification>');
      }
      if (!isChordTone && (stop || start)) {
        L.push('        <notations>');
        if (stop) L.push('          <tied type="stop"/>');
        if (start) L.push('          <tied type="start"/>');
        L.push('        </notations>');
      }
      L.push('      </note>');
      return L;
    };

    // Ein Taktteil: Noten (Hauptton + Akkordtöne) oder Pausen. crosses =
    // Bindung in den nächsten Takt, tieOpen = Bindung aus dem Vorgänger.
    // Rückgabe: { xml, tieOpen } (neuer Bindungs-Zustand).
    const emitPiece = (tones, d, crosses, tieOpen) => {
      const isRest = !tones;
      const plans = plansFor(d, isRest);
      const total = plans.reduce((n, p) => n + p.parts.length, 0);
      const xml = [];
      let fi = 0;
      let open = tieOpen;
      plans.forEach((plan) => {
        plan.parts.forEach((r) => {
          const overallLast = fi === total - 1;
          fi++;
          if (isRest) {
            // Pausen werden nie gebunden (Zerlegung = mehrere <rest/>)
            xml.push(...noteLines(null, r, plan.tuplet, false, false, false, d));
            return;
          }
          const stop = open;
          const start = !overallLast || crosses;
          open = start;
          xml.push(...noteLines(tones[0], r, plan.tuplet, stop, start, false, d));
          for (let ti = 1; ti < tones.length; ti++) {
            xml.push(...noteLines(tones[ti], r, plan.tuplet, false, false, true, d));
          }
        });
      });
      return { xml, tieOpen: open };
    };

    let tieOpen = false; // Bindung aus dem vorherigen Takt offen?
    for (let mi = 0; mi < measures.length; mi++) {
      const m = measures[mi];
      const label = `${m.beats}/${m.beatType}`;
      const prevLabel = mi === 0 ? null : `${measures[mi - 1].beats}/${measures[mi - 1].beatType}`;
      lines.push(`    <measure number="${mi + 1}">`);
      if (mi === 0 || label !== prevLabel) {
        lines.push('      <attributes>');
        if (mi === 0) {
          lines.push(`        <divisions>${DIVISIONS}</divisions>`);
          if (keyFifths !== null) lines.push(`        <key><fifths>${keyFifths}</fifths></key>`);
        }
        lines.push('        <time>');
        lines.push(`          <beats>${m.beats}</beats>`);
        lines.push(`          <beat-type>${m.beatType}</beat-type>`);
        lines.push('        </time>');
        lines.push('      </attributes>');
        if (mi === 0 && meta.tempoBpm) lines.push(`      <sound tempo="${meta.tempoBpm}"/>`);
      }

      let cur = m.start;
      for (const g of groups) {
        if (g.t >= m.end - EPS) break; // jenseits dieses Taktes
        if (g.t + g.dur <= m.start + EPS) continue; // vorheriger Takt
        if (g.t > cur + EPS) { // Lücke → Pausen auffüllen
          const res = emitPiece(null, round6(Math.min(g.t, m.end) - cur), false, false);
          lines.push(...res.xml);
          tieOpen = false;
          cur = Math.min(g.t, m.end);
        }
        const end = Math.min(g.t + g.dur, m.end);
        const d = round6(end - Math.max(g.t, cur));
        const crosses = g.t + g.dur > m.end + EPS;
        if (g.main.midi === null) {
          const res = emitPiece(null, d, false, false);
          lines.push(...res.xml);
          tieOpen = false;
        } else {
          const tones = [g.main, ...g.tones.filter((e) => e !== g.main)];
          const res = emitPiece(tones, d, crosses, tieOpen);
          lines.push(...res.xml);
          tieOpen = res.tieOpen;
        }
        cur = end;
      }
      if (cur < m.end - EPS) { // Taktende auffüllen
        const res = emitPiece(null, round6(m.end - cur), false, false);
        lines.push(...res.xml);
        tieOpen = false;
      }
      lines.push('    </measure>');
    }
    lines.push('  </part>');
  });

  lines.push('</score-partwise>');
  return lines.join('\n') + '\n';
}