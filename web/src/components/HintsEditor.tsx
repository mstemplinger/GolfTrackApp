"use client";

import { Fragment, useCallback, useState } from "react";
import type { CourseHint, HintKind } from "@/lib/schema";
import { HintIcon } from "./HintIcon";
import { PinGlyph } from "./HintRoute";
import {
  HINT_LOCATION_LABELS,
  HintLocationPicker,
  type HintLocationLabels,
  type LatLon,
} from "./HintLocationPicker";

/**
 * Die Hinweise einer Anlage – Toiletten, Unterstellhaus bei Gewitter und
 * Ähnliches. Sie stehen im App Clip an der Stelle, an der die volle App
 * Werbung zeigt; dort ist Werbung untersagt.
 *
 * Dieselbe Eingabe dient dem öffentlichen Formular (über `onChange`) und dem
 * Adminpanel (über das versteckte Feld `name`, das Server Actions auslesen).
 */

/** Reihenfolge im Auswahlfeld: das Häufigste zuerst. */
export const HINT_KINDS: HintKind[] = [
  "toilet",
  "shelter",
  "drinks",
  "food",
  "rental",
  "parking",
  "water",
  "firstAid",
  "info",
];

export interface HintLabels {
  add: string;
  remove: string;
  placeholder: string;
  kinds: Record<HintKind, string>;
  /** Texte rund um den Standort – ohne Angabe Deutsch. */
  location?: HintLocationLabels;
}

export function HintsEditor({
  initial = [],
  labels,
  name,
  onChange,
  max = 12,
  centre = null,
}: {
  /** Mittelpunkt der Anlage – dort öffnet die Karte zum Setzen eines Standorts. */
  centre?: LatLon | null;
  initial?: CourseHint[];
  labels: HintLabels;
  /** Gesetzt im Adminpanel: schreibt den Stand als JSON in ein verstecktes Feld. */
  name?: string;
  onChange?: (hints: CourseHint[]) => void;
  max?: number;
}) {
  const [hints, setHints] = useState<CourseHint[]>(initial);
  // Welche Zeilen ihr Standortfeld zeigen: alle mit Standort, dazu die
  // aufgeklappten. Per Index – Hinweise haben keine eigene Kennung.
  const [expanded, setExpanded] = useState<Set<number>>(new Set());
  const locationLabels = labels.location ?? HINT_LOCATION_LABELS.de;

  const apply = useCallback(
    (next: CourseHint[]) => {
      setHints(next);
      onChange?.(next);
    },
    [onChange],
  );

  return (
    <div className="space-y-2">
      {hints.map((hint, index) => {
        const location =
          typeof hint.lat === "number" && typeof hint.lon === "number"
            ? { lat: hint.lat, lon: hint.lon }
            : null;
        const showLocation = Boolean(location) || expanded.has(index);
        return (
          <Fragment key={index}>
            <div className="flex items-center gap-2">
              <HintIcon
                kind={hint.kind}
                className="h-5 w-5 shrink-0 opacity-70"
              />
              <select
                className="field !w-auto shrink-0"
                value={hint.kind}
                aria-label={labels.kinds[hint.kind]}
                onChange={(event) =>
                  apply(
                    hints.map((entry, i) =>
                      i === index
                        ? { ...entry, kind: event.target.value as HintKind }
                        : entry,
                    ),
                  )
                }
              >
                {HINT_KINDS.map((kind) => (
                  <option key={kind} value={kind}>
                    {labels.kinds[kind]}
                  </option>
                ))}
              </select>
              <input
                className="field"
                value={hint.text}
                maxLength={200}
                placeholder={labels.placeholder}
                aria-label={labels.kinds[hint.kind]}
                onChange={(event) =>
                  apply(
                    hints.map((entry, i) =>
                      i === index
                        ? { ...entry, text: event.target.value }
                        : entry,
                    ),
                  )
                }
              />
              <button
                type="button"
                onClick={() =>
                  setExpanded((current) => {
                    const next = new Set(current);
                    if (next.has(index)) next.delete(index);
                    else next.add(index);
                    return next;
                  })
                }
                aria-label={locationLabels.location}
                aria-pressed={showLocation}
                title={
                  location
                    ? `${locationLabels.location}: ${location.lat}, ${location.lon}`
                    : locationLabels.location
                }
                className={`tap grid h-11 w-11 shrink-0 place-items-center rounded-[3px] border transition-opacity hover:opacity-100 ${
                  location
                    ? "border-[#c9a035] text-[#c9a035] opacity-100"
                    : "border-current/25 opacity-60"
                }`}
              >
                <PinGlyph className="h-[18px] w-[18px]" />
              </button>
              <button
                type="button"
                onClick={() => {
                  apply(hints.filter((_, i) => i !== index));
                  setExpanded(new Set());
                }}
                aria-label={labels.remove}
                title={labels.remove}
                className="tap grid h-11 w-11 shrink-0 place-items-center rounded-[3px] border border-current/25 opacity-60 transition-opacity hover:opacity-100"
              >
                <svg
                  viewBox="0 0 24 24"
                  aria-hidden
                  className="h-4 w-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M6 6l12 12M18 6L6 18" strokeLinecap="round" />
                </svg>
              </button>
            </div>
            {showLocation ? (
              <div className="pl-7">
                <HintLocationPicker
                  value={location}
                  centre={centre}
                  labels={locationLabels}
                  onChange={(point) =>
                    apply(
                      hints.map((entry, i) => {
                        if (i !== index) return entry;
                        const { lat: _lat, lon: _lon, ...rest } = entry;
                        void _lat;
                        void _lon;
                        return point
                          ? { ...rest, lat: point.lat, lon: point.lon }
                          : rest;
                      }),
                    )
                  }
                />
              </div>
            ) : null}
          </Fragment>
        );
      })}

      {hints.length < max ? (
        <button
          type="button"
          onClick={() => apply([...hints, { kind: "toilet", text: "" }])}
          className="tap min-h-11 rounded-full border border-current/25 px-4 text-xs opacity-75 transition-opacity hover:opacity-100"
        >
          + {labels.add}
        </button>
      ) : null}

      {name ? (
        // Server Actions lesen FormData – ein Feld, ein JSON-Wert.
        <input
          type="hidden"
          name={name}
          value={JSON.stringify(hints.filter((h) => h.text.trim()))}
          readOnly
        />
      ) : null}
    </div>
  );
}
