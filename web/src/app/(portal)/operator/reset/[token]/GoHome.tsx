"use client";

import { useEffect } from "react";

/**
 * Nach dem Speichern rendert Next die Seite neu – der Link ist dann verbraucht.
 * Wer schon angemeldet ist, landet deshalb hier und geht per voller
 * Navigation zur Startseite (wie beim Login, wegen des Proxys der Subdomain).
 */
export function GoHome({ label }: { label: string }) {
  useEffect(() => {
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    window.location.assign("/");
  }, []);
  return (
    <p role="status" className="mt-4 text-sm text-[#7fd19b]">
      ✓ {label}
    </p>
  );
}
