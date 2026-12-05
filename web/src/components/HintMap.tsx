"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type * as L from "leaflet";
import { HintIcon } from "./HintIcon";
import { directionsUrl, isApplePlatform, PinGlyph } from "./HintRoute";
import { hintLocation, type CourseHint } from "@/lib/schema";
import { hintMapCopy } from "@/i18n/hintMap";

/**
 * Die Platzhinweise mit Standort auf einer Karte – Toilette, Unterstellhaus,
 * Parkplatz. Ein Tipp auf eine Nadel zeigt den Hinweis und die Route in der
 * Karten-App.
 *
 * Wie alle Karten der Website erst nach einem Klick geladen: vorher geht keine
 * Anfrage an OpenStreetMap oder Esri (Datenschutzerklärung).
 */
export function HintMap({
  hints,
  lang,
  buttonClassName = "",
  frameClassName = "",
}: {
  hints: CourseHint[];
  lang?: string;
  buttonClassName?: string;
  frameClassName?: string;
}) {
  const copy = hintMapCopy(lang);
  const located = hints.filter((hint) => hintLocation(hint));
  const [open, setOpen] = useState(false);
  const [consented, setConsented] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!located.length) return null;

  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className={`tap inline-flex min-h-11 items-center gap-2 rounded-full border border-current/30 px-4 text-sm transition-opacity hover:opacity-100 ${buttonClassName}`}
      >
        <PinGlyph />
        {open ? copy.hideMap : copy.showMap}
      </button>

      {open ? (
        <div className={`mt-3 overflow-hidden rounded-sm border border-current/20 ${frameClassName}`}>
          {!consented ? (
            <div className="grid aspect-[4/3] place-items-center p-6 text-center">
              <div className="max-w-sm">
                <p className="text-xs leading-relaxed opacity-70">{copy.consent}</p>
                <button
                  type="button"
                  onClick={() => setConsented(true)}
                  className="tap mt-4 min-h-11 rounded-full border border-current/40 px-5 text-sm"
                >
                  {copy.load}
                </button>
              </div>
            </div>
          ) : failed ? (
            <p className="p-4 text-sm opacity-75">{copy.failed}</p>
          ) : (
            <LiveHintMap hints={located} lang={lang} onFail={() => setFailed(true)} />
          )}
        </div>
      ) : null}
    </div>
  );
}

const ACCENT = "#c9a035";

function LiveHintMap({ hints, lang, onFail }: { hints: CourseHint[]; lang?: string; onFail: () => void }) {
  const copy = hintMapCopy(lang);
  const element = useRef<HTMLDivElement>(null);
  const icons = useRef<HTMLDivElement>(null);
  const map = useRef<L.Map | null>(null);
  const lib = useRef<typeof L | null>(null);
  const me = useRef<L.CircleMarker | null>(null);

  useEffect(() => {
    let cancelled = false;
    import("leaflet")
      .then((module) => {
        const leaflet = (module as unknown as { default?: typeof L }).default ?? (module as unknown as typeof L);
        if (cancelled || !element.current) return;
        lib.current = leaflet;
        const instance = leaflet.map(element.current, { scrollWheelZoom: false, maxZoom: 20 });

        const street = leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 20,
          maxNativeZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        });
        const satellite = leaflet.tileLayer(
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
          { maxZoom: 20, maxNativeZoom: 19, attribution: "Esri, Maxar, Earthstar Geographics" },
        );
        // Auf einer Anlage zeigt das Luftbild mehr als die Straßenkarte:
        // Wege, Hütten, Bahnen.
        satellite.addTo(instance);
        leaflet.control
          .layers({ [copy.satellite]: satellite, [copy.street]: street }, undefined, { position: "topright" })
          .addTo(instance);
        instance.on("focus", () => instance.scrollWheelZoom.enable());
        instance.on("blur", () => instance.scrollWheelZoom.disable());

        const apple = isApplePlatform();
        const points: L.LatLngTuple[] = [];
        for (const hint of hints) {
          const at = hintLocation(hint);
          if (!at) continue;
          points.push([at.lat, at.lon]);
          const svg = icons.current?.querySelector(`[data-kind="${hint.kind}"]`)?.innerHTML ?? "";
          const popup = document.createElement("div");
          popup.style.maxWidth = "220px";
          const text = document.createElement("p");
          text.textContent = hint.text;
          text.style.margin = "0 0 6px";
          const link = document.createElement("a");
          link.href = directionsUrl(at.lat, at.lon, apple);
          link.target = "_blank";
          link.rel = "noopener noreferrer nofollow";
          link.textContent = `${copy.route} →`;
          link.style.fontWeight = "600";
          popup.append(text, link);
          leaflet
            .marker([at.lat, at.lon], {
              title: hint.text,
              icon: leaflet.divIcon({
                className: "",
                html: `<div style="display:grid;place-items:center;width:34px;height:34px;border-radius:999px;background:#0f1a14;color:${ACCENT};border:2px solid ${ACCENT};box-shadow:0 2px 6px rgba(0,0,0,.45)">${svg}</div>`,
                iconSize: [34, 34],
                iconAnchor: [17, 17],
                popupAnchor: [0, -18],
              }),
            })
            .bindPopup(popup)
            .addTo(instance);
        }

        if (points.length === 1) instance.setView(points[0], 18);
        else instance.fitBounds(leaflet.latLngBounds(points), { padding: [36, 36], maxZoom: 18 });
        map.current = instance;
      })
      .catch(() => {
        if (!cancelled) onFail();
      });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
    // Bewusst nur einmal: die Karte wird nicht für jede Eingabe neu aufgebaut.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  /** Eigener Standort als Punkt dazu – nur auf Wunsch, der Browser fragt nach. */
  const locate = () => {
    navigator.geolocation?.getCurrentPosition(
      (position) => {
        const leaflet = lib.current;
        const instance = map.current;
        if (!leaflet || !instance) return;
        const here: L.LatLngTuple = [position.coords.latitude, position.coords.longitude];
        me.current?.remove();
        me.current = leaflet
          .circleMarker(here, { radius: 8, color: "#ffffff", weight: 3, fillColor: "#2f7de1", fillOpacity: 1 })
          .addTo(instance);
        const bounds = leaflet.latLngBounds([here]);
        hints.forEach((hint) => {
          const at = hintLocation(hint);
          if (at) bounds.extend([at.lat, at.lon]);
        });
        instance.fitBounds(bounds, { padding: [36, 36], maxZoom: 18 });
      },
      () => undefined,
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  return (
    <div className="relative">
      <div ref={element} className="aspect-[4/3] w-full sm:aspect-[16/10]" />
      <button
        type="button"
        onClick={locate}
        className="tap absolute bottom-3 left-3 z-[500] min-h-10 rounded-full bg-[#0f1a14]/90 px-4 text-xs font-semibold text-[#f3ecd8] shadow"
      >
        {copy.locate}
      </button>
      {/* Vorlagen für die Nadeln – Leaflet will HTML, die Icons sind React. */}
      <div ref={icons} hidden aria-hidden>
        {[...new Set(hints.map((hint) => hint.kind))].map((kind) => (
          <span key={kind} data-kind={kind}>
            <HintIcon kind={kind} className="h-[18px] w-[18px]" />
          </span>
        ))}
      </div>
    </div>
  );
}
