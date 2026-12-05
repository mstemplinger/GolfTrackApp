import type { ReactNode } from "react";
import type { HintKind } from "@/lib/schema";

/**
 * Eigene Strich-Icons für die Hinweisarten, auf einem 24er-Raster mit
 * runden Enden gezeichnet. Bewusst keine Emojis (die fehlen je nach Gerät
 * oder sehen überall anders aus) und keine fremden Symbolsätze – SF Symbols
 * dürfen außerhalb von Apple-Plattformen ohnehin nicht verwendet werden.
 *
 * Die Farbe kommt über `currentColor` aus der Umgebung, die Themes färben
 * sie also mit um.
 */
const PATHS: Record<HintKind, ReactNode> = {
  // WC von der Seite: Spülkasten, Brille mit Schüssel, Fuß
  toilet: (
    <>
      <path d="M6 3.5h4.5v7.5H6z" />
      <path d="M4 11h16c0 3.6-2.9 6.5-6.5 6.5h-3A5.5 5.5 0 0 1 5.2 14" />
      <path d="M10 17.5 9.5 21h5l-.5-3.5" />
    </>
  ),
  // Offener Pavillon mit Bank
  shelter: (
    <>
      <path d="M2.5 10.5 12 4l9.5 6.5z" />
      <path d="M5.5 10.5v10M18.5 10.5v10" />
      <path d="M9 16.5h6M10 16.5v4M14 16.5v4" />
    </>
  ),
  // Becher mit Deckel und Strohhalm
  drinks: (
    <>
      <path d="M6 8.5h12" />
      <path d="m7 8.5 1.3 11.6a1 1 0 0 0 1 .9h5.4a1 1 0 0 0 1-.9L17 8.5" />
      <path d="M8 8.5a4 4 0 0 1 8 0" />
      <path d="m13 6 1.6-3.5H17" />
    </>
  ),
  // Gabel und Messer
  food: (
    <>
      <path d="M6.5 3v4.5a2.5 2.5 0 0 0 5 0V3M9 3v18" />
      <path d="M17.5 21V3c-2.2 1.6-3 5-3 10h3" />
    </>
  ),
  // Eisen mit Ball – Schlägerverleih
  rental: (
    <>
      <path d="M5.5 2.8 13 15.4" />
      <path d="M12.2 15.6 18.2 14a1.6 1.6 0 0 1 2 1.3l.3 2a1.6 1.6 0 0 1-1.4 1.8l-5.3.7a1.6 1.6 0 0 1-1.8-1.3z" />
      <circle cx="5.6" cy="19.2" r="1.9" />
    </>
  ),
  // Parkschild
  parking: (
    <>
      <rect x="4" y="3" width="16" height="18" rx="3.5" />
      <path d="M10 17V7.5h3a2.75 2.75 0 0 1 0 5.5h-3" />
    </>
  ),
  // Tropfen mit Glanzlicht – Trinkwasser
  water: (
    <>
      <path d="M12 3.2c3.2 4 6 7.4 6 10.8a6 6 0 0 1-12 0c0-3.4 2.8-6.8 6-10.8z" />
      <path d="M9.4 14.6a2.7 2.7 0 0 0 2.2 2.6" />
    </>
  ),
  // Verbandskasten
  firstAid: (
    <>
      <rect x="3" y="7" width="18" height="13.5" rx="2.5" />
      <path d="M9 7V5.3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V7" />
      <path d="M12 10.5v6.5M8.75 13.75h6.5" />
    </>
  ),
  // Kreis mit i
  info: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 11v5.5" />
      <circle cx="12" cy="7.8" r=".6" fill="currentColor" />
    </>
  ),
};

export function HintIcon({ kind, className = "h-5 w-5" }: { kind: HintKind; className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      aria-hidden
      focusable="false"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth={1.75}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {PATHS[kind] ?? PATHS.info}
    </svg>
  );
}
