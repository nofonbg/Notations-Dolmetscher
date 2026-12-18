/**
 * WYSIWYG-PDF-Export (ohne Druckdialog): Die App zeigt ihre Seiten als
 * SVGs im Seitenverhältnis des Zielformats (Breite 1100 Einheiten; A4 oder
 * A3, hoch oder quer je nach Harfen-Profile). Der Export nimmt genau diese
 * SVG-Strings (identische Erzeugung wie die Anzeige), rendert sie
 * pixelgetreu auf eine Leinwand (inkl. aller Sonderzeichen ♯ ♭ ʼ; Bravura-
 * Glyphen des Notensatzes werden als data-URI-Schrift mit eingebettet) und
 * bettet sie als 300-dpi-Bilder in das PDF (jsPDF aus
 * web/js/vendor/jspdf.umd.min.js, klassisches <script> → window.jspdf).
 *
 * Seitenzahl und Layout bestimmt die App (Seitenauswahl im UI) –
 * der Export ist 1:1 das, was angezeigt wird.
 */

/**
 * Bravura als data-URI-CSS für den Rasterisierungspfad: SVGs im <img>-Tag
 * sehen die @font-face der Seite nicht – die Schrift muss im SVG selbst
 * stecken. Die 323-KB-WOFF2 wird nur einmal geladen und codiert (Cache).
 */
let bravuraCss = null;
async function bravuraFontCss() {
  if (bravuraCss === null) {
    const res = await fetch('fonts/Bravura.woff2');
    if (!res.ok) throw new Error('Bravura.woff2 nicht geladen (' + res.status + ')');
    const bytes = new Uint8Array(await res.arrayBuffer());
    let bin = '';
    for (let i = 0; i < bytes.length; i += 0x8000) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    }
    bravuraCss = '<style>@font-face{font-family:\'Bravura\';'
      + 'src:url(data:font/woff2;base64,' + btoa(bin) + ') format(\'woff2\');}</style>';
  }
  return bravuraCss;
}

/** SVG-String → { dataUrl, wMm, hMm }: Rasterisierung über <img>+canvas. */
export async function rasterizeSvg(svg, widthMm) {
  // Bravura-Glyphen nur im Rasterisierungspfad einbetten (Anzeige nutzt
  // die @font-face der Seite, siehe css/style.css).
  if (svg.includes('font-family="Bravura"')) {
    const css = await bravuraFontCss();
    const open = svg.indexOf('>');
    svg = svg.slice(0, open + 1) + css + svg.slice(open + 1);
  }
  return new Promise((resolve, reject) => {
    const vb = svg.match(/viewBox="0 0 (\d+) (\d+)"/);
    if (!vb) { reject(new Error('SVG ohne viewBox')); return; }
    const wUnits = +vb[1];
    const hMm = widthMm * (+vb[2] / wUnits); // Seitenverhältnis erhalten
    const cw = Math.max(1, Math.round(widthMm * (300 / 25.4))); // 300 dpi
    const ch = Math.max(1, Math.round(hMm * (300 / 25.4)));
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, cw, ch);
      ctx.drawImage(img, 0, 0, cw, ch);
      resolve({ dataUrl: canvas.toDataURL('image/png'), wMm: widthMm, hMm });
    };
    img.onerror = () => reject(new Error('SVG-Rasterisierung fehlgeschlagen'));
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

/**
 * PDF aus den angezeigten SVG-Seiten (DIN A4 oder A3; Hoch- oder Querformat
 * je nach Harfen-Profile – die SVG-Seiten haben das entsprechende
 * Seitenverhältnis).
 * svgs: Array von SVG-Strings (genau die Seiten der App-Anzeige).
 * raster: injizierbar für Tests (Browser-Default: rasterizeSvg).
 * opts: { orientation: 'portrait' | 'landscape', pageSize: 'a4' | 'a3' }
 *       (Defaults: portrait/a4).
 * Gibt das jsPDF-Dokument zurück (doc.save() bzw. doc.output()).
 */
export async function buildScreenPdf(svgs, raster = rasterizeSvg, opts = {}) {
  const lib = globalThis.jspdf;
  if (!lib || !lib.jsPDF) throw new Error('jsPDF nicht geladen (web/js/vendor/jspdf.umd.min.js)');
  const pageSize = opts.pageSize || 'a4';
  const landscape = opts.orientation === 'landscape';
  // [kurz, lang] in mm; Querformat vertauscht Breite/Höhe
  const dims = { a4: [210, 297], a3: [297, 420] }[pageSize] || [210, 297];
  const widthMm = landscape ? dims[1] : dims[0]; // SVG-Breite 1100 E ↔ kurze/lang Kante
  const maxHMm = landscape ? dims[0] : dims[1];
  //opts.pageMm: eigene Seitengröße [Breite, Höhe] in mm – für Blätter mit
  //freiem Seitenverhältnis (Boomwhacker-Notensatz: eine Seite, genau die
  //Höhe des Systems). Ohne pageMm: DIN-Seite, Bildhöhe begrenzt.
  const pageMm = opts.pageMm || null;
  // jsPDF 2.5.2 liest ein format-Array in der Dokument-Einheit (unit:'mm'
  //gilt also für das Array) – verifiziert per pdfinfo: [297, 254] ergibt
  //eine 297×254-mm-Seite; eine mm→pt-Umrechnung würde die Seite 2.83×
  //übergrößig machen (das Bild säße dann links-oben in einer Riesen-Seite).
  const doc = pageMm
    ? new lib.jsPDF({
      orientation: pageMm[0] > pageMm[1] ? 'landscape' : 'portrait',
      unit: 'mm',
      format: [pageMm[0], pageMm[1]],
    })
    : new lib.jsPDF({
      orientation: landscape ? 'landscape' : 'portrait', unit: 'mm', format: pageSize,
    });
  for (let i = 0; i < svgs.length; i++) {
    if (i > 0) doc.addPage();
    const img = await raster(svgs[i], pageMm ? pageMm[0] : widthMm);
    doc.addImage(img.dataUrl, 'PNG', 0, 0, img.wMm,
      pageMm ? img.hMm : Math.min(img.hMm, maxHMm),
      undefined, 'FAST'); // 'FAST': sonst bettet jsPDF PNGs fast unkomprimiert ein
  }
  return doc;
}