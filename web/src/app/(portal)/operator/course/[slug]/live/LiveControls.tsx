"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import {
  boardStyle,
  codeStyle,
  panelStyle,
  primaryButtonStyle,
  secondaryButtonStyle,
  titleStyle,
} from "@/lib/codesBoardStyle";
import type { ScorecardLook } from "@/lib/courseThemes";
import { markRedeemed, saveAbandonMinutes } from "./actions";

/**
 * Holt die Seite alle 15 Sekunden neu vom Server – solange der Tab sichtbar
 * ist. Beim Zurückkehren in den Tab sofort.
 */
export function LiveRefresh({ seconds = 15 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const tick = () => {
      if (document.visibilityState === "visible") router.refresh();
    };
    const timer = window.setInterval(tick, seconds * 1000);
    document.addEventListener("visibilitychange", tick);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [router, seconds]);
  return null;
}

/** Breite, ab der die Großansicht alles vergrößert – darunter bleibt es 1:1. */
const BIG_BASE_WIDTH = 900;

/**
 * Rahmen der Codes-Ansicht im Theme der Anlage (Klassisch, Schwarzlicht,
 * Abenteuer) mit dem Knopf „Großansicht“: Dann füllt die Ansicht den ganzen
 * Bildschirm – gedacht für ein Tablet oder einen Monitor an der Kasse – und
 * alles wird mit der Bildschirmbreite größer.
 *
 * Wo der Browser echtes Vollbild kann, gibt es das dazu; sonst (etwa
 * iPhone) deckt die Ansicht die Seite einfach ganz zu. Zurück mit dem Knopf
 * oder Esc.
 */
export function CodesFrame({
  look,
  title,
  courseName,
  updated,
  enlarge,
  shrink,
  children,
}: {
  look: ScorecardLook;
  title: string;
  courseName: string;
  /** „Aktualisiert sich von selbst · Stand 20:46:06“ */
  updated: string;
  enlarge: string;
  shrink: string;
  children: React.ReactNode;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const [big, setBig] = useState(false);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    if (!big) return;
    const fit = () => setZoom(Math.min(2.2, Math.max(1, window.innerWidth / BIG_BASE_WIDTH)));
    fit();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setBig(false);
    };
    // Verlässt jemand das echte Vollbild (Esc, Geste), ist auch die Großansicht vorbei.
    const onFullscreen = () => {
      if (!document.fullscreenElement) setBig(false);
    };
    const html = document.documentElement;
    const before = html.style.overflow;
    html.style.overflow = "hidden";
    window.addEventListener("resize", fit);
    window.addEventListener("keydown", onKey);
    document.addEventListener("fullscreenchange", onFullscreen);
    return () => {
      html.style.overflow = before;
      window.removeEventListener("resize", fit);
      window.removeEventListener("keydown", onKey);
      document.removeEventListener("fullscreenchange", onFullscreen);
    };
  }, [big]);

  function toggle() {
    if (big) {
      setBig(false);
      if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
      return;
    }
    setBig(true);
    const el = frameRef.current;
    if (el?.requestFullscreen) void el.requestFullscreen().catch(() => {});
  }

  return (
    <div
      ref={frameRef}
      data-look={look.id}
      className={
        big
          ? "fixed inset-0 z-50 overflow-y-auto px-5 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-[max(1rem,env(safe-area-inset-top))] sm:px-8"
          : "mt-6 rounded-2xl p-4 sm:p-6"
      }
      style={boardStyle(look)}
    >
      <div style={big ? { zoom } : undefined} className={big ? "mx-auto max-w-6xl" : undefined}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0">
            {big ? (
              <p className="truncate text-sm font-medium" style={{ color: look.muted }}>
                {courseName}
              </p>
            ) : null}
            <h2 className="text-2xl font-bold tracking-tight" style={titleStyle(look)}>
              {title}
            </h2>
          </div>
          <div className="flex items-center gap-4">
            <p className="hidden items-center gap-2 text-xs sm:flex" style={{ color: look.muted }}>
              <span className="relative flex h-2 w-2">
                <span
                  className="absolute inline-flex h-full w-full animate-ping rounded-full opacity-60 motion-reduce:animate-none"
                  style={{ backgroundColor: look.link }}
                />
                <span className="relative inline-flex h-2 w-2 rounded-full" style={{ backgroundColor: look.link }} />
              </span>
              {updated}
            </p>
            <button
              type="button"
              onClick={toggle}
              aria-pressed={big}
              className="inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-semibold"
              style={secondaryButtonStyle(look)}
            >
              <span aria-hidden>{big ? "✕" : "⤢"}</span>
              {big ? shrink : enlarge}
            </button>
          </div>
        </div>
        {children}
      </div>
    </div>
  );
}

/** Eine fertige Runde, vom Server schon fertig beschriftet. */
export interface BoardRound {
  id: string;
  code: string;
  /** „fertig um 20:08 · gespielt 52 Min. · 3 Spieler“ */
  line: string;
  redeemed: boolean;
  /** „Eingelöst um 20:09“, sobald der Server es kennt. */
  redeemedLine: string | null;
  /** Unmöglich schnell gespielt – der Code ist wohl ohne echte Runde entstanden. */
  warning: string | null;
  /** Frist des Codes vorbei – ob eingelöst oder nicht. */
  pastDue: boolean;
  /** „abgelaufen um 15:32“ – nur mit Frist. */
  expiredLine: string | null;
}

export interface BoardText {
  finishedTitle: string;
  finishedEmpty: string;
  redeemedTitle: string;
  expiredTitle: string;
  redeem: string;
  undo: string;
  failed: string;
  /** Beim Einlösen gerade abgelaufen. */
  expiredNow: string;
}

/** So lange bleibt ein gerade eingelöster Code oben stehen. */
const HOLD_MS = 5_000;
/** So lange gilt die eigene Änderung, bis der Server sie sicher kennt. */
const PENDING_MS = 20_000;

/**
 * Die Bereiche der Codes-Seite in der Reihenfolge der Kasse: oben die
 * fertigen Codes, die noch eingelöst werden können, darunter die Gruppen, die
 * gerade spielen (`playing`, vom Server gerendert), dann die schon
 * eingelösten und ganz unten die abgelaufenen (nicht mehr einlösbar).
 *
 * Wer „Eingelöst“ tippt, sieht den Code sofort durchgestrichen – er bleibt aber
 * noch fünf Sekunden an seinem Platz (mit „Rückgängig“ für den Fehlgriff) und
 * wandert erst dann nach unten. Ohne die Pause spränge die Zeile unter dem
 * Finger weg.
 */
export function CodeBoard({
  slug,
  look,
  rounds,
  playing,
  text,
}: {
  slug: string;
  look: ScorecardLook;
  /** Alle fertigen Runden, neueste zuerst. */
  rounds: BoardRound[];
  playing: React.ReactNode;
  text: BoardText;
}) {
  const router = useRouter();
  /** Eigene Änderung, bis der Server sie sicher kennt: id → eingelöst ja/nein. */
  const [pending, setPending] = useState<Record<string, boolean>>({});
  /** Gerade eingelöst – bleibt noch oben stehen. */
  const [held, setHeld] = useState<Record<string, true>>({});
  /** Zeile mit Fehlermeldung – „failed“ allgemein, „expired“ beim Einlösen abgelaufen. */
  const [failure, setFailure] = useState<{ id: string; kind: "failed" | "expired" } | null>(null);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    const list = timers.current;
    return () => list.forEach((timer) => window.clearTimeout(timer));
  }, []);

  function later(ms: number, fn: () => void) {
    timers.current.push(window.setTimeout(fn, ms));
  }

  function without<T>(record: Record<string, T>, id: string): Record<string, T> {
    const next = { ...record };
    delete next[id];
    return next;
  }

  function toggle(id: string, redeemed: boolean) {
    setFailure(null);
    setPending((p) => ({ ...p, [id]: redeemed }));
    later(PENDING_MS, () => setPending((p) => without(p, id)));
    if (redeemed) {
      setHeld((h) => ({ ...h, [id]: true }));
      later(HOLD_MS, () => setHeld((h) => without(h, id)));
    } else {
      // Rückgängig: sofort wieder oben, nichts mehr festhalten.
      setHeld((h) => without(h, id));
    }
    void markRedeemed(slug, id, redeemed)
      .catch(() => "failed" as const)
      .then((result) => {
        if (result === "ok") {
          router.refresh();
          return;
        }
        setPending((p) => without(p, id));
        setHeld((h) => without(h, id));
        setFailure({ id, kind: result });
        // Gerade abgelaufen: Seite neu holen, damit der Code nach unten wandert.
        if (result === "expired") router.refresh();
      });
  }

  const isRedeemed = (round: BoardRound) => pending[round.id] ?? round.redeemed;
  const open = rounds.filter((round) => held[round.id] || (!isRedeemed(round) && !round.pastDue));
  const done = rounds.filter((round) => isRedeemed(round) && !held[round.id]);
  // Abgelaufen und nicht eingelöst – nur noch zum Nachschauen, ohne Knopf.
  const expired = rounds.filter((round) => !isRedeemed(round) && round.pastDue && !held[round.id]);
  const failedText = (id: string) =>
    failure?.id === id ? (failure.kind === "expired" ? text.expiredNow : text.failed) : null;

  return (
    <>
      <section className="mt-6">
        <SectionTitle look={look} title={text.finishedTitle} count={open.length} />
        {open.length ? (
          <ul className="mt-3 overflow-hidden rounded-xl" style={panelStyle(look)}>
            {open.map((round, index) => (
              <CodeRow
                key={round.id}
                look={look}
                first={index === 0}
                round={round}
                redeemed={isRedeemed(round)}
                holding={Boolean(held[round.id])}
                error={failedText(round.id)}
                text={text}
                onToggle={toggle}
              />
            ))}
          </ul>
        ) : (
          <p className="mt-3 rounded-xl p-5 text-sm" style={{ ...panelStyle(look), color: look.muted }}>
            {text.finishedEmpty}
          </p>
        )}
      </section>

      {playing}

      {done.length ? (
        <section className="mt-10">
          <SectionTitle look={look} title={text.redeemedTitle} count={done.length} />
          <ul className="mt-3 overflow-hidden rounded-xl" style={panelStyle(look)}>
            {done.map((round, index) => (
              <CodeRow
                key={round.id}
                look={look}
                first={index === 0}
                round={round}
                redeemed
                holding={false}
                error={failedText(round.id)}
                text={text}
                onToggle={toggle}
              />
            ))}
          </ul>
        </section>
      ) : null}

      {expired.length ? (
        <section className="mt-10">
          <SectionTitle look={look} title={text.expiredTitle} count={expired.length} />
          <ul className="mt-3 overflow-hidden rounded-xl" style={panelStyle(look)}>
            {expired.map((round, index) => (
              <CodeRow
                key={round.id}
                look={look}
                first={index === 0}
                round={round}
                redeemed={false}
                holding={false}
                error={failedText(round.id)}
                text={text}
                onToggle={toggle}
              />
            ))}
          </ul>
        </section>
      ) : null}
    </>
  );
}

export function SectionTitle({ look, title, count }: { look: ScorecardLook; title: string; count: number }) {
  return (
    <h3 className="flex items-center gap-2 text-sm font-semibold" style={{ color: look.text }}>
      {title}
      <span
        className="rounded-full px-2 py-0.5 font-mono text-xs"
        style={{ backgroundColor: look.cardAlt, color: look.muted }}
      >
        {count}
      </span>
    </h3>
  );
}

function CodeRow({
  look,
  first,
  round,
  redeemed,
  holding,
  error,
  text,
  onToggle,
}: {
  look: ScorecardLook;
  /** Erste Zeile der Liste – ohne Trennlinie oben. */
  first: boolean;
  round: BoardRound;
  redeemed: boolean;
  /** Gerade eingelöst und noch oben: mit Balken, der die fünf Sekunden zeigt. */
  holding: boolean;
  /** Meldung unter der Zeile, etwa „hat nicht geklappt“. */
  error: string | null;
  text: BoardText;
  onToggle: (id: string, redeemed: boolean) => void;
}) {
  const label = round.redeemedLine && round.redeemed ? round.redeemedLine : text.redeem;
  const warn = Boolean(round.warning);
  // Abgelaufen und nicht eingelöst: kein Knopf mehr, nur der Hinweis.
  const expired = !redeemed && round.pastDue;
  return (
    <li
      className="relative px-4 py-3 sm:px-5"
      style={{
        borderTop: first ? undefined : `1px solid ${look.track}`,
        borderLeft: warn ? `4px solid ${look.danger}` : undefined,
        backgroundColor: warn ? `${look.danger}1f` : undefined,
        opacity: (redeemed && !holding) || expired ? 0.6 : 1,
      }}
    >
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        <span
          className={`text-2xl font-bold ${redeemed ? "line-through" : ""}`}
          style={codeStyle(look, redeemed || expired)}
        >
          {round.code}
        </span>
        {/* Am Handy unter Code und Knopf, sonst dazwischen. */}
        <span
          className="order-last w-full min-w-0 text-sm sm:order-none sm:w-auto sm:flex-1"
          style={{ color: look.muted }}
        >
          {round.line}
        </span>
        <span className="ml-auto flex items-center gap-3">
          {redeemed ? (
            <span className="text-xs" style={{ color: look.muted }}>
              ✓ {label}
            </span>
          ) : null}
          {redeemed ? (
            // Nach Ablauf kein „Rückgängig“ mehr – sonst ließe sich der Code nie wieder einlösen.
            round.pastDue && !holding ? null : (
            <button
              type="button"
              onClick={() => onToggle(round.id, false)}
              className="min-h-11 px-2 text-xs underline-offset-4 hover:underline"
              style={{ color: look.link }}
            >
              {text.undo}
            </button>
            )
          ) : expired ? (
            <span className="text-xs font-medium" style={{ color: look.muted }}>
              {round.expiredLine}
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onToggle(round.id, true)}
              className="min-h-11 rounded-lg px-4 text-sm font-semibold"
              style={primaryButtonStyle(look)}
            >
              {text.redeem}
            </button>
          )}
        </span>
      </div>
      {round.warning ? (
        <p className="mt-2 flex gap-2 text-sm font-medium leading-snug" style={{ color: look.danger }}>
          <span aria-hidden>⚠</span>
          <span>{round.warning}</span>
        </p>
      ) : null}
      {error ? (
        <p className="mt-1 text-right text-xs" style={{ color: look.danger }}>
          {error}
        </p>
      ) : null}
      {holding ? <HoldBar color={look.gold} /> : null}
    </li>
  );
}

/** Schmaler Balken am Zeilenende, der in fünf Sekunden abläuft – dann wandert die Zeile nach unten. */
function HoldBar({ color }: { color: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    ref.current?.animate([{ transform: "scaleX(1)" }, { transform: "scaleX(0)" }], {
      duration: HOLD_MS,
      easing: "linear",
      fill: "forwards",
    });
  }, []);
  return (
    <span
      ref={ref}
      aria-hidden
      className="absolute inset-x-0 bottom-0 h-0.5 origin-left"
      style={{ backgroundColor: color }}
    />
  );
}

/**
 * Wann eine laufende Runde als abgebrochen gilt – Auswahl unter der Ansicht,
 * gilt sofort (Seite holt sich neu).
 */
export function AbandonSetting({
  slug,
  value,
  options,
  label,
  hint,
  failed,
}: {
  slug: string;
  value: number;
  options: { value: number; label: string }[];
  label: string;
  hint: string;
  failed: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState(false);

  return (
    <div className="mt-8 rounded-xl border border-white/10 bg-white/[0.02] p-4 sm:p-5">
      <label className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
        <span className="font-medium text-cream/85">{label}</span>
        <select
          value={value}
          disabled={pending}
          onChange={(event) => {
            const minutes = Number(event.target.value);
            setError(false);
            startTransition(async () => {
              const ok = await saveAbandonMinutes(slug, minutes);
              setError(!ok);
              if (ok) router.refresh();
            });
          }}
          className="min-h-11 rounded-lg border border-white/15 bg-night px-3 text-cream disabled:opacity-50"
        >
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <p className="mt-2 text-xs leading-relaxed text-cream/50">{hint}</p>
      {error ? <p className="mt-2 text-xs text-[#e07a63]">{failed}</p> : null}
    </div>
  );
}
