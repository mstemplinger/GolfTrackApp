"use client";

import { useState } from "react";
import type { OperatorLang } from "@/i18n/operator";
import { operatorToolsCopy } from "@/i18n/operatorTools";
import { COURSE_THEMES, SCORECARD_LOOKS, type CourseTheme, type ScorecardLook } from "@/lib/courseThemes";
import { saveCourseTheme } from "../actions";
import { UnsavedBar } from "../../../UnsavedBar";

/**
 * Theme-Wahl mit Vorschau. Die Vorschau zeichnet eine verkleinerte Zählkarte
 * aus denselben Farben wie `WebScorecard` – was der Betreiber hier sieht, sehen
 * seine Gäste im Browser.
 */
export function LookForm({
  slug,
  lang,
  holes,
  initial,
}: {
  slug: string;
  lang: OperatorLang;
  holes: number;
  initial: CourseTheme;
}) {
  const t = operatorToolsCopy(lang).look;
  const [chosen, setChosen] = useState<CourseTheme>(initial);
  const [active, setActive] = useState<CourseTheme>(initial);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "failed">("idle");

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setState("saving");
    const result = await saveCourseTheme(slug, chosen).catch(() => ({ ok: false as const }));
    if (result.ok) {
      setActive(chosen);
      setState("saved");
    } else {
      setState("failed");
    }
  }

  return (
    <div className="mt-6 grid items-start gap-8 lg:grid-cols-[minmax(0,1fr)_18rem]">
      <form id="look-form" onSubmit={save}>
        <fieldset className="space-y-3">
          <legend className="sr-only">{t.choose}</legend>
          {COURSE_THEMES.map((id) => {
            const on = id === chosen;
            return (
              <label
                key={id}
                className={`flex cursor-pointer items-center gap-4 rounded-xl border p-4 transition-colors ${
                  on ? "border-brass bg-brass/[0.07]" : "border-white/12 hover:border-white/25"
                }`}
              >
                <input
                  type="radio"
                  name="theme"
                  value={id}
                  checked={on}
                  onChange={() => {
                    setChosen(id);
                    setState("idle");
                  }}
                  className="h-5 w-5 shrink-0 accent-[#c9a035]"
                />
                <Swatch look={SCORECARD_LOOKS[id]} />
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-base font-semibold">{t.themes[id].name}</span>
                    {id === active ? (
                      <span className="rounded-full bg-brass/15 px-2 py-0.5 text-xs font-medium text-brass-soft">
                        {t.active}
                      </span>
                    ) : null}
                  </span>
                  <span className="mt-1 block text-sm leading-relaxed text-cream/65">{t.themes[id].text}</span>
                </span>
              </label>
            );
          })}
        </fieldset>

        <p className="mt-5 text-sm leading-relaxed text-cream/60">{t.note}</p>

        <div className="mt-6 flex flex-wrap items-center gap-4 border-t border-white/10 pt-6">
          <button
            type="submit"
            disabled={state === "saving" || chosen === active}
            className="inline-flex min-h-11 items-center rounded-lg bg-brass px-5 text-sm font-semibold text-night transition-opacity disabled:opacity-60"
          >
            {state === "saving" ? t.saving : t.save}
          </button>
          {state === "saved" ? <p className="text-sm text-brass">✓ {t.saved}</p> : null}
          {state === "failed" ? (
            <p role="alert" className="text-sm text-[#e07a63]">
              {t.failed}
            </p>
          ) : null}
        </div>
        {/* Anderes Theme gewählt, aber noch nicht gespeichert. */}
        <UnsavedBar
          show={chosen !== active}
          saving={state === "saving"}
          formId="look-form"
          onUndo={() => {
            setChosen(active);
            setState("idle");
          }}
          text={operatorToolsCopy(lang).unsaved}
        />
      </form>

      <figure className="flex flex-col items-center gap-3">
        <figcaption className="text-xs font-medium uppercase tracking-[0.18em] text-cream/55">
          {t.preview} · {t.themes[chosen].name}
        </figcaption>
        <Preview look={SCORECARD_LOOKS[chosen]} holes={holes} lang={lang} />
      </figure>
    </div>
  );
}

/** Kleines Farbmuster im Auswahlfeld. */
function Swatch({ look }: { look: ScorecardLook }) {
  return (
    <span
      aria-hidden
      className="flex h-16 w-24 shrink-0 flex-col justify-between rounded-lg p-2.5"
      style={{ backgroundColor: look.bg, border: `1px solid ${look.cardBorder === "transparent" ? "#ffffff1a" : look.cardBorder}` }}
    >
      <span
        className="text-xs leading-none font-semibold"
        style={{ color: look.title, textShadow: look.titleGlow, fontFamily: look.displayFont ?? undefined }}
      >
        7
      </span>
      <span className="flex items-center justify-between rounded-md px-1.5 py-1" style={{ backgroundColor: look.card }}>
        <span className="h-1 w-7 rounded-full" style={{ backgroundColor: look.muted }} />
        <span className="h-3.5 w-3.5 rounded-full" style={{ backgroundColor: look.gold, boxShadow: look.accentGlow }} />
      </span>
    </span>
  );
}

const SAMPLE = [
  { name: "Lena", total: 15, value: 2 },
  { name: "Mia", total: 16, value: 0 },
  { name: "Tom", total: 17, value: 3 },
];

/** Verkleinerte Zählkarte im Telefonrahmen – nur zum Ansehen, nichts darin ist bedienbar. */
function Preview({ look, holes, lang }: { look: ScorecardLook; holes: number; lang: OperatorLang }) {
  const t = operatorToolsCopy(lang).look;
  const hole = Math.min(7, holes);
  return (
    <div aria-hidden className="w-[17rem] rounded-[2.5rem] bg-[#1b1d1c] p-2.5 shadow-[0_0_0_1px_#ffffff1a,0_30px_60px_-30px_#000]">
      <div
        className="flex h-[32rem] flex-col overflow-hidden rounded-[2rem] px-3 pb-4 pt-9"
        style={{ backgroundColor: look.bg, color: look.text, fontFamily: look.bodyFont ?? undefined }}
      >
        <p
          className="text-center text-lg font-semibold"
          style={{ color: look.title, textShadow: look.titleGlow, fontFamily: look.displayFont ?? undefined }}
        >
          {t.previewTitle(hole, holes)}
        </p>
        <div className="mt-3 h-[3px] w-full rounded-full" style={{ backgroundColor: look.track }}>
          <div
            className="h-full rounded-full"
            style={{ width: `${(hole / holes) * 100}%`, backgroundColor: look.gold, boxShadow: look.accentGlow }}
          />
        </div>
        <ul className="mt-4 space-y-2">
          {SAMPLE.map((player, index) => (
            <li
              key={player.name}
              className="flex items-center gap-2 rounded-xl p-2.5"
              style={{
                backgroundColor: look.card,
                border: `1px solid ${index === 0 && look.rankRings ? "#FFE14D66" : look.cardBorder}`,
                boxShadow: index === 0 ? look.leaderGlow : "none",
              }}
            >
              <span
                className="grid h-5 w-5 shrink-0 place-items-center rounded-full text-[10px] font-semibold"
                style={
                  look.rankRings
                    ? { border: `1.5px solid ${look.ranks[index]}`, color: look.ranks[index], boxShadow: `0 0 6px ${look.ranks[index]}` }
                    : {
                        backgroundColor: look.ranks[index],
                        color: look.rankText?.[index] ?? "#fff",
                        border: look.rankEdge ? `1.5px solid ${look.rankEdge[index]}` : undefined,
                      }
                }
              >
                {index + 1}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold">{player.name}</span>
                <span className="block text-[10px]" style={{ color: look.muted }}>
                  {t.previewTotal(player.total)}
                </span>
              </span>
              <span
                className="grid h-7 w-7 place-items-center rounded-full text-base leading-none"
                style={
                  look.lessRing
                    ? { border: `1.5px solid ${look.lessRing}`, color: look.lessRing, boxShadow: `0 0 8px ${look.lessRing}66` }
                    : { backgroundColor: look.gold, color: look.ink }
                }
              >
                −
              </span>
              <span
                className="w-6 text-center text-xl font-bold tabular-nums"
                style={{ color: look.number, textShadow: look.numberGlow, fontFamily: look.displayFont ?? undefined }}
              >
                {player.value}
              </span>
              <span
                className="grid h-7 w-7 place-items-center rounded-full text-base leading-none"
                style={{ backgroundColor: look.gold, color: look.ink, boxShadow: look.accentGlow }}
              >
                +
              </span>
            </li>
          ))}
        </ul>
        <div className="mt-auto flex gap-2">
          <span
            className="grid min-h-9 flex-1 place-items-center rounded-lg text-xs font-semibold"
            style={{ backgroundColor: look.card, boxShadow: `inset 0 0 0 1px ${look.cardBorder}` }}
          >
            {t.previewBack}
          </span>
          <span
            className="grid min-h-9 flex-1 place-items-center rounded-lg text-xs font-semibold"
            style={{ backgroundColor: look.gold, color: look.ink, boxShadow: look.accentGlow }}
          >
            {t.previewNext}
          </span>
        </div>
      </div>
    </div>
  );
}
