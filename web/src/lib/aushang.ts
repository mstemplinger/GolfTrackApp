import "server-only";

import type { CourseTheme } from "@/lib/courseThemes";
import { PRINT_LOOKS, bodyStack, displayStack } from "@/lib/printThemes";

/**
 * Der Aushang für Gäste: wie GolfTrack geht, in den Sprachen, die der
 * Betreiber auswählt, plus QR-Code. Ergebnis ist ein HTML-Dokument mit festen
 * Seitenmaßen, aus dem `app/qr/[slug]/aushang` ein PDF druckt.
 *
 * Aufteilung:
 * - eine Sprache: A4 hochkant, eine Seite;
 * - zwei oder drei: A4 quer, Sprachen untereinander neben dem Code;
 * - mehr: so viele Querblätter wie nötig, gleichmäßig verteilt (4 → 2+2,
 *   5 → 3+2, 7 → 3+2+2). Jedes Blatt trägt den Code, damit jedes für sich
 *   aufgehängt werden kann.
 *
 * Das Blatt trägt das Theme der Anlage (`lib/printThemes.ts`): klassisch
 * grün, Schwarzlicht mit Neonröhren oder Abenteuer mit Pergament und
 * Holzschild. Aufbau und Text bleiben gleich, nur Farben, Schrift und Zierde
 * wechseln.
 */

export const SPRACHEN = ["de", "en", "it", "fr", "es", "pl", "cz"] as const;
export type Sprache = (typeof SPRACHEN)[number];

/** Höchstens so viele Sprachen passen lesbar auf ein Querblatt. */
const PRO_BLATT = 3;

type Art = "minigolf" | "golf";

interface Texte {
  code: string;
  titel: string;
  schritte: (art: Art) => [string, string, string];
  scannen: string;
  untertitel: string;
  gratis: string;
  fuss: string;
  bahnen: (art: Art) => string;
}

const TEXTE: Record<Sprache, Texte> = {
  de: {
    code: "DE",
    titel: "So funktioniert GolfTrack",
    schritte: (art) => [
      "QR-Code mit der Kamera scannen.",
      "GolfTrack öffnen: auf dem iPhone ohne Installation, auf Android im Browser.",
      `Spieler eintragen und Schläge ${art === "golf" ? "Loch für Loch" : "Bahn für Bahn"} antippen. Die Rangliste rechnet sich selbst.`,
    ],
    scannen: "Scannen",
    untertitel: "Digitale Zählkarte",
    gratis: "KOSTENLOS",
    fuss: "Kein Zettel, kein Bleistift",
    bahnen: (art) => (art === "golf" ? "Löcher" : "Bahnen"),
  },
  en: {
    code: "EN",
    titel: "How GolfTrack works",
    schritte: () => [
      "Point your camera at the QR code.",
      "Open GolfTrack: no install needed on iPhone, in the browser on Android.",
      "Add the players and tap in your strokes hole by hole. The leaderboard adds itself up.",
    ],
    scannen: "Scan",
    untertitel: "Digital scorecard",
    gratis: "FREE",
    fuss: "No paper, no pencil",
    bahnen: () => "holes",
  },
  it: {
    code: "IT",
    titel: "Come funziona GolfTrack",
    schritte: () => [
      "Inquadra il codice QR con la fotocamera.",
      "Apri GolfTrack: su iPhone senza installare nulla, su Android nel browser.",
      "Inserisci i giocatori e segna i colpi buca per buca. La classifica si calcola da sola.",
    ],
    scannen: "Scansiona",
    untertitel: "Scorecard digitale",
    gratis: "GRATIS",
    fuss: "Niente carta, niente matita",
    bahnen: () => "buche",
  },
  fr: {
    code: "FR",
    titel: "Comment fonctionne GolfTrack",
    schritte: () => [
      "Scannez le code QR avec l’appareil photo.",
      "Ouvrez GolfTrack : sans installation sur iPhone, dans le navigateur sur Android.",
      "Ajoutez les joueurs et notez les coups trou par trou. Le classement se calcule tout seul.",
    ],
    scannen: "Scanner",
    untertitel: "Carte de score numérique",
    gratis: "GRATUIT",
    fuss: "Ni papier, ni crayon",
    bahnen: () => "trous",
  },
  es: {
    code: "ES",
    titel: "Cómo funciona GolfTrack",
    schritte: () => [
      "Escanea el código QR con la cámara.",
      "Abre GolfTrack: sin instalar nada en iPhone, en el navegador en Android.",
      "Añade a los jugadores y anota los golpes hoyo a hoyo. La clasificación se calcula sola.",
    ],
    scannen: "Escanear",
    untertitel: "Tarjeta de puntuación digital",
    gratis: "GRATIS",
    fuss: "Sin papel, sin lápiz",
    bahnen: () => "hoyos",
  },
  pl: {
    code: "PL",
    titel: "Jak działa GolfTrack",
    schritte: (art) => [
      "Zeskanuj kod QR aparatem.",
      "Otwórz GolfTrack: na iPhonie bez instalacji, na Androidzie w przeglądarce.",
      `Dodaj graczy i wpisuj uderzenia ${art === "golf" ? "dołek po dołku" : "tor po torze"}. Ranking liczy się sam.`,
    ],
    scannen: "Zeskanuj",
    untertitel: "Cyfrowa karta wyników",
    gratis: "ZA DARMO",
    fuss: "Bez kartki, bez ołówka",
    bahnen: (art) => (art === "golf" ? "dołków" : "torów"),
  },
  cz: {
    code: "CZ",
    titel: "Jak funguje GolfTrack",
    schritte: (art) => [
      "Naskenujte QR kód fotoaparátem.",
      "Otevřete GolfTrack: na iPhonu bez instalace, na Androidu v prohlížeči.",
      `Přidejte hráče a zapisujte údery ${art === "golf" ? "jamku po jamce" : "dráhu po dráze"}. Pořadí se spočítá samo.`,
    ],
    scannen: "Naskenujte",
    untertitel: "Digitální skórkarta",
    gratis: "ZDARMA",
    fuss: "Bez papíru, bez tužky",
    bahnen: (art) => (art === "golf" ? "jamek" : "drah"),
  },
};

/** Liest die gewählten Sprachen aus der Adresse, in fester Reihenfolge des Formulars. */
export function spracheAusListe(werte: string[]): Sprache[] {
  const gewaehlt = new Set(
    werte.flatMap((wert) => wert.split(",")).map((wert) => wert.trim().toLowerCase()),
  );
  // „cs“ ist der ISO-Code, „cz“ das, was auf dem Blatt steht – beides gilt.
  if (gewaehlt.has("cs")) gewaehlt.add("cz");
  return SPRACHEN.filter((sprache) => gewaehlt.has(sprache));
}

/** Vorauswahl: Landessprache der Anlage, dazu Deutsch und Englisch. */
export function vorauswahl(land: string): Sprache[] {
  const landessprache: Record<string, Sprache> = {
    DE: "de", AT: "de", CH: "de", IT: "it", FR: "fr", ES: "es", PL: "pl", CZ: "cz",
    GB: "en", IE: "en", US: "en",
  };
  const erste = landessprache[land.toUpperCase()];
  return spracheAusListe([erste, "de", "en"].filter(Boolean) as string[]).sort((a, b) =>
    a === erste ? -1 : b === erste ? 1 : 0,
  );
}

/** Verteilt n Sprachen gleichmäßig auf so wenige Blätter wie möglich. */
export function blaetter(sprachen: Sprache[]): Sprache[][] {
  const anzahl = Math.max(1, Math.ceil(sprachen.length / PRO_BLATT));
  const basis = Math.floor(sprachen.length / anzahl);
  const rest = sprachen.length % anzahl;
  const ergebnis: Sprache[][] = [];
  let start = 0;
  for (let i = 0; i < anzahl; i += 1) {
    const groesse = basis + (i < rest ? 1 : 0);
    ergebnis.push(sprachen.slice(start, start + groesse));
    start += groesse;
  }
  return ergebnis;
}

/* ── Flaggen ─────────────────────────────────────────────────────────── */

// Als SVG, nicht als Emoji: Emoji-Flaggen rendert Chromium im PDF nicht
// zuverlässig.
function flagge(sprache: Sprache): string {
  const streifenQuer = (farben: string[]) =>
    farben
      .map((farbe, i) => `<rect y="${(i * 20) / farben.length}" width="30" height="${20 / farben.length + 0.1}" fill="${farbe}"/>`)
      .join("");
  const streifenHoch = (farben: string[]) =>
    farben.map((farbe, i) => `<rect x="${i * 10}" width="10.1" height="20" fill="${farbe}"/>`).join("");

  const inhalt: Record<Sprache, string> = {
    de: streifenQuer(["#000000", "#DD0000", "#FFCE00"]),
    it: streifenHoch(["#009246", "#FFFFFF", "#CE2B37"]),
    fr: streifenHoch(["#0055A4", "#FFFFFF", "#EF4135"]),
    es: `<rect width="30" height="20" fill="#AA151B"/><rect y="5" width="30" height="10" fill="#F1BF00"/>`,
    pl: streifenQuer(["#FFFFFF", "#DC143C"]),
    cz: `${streifenQuer(["#FFFFFF", "#D7141A"])}<path d="M0 0L15 10L0 20Z" fill="#11457E"/>`,
    en: `<rect width="30" height="20" fill="#012169"/>
      <path d="M0 0L30 20M30 0L0 20" stroke="#fff" stroke-width="4"/>
      <path d="M0 0L30 20M30 0L0 20" stroke="#C8102E" stroke-width="1.4"/>
      <path d="M15 0V20M0 10H30" stroke="#fff" stroke-width="6"/>
      <path d="M15 0V20M0 10H30" stroke="#C8102E" stroke-width="3.4"/>`,
  };
  return `<svg class="flag" viewBox="0 0 30 20" preserveAspectRatio="none">${inhalt[sprache]}</svg>`;
}

/* ── Dokument ────────────────────────────────────────────────────────── */

function esc(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/** Farben als CSS-Variablen – die Grundregeln unten gelten für jedes Theme. */
function farbVariablen(theme: CourseTheme): string {
  const look = PRINT_LOOKS[theme];
  return `:root {
    --page: ${look.page}; --text: ${look.text}; --muted: ${look.muted}; --soft: ${look.soft};
    --faint: ${look.faint}; --rule: ${look.rule}; --card: ${look.card}; --card-line: ${look.cardLine};
    --panel: ${look.panel}; --panel-line: ${look.panelLine}; --accent: ${look.accent};
    --accent-ink: ${look.accentInk}; --label: ${look.label}; --course: ${look.courseName};
    --qr-light: ${look.qrLight}; --flag-line: ${look.flagLine};
    --body-font: ${bodyStack(look)}; --display-font: ${displayStack(look)};
  }`;
}

/**
 * Leuchten ohne Weichzeichner. Weiche Schatten (`blur`) legt Chrome im PDF als
 * halbtransparente Bilder ab, und die Vorschau auf dem Mac – wie viele Drucker –
 * zeigt sie als volle Farbkästen. Deshalb leuchtet hier nichts weich: Ein Schein
 * besteht aus scharfen Kopien in vorab gemischten, deckenden Farben, rundherum
 * versetzt. Das sieht in jedem Programm und auf jedem Drucker gleich aus.
 */
function schein(ringe: { radius: number; farbe: string }[]): string {
  const richtungen = 16;
  return ringe
    .flatMap(({ radius, farbe }) =>
      Array.from({ length: richtungen }, (_, i) => {
        const winkel = (i / richtungen) * 2 * Math.PI;
        return `${(Math.cos(winkel) * radius).toFixed(2)}mm ${(Math.sin(winkel) * radius).toFixed(2)}mm 0 ${farbe}`;
      }),
    )
    .join(", ");
}

/**
 * Was ein Theme über die Farben hinaus anders macht. Klassisch: nichts.
 *
 * Schwarzlicht: Platzname als Leuchtröhre (pinke Kontur, gestufter Schein),
 * Nummern als Ringe in drei Neonfarben, Code-Feld mit Cyan-Rahmen. Alle
 * Scheine sind scharfe Ringe in Farben, die auf dem dunklen Grund vorgemischt
 * sind (siehe `schein`). Tilt Neon gibt es nur in einem Schnitt – fett gesetzt
 * sähe sie verschmiert aus, daher überall Gewicht 400.
 *
 * Abenteuer: Platzname auf einem Holzschild mit Nägeln, Karten mit
 * Tintenrand, gestrichelte Route als Trennlinie, Code-Feld wie ein
 * Kartenausschnitt: unten führt ein gestrichelter Pfad zum roten X.
 */
const THEME_CSS: Record<CourseTheme, string> = {
  classic: "",
  neon: `
  .course .c-name { font-family:var(--display-font); font-weight:400; letter-spacing:0;
    -webkit-text-stroke:.3mm #FF3EC8; paint-order:stroke fill;
    text-shadow:${schein([
      { radius: 0.45, farbe: "#7A2068" },
      { radius: 0.9, farbe: "#42143F" },
    ])}; }
  .lang-title, .scan { font-family:var(--display-font); font-weight:400; letter-spacing:0; }
  .rule { height:.5mm; }
  .lang { box-shadow:inset 0 0 0 .3mm var(--card-line); }
  .num { background:transparent; border:.45mm solid currentColor; font-weight:700; }
  .steps li:nth-child(1) .num { color:#2EF2FF; box-shadow:0 0 0 .35mm #1C5C6F, 0 0 0 .7mm #17354A; }
  .steps li:nth-child(2) .num { color:#FF7BDA; box-shadow:0 0 0 .35mm #653362, 0 0 0 .7mm #3D2043; }
  .steps li:nth-child(3) .num { color:#FFE14D; box-shadow:0 0 0 .35mm #655731, 0 0 0 .7mm #3D322A; }
  .right { box-shadow:inset 0 0 0 .5mm var(--panel-line), inset 0 0 0 1.1mm #48184A,
    0 0 0 .6mm #54184C, 0 0 0 1.3mm #2F0F32; }
  .qr { box-shadow:0 0 0 .7mm #2EF2FF, 0 0 0 1.3mm #1D5D72, 0 0 0 2mm #19364D; }
  .free { box-shadow:0 0 0 .5mm #661E5F, 0 0 0 1.1mm #3E1643; }`,
  adventure: `
  .wordmark .name { font-weight:800; }
  /* Alegreya Sans hat kleinere Kleinbuchstaben als die Systemschrift – bei
     einer oder zwei Sprachen etwas größer gesetzt. Bei drei Sprachen bleibt die
     Grundgröße, sonst läuft Tschechisch aus der Karte. */
  .zwei .txt { font-size:5.5mm; }
  .hoch .txt { font-size:5.2mm; }
  .course { position:relative; border:.6mm solid #3E2612; border-radius:2.4mm; padding:3.4mm 8mm 3.6mm;
    background-color:#6B4423;
    background-image:repeating-linear-gradient(0deg, #6B4423 0 1.9mm, #633E1F 1.9mm 2.1mm, #704826 2.1mm 4mm, #66411F 4mm 4.2mm);
    box-shadow:0 1.2mm 0 #3E26124D; }
  .course::before, .course::after { content:""; position:absolute; top:50%; width:2.2mm; height:2.2mm; margin-top:-1.1mm;
    border-radius:50%; background:radial-gradient(circle at 35% 35%, #E4D3AA 0%, #C9B48A 45%, #7D6A45 100%); }
  .course::before { left:2.6mm; }
  .course::after { right:2.6mm; }
  .course .c-name { font-family:var(--display-font); font-weight:400; letter-spacing:0; color:#F6E7C1;
    text-shadow:0 .5mm 0 #2E1A0A; }
  .course .c-meta { color:#EADCB9; }
  .lang-title, .scan { font-family:var(--display-font); font-weight:400; letter-spacing:0; }
  .rule { height:0; background:none; border-top:.5mm dashed var(--rule); }
  .lang { border-radius:2.6mm; box-shadow:inset 0 0 0 .35mm var(--card-line), 0 .8mm 0 #5A3E2226; }
  .num { box-shadow:0 .5mm 0 #1E3F27; }
  .right { position:relative; border-radius:3mm; box-shadow:inset 0 0 0 .5mm var(--panel-line);
    outline:.35mm dashed #5A3E22AA; outline-offset:-2.8mm; }
  .right::after { content:""; position:absolute; right:6mm; bottom:3.8mm; width:6.6mm; height:6.6mm;
    background:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 10'%3E%3Cpath d='M1.5 1.5L8.5 8.5M8.5 1.5L1.5 8.5' stroke='%23A8321E' stroke-width='2' stroke-linecap='round'/%3E%3C/svg%3E") center / contain no-repeat; }
  .qr { box-shadow:0 0 0 .45mm #5A3E22; }
  .free { box-shadow:0 .7mm 0 #1E3F27; }
  /* Pfad zum X: im unteren Streifen des Code-Felds, unter der Adresse. Die
     Linie wird mit dem Feld breiter, Strich und Lücken bleiben gleich lang. */
  .route { position:absolute; left:6.5mm; right:13.6mm; bottom:4.6mm; height:5mm; }
  .route::before { content:""; position:absolute; left:-1.3mm; top:50%; width:2.6mm; height:2.6mm; margin-top:-1.3mm;
    border-radius:50%; border:.45mm solid #5A3E22; background:var(--panel); }
  .route svg { display:block; width:100%; height:100%; overflow:visible; }
  .route path { fill:none; stroke:#5A3E22; stroke-width:1.7; stroke-dasharray:5 4; stroke-linecap:round;
    vector-effect:non-scaling-stroke; }
  /* Im Hochformat sitzt die Adresse sonst zu dicht über dem Pfad. */
  .hoch .right { padding-bottom:14mm; }`,
};

/** Gestrichelter Pfad zum X – nur im Abenteuer-Theme, siehe `THEME_CSS`. */
const PFAD = `<div class="route" aria-hidden="true"><svg viewBox="0 0 100 10" preserveAspectRatio="none">
          <path d="M0 5C6 1 12 9 19 5S32 1 39 5S52 9 59 5S72 1 79 5S93 9 100 5"/></svg></div>`;

export interface AushangDaten {
  name: string;
  ort: string;
  bahnen: number;
  art: Art;
  link: string;
  qrDataUrl: string;
  logoDataUrl: string | null;
  sprachen: Sprache[];
  /** Erscheinungsbild der Anlage. */
  theme: CourseTheme;
  /** Eingebettete Schriften des Themes (`printFontFaces`). */
  schriften: string;
  /** Druckknopf oben einblenden – nur für die HTML-Ausweichfassung. */
  druckknopf?: boolean;
}

export function aushangHtml(daten: AushangDaten): string {
  const hoch = daten.sprachen.length === 1;
  const seiten = blaetter(daten.sprachen);
  const linkKurz = daten.link.replace(/^https:\/\//, "");
  const [breite, hoehe] = hoch ? [210, 297] : [297, 210];

  const kopf = (texte: Texte[]) => {
    const meta = [daten.ort, daten.bahnen ? `${daten.bahnen} ${texte.map((t) => t.bahnen(daten.art)).filter((w, i, a) => a.indexOf(w) === i).join(" · ")}` : ""]
      .filter(Boolean)
      .join("  ·  ");
    return `
    <div class="header">
      <div class="badge-icon">${daten.logoDataUrl ? `<img src="${daten.logoDataUrl}">` : ""}</div>
      <div class="wordmark">
        <div class="name">GolfTrack</div>
        <div class="sub">${texte.map((t) => esc(t.untertitel)).join(" · ")}</div>
      </div>
      <div class="course">
        <div class="c-name">${esc(daten.name)}</div>
        ${meta ? `<div class="c-meta">${esc(meta)}</div>` : ""}
      </div>
    </div>`;
  };

  const karte = (sprache: Sprache) => {
    const t = TEXTE[sprache];
    return `
      <section class="lang">
        <div class="lang-head">${flagge(sprache)}<span class="lang-code">${t.code}</span><span class="lang-title">${esc(t.titel)}</span></div>
        <ol class="steps">
          ${t.schritte(daten.art).map((s, i) => `<li><span class="num">${i + 1}</span><span class="txt">${esc(s)}</span></li>`).join("")}
        </ol>
      </section>`;
  };

  const qrKarte = (texte: Texte[]) => `
      <div class="right">
        <div class="scan">${texte.map((t) => esc(t.scannen)).join('<span class="sep">·</span>')}</div>
        <div class="qr"><img src="${daten.qrDataUrl}"></div>
        <div class="free">${[...new Set(texte.map((t) => t.gratis))].map(esc).join(" · ")}</div>
        <div class="link">${esc(linkKurz)}</div>
        ${daten.theme === "adventure" ? PFAD : ""}
      </div>`;

  const seite = (sprachen: Sprache[]) => {
    const texte = sprachen.map((s) => TEXTE[s]);
    return `
  <div class="page${sprachen.length === 2 ? " zwei" : ""}">
    <div class="frame">
      ${kopf(texte)}
      <div class="rule"></div>
      <div class="main">
        <div class="left">${sprachen.map(karte).join("")}</div>
        ${qrKarte(texte)}
      </div>
      <div class="footer">
        <span>${texte.map((t) => esc(t.fuss)).join(" · ")}</span>
        <span>golftrack.app</span>
      </div>
    </div>
  </div>`;
  };

  return `<!doctype html><html><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(daten.name)} · GolfTrack-Aushang</title>
<style>
  ${daten.schriften}
  ${farbVariablen(daten.theme)}
  * { margin:0; padding:0; box-sizing:border-box; }
  @page { size: ${breite}mm ${hoehe}mm; margin: 0; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body {
    font-family: var(--body-font);
    color:var(--text); -webkit-font-smoothing:antialiased; background:#555;
  }
  .page {
    position:relative; width:${breite}mm; height:${hoehe}mm; overflow:hidden;
    break-after: page; page-break-after: always;
    /* Deckender Verlauf ohne Transparenz-Layer – sonst Banding im PDF. */
    background:var(--page);
  }
  .page:last-child { break-after: auto; page-break-after: auto; }
  .frame { position:absolute; inset:0; display:flex; flex-direction:column; padding:11mm 13mm 9mm; }

  .header { display:flex; align-items:center; gap:4.5mm; }
  .badge-icon { width:17mm; height:17mm; border-radius:4.2mm; overflow:hidden; flex:0 0 auto; }
  .badge-icon img { width:100%; height:100%; object-fit:cover; display:block; }
  .wordmark .name { font-size:10mm; font-weight:800; letter-spacing:-.35mm; line-height:1; }
  .wordmark .sub { font-size:3.9mm; font-weight:600; color:var(--muted); margin-top:1.2mm; }
  .course { margin-left:auto; text-align:right; }
  .course .c-name { font-size:8.4mm; font-weight:800; letter-spacing:-.3mm; line-height:1.05; color:var(--course); }
  .course .c-meta { font-size:3.8mm; font-weight:600; color:var(--muted); margin-top:1.4mm; }

  .rule { height:.35mm; background:var(--rule); margin:5mm 0; }

  .main { flex:1 1 auto; display:flex; gap:9mm; min-height:0; }
  .left { flex:1 1 0; display:flex; flex-direction:column; gap:4mm; }
  .lang { flex:1 1 0; display:flex; flex-direction:column; justify-content:center;
    background:var(--card); border-radius:4.6mm; padding:3.6mm 5mm 3.8mm;
    box-shadow:inset 0 0 0 .3mm var(--card-line); }
  .lang-head { display:flex; align-items:center; gap:2.6mm; }
  .flag { width:7.2mm; height:4.8mm; border-radius:.8mm; flex:0 0 auto; display:block;
    box-shadow:0 0 0 .25mm var(--flag-line); }
  .lang-code { font-size:3.3mm; font-weight:800; letter-spacing:.4mm; color:var(--label); }
  .lang-title { font-size:6mm; font-weight:800; letter-spacing:-.15mm; }
  .steps { list-style:none; margin-top:3.2mm; display:flex; gap:3.6mm; }
  .steps li { flex:1 1 0; display:flex; gap:2.2mm; align-items:flex-start; }
  .num { flex:0 0 auto; width:6.2mm; height:6.2mm; border-radius:50%; background:var(--accent); color:var(--accent-ink);
    font-size:3.4mm; font-weight:800; display:flex; align-items:center; justify-content:center; margin-top:.2mm; }
  .txt { font-size:4.15mm; font-weight:500; line-height:1.32; color:var(--soft); }

  .right { flex:0 0 98mm; display:flex; flex-direction:column; align-items:center; justify-content:center;
    background:var(--panel); border-radius:6mm; padding:6mm 7mm;
    box-shadow:inset 0 0 0 .5mm var(--panel-line); }
  .scan { font-size:6.4mm; font-weight:800; letter-spacing:-.2mm; text-align:center; line-height:1.15; }
  .scan .sep { color:var(--accent); font-weight:700; padding:0 1.2mm; }
  .qr { margin-top:4.6mm; width:76mm; height:76mm; background:var(--qr-light); border-radius:4mm; padding:3.2mm; }
  .qr img { width:100%; height:100%; display:block; image-rendering:pixelated; }
  .free { margin-top:4.6mm; background:var(--accent); color:var(--accent-ink); padding:1.8mm 4.4mm;
    border-radius:100px; font-size:3.6mm; font-weight:800; letter-spacing:.25mm; text-align:center; }
  .link { margin-top:3mm; font-size:3.4mm; font-weight:600; color:var(--muted); }
  .footer { margin-top:4.5mm; display:flex; justify-content:space-between; font-size:3.2mm; font-weight:500;
    color:var(--faint); }

  /* Zwei Sprachen auf einem Querblatt: mehr Platz, größere Schrift. */
  .zwei .lang { padding:5mm 6mm; }
  .zwei .lang-title { font-size:7.2mm; }
  .zwei .steps { margin-top:4.5mm; gap:5mm; }
  .zwei .num { width:7.4mm; height:7.4mm; font-size:4mm; }
  .zwei .txt { font-size:5.1mm; }

  /* Hochformat mit einer Sprache: alles untereinander, der Code groß. */
  .hoch .header { flex-wrap:wrap; }
  .hoch .course { margin-left:0; text-align:left; flex:1 0 100%; margin-top:7mm; }
  .hoch .course .c-name { font-size:11mm; }
  .hoch .main { flex-direction:column; gap:7mm; }
  .hoch .left { flex:0 0 auto; }
  .hoch .lang { padding:6mm 7mm; }
  .hoch .lang-title { font-size:7mm; }
  .hoch .steps { flex-direction:column; gap:3.4mm; margin-top:5mm; }
  .hoch .txt { font-size:4.8mm; }
  .hoch .right { flex:1 1 auto; }
  .hoch .scan { font-size:8mm; }
  .hoch .qr { width:96mm; height:96mm; }

  .druck { position:fixed; top:12px; right:12px; z-index:9; font:600 15px/1 -apple-system, sans-serif;
    background:var(--accent); color:var(--accent-ink); border:0; border-radius:999px; padding:12px 20px; cursor:pointer; }
  @media screen { .page { margin:16px auto; box-shadow:0 4px 24px rgba(0,0,0,.4); } }
  @media print { .druck { display:none; } body { background:none; } }
${THEME_CSS[daten.theme]}
</style></head><body class="${hoch ? "hoch" : "quer"}">
${daten.druckknopf ? `<button class="druck" onclick="window.print()">Als PDF speichern</button>` : ""}
${seiten.map(seite).join("")}
</body></html>`;
}
