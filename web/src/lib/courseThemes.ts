import { z } from "zod";

/**
 * Erscheinungsbild der Zählkarte einer Anlage, vom Betreiber im Portal
 * gewählt (Reiter „Erscheinungsbild“). Gilt überall, wo Gäste zählen: in der
 * App, im App Clip und im Browser unter play.golftrack.app.
 *
 * Ohne Server-Abhängigkeiten – Zählkarte (Client), Portal und Feed lesen
 * dieselbe Liste. Die App liest den Wert als Text und fällt bei Unbekanntem
 * auf `classic` zurück; ein neues Theme hier bricht also keine ältere App.
 */
export const COURSE_THEMES = ["classic", "neon"] as const;
export type CourseTheme = (typeof COURSE_THEMES)[number];

export const courseThemeSchema = z.enum(COURSE_THEMES);

/** Gespeicherten Wert lesen – fehlt er oder ist er unbekannt, bleibt es klassisch. */
export function parseCourseTheme(value: unknown): CourseTheme {
  return (COURSE_THEMES as readonly unknown[]).includes(value) ? (value as CourseTheme) : "classic";
}

/**
 * Farben der Zählkarte je Theme. `classic` sind die Werte aus
 * `GolfTrackShared/AppTheme.swift`, damit der Browser wie die App aussieht;
 * `neon` dieselben Werte wie `CourseTheme.swift` in der App.
 *
 * Leuchten (`glow…`) sind fertige CSS-Schatten, bei `classic` leer – dort
 * leuchtet nichts.
 */
export interface ScorecardLook {
  bg: string;
  card: string;
  cardAlt: string;
  /** Rand der Karten; bei `classic` unsichtbar. */
  cardBorder: string;
  /** Hauptfarbe: Knöpfe, Fortschritt, Links in der Kopfzeile. */
  gold: string;
  /** Schrift auf der Hauptfarbe. */
  ink: string;
  /** Zweitfarbe für Zurück-Pfeil und kleine Links. */
  link: string;
  text: string;
  muted: string;
  /** Platz 1, 2, 3 und alle dahinter. */
  ranks: [string, string, string, string];
  /** Ränge als leuchtende Ringe statt gefüllter Kreise. */
  rankRings: boolean;
  /** Schlagzahl im Zähler. */
  number: string;
  numberGlow: string;
  /** Titel „Bahn 3 / 18“. */
  title: string;
  titleGlow: string;
  /** Leuchten um gefüllte Knöpfe und den Fortschrittsstreifen. */
  accentGlow: string;
  /** Wer vorne liegt, bekommt einen Schein um die Karte. */
  leaderGlow: string;
  leaderBorder: string;
  /** Minus-Knopf als Leuchtring in dieser Farbe; `null` = gefüllt wie Plus. */
  lessRing: string | null;
  /** Asse in der Scorecard. */
  ace: string;
  /** Schrift für Titel und Schlagzahlen; `null` = wie die Seite. */
  displayFont: string | null;
}

export const SCORECARD_LOOKS: Record<CourseTheme, ScorecardLook> = {
  classic: {
    bg: "#0E2718",
    card: "#163421",
    cardAlt: "#1C4129",
    cardBorder: "transparent",
    gold: "#C9A035",
    ink: "#17251c",
    link: "#C9A035",
    text: "#ffffff",
    muted: "rgb(242 237 227 / 0.5)",
    ranks: ["#D9A61A", "#9CA3AF", "#B87333", "#4B5563"],
    rankRings: false,
    number: "#ffffff",
    numberGlow: "none",
    title: "#ffffff",
    titleGlow: "none",
    accentGlow: "none",
    leaderGlow: "none",
    leaderBorder: "transparent",
    lessRing: null,
    ace: "#C9A035",
    displayFont: null,
  },
  // Schwarzlicht: Neon auf fast Schwarz. In der dunklen Halle blendet eine
  // helle Zählkarte und nimmt der Anlage die Stimmung.
  neon: {
    bg: "#07050F",
    card: "#120C22",
    cardAlt: "#1A1230",
    cardBorder: "#FFFFFF17",
    gold: "#FF3EC8",
    ink: "#14001A",
    link: "#2EF2FF",
    text: "#F4F1FF",
    muted: "#A79FC4",
    ranks: ["#FFE14D", "#2EF2FF", "#FF7BDA", "#9B8FC9"],
    rankRings: true,
    number: "#E0FDFF",
    numberGlow: "0 0 6px #2EF2FF, 0 0 16px #2EF2FF99",
    title: "#FFE3F6",
    titleGlow: "0 0 6px #FF3EC8, 0 0 16px #FF3EC899",
    accentGlow: "0 0 12px #FF3EC8AA",
    leaderGlow: "0 0 18px #FFE14D2E, inset 0 0 14px #FFE14D14",
    leaderBorder: "#FFE14D66",
    lessRing: "#FF7BDA",
    ace: "#FFE14D",
    displayFont: "var(--font-tilt-neon), var(--font-sans)",
  },
};
