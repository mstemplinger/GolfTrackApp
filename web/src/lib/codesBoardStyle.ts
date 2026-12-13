import type { CSSProperties } from "react";
import type { ScorecardLook } from "./courseThemes";

/**
 * Aussehen der Codes-Ansicht im Betreiber-Portal im Theme der Anlage –
 * dieselben Farben und Schriften wie die Zählkarte der Gäste
 * (`SCORECARD_LOOKS`). Reine Funktionen, damit Server- und Browserteil der
 * Seite dieselben Stile nutzen.
 */

/** Fläche der ganzen Ansicht – in Neon mit Leuchtflecken, in Abenteuer mit Pergamentlinien. */
export function boardStyle(look: ScorecardLook): CSSProperties {
  const image =
    look.id === "neon"
      ? "radial-gradient(40rem 26rem at 8% -6rem, rgba(255, 62, 200, 0.16), transparent 70%), radial-gradient(36rem 24rem at 96% 26rem, rgba(46, 242, 255, 0.1), transparent 70%)"
      : look.id === "adventure"
        ? "repeating-linear-gradient(0deg, transparent 0 27px, rgba(90, 62, 34, 0.06) 27px 28px)"
        : undefined;
  return {
    backgroundColor: look.bg,
    backgroundImage: image,
    color: look.text,
    fontFamily: look.bodyFont ?? undefined,
    boxShadow: look.cardBorder !== "transparent" ? `inset 0 0 0 1px ${look.cardBorder}` : undefined,
  };
}

/** Karte bzw. Liste; mit Warnung rot umrandet. */
export function panelStyle(look: ScorecardLook, warn = false): CSSProperties {
  if (warn) {
    return { backgroundColor: `${look.danger}1f`, boxShadow: `inset 0 0 0 1.5px ${look.danger}` };
  }
  return {
    backgroundColor: look.card,
    boxShadow: look.cardBorder !== "transparent" ? `inset 0 0 0 1px ${look.cardBorder}` : undefined,
  };
}

/** Der Code selbst: in Neon leuchtend, in Abenteuer in der Schmuckschrift, sonst Festbreite. */
export function codeStyle(look: ScorecardLook, dim = false): CSSProperties {
  return {
    color: dim ? look.muted : look.id === "neon" ? look.number : look.gold,
    textShadow: dim ? "none" : look.numberGlow,
    fontFamily: look.displayFont ?? "var(--font-dm-mono), ui-monospace, monospace",
    letterSpacing: "0.18em",
  };
}

/** Überschriften der Ansicht. */
export function titleStyle(look: ScorecardLook): CSSProperties {
  return { color: look.title, textShadow: look.titleGlow, fontFamily: look.displayFont ?? undefined };
}

/** Gefüllter Hauptknopf („Eingelöst“). */
export function primaryButtonStyle(look: ScorecardLook): CSSProperties {
  return { backgroundColor: look.gold, color: look.ink, boxShadow: look.accentGlow };
}

/** Umrandeter Nebenknopf („Großansicht“). */
export function secondaryButtonStyle(look: ScorecardLook): CSSProperties {
  return { color: look.link, boxShadow: `inset 0 0 0 1.5px ${look.link}` };
}
