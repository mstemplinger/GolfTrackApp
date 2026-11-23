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
export const COURSE_THEMES = ["classic", "neon", "adventure"] as const;
export type CourseTheme = (typeof COURSE_THEMES)[number];

export const courseThemeSchema = z.enum(COURSE_THEMES);

/** Gespeicherten Wert lesen – fehlt er oder ist er unbekannt, bleibt es klassisch. */
export function parseCourseTheme(value: unknown): CourseTheme {
  return (COURSE_THEMES as readonly unknown[]).includes(value) ? (value as CourseTheme) : "classic";
}

type Four = [string, string, string, string];

/**
 * Farben der Zählkarte je Theme. `classic` sind die Werte aus
 * `GolfTrackShared/AppTheme.swift`, damit der Browser wie die App aussieht;
 * `neon` und `adventure` dieselben Werte wie `CourseTheme.swift` in der App.
 *
 * Leuchten (`glow…`) sind fertige CSS-Schatten, bei `classic` leer – dort
 * leuchtet nichts.
 *
 * `adventure` ist hell (Pergament). Wo die Zählkarte Tailwind-Klassen für
 * helle Schrift auf dunklem Grund nutzt (`text-cream/50` …), färbt globals.css
 * sie unter `[data-look="adventure"]` um – siehe dort.
 */
export interface ScorecardLook {
  id: CourseTheme;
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
  /** Warnung, etwa „Spielzeit vorbei“. */
  danger: string;
  /** Platz 1, 2, 3 und alle dahinter. */
  ranks: Four;
  /** Schrift im Rangabzeichen; `null` = weiß wie bisher. */
  rankText: Four | null;
  /** Rand des Rangabzeichens (Münzrand); `null` = keiner. */
  rankEdge: Four | null;
  /** Ränge als leuchtende Ringe statt gefüllter Kreise. */
  rankRings: boolean;
  /** Schlagzahl im Zähler. */
  number: string;
  numberGlow: string;
  /** Titel „Bahn 3 / 18“. */
  title: string;
  titleGlow: string;
  /** Leuchten (oder Stempelschatten) um gefüllte Knöpfe und den Fortschritt. */
  accentGlow: string;
  /** Wer vorne liegt, bekommt einen Schein um die Karte. */
  leaderGlow: string;
  leaderBorder: string;
  /** Minus-Knopf als Ring in dieser Farbe; `null` = gefüllt wie Plus. */
  lessRing: string | null;
  /** Gesperrte Knöpfe: Fläche, Schrift, Ring. */
  disabledBg: string;
  disabledText: string;
  disabledLine: string;
  /** Spur unter dem Fortschritt. */
  track: string;
  /** Fortschritt als Streifen oder als Route auf einer Schatzkarte. */
  progress: "bar" | "map";
  /** Asse in der Scorecard. */
  ace: string;
  /** Schrift für Titel und Schlagzahlen; `null` = wie die Seite. */
  displayFont: string | null;
  /** Grundschrift der Zählkarte; `null` = wie die Seite. */
  bodyFont: string | null;
}

export const SCORECARD_LOOKS: Record<CourseTheme, ScorecardLook> = {
  classic: {
    id: "classic",
    bg: "#0E2718",
    card: "#163421",
    cardAlt: "#1C4129",
    cardBorder: "transparent",
    gold: "#C9A035",
    ink: "#17251c",
    link: "#C9A035",
    text: "#ffffff",
    muted: "rgb(242 237 227 / 0.5)",
    danger: "#f87171",
    ranks: ["#D9A61A", "#9CA3AF", "#B87333", "#4B5563"],
    rankText: null,
    rankEdge: null,
    rankRings: false,
    number: "#ffffff",
    numberGlow: "none",
    title: "#ffffff",
    titleGlow: "none",
    accentGlow: "none",
    leaderGlow: "none",
    leaderBorder: "transparent",
    lessRing: null,
    disabledBg: "#ffffff1a",
    disabledText: "#ffffff80",
    disabledLine: "#ffffff33",
    track: "rgb(255 255 255 / 0.1)",
    progress: "bar",
    ace: "#C9A035",
    displayFont: null,
    bodyFont: null,
  },
  // Schwarzlicht: Neon auf fast Schwarz. In der dunklen Halle blendet eine
  // helle Zählkarte und nimmt der Anlage die Stimmung.
  neon: {
    id: "neon",
    bg: "#07050F",
    card: "#120C22",
    cardAlt: "#1A1230",
    cardBorder: "#FFFFFF17",
    gold: "#FF3EC8",
    ink: "#14001A",
    link: "#2EF2FF",
    text: "#F4F1FF",
    muted: "#A79FC4",
    danger: "#f87171",
    ranks: ["#FFE14D", "#2EF2FF", "#FF7BDA", "#9B8FC9"],
    rankText: null,
    rankEdge: null,
    rankRings: true,
    number: "#E0FDFF",
    numberGlow: "0 0 6px #2EF2FF, 0 0 16px #2EF2FF99",
    title: "#FFE3F6",
    titleGlow: "0 0 6px #FF3EC8, 0 0 16px #FF3EC899",
    accentGlow: "0 0 12px #FF3EC8AA",
    leaderGlow: "0 0 18px #FFE14D2E, inset 0 0 14px #FFE14D14",
    leaderBorder: "#FFE14D66",
    lessRing: "#FF7BDA",
    disabledBg: "#ffffff1a",
    disabledText: "#ffffff80",
    disabledLine: "#ffffff33",
    track: "rgb(255 255 255 / 0.1)",
    progress: "bar",
    ace: "#FFE14D",
    displayFont: "var(--font-tilt-neon), var(--font-sans)",
    bodyFont: null,
  },
  // Abenteuer: Pergament, Tinte und Dschungelgrün – Schatzkarte statt
  // Fortschrittsbalken, Münzen statt Rangkreisen. Für Abenteuer-, Piraten-
  // und Dschungelanlagen, meist draußen im Hellen.
  adventure: {
    id: "adventure",
    bg: "#E6D6AF",
    card: "#F6EEDA",
    cardAlt: "#EADCB9",
    cardBorder: "#5A3E22",
    gold: "#2F5D3A",
    ink: "#F6EEDA",
    link: "#2F5D3A",
    text: "#2E2114",
    muted: "#6B5535",
    danger: "#A8321E",
    ranks: ["#D4A537", "#B9B9B2", "#8C5424", "#F6EEDA"],
    rankText: ["#2E2114", "#2E2114", "#F6EEDA", "#2E2114"],
    rankEdge: ["#8A6417", "#6E6E68", "#5A3214", "#5A3E22"],
    rankRings: false,
    number: "#2E2114",
    numberGlow: "none",
    title: "#2E2114",
    titleGlow: "none",
    accentGlow: "0 3px 0 #1E3F27",
    leaderGlow: "0 3px 0 #5A3E2233",
    leaderBorder: "#B8862F",
    lessRing: "#2E2114",
    disabledBg: "#5A3E221A",
    disabledText: "#5A3E2273",
    disabledLine: "#5A3E2240",
    track: "#5A3E2233",
    progress: "map",
    ace: "#A8321E",
    displayFont: "var(--font-rye), Georgia, serif",
    bodyFont: "var(--font-alegreya-sans), var(--font-sans)",
  },
};
