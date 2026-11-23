import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import type { CourseTheme } from "@/lib/courseThemes";

/**
 * Das Theme einer Anlage auf Papier: der Gäste-Aushang als PDF
 * (`lib/aushang.ts`) und das A4-Blatt als SVG (`app/qr/[slug]`).
 *
 * Gleiche Farbwelt wie die Zählkarte (`SCORECARD_LOOKS`), aber fürs Drucken
 * gedacht: deckende Flächen statt Transparenz und ein QR-Code, der immer dunkel
 * auf hellem Feld steht. Umgekehrte Codes (hell auf dunkel) lesen nicht alle
 * Kameras, deshalb hat auch das Neon-Blatt ein weißes Feld. Unter UV-Licht
 * leuchtet das weiße Papier ohnehin auf.
 */
export interface PrintLook {
  /** Deckender Seitenhintergrund (CSS). */
  page: string;
  /** Einfarbiger Hintergrund, wo kein Verlauf geht (SVG). */
  pageFlat: string;
  text: string;
  /** Zweitschrift: Untertitel, Ort, Adresse. */
  muted: string;
  /** Fließtext der Schritte. */
  soft: string;
  /** Fußzeile. */
  faint: string;
  /** Trennlinie unter dem Kopf (CSS-Hintergrund). */
  rule: string;
  card: string;
  /** Rand der Sprachkarten. */
  cardLine: string;
  /** Feld um den QR-Code. */
  panel: string;
  panelLine: string;
  /** Hauptfarbe: Nummern, „Kostenlos“, Trennpunkte. */
  accent: string;
  /** Schrift auf der Hauptfarbe. */
  accentInk: string;
  /** Sprachkürzel und Platzart. */
  label: string;
  /** Platzname. */
  courseName: string;
  /** Muster und Feld des QR-Codes. */
  qrDark: string;
  qrLight: string;
  flagLine: string;
  /** Schrift für Platzname und Überschriften; `null` = Grundschrift. */
  displayFont: string | null;
  /** Grundschrift; `null` = Systemschrift. */
  bodyFont: string | null;
  /** Zeichenbreite der Titelschrift als Anteil der Größe – für Umbrüche im SVG. */
  displayWidth: number;
  /** Eingebettete Schriften (Dateien in `assets/fonts`). */
  fonts: PrintFont[];
}

interface PrintFont {
  family: string;
  weight: number;
  /** Dateiname ohne Endung und Teilmenge. */
  file: string;
}

const SYSTEM = `-apple-system, "SF Pro Text", "Helvetica Neue", "Liberation Sans", "DejaVu Sans", Arial, sans-serif`;

export const PRINT_LOOKS: Record<CourseTheme, PrintLook> = {
  classic: {
    page: "linear-gradient(135deg, #1A3A26 0%, #0E2718 50%, #0A1E12 100%)",
    pageFlat: "#0E2718",
    text: "#FFFFFF",
    muted: "rgba(255,255,255,.62)",
    soft: "rgba(255,255,255,.9)",
    faint: "rgba(255,255,255,.5)",
    rule: "rgba(255,255,255,.12)",
    card: "#163421",
    cardLine: "rgba(255,255,255,.08)",
    panel: "#1C4129",
    panelLine: "#C9A03588",
    accent: "#C9A035",
    accentInk: "#10220D",
    label: "#C9A035",
    courseName: "#C9A035",
    qrDark: "#10220D",
    qrLight: "#FFFFFF",
    flagLine: "rgba(255,255,255,.35)",
    displayFont: null,
    bodyFont: null,
    displayWidth: 0.58,
    fonts: [],
  },
  // Schwarzlicht: fast schwarz, Neonröhren in Pink und Cyan.
  neon: {
    page: "radial-gradient(130% 90% at 0% 0%, #1C0B30 0%, #0B0718 48%, #07050F 100%)",
    pageFlat: "#07050F",
    text: "#F4F1FF",
    muted: "#A79FC4",
    soft: "#DCD6F2",
    faint: "#8A82A8",
    rule: "linear-gradient(90deg, #FF3EC8 0%, #2EF2FF 100%)",
    card: "#120C22",
    cardLine: "#FFFFFF1F",
    panel: "#140D26",
    panelLine: "#FF3EC8",
    accent: "#FF3EC8",
    accentInk: "#14001A",
    label: "#2EF2FF",
    courseName: "#FFE3F6",
    qrDark: "#07050F",
    qrLight: "#FFFFFF",
    flagLine: "#FFFFFF40",
    displayFont: `"Tilt Neon", ${SYSTEM}`,
    bodyFont: null,
    displayWidth: 0.56,
    fonts: [{ family: "Tilt Neon", weight: 400, file: "tilt-neon-400" }],
  },
  // Abenteuer: Pergament, Tinte, Holzschild und Dschungelgrün.
  adventure: {
    page: "radial-gradient(85% 75% at 50% 45%, #F1E5C6 0%, #E6D6AF 60%, #D2BB86 100%)",
    pageFlat: "#E6D6AF",
    text: "#2E2114",
    muted: "#6B5535",
    soft: "#3D2C1A",
    faint: "#7A6442",
    rule: "#5A3E22",
    card: "#F6EEDA",
    cardLine: "#5A3E22",
    panel: "#F3E7C9",
    panelLine: "#5A3E22",
    accent: "#2F5D3A",
    accentInk: "#F6EEDA",
    label: "#2F5D3A",
    courseName: "#2E2114",
    qrDark: "#2E2114",
    qrLight: "#FBF6EA",
    flagLine: "#5A3E2266",
    displayFont: `Rye, Georgia, serif`,
    bodyFont: `"Alegreya Sans", ${SYSTEM}`,
    displayWidth: 0.7,
    fonts: [
      { family: "Rye", weight: 400, file: "rye-400" },
      { family: "Alegreya Sans", weight: 500, file: "alegreya-sans-500" },
      { family: "Alegreya Sans", weight: 700, file: "alegreya-sans-700" },
      { family: "Alegreya Sans", weight: 800, file: "alegreya-sans-800" },
    ],
  },
};

/** Grundschrift eines Themes, mit Systemschrift als Rückfall. */
export function bodyStack(look: PrintLook): string {
  return look.bodyFont ?? SYSTEM;
}

/** Titelschrift eines Themes, mit Grundschrift als Rückfall. */
export function displayStack(look: PrintLook): string {
  return look.displayFont ?? bodyStack(look);
}

// Teilmengen wie bei Google Fonts: Latein und erweitertes Latein (Polnisch,
// Tschechisch). Der Browser lädt nur, was im Text wirklich vorkommt.
const SUBSETS = [
  {
    suffix: "latin",
    range:
      "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
  },
  {
    suffix: "latin-ext",
    range:
      "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF",
  },
] as const;

/**
 * `@font-face`-Regeln mit eingebetteten Schriften. Der Server hat Rye, Tilt
 * Neon und Alegreya Sans nicht installiert, und das Blatt soll eine einzige
 * Datei bleiben – also stecken die Schriften als Data-URI im Dokument. Fehlt
 * eine Datei, bleibt die Regel weg und die Rückfallschrift greift.
 */
export async function printFontFaces(look: PrintLook): Promise<string> {
  const regeln = await Promise.all(
    look.fonts.flatMap((font) =>
      SUBSETS.map(async (subset) => {
        try {
          const bytes = await readFile(
            path.join(process.cwd(), "assets", "fonts", `${font.file}-${subset.suffix}.woff2`),
          );
          return `@font-face { font-family: "${font.family}"; font-style: normal; font-weight: ${font.weight};
  src: url(data:font/woff2;base64,${bytes.toString("base64")}) format("woff2"); unicode-range: ${subset.range}; }`;
        } catch {
          return "";
        }
      }),
    ),
  );
  return regeln.filter(Boolean).join("\n");
}
