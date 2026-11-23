import { DM_Mono, Instrument_Sans, Manrope, Tilt_Neon } from "next/font/google";

/**
 * Display: Manrope, geometrischer Grotesk mit kräftigem Fettschnitt.
 *
 * Vorher stand hier Fraunces, eine warme Old-Style-Serife. Die passte weder
 * zur App – deren Oberfläche ist durchgehend serifenlos – noch zum eigenen
 * Logo, dessen Wortmarke ebenfalls ein geometrischer Grotesk ist. Große
 * Überschriften laufen deshalb jetzt in derselben Formensprache wie das
 * Zeichen darüber.
 */
export const manrope = Manrope({
  subsets: ["latin"],
  variable: "--font-manrope",
  display: "swap",
});

export const instrument = Instrument_Sans({
  subsets: ["latin"],
  variable: "--font-instrument",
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

export const fontVariables = `${manrope.variable} ${instrument.variable} ${dmMono.variable} ${tiltNeon.variable}`;
