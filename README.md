# Notations-Dolmetscher

[![Lizenz: MIT](https://img.shields.io/badge/Lizenz-MIT-lightgrey)](LICENSE) [![Live-Demo](https://img.shields.io/badge/Live--Demo-nofonbg.github.io-2563eb?logo=githubpages&logoColor=white)](https://nofonbg.github.io/Notations-Dolmetscher/)

Übersetzt eigene Notendateien (MIDI, MuseScore, MusicXML, ABC, LilyPond) oder
aus Bild/PDF erkannte Noten (OMR, optionaler lokaler Helper) in druckbare
Veeh-Harfen-Spielblätter – und per Export übersetzt zurück in alle
Eingangsformate (ABC, MusicXML, MIDI, LilyPond) – komplett im Browser, ohne Server-Backend.

- Drei Harfen-Profile: **Standard 25** (g–g″), **Basis 18** (h–e″),
  **Solo 37** (G–g″, A3 quer)
- WYSIWYG-Vorschau mit Mini-Editor (Tonhöhe/Länge je Note korrigierbar)
- Textblöcke und Linien (z. B. für Wiederholungsklammern) frei setz- und
  bearbeitbar; Transponieren, Seitenverwaltung, Wiedergabe und PDF-Export im Druckmaßstab

Die vollständige Dokumentation (Start, Formate, Optionen, Struktur, Lizenzen)
steht in [`web/README.md`](web/README.md) – die App selbst liegt im Ordner
[`web/`](web/).

## Boomwhacker-Farbcodierung

Notenköpfe in den Farben der Boomwhacker-Röhren (De-facto-Standard,
keine markenrechtliche Verwendung der Farbcodierung selbst) – als
Druckansicht und für digitale Tafel/Beamer in der dunklen Darstellung:

![Boomwhacker-Farbcodierung: Notensatz in Röhren-Farben, weiß und dunkel](docs/farbcodierung-weiss-dunkel.jpg)

[![Notations-Dolmetscher](docs/veeh-harfe.jpg)](docs/veeh-harfe.jpg)

## Quellen

- **Boomwhacker-Farbcodierung** (`web/js/boomwhacker.js`): Die
  Farb-Zuordnung folgt dem Boomwhacker-De-facto-Standard und ist gegen
  die inoffizielle Referenztabelle von
  [funmusicco.com](https://funmusicco.com/boomwhackers) geprüft.
  „Boomwhackers®" ist eine
  eingetragene Marke von Rhythm Band Instruments, LLC.
- **Notensatz-Library (Prototyp, nicht im Einsatz):** [VexFlow](https://github.com/vexflow/vexflow)
  5.11 (MIT). Prototyp und Library liegen als Quelle außerhalb des
  Veröffentlichungs-Teils unter `Quellen/` (`Quellen/Entwurf/prototyp-vexflow.html`,
  `Quellen/Entwurf/vendor-vexflow.js`); in der App selbst ist VexFlow nicht
  verbaut – die Notensätze werden ohne Fremdbibliothek gesetzt.
- **Notenschrift Bravura (SMuFL):** [Bravura](https://github.com/steinbergmedia/bravura)
  (SIL Open Font License 1.1; Lizenztext in `web/fonts/OFL.txt`). Die App
  bettet die unveränderte Schrift ein und setzt ihre Glyphen für Notenköpfe,
  Schlüssel, Vorzeichen, Pausen und Fahnen im eigenen Notensatz-Renderer –
  ohne Fremdbibliothek, nur die Schrift und die offenen SMuFL-Positionsregeln.
- **Veeh-Harfe®**: eingetragene Marke von Hermann Veeh GmbH & Co. KG
  ([veeh-harfe.de](https://www.veeh-harfe.de)). Die Bezeichnung wird in
  diesem Projekt nur beschreibend verwendet (Kompatibilität der Spielblätter
  mit den Harfen-Typen Standard 25 / Basis 18 / Solo 37); Saitenlage und
  Notennamen sind Sachangaben, es werden keine geschützten Notenblätter,
  Logos oder Schablonen kopiert.
- **Marken-/Namensnennung:** „MuseScore", „LilyPond", „Audiveris" und
  „Boomwhackers®" sind Marken/Namen ihrer jeweiligen Eigentümer; sie
  werden hier ausschließlich zur Beschreibung der unterstützten
  Dateiformate bzw. des Farbstandards verwendet.

## Lizenz

MIT – siehe [`LICENSE`](LICENSE). Alle verwendeten Normen, Standards und
Fremdkomponenten (Bravura/SMuFL, jsPDF, Dateiformate) wurden auf ihre
Lizenzfolgen geprüft (Stand Dezember 2026); die Farbcodierung folgt einem
nicht protecteten De-facto-Standard.
