"use client";

import "leaflet/dist/leaflet.css";
import { useEffect, useRef, useState } from "react";
import type * as L from "leaflet";

/**
 * Standort eines Platzhinweises setzen: Koordinaten oder einen Kartenlink
 * einfügen – oder auf dem Luftbild tippen. Gehört zu `HintsEditor`.
 */

export interface LatLon {
  lat: number;
  lon: number;
}

export interface HintLocationLabels {
  location: string;
  placeholder: string;
  pickOnMap: string;
  hideMap: string;
  clear: string;
  invalid: string;
  consent: string;
  load: string;
  failed: string;
  mapHelp: string;
  locate: string;
}

export const HINT_LOCATION_LABELS: Record<"de" | "en", HintLocationLabels> = {
  de: {
    location: "Standort",
    placeholder: "48.65123, 13.42131 oder Link aus Google Maps / Apple Karten",
    pickOnMap: "Auf der Karte wählen",
    hideMap: "Karte schließen",
    clear: "Standort entfernen",
    invalid: "Keine Koordinaten erkannt – Breite, Länge (z. B. 48.65123, 13.42131) oder einen Kartenlink einfügen.",
    consent:
      "Die Luftbilder kommen von Esri (World Imagery). Erst mit dem Klick wird die Karte geladen – dabei erfährt Esri deine IP-Adresse.",
    load: "Satellitenkarte laden",
    failed: "Die Karte ließ sich nicht laden.",
    mapHelp: "In die Karte tippen, um den Standort zu setzen. Die Nadel lässt sich verschieben.",
    locate: "Mein Standort",
  },
  en: {
    location: "Location",
    placeholder: "48.65123, 13.42131 or a Google Maps / Apple Maps link",
    pickOnMap: "Pick on map",
    hideMap: "Close map",
    clear: "Remove location",
    invalid: "No coordinates found – paste latitude, longitude (e.g. 48.65123, 13.42131) or a map link.",
    consent:
      "The aerial images come from Esri (World Imagery). The map only loads after you click – Esri then sees your IP address.",
    load: "Load satellite map",
    failed: "The map could not be loaded.",
    mapHelp: "Tap the map to set the location. You can drag the pin.",
    locate: "My location",
  },
};

const valid = (lat: number, lon: number) =>
  Number.isFinite(lat) && Number.isFinite(lon) && Math.abs(lat) <= 90 && Math.abs(lon) <= 180 && !(lat === 0 && lon === 0);

/**
 * Liest Koordinaten aus dem, was Betreiber typischerweise einfügen:
 * „48.65123, 13.42131", „48,65123 13,42131" oder Teilen-Links aus Google Maps
 * (`@48.6,13.4,17z`, `!3d48.6!4d13.4`, `q=`/`query=`/`destination=`) und
 * Apple Karten (`ll=`, `q=`, `coordinate=`).
 */
export function parseLocation(input: string): LatLon | null {
  let text = input.trim().replace(/\+/g, " ");
  try {
    text = decodeURIComponent(text);
  } catch {
    // Kaputte %-Folgen: dann eben ohne Entschlüsseln weitersuchen.
  }
  if (!text) return null;

  const patterns = [
    /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/,
    /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/,
    /[?&](?:q|query|destination|daddr|ll|sll|coordinate)=(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)/,
    /^(-?\d{1,2}\.\d+)\s*[,;\s]\s*(-?\d{1,3}\.\d+)$/,
    /^(-?\d{1,2},\d+)\s*[;\s]\s*(-?\d{1,3},\d+)$/,
  ];
  for (const pattern of patterns) {
    const match = text.match(pattern);
    if (!match) continue;
    const lat = Number(match[1].replace(",", "."));
    const lon = Number(match[2].replace(",", "."));
    if (valid(lat, lon)) return { lat: round6(lat), lon: round6(lon) };
  }
  return null;
}

function round6(value: number) {
  return Math.round(value * 1e6) / 1e6;
}

export function formatLocation(point: LatLon) {
  return `${point.lat.toFixed(6)}, ${point.lon.toFixed(6)}`;
}

export function HintLocationPicker({
  value,
  onChange,
  centre,
  labels,
}: {
  value: LatLon | null;
  onChange: (point: LatLon | null) => void;
  /** Mittelpunkt der Anlage – dort öffnet die Karte, solange noch nichts gesetzt ist. */
  centre?: LatLon | null;
  labels: HintLocationLabels;
}) {
  const [draft, setDraft] = useState(value ? formatLocation(value) : "");
  const [invalid, setInvalid] = useState(false);
  const [mapOpen, setMapOpen] = useState(false);
  const [consented, setConsented] = useState(false);
  const [failed, setFailed] = useState(false);

  // Ein Tipp auf die Karte ändert den Wert – das Textfeld zieht nach.
  // (Abgeleiteter Zustand beim Rendern, wie es die React-Doku empfiehlt.)
  const valueKey = value ? formatLocation(value) : "";
  const [shownKey, setShownKey] = useState(valueKey);
  if (shownKey !== valueKey) {
    setShownKey(valueKey);
    setDraft(valueKey);
    setInvalid(false);
  }

  const commit = (raw: string) => {
    if (!raw.trim()) {
      setInvalid(false);
      onChange(null);
      return;
    }
    const point = parseLocation(raw);
    setInvalid(!point);
    if (point) onChange(point);
  };

  return (
    <div className="rounded-[3px] border border-current/15 p-3">
      <div className="flex flex-wrap items-center gap-2">
        <input
          className="field min-w-0 flex-1"
          value={draft}
          inputMode="text"
          placeholder={labels.placeholder}
          aria-label={labels.location}
          aria-invalid={invalid}
          onChange={(event) => setDraft(event.target.value)}
          onBlur={(event) => commit(event.target.value)}
          onPaste={(event) => {
            const pasted = event.clipboardData.getData("text");
            if (parseLocation(pasted)) {
              event.preventDefault();
              commit(pasted);
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") {
              event.preventDefault();
              commit(event.currentTarget.value);
            }
          }}
        />
        <button
          type="button"
          onClick={() => setMapOpen((open) => !open)}
          aria-expanded={mapOpen}
          className="tap min-h-11 rounded-full border border-current/25 px-4 text-xs opacity-80 transition-opacity hover:opacity-100"
        >
          {mapOpen ? labels.hideMap : labels.pickOnMap}
        </button>
        {value ? (
          <button
            type="button"
            onClick={() => {
              setDraft("");
              onChange(null);
            }}
            className="tap min-h-11 rounded-full px-3 text-xs underline underline-offset-2 opacity-60 hover:opacity-100"
          >
            {labels.clear}
          </button>
        ) : null}
      </div>
      {invalid ? <p className="mt-2 text-xs text-[#a6321f]">{labels.invalid}</p> : null}

      {mapOpen ? (
        <div className="mt-3">
          {!consented ? (
            <div className="grid aspect-[16/10] place-items-center rounded-[3px] border border-current/15 bg-current/[0.03] p-5 text-center">
              <div className="max-w-sm">
                <p className="text-xs leading-relaxed opacity-70">{labels.consent}</p>
                <button type="button" onClick={() => setConsented(true)} className="btn-ghost mt-3 !py-2 text-sm">
                  {labels.load}
                </button>
              </div>
            </div>
          ) : failed ? (
            <p className="text-sm opacity-75">{labels.failed}</p>
          ) : (
            <PickerMap value={value} centre={centre ?? null} onChange={onChange} labels={labels} onFail={() => setFailed(true)} />
          )}
        </div>
      ) : null}
    </div>
  );
}

const GERMANY: L.LatLngTuple = [50.6, 10.4];

function PickerMap({
  value,
  centre,
  onChange,
  labels,
  onFail,
}: {
  value: LatLon | null;
  centre: LatLon | null;
  onChange: (point: LatLon | null) => void;
  labels: HintLocationLabels;
  onFail: () => void;
}) {
  const element = useRef<HTMLDivElement>(null);
  const lib = useRef<typeof L | null>(null);
  const map = useRef<L.Map | null>(null);
  const marker = useRef<L.Marker | null>(null);
  const change = useRef(onChange);
  useEffect(() => {
    change.current = onChange;
  }, [onChange]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    let cancelled = false;
    import("leaflet")
      .then((module) => {
        const leaflet = (module as unknown as { default?: typeof L }).default ?? (module as unknown as typeof L);
        if (cancelled || !element.current) return;
        lib.current = leaflet;
        const instance = leaflet.map(element.current, { maxZoom: 20 });
        leaflet
          .tileLayer(
            "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
            { maxNativeZoom: 19, maxZoom: 20, attribution: "Esri, Maxar, Earthstar Geographics, GIS User Community" },
          )
          .addTo(instance);
        const start = value ?? centre;
        if (start) instance.setView([start.lat, start.lon], 18);
        else instance.setView(GERMANY, 6);
        instance.on("click", (event: L.LeafletMouseEvent) => {
          change.current({ lat: round6(event.latlng.lat), lon: round6(event.latlng.lng) });
        });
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
      marker.current = null;
    };
    // Bewusst nur einmal: die Karte wird nicht für jede Eingabe neu aufgebaut.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Nadel nachziehen, wenn sich der Wert ändert (Tipp, Textfeld, Entfernen).
  useEffect(() => {
    const leaflet = lib.current;
    const instance = map.current;
    if (!ready || !leaflet || !instance) return;
    if (!value) {
      marker.current?.remove();
      marker.current = null;
      return;
    }
    if (marker.current) {
      marker.current.setLatLng([value.lat, value.lon]);
    } else {
      const pin = leaflet.marker([value.lat, value.lon], {
        draggable: true,
        icon: leaflet.divIcon({
          className: "",
          html: '<div style="width:22px;height:22px;border-radius:999px;background:#c9a035;border:3px solid #fff;box-shadow:0 1px 5px rgba(0,0,0,.5)"></div>',
          iconSize: [22, 22],
          iconAnchor: [11, 11],
        }),
      });
      pin.on("dragend", () => {
        const at = pin.getLatLng();
        change.current({ lat: round6(at.lat), lon: round6(at.lng) });
      });
      marker.current = pin.addTo(instance);
    }
    if (!instance.getBounds().contains([value.lat, value.lon])) instance.panTo([value.lat, value.lon]);
  }, [ready, value]);

  const locate = () => {
    navigator.geolocation?.getCurrentPosition(
      (position) => map.current?.setView([position.coords.latitude, position.coords.longitude], 19),
      () => undefined,
      { enableHighAccuracy: true, timeout: 10_000 },
    );
  };

  return (
    <div>
      <div className="relative">
        <div ref={element} className="aspect-[16/10] w-full rounded-[3px]" />
        <button
          type="button"
          onClick={locate}
          className="tap absolute bottom-3 left-3 z-[500] min-h-10 rounded-full bg-white/90 px-4 text-xs font-semibold text-[#14211a] shadow"
        >
          {labels.locate}
        </button>
      </div>
      <p className="mt-2 text-xs opacity-65">{labels.mapHelp}</p>
    </div>
  );
}
