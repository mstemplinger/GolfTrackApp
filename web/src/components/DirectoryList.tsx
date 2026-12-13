"use client";

import Link from "next/link";
import { useDeferredValue, useEffect, useMemo, useState, type ReactNode } from "react";
import { ReportCourseButton, type ReportCopy } from "@/components/ReportCourseButton";

export type DirectoryEntry = {
  id: string;
  slug: string;
  kind: "golf" | "minigolf";
  name: string;
  location: string | null;
  /** Bundesland bzw. Region aus „Ort, Region“ – null, wenn der Ort keine nennt. */
  region: string | null;
  lat: number | null;
  lon: number | null;
  holes: number;
  parTotal: number;
  courseRating: number | null;
  slopeRating: number | null;
  /** Wertungen stammen von handicap.report – dann steht der Quellenhinweis am Eintrag. */
  ratingCredit: boolean;
  /** Aushang-Auswahl, auf dem Server gerendert – `aushang.ts` ist server-only. */
  picker: ReactNode;
};

type Copy = {
  holes: string;
  lanes: string;
  par: string;
  search: string;
  noMatch: string;
  creditEntry: string;
  all: string;
  kindGolf: string;
  kindMinigolf: string;
  allRegions: string;
  otherRegions: string;
  nearMe: string;
  nearMeBusy: string;
  nearMeOn: string;
  nearMeError: string;
  results: string;
  showMore: string;
  reset: string;
  report: ReportCopy;
};

type Kind = "all" | "golf" | "minigolf";
type Position = { lat: number; lon: number };
type Locate = "off" | "busy" | "on" | "error";

/** So viele Zeilen auf einmal – der Rest kommt per Knopf. */
const PAGE = 40;
/** Regionen mit weniger Plätzen landen unter „Weitere“. */
const MIN_REGION = 3;
const OTHER = "__other";

/** Umlaute und Akzente weg, damit „munchen“ auch „München“ findet. */
function fold(text: string) {
  return text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

function distanceKm(a: Position, lat: number, lon: number) {
  const rad = Math.PI / 180;
  const dLat = (lat - a.lat) * rad;
  const dLon = (lon - a.lon) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(lat * rad) * Math.sin(dLon / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(h));
}

export function DirectoryList({ entries, copy }: { entries: DirectoryEntry[]; copy: Copy }) {
  const [query, setQuery] = useState("");
  const [kind, setKind] = useState<Kind>("all");
  const [region, setRegion] = useState("");
  const [locate, setLocate] = useState<Locate>("off");
  const [here, setHere] = useState<Position | null>(null);
  const [more, setMore] = useState({ key: "", count: PAGE });
  const deferred = useDeferredValue(query);
  // Erst die Adresse lesen, dann schreiben – sonst löscht das Schreiben beim Laden ein `?q=`.
  const [fromUrl, setFromUrl] = useState(false);

  // Suche und Filter stehen in der Adresse: teilbar, und „Zurück“ landet wieder bei den Treffern.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    // Die Seite ist statisch gerendert – die Adresse kennt erst der Browser.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setQuery(params.get("q") ?? "");
    const k = params.get("art");
    if (k === "golf" || k === "minigolf") setKind(k);
    setRegion(params.get("region") ?? "");
    setFromUrl(true);
  }, []);
  useEffect(() => {
    if (!fromUrl) return;
    const params = new URLSearchParams();
    if (query) params.set("q", query);
    if (kind !== "all") params.set("art", kind);
    if (region) params.set("region", region);
    const search = params.toString();
    window.history.replaceState(null, "", search ? `?${search}` : window.location.pathname);
  }, [fromUrl, query, kind, region]);

  // Neue Suche → wieder bei den ersten Zeilen anfangen.
  const filterKey = `${deferred}|${kind}|${region}|${here ? `${here.lat},${here.lon}` : ""}`;
  const shown = more.key === filterKey ? more.count : PAGE;

  const index = useMemo(
    () => entries.map((entry) => fold(`${entry.name} ${entry.location ?? ""}`)),
    [entries],
  );

  const { regions, small } = useMemo(() => {
    const counts = new Map<string, number>();
    for (const entry of entries) if (entry.region) counts.set(entry.region, (counts.get(entry.region) ?? 0) + 1);
    const big = [...counts].filter(([, n]) => n >= MIN_REGION).sort(([a], [b]) => a.localeCompare(b));
    const rest = new Set([...counts].filter(([, n]) => n < MIN_REGION).map(([name]) => name));
    return { regions: big, small: rest };
  }, [entries]);

  const kindCounts = useMemo(
    () => ({
      all: entries.length,
      golf: entries.filter((entry) => entry.kind === "golf").length,
      minigolf: entries.filter((entry) => entry.kind === "minigolf").length,
    }),
    [entries],
  );

  const matches = useMemo(() => {
    const words = fold(deferred).split(/\s+/).filter(Boolean);
    const list = entries
      .map((entry, i) => ({ entry, i }))
      .filter(({ entry, i }) => {
        if (kind !== "all" && entry.kind !== kind) return false;
        if (region === OTHER) {
          if (entry.region && !small.has(entry.region)) return false;
        } else if (region && entry.region !== region) return false;
        return words.every((word) => index[i].includes(word));
      })
      .map(({ entry }) => ({
        entry,
        km: here && entry.lat != null && entry.lon != null ? distanceKm(here, entry.lat, entry.lon) : null,
      }));
    // Ohne Koordinaten ans Ende, sonst nach Entfernung; die Namensordnung kommt vom Server.
    if (here) list.sort((a, b) => (a.km ?? Infinity) - (b.km ?? Infinity));
    return list;
  }, [entries, index, deferred, kind, region, small, here]);

  function toggleNearMe() {
    if (locate === "on" || locate === "busy") {
      setHere(null);
      setLocate("off");
      return;
    }
    if (!("geolocation" in navigator)) {
      setLocate("error");
      return;
    }
    setLocate("busy");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setHere({ lat: position.coords.latitude, lon: position.coords.longitude });
        setLocate("on");
      },
      () => setLocate("error"),
      { maximumAge: 10 * 60_000, timeout: 15_000 },
    );
  }

  const filtered = Boolean(query || kind !== "all" || region || here);
  const visible = matches.slice(0, shown);

  return (
    <>
      {/* Klebt unter der Kopfzeile – bei 900 Plätzen ist die Suche sonst nach drei Wischern weg. */}
      <div className="sticky top-16 z-30 -mx-5 border-b rule bg-[#0a1d12] px-5 py-2.5 sm:py-3 sm:-mx-8 sm:px-8">
        <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center">
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder={copy.search}
            aria-label={copy.search}
            enterKeyHint="search"
            className="min-h-[44px] w-full rounded-full border border-cream/25 bg-white/5 px-5 text-cream placeholder:text-muted/70 focus:border-brass focus:outline-none lg:max-w-sm"
          />
          <div className="-mx-5 flex items-center gap-2 overflow-x-auto px-5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
            {(["all", "golf", "minigolf"] as const).map((value) =>
              value !== "all" && kindCounts[value] === 0 ? null : (
                <button
                  key={value}
                  type="button"
                  onClick={() => setKind(value)}
                  aria-pressed={kind === value}
                  className="tap min-h-9 shrink-0 whitespace-nowrap rounded-full border rule px-3.5 tabular-nums text-xs text-cream/75 aria-pressed:border-brass aria-pressed:bg-brass aria-pressed:text-[#1c1400]"
                >
                  {value === "all" ? copy.all : value === "golf" ? copy.kindGolf : copy.kindMinigolf}
                  <span className="ml-1.5 opacity-60">{kindCounts[value]}</span>
                </button>
              ),
            )}
            <select
              value={region}
              onChange={(event) => setRegion(event.target.value)}
              aria-label={copy.allRegions}
              className="min-h-9 shrink-0 rounded-full border rule bg-[#0a1d12] px-3 tabular-nums text-xs text-cream/80 focus:border-brass focus:outline-none"
            >
              <option value="">{copy.allRegions}</option>
              {regions.map(([name, count]) => (
                <option key={name} value={name}>
                  {name} ({count})
                </option>
              ))}
              <option value={OTHER}>{copy.otherRegions}</option>
            </select>
            <button
              type="button"
              onClick={toggleNearMe}
              aria-pressed={locate === "on"}
              className="tap min-h-9 shrink-0 whitespace-nowrap rounded-full border rule px-3.5 tabular-nums text-xs text-cream/75 aria-pressed:border-brass aria-pressed:bg-brass aria-pressed:text-[#1c1400]"
            >
              ◎ {locate === "busy" ? copy.nearMeBusy : copy.nearMe}
            </button>
          </div>
        </div>
        <p className="mt-2 flex flex-wrap items-baseline gap-x-4 tabular-nums text-xs text-cream/55" aria-live="polite">
          <span>
            {matches.length} {copy.results}
          </span>
          {locate === "on" ? <span>{copy.nearMeOn}</span> : null}
          {locate === "error" ? <span className="text-cream/75">{copy.nearMeError}</span> : null}
          {filtered ? (
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setKind("all");
                setRegion("");
                setHere(null);
                setLocate("off");
              }}
              className="tap text-brass underline underline-offset-4"
            >
              {copy.reset}
            </button>
          ) : null}
        </p>
      </div>

      {matches.length === 0 ? <p className="mt-10 text-cream/70">{copy.noMatch}</p> : null}

      {visible.length ? (
        <ul className="mt-6 divide-y divide-brass/15 overflow-hidden rounded-sm border rule">
          {visible.map(({ entry, km }) => (
            <CourseRow key={entry.id} course={entry} km={km} copy={copy} />
          ))}
        </ul>
      ) : null}

      {matches.length > shown ? (
        <div className="mt-6 flex justify-center">
          <button type="button" onClick={() => setMore({ key: filterKey, count: shown + PAGE * 2 })} className="btn-brass">
            {copy.showMore} ({matches.length - shown})
          </button>
        </div>
      ) : null}
    </>
  );
}

function CourseRow({ course, km, copy }: { course: DirectoryEntry; km: number | null; copy: Copy }) {
  return (
    <li className="bg-black/25 px-5 py-4 transition-colors hover:bg-white/[0.04] sm:px-6">
      <div className="flex flex-col gap-x-6 gap-y-1.5 sm:flex-row sm:items-baseline sm:justify-between">
        {/* Golf und Minigolf gleichberechtigt: beide haben eine Landeseite und beide brauchen ihren Aushang. */}
        <Link href={`/${course.kind}/${course.slug}`} className="min-w-0 sm:flex-1">
          <h3 className="font-display text-lg leading-snug tracking-tight">
            {course.name}
            {course.kind === "minigolf" ? (
              <span className="ml-2 align-middle tabular-nums text-[0.75rem] uppercase tracking-wider text-brass">
                {copy.kindMinigolf}
              </span>
            ) : null}
          </h3>
          {course.location ? <p className="text-sm text-cream/65">{course.location}</p> : null}
        </Link>
        <dl className="flex shrink-0 flex-wrap gap-x-4 gap-y-1 tabular-nums text-xs text-cream/60">
          {km != null ? <span className="text-brass">{km < 10 ? km.toFixed(1) : Math.round(km)} km</span> : null}
          <span>
            {course.holes} {course.kind === "golf" ? copy.holes : copy.lanes}
          </span>
          {course.parTotal ? (
            <span>
              {copy.par} {course.parTotal}
            </span>
          ) : null}
          {course.courseRating && course.slopeRating ? (
            <span>
              {course.courseRating.toFixed(1)} / {course.slopeRating}
            </span>
          ) : null}
        </dl>
      </div>
      <div className="mt-2 flex flex-wrap items-baseline gap-x-5 gap-y-2 text-xs">
        {/* Aushang für die Anlage: Sprachen wählen, PDF laden. */}
        <div>{course.picker}</div>
        <ReportCourseButton slug={course.slug} courseName={course.name} copy={copy.report} />
        {course.ratingCredit ? (
          <a
            href="https://handicap.report"
            target="_blank"
            rel="noreferrer"
            className="tap text-cream/50 underline underline-offset-4 hover:text-brass"
          >
            {copy.creditEntry}
          </a>
        ) : null}
      </div>
    </li>
  );
}
