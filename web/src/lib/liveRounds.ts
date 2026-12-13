import "server-only";
import { randomInt } from "node:crypto";
import { z } from "zod";
import { query, queryOne } from "./db";
import { ensureSchema } from "./migrations";
import { getCourse, type CourseRecord } from "./courses";
import { hasReward, type RewardValidity } from "./gameRules";

/**
 * Laufende Runden mit Dankeschön-Code – damit der Betreiber im Portal live
 * sieht, welche Codes gerade spielen, seit wann und mit wie vielen Spielern.
 *
 * Ablauf in der Browser-Zählkarte: Sagt die Gruppe vor der ersten Bahn „Ja“
 * zum anonymen Teilen und hat die Anlage ein Dankeschön eingestellt, meldet
 * sie die Runde hier an und bekommt eine geheime Kennung zurück (nicht den
 * Code). Mit jeder Bahn meldet sie den Stand. Am Ende schickt sie die
 * Kennung mit der Rundenstatistik mit – erst dann erfährt sie ihren Code.
 *
 * Runden ohne Anmeldung (App, App Clip, „Anonym an die Anlage melden“ erst am
 * Ende) bekommen beim Teilen einen frischen Code und stehen gleich unter
 * „fertig“. So taucht jeder ausgegebene Code im Portal auf.
 *
 * Gültigkeit: Hat der Betreiber eine Frist eingestellt (Spielregeln ›
 * Dankeschön), bekommt der Code beim Rundenende sein Ablaufdatum
 * (`expires_at`). Danach lässt er sich im Portal nicht mehr einlösen.
 *
 * Datenschutz: keine Namen, keine Netzadresse, keine Verbindung zur Tabelle
 * `round_stats`. Jede Zeile verschwindet nach `KEEP_HOURS` von selbst.
 */

/** So lange bleiben Runden stehen – genug für „heute“ und eine späte Kasse. */
export const KEEP_HOURS = 48;
/**
 * Ohne Lebenszeichen so lange gilt eine Runde als abgebrochen – Standard,
 * solange der Betreiber auf der Codes-Seite nichts anderes wählt. Großzügig,
 * weil Gruppen auch mal Pause machen oder vor einer Bahn warten.
 */
export const DEFAULT_ABANDON_MINUTES = 120;
/** Wählbare Zeiten auf der Codes-Seite. */
export const ABANDON_CHOICES = [30, 60, 90, 120, 180, 240] as const;
/**
 * Schneller geht Minigolf nicht: je Spieler und Bahn mindestens so viele
 * Sekunden. Wer darunter liegt, hat den Code vermutlich ohne echte Runde
 * erzeugt – das Portal warnt.
 */
export const MIN_SECONDS_PER_PLAYER_LANE = 30;
/** Rundung der Gerätedauer (15 Minuten) – halbe Stufe Spielraum, damit nichts zu Unrecht rot wird. */
const DEVICE_ROUNDING_SECONDS = 7.5 * 60;

// Ohne 0/O und 1/I/L – an der Kasse gut vorzulesen.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const CODE_LENGTH = 4;

export const liveStartSchema = z.object({
  players: z.number().int().min(1).max(8),
  /** Bahnen, die diese Runde spielt (gesperrte schon abgezogen). */
  lanes: z.number().int().min(1).max(36),
});

export const liveProgressSchema = z.object({
  /** Wie vielte Bahn der Runde gerade dran ist (1 = erste gespielte). */
  lane: z.number().int().min(1).max(36),
});

const idSchema = z.string().uuid();

export interface LiveRound {
  id: string;
  code: string;
  players: number;
  lanes: number;
  lane: number;
  startedAt: Date;
  seenAt: Date;
  finishedAt: Date | null;
  redeemedAt: Date | null;
  /** Ab hier nicht mehr einlösbar; `null` = ohne Ablauf. */
  expiresAt: Date | null;
  /** Live angemeldet (Dauer vom Server gemessen) statt erst beim Teilen angelegt. */
  tracked: boolean;
}

type Row = {
  id: string;
  code: string;
  players: number;
  lanes: number;
  lane: number;
  started_at: Date;
  seen_at: Date;
  finished_at: Date | null;
  redeemed_at: Date | null;
  expires_at: Date | null;
  tracked: boolean;
};

function mapRow(row: Row): LiveRound {
  return {
    id: row.id,
    code: row.code,
    players: Number(row.players),
    lanes: Number(row.lanes),
    lane: Number(row.lane),
    startedAt: new Date(row.started_at),
    seenAt: new Date(row.seen_at),
    finishedAt: row.finished_at ? new Date(row.finished_at) : null,
    redeemedAt: row.redeemed_at ? new Date(row.redeemed_at) : null,
    expiresAt: row.expires_at ? new Date(row.expires_at) : null,
    tracked: row.tracked !== false,
  };
}

/** Nur freigegebene Minigolfanlagen mit eingeschaltetem Dankeschön. */
function rewardCourse(course: CourseRecord | null): course is CourseRecord {
  return Boolean(course && course.status === "approved" && course.kind === "minigolf" && hasReward(course.gameRules));
}

/** Ein Code, den es auf dieser Anlage in den letzten `KEEP_HOURS` noch nicht gab. */
async function freshCode(slug: string): Promise<string> {
  const taken = new Set(
    (await query<{ code: string }>(`SELECT code FROM live_rounds WHERE course_slug = $1`, [slug])).map((r) => r.code),
  );
  for (let attempt = 0; attempt < 50; attempt++) {
    let code = "";
    for (let i = 0; i < CODE_LENGTH; i++) code += ALPHABET[randomInt(ALPHABET.length)];
    if (!taken.has(code)) return code;
  }
  // 31^4 Möglichkeiten gegen ein paar hundert Runden – praktisch unerreichbar.
  throw new Error("Kein freier Code mehr");
}

/**
 * SQL für das Ablaufdatum eines Codes, der jetzt fertig wird. `m` und `d`
 * sind die Nummern der Parameter: Minuten (oder NULL) und „bis Tagesende“.
 * Tagesende = 23:59:59 deutscher Zeit, damit die Uhrzeit „23:59“ heißt und
 * nicht „morgen 00:00“.
 */
function expirySql(m: number, d: number): string {
  const minutes = `$${m}::int`;
  const dayEnd = `$${d}::boolean`;
  return `CASE
      WHEN ${dayEnd} THEN (date_trunc('day', now() AT TIME ZONE 'Europe/Berlin') + interval '1 day' - interval '1 second') AT TIME ZONE 'Europe/Berlin'
      WHEN ${minutes} IS NOT NULL THEN now() + make_interval(mins => ${minutes})
    END`;
}

/** Einstellung der Anlage als Parameter für `expirySql`: [Minuten, bis Tagesende]. */
function expiryParams(validFor: RewardValidity): [number | null, boolean] {
  return validFor === "day" ? [null, true] : [validFor ?? null, false];
}

async function forgetOld(): Promise<void> {
  await query(`DELETE FROM live_rounds WHERE started_at < now() - interval '${KEEP_HOURS} hours'`);
}

/**
 * Runde anmelden. Gibt die geheime Kennung zurück – den Code erfährt die
 * Gruppe erst am Ende. `null`, wenn die Anlage kein Dankeschön hat.
 */
export async function startLiveRound(slug: string, input: z.infer<typeof liveStartSchema>): Promise<string | null> {
  const course = await getCourse(slug);
  if (!rewardCourse(course)) return null;
  await ensureSchema();
  await forgetOld();
  const lanes = Math.min(input.lanes, course.holes);
  const row = await queryOne<{ id: string }>(
    `INSERT INTO live_rounds (course_slug, code, players, lanes) VALUES ($1, $2, $3, $4) RETURNING id`,
    [course.slug, await freshCode(course.slug), input.players, lanes],
  );
  return row?.id ?? null;
}

/** Stand einer laufenden Runde: aktuelle Bahn und Lebenszeichen. */
export async function progressLiveRound(slug: string, id: string, input: z.infer<typeof liveProgressSchema>): Promise<boolean> {
  if (!idSchema.safeParse(id).success) return false;
  await ensureSchema();
  const rows = await query(
    `UPDATE live_rounds SET lane = LEAST($3, lanes), seen_at = now()
      WHERE id = $1 AND course_slug = $2 AND finished_at IS NULL
      RETURNING id`,
    [id, slug, input.lane],
  );
  return rows.length > 0;
}

/**
 * Runde beenden, sobald die Statistik geteilt ist, und den Code herausgeben.
 * Mit Kennung aus der Anmeldung wird diese Runde abgeschlossen (ein zweites
 * Teilen liefert denselben Code). Ohne – oder mit unbekannter – Kennung legt
 * der Server eine fertige Runde mit frischem Code an.
 *
 * `null`, wenn die Anlage kein Dankeschön (mehr) hat; eine angemeldete Runde
 * gilt dann trotzdem als beendet.
 */
export async function finishLiveRound(
  slug: string,
  id: string | null,
  summary: { players: number; lanes: number; durationMinutes: number | null },
): Promise<{ text: string; code: string; expiresAt: string | null } | null> {
  const course = await getCourse(slug);
  if (!course || course.kind !== "minigolf") return null;
  await ensureSchema();
  const [validMinutes, validDay] = expiryParams(course.gameRules.reward.validFor);

  type Issued = { code: string; expires_at: Date | null };
  let issued: Issued | null = null;
  if (id && idSchema.safeParse(id).success) {
    // Die Frist beginnt beim ersten Rundenende; ein zweites Teilen liefert
    // denselben Code mit derselben Frist. (Rechts von SET steht der alte Wert.)
    issued = await queryOne<Issued>(
      `UPDATE live_rounds
          SET finished_at = COALESCE(finished_at, now()), seen_at = now(),
              expires_at = CASE WHEN finished_at IS NULL THEN ${expirySql(5, 6)} ELSE expires_at END,
              players = $3,
              lanes = GREATEST(1, LEAST($4::int, lanes)),
              lane = GREATEST(1, LEAST($4::int, lanes))
        WHERE id = $1 AND course_slug = $2
        RETURNING code, expires_at`,
      [id, course.slug, summary.players, summary.lanes, validMinutes, validDay],
    );
  }

  if (!rewardCourse(course)) return null;

  if (!issued) {
    await forgetOld();
    // Dauer nur, wenn das Gerät sie belastbar kennt; sonst Beginn = Ende.
    const minutes = summary.durationMinutes ?? 0;
    issued = await queryOne<Issued>(
      `INSERT INTO live_rounds (course_slug, code, players, lanes, lane, started_at, seen_at, finished_at, tracked, expires_at)
       VALUES ($1, $2, $3, $4, $4, now() - make_interval(mins => $5::int), now(), now(), false, ${expirySql(6, 7)})
       RETURNING code, expires_at`,
      [
        course.slug,
        await freshCode(course.slug),
        summary.players,
        Math.min(Math.max(summary.lanes, 1), course.holes),
        minutes,
        validMinutes,
        validDay,
      ],
    );
    if (!issued) return null;
  }

  return {
    text: course.gameRules.reward.text,
    code: issued.code,
    expiresAt: issued.expires_at ? new Date(issued.expires_at).toISOString() : null,
  };
}

/** Alle Runden der Anlage aus den letzten `KEEP_HOURS`, neueste zuerst. */
export async function liveRoundsFor(slug: string): Promise<LiveRound[]> {
  await ensureSchema();
  await forgetOld();
  const rows = await query<Row>(
    `SELECT id, code, players, lanes, lane, started_at, seen_at, finished_at, redeemed_at, expires_at, tracked
       FROM live_rounds WHERE course_slug = $1 ORDER BY started_at DESC LIMIT 300`,
    [slug],
  );
  return rows.map(mapRow);
}

/** Läuft noch: nicht beendet und innerhalb der Abbruchzeit ein Lebenszeichen. */
export function isPlaying(round: LiveRound, now = new Date(), abandonMinutes = DEFAULT_ABANDON_MINUTES): boolean {
  return !round.finishedAt && now.getTime() - round.seenAt.getTime() < abandonMinutes * 60_000;
}

/** Fertig, nicht eingelöst und über die Frist – an der Kasse nicht mehr einlösbar. */
export function isExpired(round: LiveRound, now = new Date()): boolean {
  return Boolean(round.finishedAt && !round.redeemedAt && round.expiresAt && round.expiresAt <= now);
}

/** Abbruchzeit der Anlage in Minuten – gewählt oder Standard. */
export async function abandonMinutesFor(slug: string): Promise<number> {
  await ensureSchema();
  const row = await queryOne<{ minutes: number | null }>(
    `SELECT live_abandon_minutes AS minutes FROM courses WHERE slug = $1`,
    [slug],
  );
  const minutes = row?.minutes == null ? null : Number(row.minutes);
  return minutes && (ABANDON_CHOICES as readonly number[]).includes(minutes) ? minutes : DEFAULT_ABANDON_MINUTES;
}

/** Abbruchzeit setzen; nur die angebotenen Werte. Ändert nichts am Feed der Apps. */
export async function setAbandonMinutes(slug: string, minutes: number): Promise<boolean> {
  if (!(ABANDON_CHOICES as readonly number[]).includes(minutes)) return false;
  await ensureSchema();
  const rows = await query(`UPDATE courses SET live_abandon_minutes = $2 WHERE slug = $1 RETURNING slug`, [
    slug,
    minutes,
  ]);
  return rows.length > 0;
}

/** Mindestdauer in Sekunden für so viele Spieler und Bahnen. */
export function minimumSeconds(players: number, lanes: number): number {
  return MIN_SECONDS_PER_PLAYER_LANE * Math.max(players, 1) * Math.max(lanes, 0);
}

export type Plausibility =
  | { kind: "ok" }
  /** Keine Dauer bekannt (App oder erst am Ende geteilt, Gerät fand sie unplausibel). */
  | { kind: "unknown" }
  /** Unmöglich schnell: gespielt vs. mindestens nötig, beides in Sekunden. */
  | { kind: "tooFast"; playedSeconds: number; minimumSeconds: number };

/**
 * Passt die Dauer einer fertigen Runde zu Spielern und Bahnen? Live
 * gemessene Runden werden genau geprüft; bei Gerätedauern (15-Minuten-
 * Stufen) erst, wenn sie auch mit halber Stufe Spielraum zu kurz sind.
 */
export function plausibility(round: LiveRound): Plausibility {
  const end = round.finishedAt ?? round.seenAt;
  const played = (end.getTime() - round.startedAt.getTime()) / 1000;
  if (!round.tracked && played <= 0) return { kind: "unknown" };
  const minimum = minimumSeconds(round.players, round.lanes);
  const slack = round.tracked ? 0 : DEVICE_ROUNDING_SECONDS;
  return played + slack < minimum ? { kind: "tooFast", playedSeconds: played, minimumSeconds: minimum } : { kind: "ok" };
}

/**
 * Für Runden, die gerade laufen: ist die Gruppe schneller durch ihre
 * abgeschlossenen Bahnen, als es gehen kann? Erst ab zwei fertigen Bahnen,
 * sonst schlägt ein schneller Fingertipp zu früh an.
 */
export function playingTooFast(round: LiveRound, now = new Date()): { minimumSeconds: number } | null {
  const done = round.lane - 1;
  if (done < 2) return null;
  const elapsed = (now.getTime() - round.startedAt.getTime()) / 1000;
  const minimum = minimumSeconds(round.players, done);
  return elapsed < minimum ? { minimumSeconds: minimum } : null;
}

export type RedeemResult = "ok" | "expired" | "failed";

/**
 * An der Kasse eingelöst – oder versehentlich gesetzt wieder zurück.
 * Einlösen geht nur bis zum Ablauf des Codes, „Rückgängig“ immer.
 */
export async function setRedeemed(slug: string, id: string, redeemed: boolean): Promise<RedeemResult> {
  if (!idSchema.safeParse(id).success) return "failed";
  await ensureSchema();
  if (!redeemed) {
    const rows = await query(
      `UPDATE live_rounds SET redeemed_at = NULL WHERE id = $1 AND course_slug = $2 RETURNING id`,
      [id, slug],
    );
    return rows.length > 0 ? "ok" : "failed";
  }
  const row = await queryOne<{ redeemed: boolean }>(
    `UPDATE live_rounds
        SET redeemed_at = CASE WHEN expires_at IS NULL OR expires_at > now()
                               THEN COALESCE(redeemed_at, now()) ELSE redeemed_at END
      WHERE id = $1 AND course_slug = $2
      RETURNING redeemed_at IS NOT NULL AS redeemed`,
    [id, slug],
  );
  if (!row) return "failed";
  return row.redeemed ? "ok" : "expired";
}
