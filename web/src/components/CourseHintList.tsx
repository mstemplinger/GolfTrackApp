import type { ReactNode } from "react";
import { HintIcon } from "./HintIcon";
import { HintMap } from "./HintMap";
import { HintRouteLink } from "./HintRoute";
import { hintLocation, type CourseHint } from "@/lib/schema";
import { hintMapCopy } from "@/i18n/hintMap";

/**
 * Die Hinweise der Anlage, wie sie auf der QR-Landeseite erscheinen –
 * dasselbe, was der App Clip während der Runde zeigt. Hinweise mit Standort
 * bekommen eine Route in die Karten-App, darunter lassen sich alle auf einer
 * Karte zeigen.
 */
export function CourseHintList({
  hints,
  lang,
  showMap = true,
}: {
  hints: CourseHint[];
  lang?: string;
  /** Aus, wenn die Seite die Hinweise schon auf der Bahnkarte zeigt. */
  showMap?: boolean;
}) {
  if (!hints.length) return null;
  const copy = hintMapCopy(lang);

  return (
    <div className="mx-auto mt-10 max-w-lg text-left">
      <ul className="course-hints space-y-px overflow-hidden rounded-sm border rule bg-brass/15">
        {hints.map((hint, index) => {
          const at = hintLocation(hint);
          return (
            <li key={index} className="flex items-start gap-3 bg-night/85 px-5 py-3.5">
              <span className="hint-icon flex h-6 shrink-0 items-center text-brass">
                <HintIcon kind={hint.kind} />
              </span>
              <span className="min-w-0 flex-1 text-sm leading-6 text-cream/75">{linkifyHint(hint.text)}</span>
              {at ? (
                <HintRouteLink
                  lat={at.lat}
                  lon={at.lon}
                  label={copy.route}
                  title={copy.routeTitle(hint.text)}
                  className="mt-0.5 shrink-0 text-sm leading-5 text-brass"
                />
              ) : null}
            </li>
          );
        })}
      </ul>
      {showMap ? (
        <div className="text-center text-brass">
          <HintMap hints={hints} lang={lang} frameClassName="text-left text-cream" />
        </div>
      ) : null}
    </div>
  );
}

/**
 * Links (`https://…`, `www.…`) und Koordinaten „Breite, Länge" in Dezimalgrad
 * mit Punkt und mindestens drei Nachkommastellen. Dieselbe Regel steht in
 * `CourseHints.swift` und `CourseHintLinks.kt`.
 */
const LINK_PATTERN = /(?:https?:\/\/|www\.)[^\s]+|(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})/gi;
const TRAILING = /[.,;:!?)"'»“]+$/;

/**
 * Macht Links und Standorte im Hinweis anklickbar. Koordinaten öffnen
 * Google Maps (im Browser, auf dem Handy in der App) – die Website kennt das
 * Gerät nicht, Google Maps läuft überall. In der iOS-App öffnet derselbe
 * Hinweis Apple Karten.
 */
export function linkifyHint(text: string): ReactNode[] {
  const parts: ReactNode[] = [];
  let cursor = 0;

  for (const match of text.matchAll(LINK_PATTERN)) {
    const start = match.index ?? 0;
    let raw = match[0];
    let href: string;
    let label: string;

    if (match[1] && match[2]) {
      const lat = Number(match[1]);
      const lng = Number(match[2]);
      if (Math.abs(lat) > 90 || Math.abs(lng) > 180) continue;
      href = `https://www.google.com/maps/search/?api=1&query=${lat},${lng}`;
      label = raw;
    } else {
      raw = raw.replace(TRAILING, "");
      href = /^www\./i.test(raw) ? `https://${raw}` : raw;
      try {
        label = new URL(href).hostname.replace(/^www\./, "");
      } catch {
        continue;
      }
    }

    if (start > cursor) parts.push(text.slice(cursor, start));
    parts.push(
      <a
        key={start}
        href={href}
        target="_blank"
        rel="noopener noreferrer nofollow"
        className="text-brass underline underline-offset-2"
      >
        {label}
      </a>,
    );
    cursor = start + raw.length;
  }

  if (cursor < text.length) parts.push(text.slice(cursor));
  return parts;
}
