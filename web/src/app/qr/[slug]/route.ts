import { readFile } from "node:fs/promises";
import path from "node:path";
import QRCode from "qrcode";
import { getCourse } from "@/lib/courses";
import { PLAY_URL } from "@/i18n/routes";
import type { CourseTheme } from "@/lib/courseThemes";
import { PRINT_LOOKS, bodyStack, displayStack, printFontFaces, type PrintLook } from "@/lib/printThemes";

/**
 * Der Aushang für den Abschlag – ein fertiges DIN-A4-Blatt zum Ausdrucken.
 *
 * Codiert wird die Kurzform `play.golftrack.app/p/<kennung>`: Mit installierter
 * App fängt iOS sie ab und die Runde startet sofort, ohne App startet der
 * App Clip, und ganz ohne beides steht dort die Zählkarte im Browser.
 *
 * Warum die kurze Form und nicht `golftrack.app/<art>/<kennung>`: weniger
 * Zeichen heißt ein gröberes Muster, das vom Schild am Abschlag auch aus zwei
 * Metern liest – und ein einziger Eintrag als Advanced App Clip Experience
 * deckt über den Präfix-Vergleich alle Plätze ab.
 *
 * - `/qr/<kennung>` liefert das A4-Blatt als SVG. Drucken: Datei öffnen,
 *   „Tatsächliche Größe" wählen, fertig – die Maße stehen in Millimetern im
 *   Dokument.
 * - `?format=code` nur das Muster als SVG, für eigene Gestaltung.
 * - `?format=png` nur das Muster als 1024er Rasterbild, für Programme ohne
 *   SVG-Unterstützung.
 *
 * Das A4-Blatt trägt das Theme der Anlage (`lib/printThemes.ts`); das nackte
 * Muster bleibt neutral schwarz auf weiß, weil Betreiber es in eigene
 * Gestaltungen setzen.
 */

/** DIN A4 hochkant in Millimetern. */
const A4 = { w: 210, h: 297 };

/** Schrift des klassischen Blatts – wie bisher, damit es sich nicht verschiebt. */
const KLASSISCH_SCHRIFT = "Helvetica, Arial, sans-serif";
/** Das klassische Blatt schreibt cremefarben statt reinweiß. */
const CREME = "#F2EDE3";

export async function GET(request: Request, ctx: RouteContext<"/qr/[slug]">) {
  const { slug } = await ctx.params;
  const course = await getCourse(slug);

  if (!course || course.status !== "approved") {
    return Response.json({ error: "not_found" }, { status: 404 });
  }

  const target = `${PLAY_URL}/p/${course.slug}`;
  const format = new URL(request.url).searchParams.get("format");
  // Fehlerkorrektur M: verkraftet Kratzer und Regentropfen auf dem Aushang,
  // ohne das Muster unnötig dicht zu machen.
  const options = { errorCorrectionLevel: "M", margin: 2 } as const;

  const cacheHeaders = {
    "Cache-Control": "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800",
  };

  if (format === "png") {
    const png = await QRCode.toBuffer(target, { ...options, type: "png", width: 1024 });
    return new Response(new Uint8Array(png), {
      headers: {
        ...cacheHeaders,
        "Content-Type": "image/png",
        "Content-Disposition": `attachment; filename="golftrack-${course.slug}.png"`,
      },
    });
  }

  const codeSvg = await QRCode.toString(target, { ...options, type: "svg" });

  if (format === "code") {
    return new Response(codeSvg, {
      headers: {
        ...cacheHeaders,
        "Content-Type": "image/svg+xml; charset=utf-8",
        "Content-Disposition": `attachment; filename="golftrack-${course.slug}.svg"`,
      },
    });
  }

  // Fürs Blatt ein eigenes Muster in den Theme-Farben – dunkel auf hell
  // bleibt es in jedem Theme.
  const look = PRINT_LOOKS[course.theme];
  const blattCode =
    course.theme === "classic"
      ? codeSvg
      : await QRCode.toString(target, { ...options, type: "svg", color: { dark: look.qrDark, light: look.qrLight } });

  const blatt = await aushang({
    codeSvg: blattCode,
    theme: course.theme,
    name: course.name,
    ort: course.location,
    art: course.kind === "golf" ? "Golfplatz" : "Minigolf",
    adresse: target.replace(/^https:\/\//, ""),
  });

  return new Response(blatt, {
    headers: {
      ...cacheHeaders,
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Content-Disposition": `attachment; filename="golftrack-aushang-${course.slug}.svg"`,
    },
  });
}

/** Das Markenzeichen als Data-URI, damit das Blatt eine einzige Datei bleibt. */
async function logoDataUri(): Promise<string | null> {
  try {
    const datei = path.join(process.cwd(), "public", "logo.png");
    const bytes = await readFile(datei);
    return `data:image/png;base64,${bytes.toString("base64")}`;
  } catch {
    // Ohne Zeichen ist das Blatt immer noch brauchbar.
    return null;
  }
}

/** Nutzbare Textbreite auf dem Blatt: 210 mm minus je 30 mm Rand. */
const TEXTBREITE = A4.w - 60;

/**
 * Zeichenbreiten als Anteil der Schriftgröße: Helvetica fett liegt bei etwa
 * 0,58 (die Titelschrift je Theme steht in `PrintLook.displayWidth`), Menlo
 * als Schreibmaschinenschrift bei 0,6. Das reicht, um zu entscheiden, ob eine
 * Zeile passt – gesetzt wird ohnehin vom Zeichenprogramm.
 */
const SCHREIBMASCHINE = 0.6;

/** Schriftliste für ein SVG-Attribut – doppelte Anführungszeichen würden es beenden. */
function schriftAttr(stack: string): string {
  return stack.replace(/"/g, "'");
}

/**
 * Hintergrund und Zierde je Theme. Klassisch: grüne Fläche wie bisher.
 * Schwarzlicht: fast schwarz mit violettem Schein oben links, der Platzname
 * als Leuchtröhre und ein Cyan-Rahmen ums Code-Feld. Geleuchtet wird ohne
 * Weichzeichner (`feGaussianBlur`): Wer das Blatt als PDF druckt, bekäme die
 * weichen Scheine sonst als halbtransparente Bilder, die Mac-Vorschau und viele
 * Drucker als volle Farbkästen zeigen. Stattdessen liegen scharfe Konturen in
 * vorab gemischten, deckenden Farben untereinander. Abenteuer: Pergament
 * mit dunklerem Rand, gestrichelter Tintenrahmen wie auf einer Karte und ein
 * gestrichelter Pfad rechts am Code entlang hinunter zum roten X.
 */
function themeTeile(theme: CourseTheme, look: PrintLook, feld: { x: number; y: number; size: number }) {
  if (theme === "neon") {
    return {
      defs: `<radialGradient id="seite" cx="0" cy="0" r="1.3" gradientUnits="objectBoundingBox">
      <stop offset="0" stop-color="#1C0B30"/><stop offset="0.48" stop-color="#0B0718"/><stop offset="1" stop-color="${look.pageFlat}"/>
    </radialGradient>
`,
      seite: `url(#seite)`,
      // Schein des Namens: zwei breite Konturen darunter, vorne pinke Röhre.
      nameLagen: [
        { farbe: "#42143F", breite: 3.2 },
        { farbe: "#7A2068", breite: 1.6 },
      ],
      nameKontur: ` stroke="#FF3EC8" stroke-width="0.35" paint-order="stroke"`,
      vorFeld: [
        { abstand: 2.2, farbe: "#113141", breite: 1.2 },
        { abstand: 1.2, farbe: "#175968", breite: 1 },
        { abstand: 0, farbe: "#2EF2FF", breite: 1.1 },
      ]
        .map(
          (ring) => `<rect x="${feld.x - ring.abstand}" y="${feld.y - ring.abstand}" width="${feld.size + ring.abstand * 2}"
        height="${feld.size + ring.abstand * 2}" rx="${6 + ring.abstand}" fill="none" stroke="${ring.farbe}" stroke-width="${ring.breite}"/>`,
        )
        .join("\n  "),
      nachFeld: "",
    };
  }
  if (theme === "adventure") {
    const xMitte = { x: feld.x + feld.size + 10, y: feld.y + feld.size - 6 };
    // Pfad von oben rechts neben dem Feld in Schlangenlinien hinunter zum X.
    const px = feld.x + feld.size + 16;
    const pfad = `M${px} ${feld.y + 2}C${px + 6} ${feld.y + 16} ${px - 6} ${feld.y + 30} ${px} ${feld.y + 42}S${px + 6} ${feld.y + 68} ${px} ${feld.y + 80}S${px - 8} ${feld.y + 104} ${xMitte.x} ${xMitte.y - 6}`;
    return {
      defs: `<radialGradient id="seite" cx="0.5" cy="0.45" r="0.85" gradientUnits="objectBoundingBox">
      <stop offset="0" stop-color="#F1E5C6"/><stop offset="0.6" stop-color="${look.pageFlat}"/><stop offset="1" stop-color="#D2BB86"/>
    </radialGradient>`,
      seite: `url(#seite)`,
      nameLagen: [],
      nameKontur: "",
      vorFeld: `<rect x="12" y="12" width="${A4.w - 24}" height="${A4.h - 24}" rx="4" fill="none"
        stroke="#5A3E22" stroke-width="0.7" stroke-dasharray="3 2.2" stroke-opacity="0.75"/>`,
      nachFeld: `<rect x="${feld.x}" y="${feld.y}" width="${feld.size}" height="${feld.size}" rx="6" fill="none"
        stroke="#5A3E22" stroke-width="0.9"/>
  <path d="${pfad}" fill="none" stroke="#5A3E22" stroke-width="0.8" stroke-dasharray="2.6 2" stroke-linecap="round"/>
  <circle cx="${px}" cy="${feld.y + 2}" r="1.5" fill="${look.pageFlat}" stroke="#5A3E22" stroke-width="0.6"/>
  <path d="M${xMitte.x - 4} ${xMitte.y - 4}L${xMitte.x + 4} ${xMitte.y + 4}M${xMitte.x + 4} ${xMitte.y - 4}L${xMitte.x - 4} ${xMitte.y + 4}"
        stroke="#A8321E" stroke-width="2" stroke-linecap="round"/>`,
    };
  }
  return { defs: "", seite: look.pageFlat, nameLagen: [], nameKontur: "", vorFeld: "", nachFeld: "" };
}

/**
 * Bricht eine Zeile an Wortgrenzen um. SVG kann das nicht selbst, und ein
 * Platzname wie „Golfclub am Nationalpark Bayerischer Wald" passt sonst nicht
 * auf die Seite.
 */
function umbrechen(text: string, maxZeichen: number, maxZeilen: number): string[] {
  const woerter = text.split(/\s+/);
  const zeilen: string[] = [];
  let aktuell = "";

  for (const wort of woerter) {
    const versuch = aktuell ? `${aktuell} ${wort}` : wort;
    if (versuch.length <= maxZeichen || !aktuell) {
      aktuell = versuch;
    } else {
      zeilen.push(aktuell);
      aktuell = wort;
    }
    if (zeilen.length === maxZeilen) break;
  }
  if (zeilen.length < maxZeilen && aktuell) zeilen.push(aktuell);

  // Rest abschneiden, aber sichtbar machen.
  const zusammen = zeilen.join(" ");
  if (zusammen.length < text.length && zeilen.length) {
    zeilen[zeilen.length - 1] = `${zeilen[zeilen.length - 1]}…`;
  }
  return zeilen;
}

function xmlEscape(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

async function aushang(daten: {
  codeSvg: string;
  theme: CourseTheme;
  name: string;
  ort: string;
  art: string;
  adresse: string;
}): Promise<string> {
  const logo = await logoDataUri();
  const look = PRINT_LOOKS[daten.theme];
  const klassisch = daten.theme === "classic";
  const schrift = schriftAttr(klassisch ? KLASSISCH_SCHRIFT : bodyStack(look));
  const titelSchrift = schriftAttr(klassisch ? KLASSISCH_SCHRIFT : displayStack(look));
  // Rye und Tilt Neon gibt es nur in einem Schnitt – fett gesetzt verschmieren sie.
  const titelGewicht = look.displayFont ? 400 : 700;
  const text = klassisch ? CREME : look.text;
  const name = klassisch ? CREME : look.courseName;
  const schriften = await printFontFaces(look);

  // Das erzeugte Muster ist ein eigenständiges <svg> mit eigener viewBox.
  // Für das Blatt wird es als verschachteltes <svg> eingesetzt – so bleibt es
  // eine Datei, ohne Bild-Verweis nach außen.
  const raster = Number(daten.codeSvg.match(/viewBox="0 0 (\d+)/)?.[1] ?? 33);
  const codeInhalt = daten.codeSvg
    .replace(/^[\s\S]*?<svg[^>]*>/, "")
    .replace(/<\/svg>\s*$/, "");

  // Der Name schrumpft, bis er vollständig auf die Seite passt: erst zwei
  // Zeilen in großer Schrift, notfalls drei in kleiner. Abgeschnitten wird
  // erst, wenn selbst das nicht reicht – ein halber Platzname auf dem Aushang
  // wäre das Schlechteste.
  const stufen: { groesse: number; zeilen: number }[] = [
    { groesse: 16, zeilen: 1 },
    { groesse: 16, zeilen: 2 },
    { groesse: 13, zeilen: 2 },
    { groesse: 13, zeilen: 3 },
    { groesse: 11, zeilen: 3 },
  ];
  // Senkrechte Aufteilung von oben: Die erste Namenszeile sitzt knapp unter
  // der Platzart (Grundlinie 56), jede weitere eine Zeilenhöhe tiefer, der Ort
  // folgt mit Platz für die Unterlängen. Alles muss über dem Musterfeld enden
  // (bei 110 mm) – eine Stufe, die dort hineinliefe, wird übersprungen.
  const satz = (groesse: number, zeilen: number) => {
    const oben = 60 + groesse * 0.72;
    const abstand = groesse * 1.12;
    const letzte = oben + (zeilen - 1) * abstand;
    const ort = letzte + groesse * 0.22 + 7.5;
    const unten = daten.ort ? ort + 1.6 : letzte + groesse * 0.22;
    return { oben, abstand, ort, unten };
  };
  const feldOben = 110;

  let nameGroesse = 11;
  let nameZeilen = umbrechen(daten.name, Math.floor(TEXTBREITE / (11 * look.displayWidth)), 3);
  for (const stufe of stufen) {
    const maxZeichen = Math.floor(TEXTBREITE / (stufe.groesse * look.displayWidth));
    const versuch = umbrechen(daten.name, maxZeichen, stufe.zeilen);
    const passt = satz(stufe.groesse, versuch.length).unten <= feldOben - 4;
    if (!versuch.some((z) => z.endsWith("…")) && passt) {
      nameGroesse = stufe.groesse;
      nameZeilen = versuch;
      break;
    }
  }
  const { oben: nameOben, abstand: zeilenAbstand, ort: ortUnten } = satz(nameGroesse, nameZeilen.length);

  // Die Adresse schrumpft, bis sie in ihren Kasten passt. Bei einer langen
  // Kennung wird sie klein, steht aber vollständig da – abgeschnitten wäre sie
  // zum Abtippen wertlos.
  const adresseGroesse = Math.max(
    3.2,
    Math.min(8, (TEXTBREITE - 8) / (daten.adresse.length * SCHREIBMASCHINE)),
  );

  // Weißes Feld für das Muster: Ein QR-Code muss dunkel auf hell stehen.
  const feld = { size: 130, y: feldOben };
  const feldX = (A4.w - feld.size) / 2;
  const feldUnten = feld.y + feld.size;
  const rand = 10;
  const teile = themeTeile(daten.theme, look, { x: feldX, y: feld.y, size: feld.size });

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"
     width="${A4.w}mm" height="${A4.h}mm" viewBox="0 0 ${A4.w} ${A4.h}">
  <title>${xmlEscape(daten.name)} · Runde mitzählen mit GolfTrack</title>
  ${schriften || teile.defs ? `<defs>${schriften ? `<style><![CDATA[\n${schriften}\n]]></style>` : ""}${teile.defs}</defs>` : ""}
  <rect width="${A4.w}" height="${A4.h}" fill="${teile.seite}"/>
  ${teile.vorFeld}

  <!-- Kopf: Zeichen und Wortmarke -->
  ${logo ? `<image x="30" y="24" width="18" height="18" href="${logo}" xlink:href="${logo}"/>` : ""}
  <text x="${logo ? 54 : 30}" y="37.5" font-family="${schrift}"
        font-size="13" font-weight="${klassisch ? 700 : 800}" fill="${text}">Golf<tspan fill="${look.accent}">Track</tspan></text>

  <!-- Platz -->
  <text x="30" y="56" font-family="${schrift}" font-size="6"
        letter-spacing="1.6" fill="${look.label}">${xmlEscape(daten.art.toUpperCase())}</text>
  ${nameZeilen
    .map((zeile, i) => {
      const lage = `x="30" y="${(nameOben + i * zeilenAbstand).toFixed(1)}" font-family="${titelSchrift}"
        font-size="${nameGroesse}" font-weight="${titelGewicht}"`;
      return [
        ...teile.nameLagen.map(
          (l) =>
            `<text ${lage} fill="${l.farbe}" stroke="${l.farbe}" stroke-width="${l.breite}" stroke-linejoin="round">${xmlEscape(zeile)}</text>`,
        ),
        `<text ${lage} fill="${name}"${teile.nameKontur}>${xmlEscape(zeile)}</text>`,
      ].join("\n  ");
    })
    .join("\n  ")}
  ${
    daten.ort
      ? `<text x="30" y="${ortUnten.toFixed(1)}"
        font-family="${schrift}" font-size="7"
        fill="${klassisch ? CREME : look.muted}"${klassisch ? ` fill-opacity="0.6"` : ""}>${xmlEscape(daten.ort)}</text>`
      : ""
  }

  <!-- Das Muster auf hellem Grund -->
  <rect x="${feldX}" y="${feld.y}" width="${feld.size}" height="${feld.size}" rx="6" fill="${look.qrLight}"/>
  <svg x="${feldX + rand}" y="${feld.y + rand}" width="${feld.size - rand * 2}"
       height="${feld.size - rand * 2}" viewBox="0 0 ${raster} ${raster}"
       shape-rendering="crispEdges">${codeInhalt}</svg>
  ${teile.nachFeld}

  <!-- Anleitung -->
  <text x="${A4.w / 2}" y="${feldUnten + 16}" text-anchor="middle"
        font-family="${titelSchrift}" font-size="9" font-weight="${titelGewicht}"
        fill="${text}">Code scannen und Runde mitzählen</text>
  <text x="${A4.w / 2}" y="${feldUnten + 25}" text-anchor="middle"
        font-family="${schrift}" font-size="6"
        fill="${klassisch ? CREME : look.muted}"${klassisch ? ` fill-opacity="0.6"` : ""}>Mit der App, ohne Installation oder direkt im Browser</text>

  <!-- Adresse zum Abtippen, falls die Kamera streikt -->
  <rect x="30" y="${feldUnten + 34}" width="${A4.w - 60}" height="15" rx="4" fill="${look.card}"${
    daten.theme === "adventure" ? ` stroke="${look.cardLine}" stroke-width="0.5"` : ""
  }/>
  <text x="${A4.w / 2}" y="${feldUnten + 44}" text-anchor="middle"
        font-family="Menlo, Consolas, monospace" font-size="${adresseGroesse.toFixed(1)}"
        fill="${text}" fill-opacity="0.85">${xmlEscape(daten.adresse)}</text>
</svg>
`;
}
