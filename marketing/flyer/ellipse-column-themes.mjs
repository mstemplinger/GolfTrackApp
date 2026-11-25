#!/usr/bin/env node
// GolfTrack – Werbesäulen (Flyeralarm „Werbesäulen Ellipse“, Wellpappe) im Look der Anlagen-Themes.
// Gegenstück zu ellipse-column.mjs, aber für Minigolfanlagen mit eigenem Erscheinungsbild:
//   neon       60×180 cm  Schwarzlicht – fast schwarz, Leuchtröhren in Pink/Cyan, Tilt Neon
//   abenteuer  60×180 cm  Abenteuer    – Pergament, Holzschild, Schatzkarten-Route zum roten X, Rye
// Farben wie web/src/lib/printThemes.ts (PRINT_LOOKS neon/adventure), Schriften aus web/assets/fonts.
//
// Gleiche Säulenregeln wie ellipse-column.mjs: echte cm, Wichtiges in den mittleren 80 % der Breite,
// QR 12 cm ÜBER dem Mittelfalz, unterste ~26 cm ruhige Fläche.
// PDF-Falle: kein Weichzeichner (box-/text-shadow mit Blur, filter:blur) – Chrome legt ihn im PDF als
// halbtransparentes Bild ab, die Vorschau zeigt Farbkästen. Leuchten deshalb nur als scharfe Ringe
// in vorgemischten deckenden Farben (wie schein() in web/src/lib/aushang.ts).
//
// Der QR führt direkt in die Zählkarte der Anlage: play.golftrack.app/p/<slug>.
// Ohne --slug zeigen die Säulen auf die Demo-Anlagen (demo = Neon, demo-abenteuer = Abenteuer) –
// zum Zeigen gut, zum Aufstellen bei einer echten Anlage immer mit --slug erzeugen.
//
// Aufruf:  node ellipse-column-themes.mjs [--only=neon|abenteuer] [--slug=<anlage>] [--bleed=3]
// Ausgabe: out/ellipsensaeule/GolfTrack-Saeule-<id>-60x180-<vorne|hinten>[-<slug>][-Beschnitt].pdf
//          out/ellipsensaeule/tex/<id>-<vorne|hinten>.png   (Textur 20 px/cm für ellipse-column-3d.py)
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer";
import QRCode from "qrcode";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const arg = (k, d) => (process.argv.find((a) => a.startsWith(`--${k}=`)) || "").split("=")[1] ?? d;
const BLEED_MM = Number(arg("bleed", "0"));
const ONLY = arg("only", "");
const SLUG = arg("slug", "");
const PX_PER_CM = 20;

const b64 = (p) => fs.readFileSync(p).toString("base64");
const logoB64 = b64(path.join(__dirname, "logo.png"));
const shot = (name) => b64(path.join(__dirname, "..", "screenshots", "themes", `${name}.jpg`));
const FONTS = path.join(__dirname, "..", "..", "web", "assets", "fonts");

// Eingebettete Schriften (OFL) – Teilmengen wie bei Google Fonts.
const SUBSETS = [
  ["latin", "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2212"],
  ["latin-ext", "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1E00-1E9F, U+20A0-20AB, U+20AD-20C4"],
];
const face = (family, weight, file) =>
  SUBSETS.map(([suffix, range]) => {
    const p = path.join(FONTS, `${file}-${suffix}.woff2`);
    return `@font-face{font-family:"${family}";font-weight:${weight};font-style:normal;src:url(data:font/woff2;base64,${b64(p)}) format("woff2");unicode-range:${range};}`;
  }).join("\n");

const svg = (paths, sw = 1.8) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
const ICON = {
  scan: svg(`<path d="M4 8V5.5A1.5 1.5 0 0 1 5.5 4H8"/><path d="M16 4h2.5A1.5 1.5 0 0 1 20 5.5V8"/><path d="M20 16v2.5a1.5 1.5 0 0 1-1.5 1.5H16"/><path d="M8 20H5.5A1.5 1.5 0 0 1 4 18.5V16"/><path d="M4 12h16"/>`),
  friends: svg(`<circle cx="9" cy="8.6" r="3"/><path d="M3.8 19c.6-3 2.7-4.6 5.2-4.6s4.6 1.6 5.2 4.6"/><circle cx="16.4" cy="9.6" r="2.4"/><path d="M15.6 14.5c2.3 0 4 1.3 4.6 4"/>`),
  trophy: svg(`<path d="M8 4.5h8v5a4 4 0 0 1-8 0Z"/><path d="M8 6.5H5.2c0 2.6 1.2 4 2.9 4.3"/><path d="M16 6.5h2.8c0 2.6-1.2 4-2.9 4.3"/><path d="M12 13.5v3.2"/><path d="M8.5 19.8h7l-.8-3.1H9.3Z"/>`),
  map: svg(`<path d="M3.5 6.5 9 4.5l6 2 5.5-2v13l-5.5 2-6-2-5.5 2Z"/><path d="M9 4.5v13"/><path d="M15 6.5v13"/>`),
};

// Leuchten ohne Weichzeichner: Ringe in alle Richtungen, scharf, deckend.
function schein(ringe) {
  const n = 16;
  return ringe
    .flatMap(({ r, c }) =>
      Array.from({ length: n }, (_, i) => {
        const a = (i / n) * 2 * Math.PI;
        return `${(Math.cos(a) * r).toFixed(3)}cm ${(Math.sin(a) * r).toFixed(3)}cm 0 ${c}`;
      }),
    )
    .join(",");
}
// Röhre um eine Fläche: Kern + zwei Schein-Ringe außen (und innen).
const roehre = (kern, s1, s2, d = 0.22) =>
  `0 0 0 ${d}cm ${kern}, 0 0 0 ${d * 2.4}cm ${s1}, 0 0 0 ${d * 4}cm ${s2}, inset 0 0 0 ${d * 1.4}cm ${s1}`;

const N = {
  bg: "linear-gradient(180deg,#1C0B30 0%,#0D0820 40%,#07050F 100%)",
  ink: "#07050F", text: "#F4F1FF", muted: "#A79FC4", soft: "#DCD6F2",
  pink: "#FF3EC8", pinkCore: "#FFD2F1", pinkS1: "#7A2068", pinkS2: "#3A1236",
  cyan: "#2EF2FF", cyanCore: "#D8FDFF", cyanS1: "#1C5C6F", cyanS2: "#13283A",
  yellow: "#FFE14D", yellowS1: "#655731", yellowS2: "#2E2726",
  panel: "#140D26",
};
const A = {
  bg: "linear-gradient(180deg,#F3E8CB 0%,#E9DAB4 45%,#DCC793 100%)",
  ink: "#2E2114", muted: "#6B5535", wood: "#7A5230", woodDark: "#4E321B", woodLine: "#5C3B20",
  green: "#2F5D3A", greenDark: "#1F4227", card: "#F6EEDA", line: "#5A3E22", red: "#B3362A", gold: "#C9A035", paper: "#FBF6EA",
};

const MOTIFS = [
  { id: "neon", W: 60, H: 180, slug: SLUG || "demo", front: neonFront, back: neonBack },
  { id: "abenteuer", W: 60, H: 180, slug: SLUG || "demo-abenteuer", front: adventureFront, back: adventureBack },
];

const base = (W, H, b, bg, color, body) => `
  * { margin:0; padding:0; box-sizing:border-box; }
  @page { size:${W + 2 * b}cm ${H + 2 * b}cm; margin:0; }
  html, body { width:${W + 2 * b}cm; height:${H + 2 * b}cm; }
  body { font-family:${body}; -webkit-font-smoothing:antialiased; color:${color}; background:${bg}; }
  .page { position:relative; width:${W + 2 * b}cm; height:${H + 2 * b}cm; overflow:hidden; }
  .safe { position:absolute; left:${b + W * 0.1}cm; right:${b + W * 0.1}cm; top:${b}cm; bottom:${b}cm; }
  .abs { position:absolute; }
  .logo { border-radius:22%; overflow:hidden; }
  .logo img, .qr img, .phone img { width:100%; height:100%; display:block; }
  .phone { position:absolute; aspect-ratio:780/1688; border-radius:3.6cm; padding:0.6cm; }
  .phone img { border-radius:3cm; }
`;
const SYS = `-apple-system,"SF Pro Text","Helvetica Neue",Arial,sans-serif`;

// Gemeinsame Maße: QR 12 cm über dem Falz, Grasnarbe/Boden ab H-26.
function geo(W, H) {
  const fold = H / 2;
  const qrSize = Math.min(W * 0.36, 21);
  const qrTop = fold - 12 - qrSize;
  const inner = W * 0.8;
  const groundTop = H - 26;
  return { fold, qrSize, qrTop, inner, groundTop };
}

// ---------- Neon (Schwarzlicht) ----------

function neonFront(m, b, qr) {
  const { W, H } = m;
  const { qrSize, qrTop, inner, groundTop } = geo(W, H);
  const phoneW = inner * 0.6;
  const phoneTop = qrTop + qrSize + 7;
  const pinkText = schein([{ r: 0.12, c: N.pinkS1 }, { r: 0.26, c: N.pinkS2 }]);
  const cyanText = schein([{ r: 0.12, c: N.cyanS1 }, { r: 0.26, c: N.cyanS2 }]);
  // Deko: Leuchtringe und Punkte im Hintergrund (Bälle, Löcher), außerhalb der Textflächen
  const deko = [
    [W * 0.82, 15, 3.2, N.yellow, N.yellowS1], [W * 0.88, 104, 2.2, N.cyan, N.cyanS1], [W * 0.06, 112, 2.8, N.pink, N.pinkS1],
    [W * 0.12, 9, 1.6, N.cyan, N.cyanS1], [W * 0.9, 140, 1.4, N.yellow, N.yellowS1],
  ].map(([x, y, d, c, s]) => `<div class="abs" style="left:${b + x - d / 2}cm;top:${b + y - d / 2}cm;width:${d}cm;height:${d}cm;border-radius:50%;box-shadow:inset 0 0 0 0.2cm ${c},0 0 0 0.18cm ${s},inset 0 0 0 0.38cm ${s}"></div>`).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  ${face("Tilt Neon", 400, "tilt-neon-400")}
  ${base(W, H, b, N.bg, N.text, SYS)}
  .neon { font-family:"Tilt Neon",${SYS}; font-weight:400; letter-spacing:0; }
  .head { left:0; right:0; top:6cm; display:flex; align-items:center; gap:1.6cm; }
  .head .logo { width:${W * 0.14}cm; height:${W * 0.14}cm; box-shadow:0 0 0 0.16cm ${N.pinkS1},0 0 0 0.34cm ${N.pinkS2}; }
  .brand { font-size:${W * 0.075}cm; color:${N.pinkCore}; -webkit-text-stroke:0.08cm ${N.pink}; paint-order:stroke fill; text-shadow:${pinkText}; }
  .eyebrow { left:0; right:0; top:${6 + W * 0.14 + 5.5}cm; font-size:${W * 0.033}cm; font-weight:800; letter-spacing:0.3cm; text-transform:uppercase; color:${N.cyan}; }
  .hl { left:0; right:-${W * 0.08}cm; top:${6 + W * 0.14 + 9.5}cm; font-size:7.2cm; line-height:1.02; }
  .hl .p { color:${N.pinkCore}; -webkit-text-stroke:0.1cm ${N.pink}; paint-order:stroke fill; text-shadow:${pinkText}; }
  .hl .c { color:${N.cyanCore}; -webkit-text-stroke:0.1cm ${N.cyan}; paint-order:stroke fill; text-shadow:${cyanText}; }
  .sub { font-family:${SYS}; font-size:${W * 0.036}cm; font-weight:500; line-height:1.32; color:${N.soft}; margin-top:2.2cm; text-shadow:none; }
  .cta { left:-${W * 0.04}cm; right:-${W * 0.04}cm; top:${qrTop - 1.2}cm; display:flex; gap:1.8cm; align-items:center;
         background:${N.panel}; border-radius:2.2cm; padding:1.2cm; box-shadow:${roehre(N.pink, N.pinkS1, N.pinkS2)}; }
  .qr { width:${qrSize}cm; height:${qrSize}cm; flex:0 0 auto; background:#fff; border-radius:1.2cm; padding:0.9cm; }
  .cta-e { font-size:${W * 0.028}cm; font-weight:800; letter-spacing:0.2cm; text-transform:uppercase; color:${N.cyan}; }
  .cta-h { margin-top:0.7cm; font-size:${W * 0.056}cm; line-height:1.04; color:${N.text}; }
  .cta-n { margin-top:1cm; font-size:${W * 0.024}cm; font-weight:600; color:${N.muted}; line-height:1.3; }
  .phone { width:${phoneW}cm; left:${(inner - phoneW) / 2}cm; top:${phoneTop}cm; background:#05030A; box-shadow:${roehre(N.cyan, N.cyanS1, N.cyanS2, 0.2)}; }
  .floor { left:-${W}cm; right:-${W}cm; top:${groundTop + b}cm; bottom:0; background:#0A0716;
           border-radius:50% 50% 0 0 / 3cm 3cm 0 0; box-shadow:inset 0 0.22cm 0 ${N.cyan}, inset 0 0.5cm 0 ${N.cyanS1}, inset 0 0.8cm 0 ${N.cyanS2}; }
  .points { left:-${W * 0.04}cm; right:-${W * 0.04}cm; top:${groundTop + 5}cm; display:flex; justify-content:space-between; gap:1cm; }
  .pt { flex:1 1 0; display:flex; flex-direction:column; align-items:center; gap:0.9cm; text-align:center; }
  .pt-i { width:${W * 0.12}cm; height:${W * 0.12}cm; border-radius:50%; display:flex; align-items:center; justify-content:center; }
  .pt-i svg { width:56%; height:56%; }
  .pt-t { font-size:${W * 0.03}cm; color:${N.text}; line-height:1.1; }
  .url { left:0; right:0; bottom:4.5cm; text-align:center; font-size:${W * 0.03}cm; font-weight:700; color:${N.muted}; letter-spacing:0.05cm; }
</style></head><body><div class="page">
  ${deko}
  <div class="abs floor"></div>
  <div class="safe">
    <div class="phone"><img src="data:image/jpeg;base64,${shot("neon-zaehlen")}"></div>
    <div class="abs head"><div class="logo"><img src="data:image/png;base64,${logoB64}"></div><div class="brand neon">GolfTrack</div></div>
    <div class="abs eyebrow">Schwarzlicht-Minigolf</div>
    <div class="abs hl neon"><span class="p">Im Dunkeln</span><br><span class="c">zählt das</span><br><span class="c">Handy.</span>
      <div class="sub">Code scannen, Namen eintippen, losspielen. Ohne Zettel, ohne Stift.</div></div>
    <div class="abs cta"><div class="qr"><img src="${qr}"></div>
      <div><div class="cta-e">Kostenlos</div><div class="cta-h neon">Scannen &amp;<br>mitzählen.</div><div class="cta-n">Ohne Installation<br>iPhone · Android</div></div></div>
    <div class="abs points">
      ${[[ICON.scan, "Ohne App", N.cyan, N.cyanS1, N.cyanS2], [ICON.friends, "Mit Freunden", N.pink, N.pinkS1, N.pinkS2], [ICON.trophy, "Rangliste", N.yellow, N.yellowS1, N.yellowS2]]
        .map(([i, t, c, s1, s2]) => `<div class="pt"><div class="pt-i" style="color:${c};box-shadow:inset 0 0 0 0.2cm ${c},0 0 0 0.2cm ${s1},0 0 0 0.45cm ${s2},inset 0 0 0 0.42cm ${s1}">${i}</div><div class="pt-t neon">${t}</div></div>`).join("")}
    </div>
    <div class="abs url">golftrack.app</div>
  </div>
</div></body></html>`;
}

function neonBack(m, b, qr) {
  const { W, H } = m;
  const { fold, qrSize } = geo(W, H);
  const wTop = fold + 4, wBot = H - 8, len = wBot - wTop;
  const F = Math.min(len / 4.6, W * 0.42);
  const pinkText = schein([{ r: 0.2, c: N.pinkS1 }, { r: 0.45, c: N.pinkS2 }]);
  const cyanText = schein([{ r: 0.2, c: N.cyanS1 }, { r: 0.45, c: N.cyanS2 }]);
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  ${face("Tilt Neon", 400, "tilt-neon-400")}
  ${base(W, H, b, N.bg, N.text, SYS)}
  .neon { font-family:"Tilt Neon",${SYS}; font-weight:400; }
  .logo.big { left:50%; transform:translateX(-50%); top:7cm; width:${W * 0.3}cm; height:${W * 0.3}cm; box-shadow:0 0 0 0.22cm ${N.pinkS1},0 0 0 0.5cm ${N.pinkS2}; }
  .claim { left:-${W * 0.05}cm; right:-${W * 0.05}cm; top:${7 + W * 0.3 + 4.5}cm; text-align:center; font-size:${W * 0.07}cm; line-height:1.08; color:${N.text}; }
  .claim .c { display:block; color:${N.cyanCore}; -webkit-text-stroke:0.07cm ${N.cyan}; paint-order:stroke fill; text-shadow:${schein([{ r: 0.1, c: N.cyanS1 }, { r: 0.22, c: N.cyanS2 }])}; }
  .qrbox { left:50%; transform:translateX(-50%); top:${fold - 12 - qrSize}cm; display:flex; flex-direction:column; align-items:center; gap:1.3cm; }
  .qr { width:${qrSize}cm; height:${qrSize}cm; background:#fff; border-radius:1.2cm; padding:0.9cm; box-shadow:${roehre(N.pink, N.pinkS1, N.pinkS2, 0.24)}; }
  .qr-l { font-size:${W * 0.04}cm; color:${N.text}; margin-top:0.6cm; }
  .word { left:50%; top:${b + (wTop + wBot) / 2}cm; width:${len}cm; transform:translate(-50%,-50%) rotate(-90deg);
          text-align:center; font-size:${F}cm; line-height:1; white-space:nowrap; letter-spacing:0; }
  .word .p { color:${N.pinkCore}; -webkit-text-stroke:0.16cm ${N.pink}; paint-order:stroke fill; text-shadow:${pinkText}; }
  .word .c { color:${N.cyanCore}; -webkit-text-stroke:0.16cm ${N.cyan}; paint-order:stroke fill; text-shadow:${cyanText}; }
</style></head><body><div class="page">
  <div class="abs word neon"><span class="p">Golf</span><span class="c">Track</span></div>
  <div class="safe">
    <div class="abs logo big"><img src="data:image/png;base64,${logoB64}"></div>
    <div class="abs claim neon">Minigolf im Schwarzlicht.<span class="c">Jeder Schlag gezählt.</span></div>
    <div class="abs qrbox"><div class="qr"><img src="${qr}"></div><div class="qr-l neon">Scannen &amp; mitzählen</div></div>
  </div>
</div></body></html>`;
}

// ---------- Abenteuer ----------

// Holzschild mit Brettfugen und Nägeln (deckend, keine Schatten mit Blur).
const plank = (h) =>
  `background:linear-gradient(180deg,${A.wood} 0%,${A.wood} 31%,${A.woodLine} 31%,${A.woodLine} 34%,#84593A 34%,#84593A 64%,${A.woodLine} 64%,${A.woodLine} 67%,${A.wood} 67%,${A.wood} 100%);
   border-radius:${h * 0.12}cm; box-shadow:inset 0 0 0 0.22cm ${A.woodDark}, 0 0.35cm 0 ${A.woodDark};`;
const nails = (inset) =>
  ["left", "right"].map((s) => `<span class="nail" style="${s}:${inset}cm;top:50%;transform:translateY(-50%)"></span>`).join("");

function adventureFront(m, b, qr) {
  const { W, H } = m;
  const { qrSize, qrTop, inner, groundTop } = geo(W, H);
  const phoneW = inner * 0.56;
  const phoneTop = qrTop + qrSize + 7.5;
  const phoneH = phoneW * 1688 / 780;
  const phoneLeft = inner * 0.02;
  // Route (in safe-Koordinaten, cm): vom QR-Feld rechts am Handy vorbei hinunter zum X
  const xX = inner * 0.86, yX = groundTop - 4;
  const route = `M ${inner * 0.72} ${qrTop + qrSize + 2.4} C ${inner * 1.02} ${phoneTop + 8}, ${inner * 0.74} ${phoneTop + phoneH * 0.45}, ${inner * 0.9} ${phoneTop + phoneH * 0.62} S ${inner * 0.8} ${yX - 9}, ${xX} ${yX}`;
  const dots = [[inner * 0.86, phoneTop + 12], [inner * 0.84, phoneTop + phoneH * 0.45], [inner * 0.9, phoneTop + phoneH * 0.66]];
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  ${face("Rye", 400, "rye-400")}
  ${face("Alegreya Sans", 500, "alegreya-sans-500")}
  ${face("Alegreya Sans", 700, "alegreya-sans-700")}
  ${face("Alegreya Sans", 800, "alegreya-sans-800")}
  ${base(W, H, b, A.bg, A.ink, `"Alegreya Sans",${SYS}`)}
  .rye { font-family:Rye,Georgia,serif; font-weight:400; letter-spacing:0; }
  .sign { left:-${W * 0.03}cm; right:-${W * 0.03}cm; top:5cm; height:${W * 0.2}cm; ${plank(W * 0.2)} display:flex; align-items:center; justify-content:center; gap:1.4cm; }
  .sign .logo { width:${W * 0.12}cm; height:${W * 0.12}cm; box-shadow:0 0 0 0.18cm ${A.woodDark}; }
  .sign .brand { font-size:${W * 0.078}cm; color:${A.card}; text-shadow:0 0.2cm 0 ${A.woodDark}; }
  .nail { position:absolute; width:1.1cm; height:1.1cm; border-radius:50%; background:#B9A27A; box-shadow:inset 0 0 0 0.22cm #6E5838; }
  .eyebrow { left:0; right:0; top:${5 + W * 0.2 + 5}cm; font-size:${W * 0.034}cm; font-weight:800; letter-spacing:0.32cm; text-transform:uppercase; color:${A.green}; }
  .hl { left:0; right:-${W * 0.06}cm; top:${5 + W * 0.2 + 9}cm; font-size:5.25cm; line-height:1.12; color:${A.ink}; }
  .hl em { font-style:normal; color:${A.green}; }
  .sub { font-family:"Alegreya Sans",${SYS}; font-size:${W * 0.038}cm; font-weight:500; line-height:1.3; color:${A.muted}; margin-top:2cm; }
  .cta { left:-${W * 0.04}cm; right:-${W * 0.04}cm; top:${qrTop - 1.2}cm; display:flex; gap:1.8cm; align-items:center;
         background:${A.card}; border-radius:2cm; padding:1.2cm; box-shadow:inset 0 0 0 0.26cm ${A.line}, 0 0.4cm 0 ${A.line}; }
  .qr { width:${qrSize}cm; height:${qrSize}cm; flex:0 0 auto; background:${A.paper}; border-radius:1cm; padding:0.9cm; box-shadow:inset 0 0 0 0.14cm ${A.line}; }
  .cta-e { font-size:${W * 0.03}cm; font-weight:800; letter-spacing:0.22cm; text-transform:uppercase; color:${A.green}; }
  .cta-h { margin-top:0.8cm; font-size:${W * 0.05}cm; line-height:1.12; color:${A.ink}; }
  .cta-n { margin-top:1cm; font-size:${W * 0.027}cm; font-weight:700; color:${A.muted}; line-height:1.3; }
  .phone { width:${phoneW}cm; left:${phoneLeft}cm; top:${phoneTop}cm; background:#3B2A1A; box-shadow:inset 0 0 0 0.22cm ${A.woodDark}, 0 0.5cm 0 ${A.woodDark}; transform:rotate(-3deg); }
  .route { left:0; top:0; width:${inner}cm; height:${H}cm; overflow:visible; }
  .ground { left:-${W}cm; right:-${W}cm; top:${groundTop + b}cm; bottom:0; background:${A.green};
            border-radius:50% 50% 0 0 / 3cm 3cm 0 0; box-shadow:inset 0 0.35cm 0 ${A.greenDark}, inset 0 0.7cm 0 #3B7047; }
  .points { left:-${W * 0.04}cm; right:-${W * 0.04}cm; top:${groundTop + 5}cm; display:flex; justify-content:space-between; gap:1cm; }
  .pt { flex:1 1 0; display:flex; flex-direction:column; align-items:center; gap:0.9cm; text-align:center; }
  .pt-i { width:${W * 0.12}cm; height:${W * 0.12}cm; border-radius:50%; background:${A.gold}; color:${A.ink}; display:flex; align-items:center; justify-content:center;
          box-shadow:inset 0 0 0 0.25cm #A7801F, 0 0.3cm 0 ${A.greenDark}; }
  .pt-i svg { width:52%; height:52%; }
  .pt-t { font-size:${W * 0.031}cm; font-weight:800; color:${A.card}; line-height:1.1; }
  .url { left:0; right:0; bottom:4.5cm; text-align:center; font-size:${W * 0.031}cm; font-weight:700; color:#D9E6CF; letter-spacing:0.05cm; }
</style></head><body><div class="page">
  <div class="abs ground"></div>
  <div class="safe">
    <svg class="abs route" viewBox="0 0 ${inner} ${H}">
      <path d="${route}" fill="none" stroke="${A.line}" stroke-width="0.32" stroke-dasharray="1.1 0.9" stroke-linecap="round"/>
      ${dots.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="0.75" fill="${A.card}" stroke="${A.line}" stroke-width="0.26"/>`).join("")}
      <g stroke="${A.red}" stroke-width="0.75" stroke-linecap="round"><path d="M ${xX - 2.2} ${yX - 2.2} L ${xX + 2.2} ${yX + 2.2}"/><path d="M ${xX + 2.2} ${yX - 2.2} L ${xX - 2.2} ${yX + 2.2}"/></g>
    </svg>
    <div class="phone"><img src="data:image/jpeg;base64,${shot("abenteuer-zaehlen")}"></div>
    <div class="abs sign">${nails(1.4)}<div class="logo"><img src="data:image/png;base64,${logoB64}"></div><div class="brand rye">GolfTrack</div></div>
    <div class="abs eyebrow">Abenteuer-Minigolf</div>
    <div class="abs hl rye">Kein Zettel.<br>Kein Stift.<br><em>Nur Abenteuer.</em>
      <div class="sub">Code scannen, Namen eintippen, losspielen. Die Schatzkarte zeigt, wie weit ihr seid.</div></div>
    <div class="abs cta"><div class="qr"><img src="${qr}"></div>
      <div><div class="cta-e">Kostenlos</div><div class="cta-h rye">Scannen &amp;<br>losziehen.</div><div class="cta-n">Ohne Installation<br>iPhone · Android</div></div></div>
    <div class="abs points">
      ${[[ICON.scan, "Ohne App"], [ICON.friends, "Mit Freunden"], [ICON.map, "Schatzkarte"]]
        .map(([i, t]) => `<div class="pt"><div class="pt-i">${i}</div><div class="pt-t">${t}</div></div>`).join("")}
    </div>
    <div class="abs url">golftrack.app</div>
  </div>
</div></body></html>`;
}

function adventureBack(m, b, qr) {
  const { W, H } = m;
  const { fold, qrSize } = geo(W, H);
  const wTop = fold + 4, wBot = H - 8, len = wBot - wTop;
  const signH = W * 0.36;
  const F = Math.min(len / 6.6, signH * 0.62);
  return `<!doctype html><html><head><meta charset="utf-8"><style>
  ${face("Rye", 400, "rye-400")}
  ${face("Alegreya Sans", 700, "alegreya-sans-700")}
  ${face("Alegreya Sans", 800, "alegreya-sans-800")}
  ${base(W, H, b, A.bg, A.ink, `"Alegreya Sans",${SYS}`)}
  .rye { font-family:Rye,Georgia,serif; font-weight:400; }
  .logo.big { left:50%; transform:translateX(-50%); top:7cm; width:${W * 0.28}cm; height:${W * 0.28}cm; box-shadow:0 0 0 0.3cm ${A.line}; }
  .claim { left:-${W * 0.05}cm; right:-${W * 0.05}cm; top:${7 + W * 0.28 + 4.5}cm; text-align:center; font-size:${W * 0.062}cm; line-height:1.15; color:${A.ink}; }
  .claim em { display:block; font-style:normal; color:${A.green}; }
  .qrbox { left:50%; transform:translateX(-50%); top:${fold - 12 - qrSize}cm; display:flex; flex-direction:column; align-items:center; gap:1.3cm; }
  .qr { width:${qrSize}cm; height:${qrSize}cm; background:${A.paper}; border-radius:1cm; padding:0.9cm; box-shadow:inset 0 0 0 0.16cm ${A.line}, 0 0 0 0.35cm ${A.card}, 0 0 0 0.6cm ${A.line}; }
  .qr-l { font-size:${W * 0.04}cm; font-weight:800; color:${A.ink}; margin-top:0.8cm; }
  .sign { left:50%; top:${b + (wTop + wBot) / 2}cm; width:${len}cm; height:${signH}cm; transform:translate(-50%,-50%) rotate(-90deg);
          ${plank(signH)} display:flex; align-items:center; justify-content:center; }
  .sign .t { font-size:${F}cm; line-height:1; white-space:nowrap; color:${A.card}; text-shadow:0 0.3cm 0 ${A.woodDark}; }
  .nail { position:absolute; width:1.3cm; height:1.3cm; border-radius:50%; background:#B9A27A; box-shadow:inset 0 0 0 0.26cm #6E5838; }
</style></head><body><div class="page">
  <div class="abs sign">${nails(2)}<div class="t rye">GolfTrack</div></div>
  <div class="safe">
    <div class="abs logo big"><img src="data:image/png;base64,${logoB64}"></div>
    <div class="abs claim rye">Minigolf-Abenteuer.<em>Jeder Schlag gezählt.</em></div>
    <div class="abs qrbox"><div class="qr"><img src="${qr}"></div><div class="qr-l">Scannen &amp; losziehen</div></div>
  </div>
</div></body></html>`;
}

// ---------- Ausgabe ----------

const outDir = path.join(__dirname, "out", "ellipsensaeule");
fs.mkdirSync(path.join(outDir, "tex"), { recursive: true });
const CM = 96 / 2.54;
// Eigener Pfad für Puppeteer: Standard-Headless hängt bei page.screenshot (siehe Memory „Demo-Anlage“).
const browser = await puppeteer.launch({ headless: "shell", args: ["--no-sandbox", "--disable-gpu", "--force-color-profile=srgb"] });
for (const m of MOTIFS.filter((x) => !ONLY || x.id === ONLY)) {
  const url = `https://play.golftrack.app/p/${m.slug}`;
  const dark = m.id === "neon" ? N.ink : A.ink;
  const light = m.id === "neon" ? "#FFFFFF" : A.paper;
  const qr = await QRCode.toDataURL(url, { errorCorrectionLevel: "Q", margin: 1, width: 1400, color: { dark, light } });
  for (const [side, fn] of [["vorne", m.front], ["hinten", m.back]]) {
    const b = BLEED_MM / 10;
    const page = await browser.newPage();
    await page.setContent(fn(m, b, qr), { waitUntil: "load" });
    await page.evaluate(() => document.fonts.ready);
    const fehlt = await page.evaluate(() => ["Tilt Neon", "Rye", "Alegreya Sans"].filter((f) => [...document.fonts].some((x) => x.family.replace(/"/g, "") === f && x.status === "error")));
    if (fehlt.length) throw new Error(`Schrift nicht geladen: ${fehlt.join(", ")}`);
    const pdf = path.join(outDir, `GolfTrack-Saeule-${m.id}-${m.W}x${m.H}-${side}${SLUG ? `-${SLUG}` : ""}${b ? "-Beschnitt" : ""}.pdf`);
    await page.pdf({ path: pdf, preferCSSPageSize: true, printBackground: true, pageRanges: "1" });
    await page.close();
    // Textur fürs 3D-Modell (ohne Beschnitt)
    const tex = await browser.newPage();
    await tex.setViewport({ width: Math.ceil(m.W * CM), height: Math.ceil(m.H * CM), deviceScaleFactor: PX_PER_CM / CM });
    await tex.setContent(fn(m, 0, qr), { waitUntil: "load" });
    await tex.evaluate(() => document.fonts.ready);
    await (await tex.$(".page")).screenshot({ path: path.join(outDir, "tex", `${m.id}-${side}.png`) });
    await tex.close();
    console.log("OK ->", path.basename(pdf), "· QR", url);
  }
}
await browser.close();
