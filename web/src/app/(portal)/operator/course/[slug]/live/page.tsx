import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { operatorLiveCopy, type OperatorLiveCopy } from "@/i18n/operatorLive";
import { operatorToolsCopy } from "@/i18n/operatorTools";
import { codeStyle, panelStyle } from "@/lib/codesBoardStyle";
import { SCORECARD_LOOKS, type ScorecardLook } from "@/lib/courseThemes";
import { hasReward } from "@/lib/gameRules";
import {
  ABANDON_CHOICES,
  abandonMinutesFor,
  isExpired,
  isPlaying,
  liveRoundsFor,
  plausibility,
  playingTooFast,
  type LiveRound,
} from "@/lib/liveRounds";
import { operatorLang, operatorT } from "@/lib/operatorLang";
import { CourseHeader } from "../../../CourseHeader";
import { courseForOperator } from "../access";
import { AbandonSetting, CodeBoard, CodesFrame, LiveRefresh, SectionTitle } from "./LiveControls";

export async function generateMetadata(): Promise<Metadata> {
  const copy = operatorLiveCopy(await operatorLang());
  return { title: copy.metaTitle, robots: { index: false, follow: false } };
}

const TIME_ZONE = "Europe/Berlin";

/** Dauer in Worten: „unter 1 Min.“, „34 Min.“, „1 Std. 05 Min.“ */
function duration(ms: number, copy: OperatorLiveCopy): string {
  const minutes = Math.floor(Math.max(ms, 0) / 60_000);
  if (minutes < 1) return copy.lessThanMinute;
  if (minutes < 60) return copy.minutes(minutes);
  return copy.hoursMinutes(Math.floor(minutes / 60), minutes % 60);
}

/** Zeitspanne für Auswahl und Fußnote: „30 Min.“, „2 Std.“, „1 Std. 30 Min.“ */
function span(minutes: number, copy: OperatorLiveCopy): string {
  if (minutes < 60) return copy.minutes(minutes);
  if (minutes % 60 === 0) return copy.hours(minutes / 60);
  return copy.hoursMinutes(Math.floor(minutes / 60), minutes % 60);
}

/**
 * Dankeschön-Codes live: oben die fertigen Codes zum Abgleichen an der Kasse,
 * darunter die Gruppen, die gerade spielen (Code, seit wann, wie viele,
 * welche Bahn), ganz unten die schon eingelösten.
 * Die Seite holt sich alle 15 Sekunden neu (`LiveRefresh`).
 */
export default async function OperatorLivePage({ params }: PageProps<"/operator/course/[slug]/live">) {
  const { slug } = await params;
  const { op, course } = await courseForOperator(slug);
  if (course.kind !== "minigolf") notFound();
  const { lang, t } = await operatorT();
  const tools = operatorToolsCopy(lang);
  const copy = operatorLiveCopy(lang);
  // Dieselben Farben und Schriften wie die Zählkarte der Gäste.
  const look = SCORECARD_LOOKS[course.theme];
  const rewardOn = hasReward(course.gameRules);

  const [rounds, abandonMinutes] = await Promise.all([liveRoundsFor(course.slug), abandonMinutesFor(course.slug)]);
  const now = new Date();
  const playing = rounds
    .filter((round) => isPlaying(round, now, abandonMinutes))
    .sort((a, b) => +a.startedAt - +b.startedAt);
  const finished = rounds
    .filter((round) => round.finishedAt)
    .sort((a, b) => +(b.finishedAt ?? 0) - +(a.finishedAt ?? 0));

  const locale = lang === "en" ? "en-GB" : "de-DE";
  const clock = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE });
  const seconds = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: TIME_ZONE,
  });
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE });
  const today = day.format(now);
  const yesterday = day.format(new Date(now.getTime() - 86_400_000));
  /** „14:32“ heute, „gestern 18:10“, sonst mit Datum. */
  const when = (date: Date) => {
    const d = day.format(date);
    if (d === today) return lang === "en" ? `at ${clock.format(date)}` : `um ${clock.format(date)}`;
    if (d === yesterday) return `${copy.yesterday} ${clock.format(date)}`;
    return new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short", timeZone: TIME_ZONE }).format(date);
  };
  const tomorrow = day.format(new Date(now.getTime() + 86_400_000));
  /** Ende einer Frist: „15:32“ heute, „morgen 15:32“, sonst mit Datum. */
  const until = (date: Date) => {
    const d = day.format(date);
    if (d === today) return clock.format(date);
    if (d === tomorrow) return `${copy.tomorrow} ${clock.format(date)}`;
    return new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short", timeZone: TIME_ZONE }).format(date);
  };
  const validity = course.gameRules.reward.validFor;

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
      <LiveRefresh />
      <CourseHeader course={course} active="live" showBack={op.courses.length > 1} t={t} tools={tools} />

      <p className="mt-8 max-w-2xl text-sm leading-relaxed text-cream/65">{copy.intro}</p>

      {/* Wo die Belohnung eingestellt wird – mit Sprung direkt zum Abschnitt in den Spielregeln. */}
      <div
        className={`mt-5 flex flex-wrap items-center justify-between gap-x-4 gap-y-2 rounded-xl border p-4 text-sm ${
          rewardOn ? "border-white/10 bg-white/[0.03]" : "border-brass/40 bg-brass/10"
        }`}
      >
        <span className="min-w-0">
          {rewardOn ? (
            <>
              <span aria-hidden className="mr-1.5">
                🎁
              </span>
              {copy.rewardIs(course.gameRules.reward.text)}
              <span className="text-cream/55">
                {" · "}
                {validity === null
                  ? copy.validNone
                  : validity === "day"
                    ? copy.validDay
                    : copy.validFor(span(validity, copy))}
              </span>
            </>
          ) : (
            copy.rewardOff
          )}
        </span>
        <Link
          href={`/course/${course.slug}/rules#dankeschoen`}
          className="inline-flex min-h-11 items-center text-brass underline-offset-4 hover:underline"
        >
          {rewardOn ? copy.rewardChange : copy.rewardOffLink} →
        </Link>
      </div>

      {/*
        Die Ansicht selbst im Theme der Anlage (Klassisch, Schwarzlicht,
        Abenteuer) – mit Knopf „Großansicht“ für ein Tablet an der Kasse.
      */}
      <CodesFrame
        look={look}
        title={copy.title}
        courseName={course.name}
        updated={copy.updated(seconds.format(now))}
        enlarge={copy.enlarge}
        shrink={copy.shrink}
      >
        {/*
          Reihenfolge wie an der Kasse gebraucht: oben die fertigen Codes zum
          Einlösen, darunter wer gerade spielt, ganz unten das schon Eingelöste.
          Die Liste verwaltet `CodeBoard` im Browser – ein gerade eingelöster
          Code bleibt dort noch fünf Sekunden oben stehen.
        */}
        <CodeBoard
          slug={course.slug}
          look={look}
          rounds={finished.map((round) => {
            const played = +(round.finishedAt ?? round.startedAt) - +round.startedAt;
            const check = plausibility(round);
            const pastDue = Boolean(round.expiresAt && round.expiresAt <= now);
            return {
              id: round.id,
              code: round.code,
              line: [
                copy.finishedAt(when(round.finishedAt ?? now)),
                // Ohne bekannte Dauer (App oder Teilen erst am Ende) lässt sich nichts
                // prüfen. Eine sehr kurze Runde zeigt dagegen „unter 1 Min.“.
                check.kind === "unknown" ? copy.durationUnknown : copy.played(duration(played, copy)),
                copy.players(round.players),
                // Frist nur, solange der Code noch offen ist – an der Kasse wichtig.
                round.expiresAt && !round.redeemedAt && !isExpired(round, now)
                  ? copy.validUntil(until(round.expiresAt))
                  : null,
              ]
                .filter(Boolean)
                .join(" · "),
              redeemed: Boolean(round.redeemedAt),
              redeemedLine: round.redeemedAt ? copy.redeemed(when(round.redeemedAt)) : null,
              pastDue,
              expiredLine: round.expiresAt ? copy.expiredAt(when(round.expiresAt)) : null,
              warning:
                check.kind === "tooFast"
                  ? copy.tooFast(
                      round.players,
                      round.lanes,
                      duration(check.minimumSeconds * 1000, copy),
                      duration(check.playedSeconds * 1000, copy),
                    )
                  : null,
            };
          })}
          text={{
            finishedTitle: copy.finishedTitle,
            finishedEmpty: copy.finishedEmpty,
            redeemedTitle: copy.redeemedTitle,
            expiredTitle: copy.expiredTitle,
            redeem: copy.redeem,
            undo: copy.undo,
            failed: copy.failed,
            expiredNow: copy.expiredNow,
          }}
          playing={
            <section className="mt-10">
              <SectionTitle look={look} title={copy.playingTitle} count={playing.length} />
              {playing.length ? (
                <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  {playing.map((round) => (
                    <PlayingCard key={round.id} round={round} now={now} copy={copy} look={look} />
                  ))}
                </ul>
              ) : (
                <p className="mt-3 rounded-xl p-5 text-sm" style={{ ...panelStyle(look), color: look.muted }}>
                  {copy.playingEmpty}
                </p>
              )}
            </section>
          }
        />
      </CodesFrame>

      <AbandonSetting
        slug={course.slug}
        value={abandonMinutes}
        options={ABANDON_CHOICES.map((minutes) => ({ value: minutes, label: span(minutes, copy) }))}
        label={copy.abandonLabel}
        hint={copy.abandonHint}
        failed={copy.failed}
      />

      <p className="mt-16 border-t border-white/10 pt-6 text-xs leading-relaxed text-cream/40">
        {copy.footnote(span(abandonMinutes, copy))}
      </p>
    </div>
  );
}

/**
 * Eine Gruppe, die gerade spielt: Code groß, darunter seit wann, wie viele,
 * welche Bahn. Ist sie schneller durch ihre Bahnen, als es gehen kann, wird
 * die Karte rot – noch bevor es den Code gibt.
 */
function PlayingCard({
  round,
  now,
  copy,
  look,
}: {
  round: LiveRound;
  now: Date;
  copy: OperatorLiveCopy;
  look: ScorecardLook;
}) {
  const share = Math.min(Math.max(round.lane / round.lanes, 0), 1);
  const fast = playingTooFast(round, now);
  return (
    <li className="rounded-xl p-4 sm:p-5" style={panelStyle(look, Boolean(fast))}>
      <p className="text-4xl font-bold" style={codeStyle(look)}>
        {round.code}
      </p>
      <p className="mt-3 text-lg font-semibold">{copy.since(duration(+now - +round.startedAt, copy))}</p>
      <p className="mt-0.5 text-sm" style={{ color: look.muted }}>
        {copy.players(round.players)} · {copy.lane(round.lane, round.lanes)}
      </p>
      <div className="mt-3 h-1.5 overflow-hidden rounded-full" style={{ backgroundColor: look.track }} aria-hidden>
        <div
          className="h-full rounded-full"
          style={{ width: `${share * 100}%`, backgroundColor: look.gold, boxShadow: look.accentGlow }}
        />
      </div>
      {fast ? (
        <p className="mt-3 flex gap-2 text-sm font-medium leading-snug" style={{ color: look.danger }}>
          <span aria-hidden>⚠</span>
          <span>{copy.tooFastPlaying(duration(fast.minimumSeconds * 1000, copy))}</span>
        </p>
      ) : null}
    </li>
  );
}
