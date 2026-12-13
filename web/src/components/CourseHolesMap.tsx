"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type * as L from "leaflet";
import { TEE_META, type TeeColor } from "@/lib/tees";
import { hintLocation, type CourseHint } from "@/lib/schema";
import { HintIcon } from "./HintIcon";
import { directionsUrl, isApplePlatform } from "./HintRoute";

/**
 * Die Bahnen eines Platzes auf dem Luftbild – nur zum Anschauen, auf der
 * öffentlichen Platzseite (`/golf/<slug>`, `/minigolf/<slug>`).
 *
 * Quelle sind die Abschlag- und Grünpunkte aus `hole_data`. Dort landen sowohl
 * die Angaben aus Formular/Adminpanel als auch die Crowd-Positionen aus den
 * Laufspuren der App (`courseGeometry.ts`), sobald genug Runden zusammenpassen.
 * Platzhinweise mit Standort (Toilette, Parkplatz …) stehen mit auf der Karte,
 * mit Route in die Karten-App – die eigene Hinweiskarte entfällt dann.
 *
 * Wie alle Karten der Website erst nach einem Klick geladen: vorher geht keine
 * Anfrage an Esri oder OpenStreetMap (Datenschutzerklärung).
 */

export interface MapPoint {
  lat: number;
  lon: number;
}

export interface MapHole {
  number: number;
  par: number | null;
  length: number | null;
  tee: MapPoint | null;
  flag: MapPoint | null;
  /** Knickpunkte der Spiellinie zwischen Abschlag und Grün (Dogleg). */
  path?: MapPoint[];
  /** Farbige Abschläge mit eigener Position (nur Golf). */
  tees: { color: TeeColor; point: MapPoint; length: number | null }[];
}

const GOLD = "#c9a035";
const NIGHT = "#0f1a14";

function copy(isGolf: boolean) {
  return {
    title: isGolf ? "Die Löcher auf der Karte" : "Die Bahnen auf der Karte",
    show: "Karte anzeigen",
    hide: "Karte ausblenden",
    consent:
      "Die Luftbilder kommen von Esri (World Imagery), die Straßenkarte von OpenStreetMap. Erst mit dem Klick wird die Karte geladen – dabei erfährt der Anbieter deine IP-Adresse.",
    load: "Karte laden",
    failed: "Die Karte ließ sich nicht laden.",
    all: "Alle",
    unit: isGolf ? "Loch" : "Bahn",
    tee: isGolf ? "Abschlag" : "Start",
    flag: isGolf ? "Grün" : "Loch",
    beeline: "Luftlinie",
    alongLine: "Spiellinie",
    satellite: "Luftbild",
    street: "Karte",
    locate: "Mein Standort",
    route: "Route",
  };
}

export function distance(a: MapPoint, b: MapPoint): number {
  const toRad = (v: number) => (v * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 6_371_000 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function pointsOf(hole: MapHole): MapPoint[] {
  return [hole.tee, hole.flag, ...(hole.path ?? []), ...hole.tees.map((tee) => tee.point)].filter((p): p is MapPoint => p !== null);
}

export function CourseHolesMap({
  holes,
  hints = [],
  isGolf,
}: {
  holes: MapHole[];
  hints?: CourseHint[];
  isGolf: boolean;
}) {
  const text = copy(isGolf);
  const located = hints.filter((hint) => hintLocation(hint));
  const mapped = holes.filter((hole) => pointsOf(hole).length > 0);
  const [open, setOpen] = useState(false);
  const [consented, setConsented] = useState(false);
  const [failed, setFailed] = useState(false);

  if (!mapped.length) return null;

  return (
    <section className="mt-14">
      <p className="marginal">{text.title}</p>
      <p className="mt-2 text-sm text-cream/55">
        {mapped.length === holes.length
          ? `${holes.length} ${isGolf ? "Löcher" : "Bahnen"} mit Abschlag und ${text.flag}`
          : `${mapped.length} von ${holes.length} ${isGolf ? "Löchern" : "Bahnen"} eingezeichnet`}
        {located.length ? ` · ${located.length} ${located.length === 1 ? "Hinweis" : "Hinweise"}` : ""}
      </p>
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        className="btn-ghost mt-5 !py-2.5 text-sm"
      >
        {open ? text.hide : text.show}
      </button>

      {open ? (
        <div className="mt-5 overflow-hidden rounded-sm border rule text-left">
          {!consented ? (
            <div className="grid aspect-[4/3] place-items-center bg-night/60 p-6 text-center sm:aspect-[16/10]">
              <div className="max-w-sm">
                <p className="text-xs leading-relaxed text-cream/65">{text.consent}</p>
                <button type="button" onClick={() => setConsented(true)} className="btn-brass mt-4 !py-2.5 text-sm">
                  {text.load}
                </button>
              </div>
            </div>
          ) : failed ? (
            <p className="p-4 text-sm text-cream/70">{text.failed}</p>
          ) : (
            <LiveMap holes={holes} hints={located} isGolf={isGolf} onFail={() => setFailed(true)} />
          )}
        </div>
      ) : null}
    </section>
  );
}

function LiveMap({
  holes,
  hints,
  isGolf,
  onFail,
}: {
  holes: MapHole[];
  hints: CourseHint[];
  isGolf: boolean;
  onFail: () => void;
}) {
  const text = copy(isGolf);
  const element = useRef<HTMLDivElement>(null);
  const icons = useRef<HTMLDivElement>(null);
  const lib = useRef<typeof L | null>(null);
  const map = useRef<L.Map | null>(null);
  const layer = useRef<L.LayerGroup | null>(null);
  const me = useRef<L.CircleMarker | null>(null);
  const [ready, setReady] = useState(false);
  /** `null` = alle Bahnen. */
  const [selected, setSelected] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;
    import("leaflet")
      .then((module) => {
        const leaflet = (module as unknown as { default?: typeof L }).default ?? (module as unknown as typeof L);
        if (cancelled || !element.current) return;
        lib.current = leaflet;
        const instance = leaflet.map(element.current, { scrollWheelZoom: false, maxZoom: 20, zoomSnap: 0.25 });
        const satellite = leaflet.tileLayer(
          "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
          { maxZoom: 20, maxNativeZoom: 19, attribution: "Esri, Maxar, Earthstar Geographics" },
        );
        const street = leaflet.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 20,
          maxNativeZoom: 19,
          attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        });
        satellite.addTo(instance);
        leaflet.control
          .layers({ [text.satellite]: satellite, [text.street]: street }, undefined, { position: "topright" })
          .addTo(instance);
        instance.on("focus", () => instance.scrollWheelZoom.enable());
        instance.on("blur", () => instance.scrollWheelZoom.disable());
        layer.current = leaflet.layerGroup().addTo(instance);

        // Hinweise einmal setzen – sie hängen nicht an der Lochauswahl.
        const apple = isApplePlatform();
        for (const hint of hints) {
          const at = hintLocation(hint);
          if (!at) continue;
          const svg = icons.current?.querySelector(`[data-kind="${hint.kind}"]`)?.innerHTML ?? "";
          const popup = document.createElement("div");
          popup.style.maxWidth = "220px";
          const body = document.createElement("p");
          body.textContent = hint.text;
          body.style.margin = "0 0 6px";
          const link = document.createElement("a");
          link.href = directionsUrl(at.lat, at.lon, apple);
          link.target = "_blank";
          link.rel = "noopener noreferrer nofollow";
          link.textContent = `${text.route} →`;
          link.style.fontWeight = "600";
          popup.append(body, link);
          leaflet
            .marker([at.lat, at.lon], {
              title: hint.text,
              zIndexOffset: 2000,
              icon: leaflet.divIcon({
                className: "",
                html: `<div style="display:grid;place-items:center;width:30px;height:30px;border-radius:8px;background:${NIGHT};color:${GOLD};border:2px solid ${GOLD};box-shadow:0 2px 6px rgba(0,0,0,.45)">${svg}</div>`,
                iconSize: [30, 30],
                iconAnchor: [15, 15],
                popupAnchor: [0, -16],
              }),
            })
            .bindPopup(popup)
            .addTo(instance);
        }
        map.current = instance;
        setReady(true);
      })
      .catch(() => {
        if (!cancelled) onFail();
      });
    return () => {
      cancelled = true;
      map.current?.remove();
      map.current = null;
    };
    // Bewusst nur einmal: die Karte wird nicht bei jeder Auswahl neu aufgebaut.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Bahnen zeichnen und auf die Auswahl zoomen.
  useEffect(() => {
    const leaflet = lib.current;
    const group = layer.current;
    const instance = map.current;
    if (!ready || !leaflet || !group || !instance) return;
    group.clearLayers();

    const focus: L.LatLngTuple[] = [];
    for (const hole of holes) {
      const active = selected === null || selected === hole.number;
      const dim = !active;
      if (active) pointsOf(hole).forEach((p) => focus.push([p.lat, p.lon]));

      const label = `${text.unit} ${hole.number}`;
      if (hole.tee && hole.flag) {
        leaflet
          .polyline(
            [hole.tee, ...(hole.path ?? []), hole.flag].map((p) => [p.lat, p.lon] as L.LatLngTuple),
            {
              color: selected === hole.number ? GOLD : "#ffffff",
              weight: selected === hole.number ? 4 : 2.5,
              opacity: dim ? 0.3 : 0.9,
              dashArray: selected === hole.number ? undefined : "5 7",
            },
          )
          .on("click", () => setSelected(hole.number))
          .addTo(group);
      }
      for (const tee of hole.tees) {
        leaflet
          .circleMarker([tee.point.lat, tee.point.lon], {
            radius: 5,
            color: "#000000",
            weight: 1,
            opacity: dim ? 0.3 : 0.8,
            fillColor: TEE_META[tee.color].swatch,
            fillOpacity: dim ? 0.3 : 1,
          })
          .bindTooltip(`${label} · ${text.tee} ${TEE_META[tee.color].label}${tee.length ? ` · ${tee.length} m` : ""}`)
          .addTo(group);
      }
      if (hole.tee) {
        leaflet
          .marker([hole.tee.lat, hole.tee.lon], {
            icon: teePin(leaflet, hole.number, selected === hole.number),
            opacity: dim ? 0.45 : 1,
            title: `${label} · ${text.tee}`,
            zIndexOffset: selected === hole.number ? 1000 : 0,
          })
          .on("click", () => setSelected(hole.number))
          .addTo(group);
      }
      if (hole.flag) {
        leaflet
          .marker([hole.flag.lat, hole.flag.lon], {
            icon: flagPin(leaflet),
            opacity: dim ? 0.45 : 1,
            title: `${label} · ${text.flag}`,
            zIndexOffset: selected === hole.number ? 1000 : 0,
          })
          .on("click", () => setSelected(hole.number))
          .addTo(group);
      }
    }

    if (selected === null) {
      hints.forEach((hint) => {
        const at = hintLocation(hint);
        if (at) focus.push([at.lat, at.lon]);
      });
    }
    // Der Rahmen ist eben erst aufgeklappt – Größe neu messen, sonst passt der Ausschnitt nicht.
    instance.invalidateSize();
    if (focus.length === 1) instance.setView(focus[0], 18);
    else if (focus.length) instance.fitBounds(leaflet.latLngBounds(focus), { padding: [40, 40], maxZoom: 18 });
  }, [ready, holes, hints, selected, text.unit, text.tee, text.flag]);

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
        instance.setView(here, Math.max(instance.getZoom(), 17));
      },
      () => undefined,
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  const current = selected === null ? null : holes.find((hole) => hole.number === selected) ?? null;
  const line = current?.tee && current.flag ? [current.tee, ...(current.path ?? []), current.flag] : null;
  const beeline = line
    ? Math.round(line.slice(1).reduce((sum, point, i) => sum + distance(line[i], point), 0))
    : null;
  const bends = Boolean(current?.path?.length);

  return (
    <div className="bg-night/60">
      <div className="flex flex-wrap gap-1.5 p-3" role="group" aria-label={text.unit}>
        <Chip active={selected === null} onClick={() => setSelected(null)}>
          {text.all}
        </Chip>
        {holes.map((hole) => (
          <Chip
            key={hole.number}
            active={selected === hole.number}
            disabled={pointsOf(hole).length === 0}
            onClick={() => setSelected(hole.number)}
          >
            {hole.number}
          </Chip>
        ))}
      </div>

      <div className="relative">
        <div ref={element} className="aspect-[4/3] w-full sm:aspect-[16/10]" />
        <button
          type="button"
          onClick={locate}
          className="tap absolute bottom-3 left-3 z-[500] min-h-10 rounded-full bg-[#0f1a14]/90 px-4 text-xs font-semibold text-[#f3ecd8] shadow"
        >
          {text.locate}
        </button>
      </div>

      <p className="min-h-12 px-4 py-3 text-sm text-cream/75" aria-live="polite">
        {current ? (
          <>
            <span className="font-medium text-cream">
              {text.unit} {current.number}
            </span>
            {current.par ? <> · Par {current.par}</> : null}
            {current.length ? <> · {current.length} m</> : null}
            {beeline !== null ? (
              <span className="text-cream/50">
                {" "}
                · {bends ? text.alongLine : text.beeline} {text.tee}–{text.flag} {beeline} m
              </span>
            ) : null}
          </>
        ) : (
          <span className="text-cream/50">
            Tippe auf {isGolf ? "ein Loch" : "eine Bahn"}, um {isGolf ? "es" : "sie"} heranzuholen.
          </span>
        )}
      </p>

      {/* Vorlagen für die Hinweis-Nadeln – Leaflet will HTML, die Icons sind React. */}
      <div ref={icons} hidden aria-hidden>
        {[...new Set(hints.map((hint) => hint.kind))].map((kind) => (
          <span key={kind} data-kind={kind}>
            <HintIcon kind={kind} className="h-[16px] w-[16px]" />
          </span>
        ))}
      </div>
    </div>
  );
}

function Chip({
  active,
  disabled,
  onClick,
  children,
}: {
  active: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={active}
      className={`tap grid h-9 min-w-9 place-items-center rounded-[3px] border px-2 font-mono text-sm transition-colors ${
        active
          ? "border-brass bg-brass text-night"
          : disabled
            ? "border-cream/10 text-cream/25"
            : "border-cream/25 text-cream/80 hover:border-cream/50"
      }`}
    >
      {children}
    </button>
  );
}

function teePin(leaflet: typeof L, number: number, active: boolean): L.DivIcon {
  const ring = active ? GOLD : "rgba(0,0,0,0.6)";
  return leaflet.divIcon({
    className: "",
    html: `<span style="display:grid;place-items:center;width:26px;height:26px;border-radius:999px;background:#ffffff;border:2px solid ${ring};font:600 12px/1 ui-monospace,monospace;color:#1a1f1c;box-shadow:0 1px 4px rgba(0,0,0,.45)">${number}</span>`,
    iconSize: [26, 26],
    iconAnchor: [13, 13],
  });
}

function flagPin(leaflet: typeof L): L.DivIcon {
  return leaflet.divIcon({
    className: "",
    html: `<span style="display:grid;place-items:center;width:24px;height:24px;border-radius:999px;background:${GOLD};border:2px solid ${NIGHT};box-shadow:0 1px 4px rgba(0,0,0,.45)"><svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="${NIGHT}" stroke-width="2.4" stroke-linecap="round"><path d="M7 21V4"/><path d="M7 4h10l-3 4 3 4H7" fill="${NIGHT}"/></svg></span>`,
    iconSize: [24, 24],
    iconAnchor: [12, 12],
  });
}
