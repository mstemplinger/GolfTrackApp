import { Alegreya_Sans, DM_Mono, Manrope, Outfit, Rye, Tilt_Neon } from "next/font/google";

/**
 * Display: Manrope, geometrischer Grotesk mit kräftigem Fettschnitt.
 *
 * Vorher stand hier Fraunces, eine warme Old-Style-Serife. Die passte weder
 * zur App – deren Oberfläche ist durchgehend serifenlos – noch zum eigenen
 * Logo, dessen Wortmarke ebenfalls ein geometrischer Grotesk ist. Große
 * Überschriften laufen deshalb jetzt in derselben Formensprache wie das
 * Zeichen darüber.
 *
 * Seit 13.12.2026 auch die Grundschrift (vorher Instrument Sans): eine
 * Familie in zwei Stärken statt einer Paarung, Regel aus
 * ~/Websiten/KI-SPUREN-VERMEIDEN.md, Abschnitt 6.
 */
export const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

/** Zahlen auf der Scorekarte laufen tabellarisch. */
export const dmMono = DM_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-dm-mono",
  display: "swap",
});

/**
 * Leuchtröhrenschrift für das Theme „Schwarzlicht“ (lib/courseThemes.ts).
 * Ohne Vorabladen: Sie wird nur auf Seiten geholt, die sie wirklich zeigen –
 * also bei Anlagen mit Neon-Theme. `latin-ext` für Polnisch und Tschechisch.
 */
export const tiltNeon = Tilt_Neon({
  subsets: ["latin", "latin-ext"],
  variable: "--font-tilt-neon",
  display: "swap",
  preload: false,
});

/**
 * Theme „Abenteuer“: Rye für Holzschild, Titel und Schlagzahlen, Alegreya Sans
 * als Grundschrift – gut lesbar, mit etwas Buchcharakter. Ebenfalls ohne
 * Vorabladen, nur Anlagen mit diesem Theme holen sie.
 */
export const rye = Rye({
  subsets: ["latin", "latin-ext"],
  weight: "400",
  variable: "--font-rye",
  display: "swap",
  preload: false,
});

export const alegreyaSans = Alegreya_Sans({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "700", "800"],
  variable: "--font-alegreya-sans",
  display: "swap",
  preload: false,
});

/**
 * Schrift der Wortmarke (Outfit SemiBold, siehe marketing/logo). Auf der
 * Website steckt sie sonst nur als SVG im Logo; das aufgeklappte Menü der
 * Kopfleiste (Chrome.tsx) setzt seine Einträge in derselben Schrift.
 * Ohne Vorabladen: Das Menü gibt es nur unter 64rem und erst nach dem Antippen.
 */
export const outfit = Outfit({
  subsets: ["latin", "latin-ext"],
  weight: "600",
  display: "swap",
  preload: false,
});

export const fontVariables = `${manrope.variable} ${dmMono.variable} ${tiltNeon.variable} ${rye.variable} ${alegreyaSans.variable}`;
