import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { operatorPresenceCopy, type OperatorPresenceCopy } from "@/i18n/operatorPresence";
import { operatorToolsCopy } from "@/i18n/operatorTools";
import { operatorLang, operatorT } from "@/lib/operatorLang";
import {
  ACTIVE_HOURS,
  MESSAGE_MAX_LENGTH,
  MESSAGES_PER_DAY,
  PRESENCE_FEATURE,
  STALE_MINUTES,
  playersOnCourse,
  presenceStatus,
  recentMessages,
  type PresencePlayer,
} from "@/lib/presence";
import { CourseHeader } from "../../../CourseHeader";
import { LiveRefresh } from "../live/LiveControls";
import { courseForOperator } from "../access";
import { MessageComposer, PresenceSwitch } from "./PlayersControls";

export async function generateMetadata(): Promise<Metadata> {
  const copy = operatorPresenceCopy(await operatorLang());
  return { title: copy.metaTitle, robots: { index: false, follow: false } };
}

const TIME_ZONE = "Europe/Berlin";

function ago(ms: number, copy: OperatorPresenceCopy): string {
  const minutes = Math.floor(Math.max(ms, 0) / 60_000);
  if (minutes < 1) return copy.lessThanMinute;
  if (minutes < 60) return copy.minutes(minutes);
  return copy.hoursMinutes(Math.floor(minutes / 60), minutes % 60);
}

/**
 * „Auf dem Platz“: wer gerade spielt, an welchem Loch – als Kacheln je Loch –,
 * dazu Nachrichten an alle auf dem Platz. Nur mit Freigabe im Adminpanel; die
 * Seite holt sich alle 15 Sekunden neu.
 */
export default async function OperatorPlayersPage({ params }: PageProps<"/operator/course/[slug]/players">) {
  const { slug } = await params;
  const { op, course } = await courseForOperator(slug);
  if (!op.features.includes(PRESENCE_FEATURE)) notFound();
  const { lang, t } = await operatorT();
  const tools = operatorToolsCopy(lang);
  const copy = operatorPresenceCopy(lang);
  const status = await presenceStatus(course.slug);
  const on = Boolean(status?.switchedOn);

  const [players, messages] = on
    ? await Promise.all([playersOnCourse(course.slug), recentMessages(course.slug)])
    : [[] as PresencePlayer[], []];

  const now = new Date();
  const locale = lang === "en" ? "en-GB" : "de-DE";
  const clock = new Intl.DateTimeFormat(locale, { hour: "2-digit", minute: "2-digit", timeZone: TIME_ZONE });
  const withSeconds = new Intl.DateTimeFormat(locale, {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    timeZone: TIME_ZONE,
  });
  const day = new Intl.DateTimeFormat("en-CA", { timeZone: TIME_ZONE });
  const today = day.format(now);
  const yesterday = day.format(new Date(now.getTime() - 86_400_000));
  const when = (date: Date) => {
    const d = day.format(date);
    if (d === today) return clock.format(date);
    if (d === yesterday) return `${copy.yesterday} ${clock.format(date)}`;
    return new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short", timeZone: TIME_ZONE }).format(date);
  };

  // Ein Spieler mit 18 Löchern auf einem 9-Loch-Platz spielt die Runde zweimal.
  const holeCount = Math.max(course.holes, ...players.map((p) => p.hole), 1);
  const byHole = new Map<number, PresencePlayer[]>();
  for (const player of players) byHole.set(player.hole, [...(byHole.get(player.hole) ?? []), player]);
  const companions = players.reduce((sum, p) => sum + p.companions, 0);

  return (
    <div className="mx-auto max-w-6xl px-5 py-8 sm:px-8 sm:py-10">
      {on ? <LiveRefresh /> : null}
      <CourseHeader course={course} active="players" showBack={op.courses.length > 1} t={t} tools={tools} />

      <p className="mt-8 max-w-2xl text-sm leading-relaxed text-cream/65">{copy.intro}</p>

      {!on ? (
        <section className="mt-8 max-w-2xl rounded-xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
          <h2 className="font-display text-xl">{copy.offTitle}</h2>
          <ul className="mt-4 space-y-3 text-sm leading-relaxed text-cream/75">
            {copy.offPoints.map((point) => (
              <li key={point} className="flex gap-3">
                <span aria-hidden className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-brass" />
                <span>{point}</span>
              </li>
            ))}
          </ul>
          <PresenceSwitch slug={course.slug} on={false} lang={lang} />
        </section>
      ) : (
        <>
          <section className="mt-8 max-w-2xl rounded-xl border border-white/10 bg-white/[0.03] p-5 sm:p-6">
            <h2 className="font-display text-xl">{copy.composeTitle}</h2>
            <div className="mt-4">
              <MessageComposer
                slug={course.slug}
                recipients={players.length}
                maxLength={MESSAGE_MAX_LENGTH}
                perDay={MESSAGES_PER_DAY}
                lang={lang}
              />
            </div>
          </section>

          <section className="mt-10">
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
              <h2 className="font-display text-2xl">{copy.onCourseTitle}</h2>
              <p className="text-xs text-cream/45">{copy.updated(withSeconds.format(now))}</p>
            </div>
            <p className="mt-1 text-sm text-cream/60">
              {players.length > 0 ? copy.onCourseCount(players.length, companions) : copy.onCourseEmpty}
            </p>

            {/* Eine Kachel je Loch, belegte hervorgehoben – so sieht man auf einen Blick, wo es sich staut. */}
            <ol className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
              {Array.from({ length: holeCount }, (_, i) => i + 1).map((hole) => {
                const here = byHole.get(hole) ?? [];
                return (
                  <li
                    key={hole}
                    className={`rounded-xl border p-3 ${
                      here.length > 0
                        ? "min-h-24 border-brass/45 bg-brass/[0.08]"
                        : "min-h-12 border-white/10 bg-white/[0.02] sm:min-h-24"
                    }`}
                  >
                    <p
                      className={`text-xs font-medium uppercase tracking-[0.14em] ${
                        here.length > 0 ? "text-brass" : "text-cream/35"
                      }`}
                    >
                      {copy.hole(hole)}
                    </p>
                    {here.length > 0 ? (
                      <ul className="mt-2 space-y-2">
                        {here.map((player, index) => {
                          const quiet = now.getTime() - player.seenAt.getTime();
                          const stale = quiet > STALE_MINUTES * 60_000;
                          const detail = [
                            player.companions > 0 ? copy.companionsLong(player.companions) : null,
                            stale ? copy.lastSeen(ago(quiet, copy)) : copy.since(clock.format(player.startedAt)),
                            player.push ? null : copy.noPush,
                          ]
                            .filter(Boolean)
                            .join(" · ");
                          return (
                            <li key={`${player.name}-${index}`} className={stale ? "opacity-55" : ""} title={detail}>
                              <p className="text-sm font-medium leading-snug [overflow-wrap:anywhere]">
                                {player.name}
                                {player.companions > 0 ? (
                                  <span className="ml-1 font-normal text-cream/55">{copy.companions(player.companions)}</span>
                                ) : null}
                              </p>
                              <p className="text-xs text-cream/50">
                                {stale ? copy.lastSeen(ago(quiet, copy)) : copy.since(clock.format(player.startedAt))}
                                {player.push ? null : <span title={copy.noPush}> · {copy.noPushShort}</span>}
                              </p>
                            </li>
                          );
                        })}
                      </ul>
                    ) : null}
                  </li>
                );
              })}
            </ol>
            <p className="mt-3 text-xs text-cream/40">{copy.hiddenAfter(ACTIVE_HOURS)}</p>
          </section>

          <section className="mt-10 max-w-2xl">
            <h2 className="font-display text-xl">{copy.historyTitle}</h2>
            {messages.length === 0 ? (
              <p className="mt-2 text-sm text-cream/50">{copy.historyEmpty}</p>
            ) : (
              <ul className="mt-3 divide-y divide-white/10 rounded-xl border border-white/10">
                {messages.map((message) => (
                  <li key={message.id} className="p-4">
                    <p className="whitespace-pre-line text-sm leading-relaxed">{message.text}</p>
                    <p className="mt-1 text-xs text-cream/45">
                      {copy.historyLine(when(message.sentAt), message.recipients, message.pushed)}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="mt-10 border-t border-white/10 pt-6">
            <PresenceSwitch slug={course.slug} on lang={lang} />
          </section>
        </>
      )}
    </div>
  );
}
