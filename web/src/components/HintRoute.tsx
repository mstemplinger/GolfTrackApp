"use client";

import { useSyncExternalStore } from "react";

/**
 * Route zu einem Platzhinweis in der Karten-App des Geräts.
 *
 * Auf iPhone, iPad und Mac öffnet `maps.apple.com` Apple Karten, sonst führt
 * der Link zu Google Maps (auf Android in die App, am Rechner im Browser).
 * Welches Gerät es ist, weiß erst der Browser – bis dahin steht der
 * Google-Link da, der überall funktioniert. Zu Fuß, denn auf einer Anlage
 * fährt niemand zur Toilette.
 */
export function directionsUrl(lat: number, lon: number, apple: boolean) {
  return apple
    ? `https://maps.apple.com/?daddr=${lat},${lon}&dirflg=w`
    : `https://www.google.com/maps/dir/?api=1&destination=${lat},${lon}&travelmode=walking`;
}

export function isApplePlatform() {
  if (typeof navigator === "undefined") return false;
  const ua = navigator.userAgent;
  // iPadOS meldet sich als Mac – „Macintosh" deckt beide ab.
  return /iPhone|iPad|iPod|Macintosh/.test(ua) && !/Android/.test(ua);
}

const noSubscribe = () => () => undefined;

/** Auf dem Server und beim ersten Zeichnen `false`, danach das echte Gerät. */
export function useApplePlatform() {
  return useSyncExternalStore(noSubscribe, isApplePlatform, () => false);
}

/** Kleiner Pfeil wie bei Navi-Apps – eigenes Icon, keine fremden Symbolsätze. */
export function RouteGlyph({ className = "h-3.5 w-3.5" }: { className?: string }) {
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
      <path d={ROUTE_PATH} />
    </svg>
  );
}

/** Stecknadel – Hinweis mit Standort. */
export function PinGlyph({ className = "h-4 w-4" }: { className?: string }) {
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
      {PIN_PATHS.map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

/**
 * Pfaddaten der beiden Icons. Dieselben stehen in `CourseHintIcon.swift`
 * (`CourseHintActionGlyph`) und `HintIcons.kt` – gemeinsam ändern.
 */
export const ROUTE_PATH = "M3.5 11.2 20.5 3.5l-7.7 17-2-7.3z";
export const PIN_PATHS = [
  "M12 21.5c0 0-6.8-6.2-6.8-11.3a6.8 6.8 0 0 1 13.6 0c0 5.1-6.8 11.3-6.8 11.3z",
  "M9.6 10.2a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0-4.8 0",
];

export function HintRouteLink({
  lat,
  lon,
  label,
  title,
  className = "",
  style,
}: {
  lat: number;
  lon: number;
  label: string;
  title: string;
  className?: string;
  style?: React.CSSProperties;
}) {
  const apple = useApplePlatform();
  return (
    <a
      href={directionsUrl(lat, lon, apple)}
      target="_blank"
      rel="noopener noreferrer nofollow"
      title={title}
      className={`inline-flex items-center gap-1 whitespace-nowrap underline underline-offset-2 ${className}`}
      style={style}
    >
      <RouteGlyph />
      {label}
    </a>
  );
}
