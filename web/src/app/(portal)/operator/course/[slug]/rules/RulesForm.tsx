"use client";

import { useState } from "react";
import type { OperatorLang } from "@/i18n/operator";
import { operatorToolsCopy } from "@/i18n/operatorTools";
import { REWARD_VALID_MINUTES, type GameRules, type RewardValidity } from "@/lib/gameRules";
import { saveCourseRules } from "../actions";
import { Field, PORTAL_FIELD, Section } from "../formParts";
import { UnsavedBar } from "../../../UnsavedBar";

type Initial = { maxStrokes: number | null; pars: (number | null)[]; rules: GameRules };

/** Alle Eingaben des Formulars – zum Vergleich mit dem gespeicherten Stand. */
type Snapshot = {
  maxStrokes: string;
  pars: string[];
  closed: number[];
  startAnyLane: boolean;
  maxPlayers: string;
  tieBreak: GameRules["tieBreak"];
  playMinutes: string;
  houseRules: string;
  rewardOn: boolean;
  rewardText: string;
  /** Wert des Auswahlfelds: "" = ohne Ablauf, "day" oder Minuten als Text. */
  rewardValid: string;
};

/** Gültigkeit ↔ Wert im Auswahlfeld. */
function validityValue(validity: RewardValidity): string {
  return validity === null ? "" : String(validity);
}

function validityOf(value: string): RewardValidity {
  if (value === "day") return "day";
  const minutes = Number.parseInt(value, 10);
  return Number.isFinite(minutes) ? minutes : null;
}

function snapshotOf(initial: Initial): Snapshot {
  return {
    maxStrokes: initial.maxStrokes?.toString() ?? "",
    pars: initial.pars.map((par) => par?.toString() ?? ""),
    closed: [...initial.rules.closedLanes].sort((a, b) => a - b),
    startAnyLane: initial.rules.startAnyLane,
    maxPlayers: initial.rules.maxPlayers?.toString() ?? "",
    tieBreak: initial.rules.tieBreak,
    playMinutes: initial.rules.playMinutes?.toString() ?? "",
    houseRules: initial.rules.houseRules,
    rewardOn: initial.rules.reward.enabled,
    rewardText: initial.rules.reward.text,
    rewardValid: validityValue(initial.rules.reward.validFor),
  };
}

/** Zahl aus einem Feld – leer oder unsinnig = `null`. */
function toNumber(value: string): number | null {
  const n = Number.parseInt(value, 10);
  return Number.isFinite(n) ? n : null;
}

/**
 * Formular der Spielregeln. Die Texte holt es selbst über `lang` – Funktionen
 * im Copy-Objekt ließen sich vom Server nicht hereinreichen.
 */
export function RulesForm({
  slug,
  lang,
  holes,
  initial,
}: {
  slug: string;
  lang: OperatorLang;
  holes: number;
  initial: Initial;
}) {
  const t = operatorToolsCopy(lang).rules;
  const [maxStrokes, setMaxStrokes] = useState(initial.maxStrokes?.toString() ?? "");
  const [pars, setPars] = useState<string[]>(initial.pars.map((par) => par?.toString() ?? ""));
  const [closed, setClosed] = useState<Set<number>>(new Set(initial.rules.closedLanes));
  const [startAnyLane, setStartAnyLane] = useState(initial.rules.startAnyLane);
  const [maxPlayers, setMaxPlayers] = useState(initial.rules.maxPlayers?.toString() ?? "");
  const [tieBreak, setTieBreak] = useState(initial.rules.tieBreak);
  const [playMinutes, setPlayMinutes] = useState(initial.rules.playMinutes?.toString() ?? "");
  const [houseRules, setHouseRules] = useState(initial.rules.houseRules);
  const [rewardOn, setRewardOn] = useState(initial.rules.reward.enabled);
  const [rewardText, setRewardText] = useState(initial.rules.reward.text);
  const [rewardValid, setRewardValid] = useState(validityValue(initial.rules.reward.validFor));
  const [state, setState] = useState<"idle" | "saving" | "saved">("idle");
  const [error, setError] = useState<string | null>(null);
  const [invalid, setInvalid] = useState<Set<string>>(new Set());
  // Zuletzt gespeicherter Stand: Daraus ergibt sich das Pop-up „Nicht
  // gespeicherte Änderungen“, und „Rückgängig“ kehrt dorthin zurück.
  const [saved, setSaved] = useState<Snapshot>(() => snapshotOf(initial));
  const current: Snapshot = {
    maxStrokes,
    pars,
    closed: [...closed].sort((a, b) => a - b),
    startAnyLane,
    maxPlayers,
    tieBreak,
    playMinutes,
    houseRules,
    rewardOn,
    rewardText,
    rewardValid,
  };
  const dirty = JSON.stringify(current) !== JSON.stringify(saved);

  function undo() {
    setMaxStrokes(saved.maxStrokes);
    setPars(saved.pars);
    setClosed(new Set(saved.closed));
    setStartAnyLane(saved.startAnyLane);
    setMaxPlayers(saved.maxPlayers);
    setTieBreak(saved.tieBreak);
    setPlayMinutes(saved.playMinutes);
    setHouseRules(saved.houseRules);
    setRewardOn(saved.rewardOn);
    setRewardText(saved.rewardText);
    setRewardValid(saved.rewardValid);
    setInvalid(new Set());
    setError(null);
    setState("idle");
  }

  function toggleLane(lane: number) {
    setClosed((current) => {
      const next = new Set(current);
      if (next.has(lane)) next.delete(lane);
      else next.add(lane);
      return next;
    });
    setState("idle");
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setState("saving");
    setError(null);
    const submitted = current;
    const result = await saveCourseRules(slug, {
      maxStrokes: maxStrokes.trim() ? toNumber(maxStrokes) : null,
      pars: pars.map((par) => (par.trim() ? toNumber(par) : null)),
      rules: {
        closedLanes: [...closed],
        maxPlayers: maxPlayers.trim() ? toNumber(maxPlayers) : null,
        startAnyLane,
        tieBreak,
        houseRules,
        playMinutes: playMinutes.trim() ? toNumber(playMinutes) : null,
        reward: { enabled: rewardOn, text: rewardText, validFor: validityOf(rewardValid) },
      },
    }).catch(() => ({ ok: false as const, error: "unavailable" as const }));
    if (result.ok) {
      setState("saved");
      setInvalid(new Set());
      setSaved(submitted);
      return;
    }
    setState("idle");
    if (result.error === "invalid") {
      setInvalid(new Set("fields" in result && result.fields ? result.fields : []));
      setError(t.invalid);
    } else {
      setError(t.failed);
    }
  }

  const changed = () => setState("idle");
  const check = "h-5 w-5 shrink-0 accent-[#c9a035]";

  return (
    <form id="rules-form" onSubmit={save} onChange={changed} className="mt-2">
      <Section title={t.sectionScoring}>
        <Field label={t.maxStrokes} htmlFor="maxStrokes" hint={t.maxStrokesHint}>
          <input
            id="maxStrokes"
            inputMode="numeric"
            className={`${PORTAL_FIELD} max-w-[10rem]`}
            placeholder={t.noLimit}
            value={maxStrokes}
            aria-invalid={invalid.has("maxStrokes")}
            onChange={(e) => setMaxStrokes(e.target.value)}
          />
        </Field>
        <Field label={t.pars} htmlFor="par-1" hint={t.parsHint}>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2">
            {pars.map((par, index) => (
              <label key={index} className="block">
                <span className="mb-1 block text-[11px] text-cream/45">{t.lane(index + 1)}</span>
                <input
                  id={`par-${index + 1}`}
                  inputMode="numeric"
                  className={`${PORTAL_FIELD} text-center`}
                  value={par}
                  aria-invalid={invalid.has("pars")}
                  onChange={(e) => setPars((current) => current.map((p, i) => (i === index ? e.target.value : p)))}
                />
              </label>
            ))}
          </div>
        </Field>
      </Section>

      <Section title={t.sectionLanes}>
        <Field label={t.closedLanes} htmlFor="lane-1" hint={t.closedLanesHint}>
          <div className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-2">
            {Array.from({ length: holes }, (_, index) => index + 1).map((lane) => (
              <label
                key={lane}
                className={`flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-lg border text-sm transition-colors ${
                  closed.has(lane) ? "border-[#e07a63]/70 bg-[#e07a63]/10 text-cream" : "border-white/12 text-cream/70"
                }`}
              >
                <input
                  id={`lane-${lane}`}
                  type="checkbox"
                  className="sr-only"
                  checked={closed.has(lane)}
                  onChange={() => toggleLane(lane)}
                />
                {lane}
              </label>
            ))}
          </div>
        </Field>
        <label className="flex items-start gap-3">
          <input type="checkbox" className={`${check} mt-0.5`} checked={startAnyLane} onChange={(e) => setStartAnyLane(e.target.checked)} />
          <span>
            <span className="block text-sm text-cream/85">{t.startAnyLane}</span>
            <span className="mt-0.5 block text-xs leading-relaxed text-cream/45">{t.startAnyLaneHint}</span>
          </span>
        </label>
      </Section>

      <Section title={t.sectionGroup}>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t.maxPlayers} htmlFor="maxPlayers" hint={t.maxPlayersHint}>
            <input
              id="maxPlayers"
              inputMode="numeric"
              className={`${PORTAL_FIELD} max-w-[10rem]`}
              placeholder="8"
              value={maxPlayers}
              aria-invalid={invalid.has("rules")}
              onChange={(e) => setMaxPlayers(e.target.value)}
            />
          </Field>
          <Field label={t.playMinutes} htmlFor="playMinutes" hint={t.playMinutesHint}>
            <input
              id="playMinutes"
              inputMode="numeric"
              className={`${PORTAL_FIELD} max-w-[10rem]`}
              placeholder="–"
              value={playMinutes}
              aria-invalid={invalid.has("rules")}
              onChange={(e) => setPlayMinutes(e.target.value)}
            />
          </Field>
        </div>
        <fieldset>
          <legend className="mb-1.5 block text-sm text-cream/75">{t.tieBreak}</legend>
          <div className="flex flex-wrap gap-2">
            {(["shared", "aces"] as const).map((value) => (
              <label
                key={value}
                className={`inline-flex min-h-11 cursor-pointer items-center rounded-lg border px-4 text-sm transition-colors ${
                  tieBreak === value ? "border-brass/70 bg-brass/10 text-cream" : "border-white/12 text-cream/70"
                }`}
              >
                <input
                  type="radio"
                  name="tieBreak"
                  className="sr-only"
                  checked={tieBreak === value}
                  onChange={() => setTieBreak(value)}
                />
                {value === "shared" ? t.tieShared : t.tieAces}
              </label>
            ))}
          </div>
        </fieldset>
        <Field label={t.houseRules} htmlFor="houseRules" hint={t.houseRulesHint}>
          <textarea
            id="houseRules"
            rows={4}
            maxLength={500}
            className={PORTAL_FIELD}
            placeholder={t.housePlaceholder}
            value={houseRules}
            onChange={(e) => setHouseRules(e.target.value)}
          />
        </Field>
      </Section>

      {/* Sprungziel für den Hinweis auf der Codes-Seite (/live → /rules#dankeschoen). */}
      <div id="dankeschoen" className="scroll-mt-24">
        <Section title={t.sectionReward}>
          <p className="text-sm leading-relaxed text-cream/65">{t.rewardIntro}</p>
          <label className="flex items-center gap-3">
            <input type="checkbox" className={check} checked={rewardOn} onChange={(e) => setRewardOn(e.target.checked)} />
            <span className="text-sm text-cream/85">{t.rewardEnabled}</span>
          </label>
          {rewardOn ? (
            <Field label={t.rewardText} htmlFor="rewardText" hint={t.rewardHint}>
              <input
                id="rewardText"
                maxLength={120}
                className={PORTAL_FIELD}
                placeholder={t.rewardPlaceholder}
                value={rewardText}
                onChange={(e) => setRewardText(e.target.value)}
              />
            </Field>
          ) : null}
          {rewardOn ? (
            <Field label={t.rewardValid} htmlFor="rewardValid" hint={t.rewardValidHint}>
              <select
                id="rewardValid"
                className={`${PORTAL_FIELD} max-w-xs`}
                value={rewardValid}
                onChange={(e) => setRewardValid(e.target.value)}
              >
                <option value="">{t.rewardValidNone}</option>
                {REWARD_VALID_MINUTES.map((minutes) => (
                  <option key={minutes} value={String(minutes)}>
                    {t.rewardValidMinutes(minutes)}
                  </option>
                ))}
                <option value="day">{t.rewardValidDay}</option>
              </select>
            </Field>
          ) : null}
        </Section>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-white/10 pt-6">
        <button
          type="submit"
          disabled={state === "saving"}
          className="inline-flex min-h-11 items-center rounded-lg bg-brass px-5 text-sm font-semibold text-night transition-opacity disabled:opacity-60"
        >
          {state === "saving" ? t.saving : t.save}
        </button>
        {state === "saved" ? <p className="text-sm text-brass">✓ {t.saved}</p> : null}
        {error ? (
          <p role="alert" className="text-sm text-[#e07a63]">
            {error}
          </p>
        ) : null}
      </div>
      <UnsavedBar
        show={dirty}
        saving={state === "saving"}
        formId="rules-form"
        onUndo={undo}
        text={operatorToolsCopy(lang).unsaved}
      />
    </form>
  );
}
