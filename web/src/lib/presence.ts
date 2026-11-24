import "server-only";
import { z } from "zod";
import { PUSH_TOKEN_PATTERN, pushConfigured, sendPushes, type PushEnv } from "./apns";
import { query, queryOne } from "./db";
import { ensureSchema } from "./migrations";
import type { OperatorFeature } from "./sections";

/**
 * „Auf dem Platz“: Der Betreiber sieht im Portal, wer gerade auf seinem Platz
 * spielt (Name und aktuelles Loch), und kann allen eine Nachricht schicken,
 * die als Push-Mitteilung ankommt.
 *
 * Voraussetzungen, alle drei:
 *  1. Das Adminpanel hat einem Betreiber des Platzes den Baustein
 *     `auf-dem-platz` freigegeben (und das Konto ist aktiv),
 *  2. der Betreiber hat es im Portal für diesen Platz eingeschaltet,
 *  3. der Spieler hat in der App beim Rundenstart ausdrücklich zugestimmt.
 *
 * Ablauf in der App: `GET …/presence` fragt, ob der Platz mitmacht. Nach dem
 * „Ja“ meldet `POST` die Runde an und bekommt eine geheime Kennung, `PATCH`
 * meldet Lochwechsel (zugleich Lebenszeichen) und liefert neue Nachrichten
 * mit – für Geräte ohne Push. `DELETE` beim Rundenende.
 *
 * Datenschutz: nur der Name, den der Spieler selbst angibt, Mitspieler nur als
 * Anzahl, keine Standortdaten, keine Netzadresse. Die Zeile verschwindet beim
 * Rundenende, wenn der Betreiber abschaltet, und spätestens `KEEP_HOURS` nach
 * dem letzten Lebenszeichen.
 */

export const PRESENCE_FEATURE: OperatorFeature = "auf-dem-platz";

/** Ohne Lebenszeichen gilt ein Spieler so lange noch als auf dem Platz. */
export const ACTIVE_HOURS = 3;
/** Ab hier zeigt das Portal „zuletzt vor …“ blass an. */
export const STALE_MINUTES = 45;
/** Spätestens dann ist die Zeile weg, auch ohne Rundenende. */
const KEEP_HOURS = 12;
/** Nachrichten bleiben so lange für das Protokoll im Portal. */
const MESSAGE_KEEP_DAYS = 30;

export const MESSAGE_MAX_LENGTH = 240;
/** Je Platz in 24 Stunden – genug für Wetter, Sperrungen, Verzögerungen. */
export const MESSAGES_PER_DAY = 10;
/** Mindestabstand, damit ein Doppelklick nicht zweimal schickt. */
const MESSAGE_GAP_SECONDS = 30;

/** Unsichtbare Steuer- und Richtungszeichen raus, Leerraum zusammenfassen. */
function cleanName(raw: string): string {
  const cleaned = raw
    .replace(/[\p{Cc}\p{Co}\p{Cn}\u200B-\u200F\u202A-\u202E\u2066-\u2069\u2028\u2029]/gu, "")
    .replace(/\s+/g, " ")
    .trim();
  return Array.from(cleaned).slice(0, 40).join("");
}

const nameSchema = z.string().max(200).transform(cleanName).pipe(z.string().min(1));
const pushTokenSchema = z
  .string()
  .max(200)
  .transform((t) => t.toLowerCase())
  .pipe(z.string().regex(PUSH_TOKEN_PATTERN));
const pushEnvSchema = z.enum(["sandbox", "production"]);
const holeSchema = z.number().int().min(1).max(36);

export const presenceStartSchema = z.object({
  name: nameSchema,
  holes: holeSchema,
  hole: holeSchema,
  companions: z.number().int().min(0).max(7).default(0),
  pushToken: pushTokenSchema.nullish(),
  pushEnv: pushEnvSchema.nullish(),
  lang: z
    .string()
    .regex(/^[a-z]{2}$/i)
    .transform((l) => l.toLowerCase())
    .nullish(),
});

export const presenceUpdateSchema = z.object({
  name: nameSchema.optional(),
  hole: holeSchema.optional(),
  companions: z.number().int().min(0).max(7).optional(),
  pushToken: pushTokenSchema.nullish(),
  pushEnv: pushEnvSchema.nullish(),
});

const idSchema = z.string().uuid();

async function forgetOld(): Promise<void> {
  await query(`DELETE FROM course_presence WHERE seen_at < now() - interval '${KEEP_HOURS} hours'`);
  await query(`DELETE FROM course_messages WHERE created_at < now() - interval '${MESSAGE_KEEP_DAYS} days'`);
}

// MARK: – Ist der Platz dabei?

export interface PresenceStatus {
  /** Alles freigegeben und eingeschaltet – die App darf fragen und anmelden. */
  enabled: boolean;
  /** Freigabe im Adminpanel liegt vor (für das Portal). */
  unlocked: boolean;
  /** Vom Betreiber eingeschaltet (für das Portal). */
  switchedOn: boolean;
  courseName: string;
}

export async function presenceStatus(slug: string): Promise<PresenceStatus | null> {
  await ensureSchema();
  const row = await queryOne<{ name: string; status: string; presence_enabled: boolean; unlocked: boolean }>(
    `SELECT c.name, c.status, c.presence_enabled,
            EXISTS (SELECT 1 FROM operator_courses oc JOIN operators o ON o.id = oc.operator_id
                     WHERE oc.course_slug = c.slug AND o.active AND $2 = ANY(o.permissions)) AS unlocked
       FROM courses c WHERE c.slug = $1`,
    [slug, PRESENCE_FEATURE],
  );
  if (!row) return null;
  const unlocked = Boolean(row.unlocked);
  const switchedOn = Boolean(row.presence_enabled);
  return {
    enabled: row.status === "approved" && unlocked && switchedOn,
    unlocked,
    switchedOn,
    courseName: row.name,
  };
}

/** Ein- oder ausschalten. Beim Ausschalten sind alle Anmeldungen sofort weg. */
export async function setPresenceEnabled(slug: string, on: boolean): Promise<boolean> {
  await ensureSchema();
  const rows = await query(`UPDATE courses SET presence_enabled = $2 WHERE slug = $1 RETURNING slug`, [slug, on]);
  if (!on) await query(`DELETE FROM course_presence WHERE course_slug = $1`, [slug]);
  return rows.length > 0;
}

// MARK: – App: anmelden, melden, abmelden

/** Runde anmelden. `null`, wenn der Platz (gerade) nicht mitmacht. */
export async function registerPresence(slug: string, input: z.infer<typeof presenceStartSchema>): Promise<string | null> {
  const status = await presenceStatus(slug);
  if (!status?.enabled) return null;
  await forgetOld();
  const token = input.pushToken && input.pushEnv ? input.pushToken : null;
  const row = await queryOne<{ id: string }>(
    `INSERT INTO course_presence (course_slug, name, holes, hole, companions, push_token, push_env, lang)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
    [
      slug,
      input.name,
      input.holes,
      Math.min(input.hole, input.holes),
      input.companions,
      token,
      token ? input.pushEnv : null,
      input.lang ?? "de",
    ],
  );
  return row?.id ?? null;
}

export interface DeliveredMessage {
  id: string;
  text: string;
  sentAt: string;
}

/**
 * Stand melden (alles optional – leer = nur Lebenszeichen) und neue
 * Nachrichten abholen. `null` = Anmeldung gibt es nicht (mehr); dann ist sie
 * auch auf dem Server weg, falls der Platz inzwischen nicht mehr mitmacht.
 */
export async function updatePresence(
  slug: string,
  id: string,
  input: z.infer<typeof presenceUpdateSchema>,
): Promise<DeliveredMessage[] | null> {
  if (!idSchema.safeParse(id).success) return null;
  const status = await presenceStatus(slug);
  if (!status?.enabled) {
    await query(`DELETE FROM course_presence WHERE id = $1 AND course_slug = $2`, [id, slug]);
    return null;
  }
  // Token nur zusammen mit Umgebung; `null` löscht ihn (Mitteilungen abgeschaltet).
  const tokenGiven = input.pushToken !== undefined;
  const token = input.pushToken && input.pushEnv ? input.pushToken : null;
  const row = await queryOne<{ id: string }>(
    `UPDATE course_presence
        SET name = COALESCE($3, name),
            hole = LEAST(COALESCE($4::int, hole), holes),
            companions = COALESCE($5::int, companions),
            push_token = CASE WHEN $6 THEN $7 ELSE push_token END,
            push_env = CASE WHEN $6 THEN $8 ELSE push_env END,
            seen_at = now()
      WHERE id = $1 AND course_slug = $2
      RETURNING id`,
    [
      id,
      slug,
      input.name ?? null,
      input.hole ?? null,
      input.companions ?? null,
      tokenGiven,
      token,
      token ? input.pushEnv : null,
    ],
  );
  if (!row) return null;

  // Vergleich bleibt in SQL (Mikrosekunden), siehe unten.
  const messages = await query<{ id: string; body: string; created_at: Date }>(
    `SELECT m.id, m.body, m.created_at
       FROM course_messages m JOIN course_presence p ON p.id = $2
      WHERE m.course_slug = $1 AND m.created_at > p.messages_until
      ORDER BY m.created_at LIMIT 20`,
    [slug, id],
  );
  if (messages.length > 0) {
    // Zeitstempel in SQL weiterreichen: Postgres rechnet in Mikrosekunden, ein
    // JS-Date nur in Millisekunden – sonst käme die Nachricht noch einmal.
    await query(
      `UPDATE course_presence
          SET messages_until = GREATEST(messages_until,
                (SELECT max(created_at) FROM course_messages WHERE id = ANY($2::uuid[])))
        WHERE id = $1`,
      [id, messages.map((m) => m.id)],
    );
  }
  return messages.map((m) => ({ id: m.id, text: m.body, sentAt: new Date(m.created_at).toISOString() }));
}

/** Runde beendet oder Zustimmung zurückgezogen. */
export async function endPresence(slug: string, id: string): Promise<boolean> {
  if (!idSchema.safeParse(id).success) return false;
  await ensureSchema();
  const rows = await query(`DELETE FROM course_presence WHERE id = $1 AND course_slug = $2 RETURNING id`, [id, slug]);
  return rows.length > 0;
}

// MARK: – Portal

export interface PresencePlayer {
  name: string;
  hole: number;
  holes: number;
  companions: number;
  startedAt: Date;
  seenAt: Date;
  /** Erreichbar per Push (sonst erst beim nächsten Lebenszeichen). */
  push: boolean;
}

/** Wer gerade auf dem Platz ist – nach Loch, dann nach Name. */
export async function playersOnCourse(slug: string): Promise<PresencePlayer[]> {
  await ensureSchema();
  await forgetOld();
  const rows = await query<{
    name: string;
    hole: number;
    holes: number;
    companions: number;
    started_at: Date;
    seen_at: Date;
    push: boolean;
  }>(
    `SELECT name, hole, holes, companions, started_at, seen_at, push_token IS NOT NULL AS push
       FROM course_presence
      WHERE course_slug = $1 AND seen_at > now() - interval '${ACTIVE_HOURS} hours'
      ORDER BY hole, lower(name) LIMIT 500`,
    [slug],
  );
  return rows.map((r) => ({
    name: r.name,
    hole: Number(r.hole),
    holes: Number(r.holes),
    companions: Number(r.companions),
    startedAt: new Date(r.started_at),
    seenAt: new Date(r.seen_at),
    push: Boolean(r.push),
  }));
}

export interface SentMessage {
  id: string;
  text: string;
  sentAt: Date;
  recipients: number;
  pushed: number;
}

export async function recentMessages(slug: string, days = 7): Promise<SentMessage[]> {
  await ensureSchema();
  const rows = await query<{ id: string; body: string; created_at: Date; recipients: number; pushed: number }>(
    `SELECT id, body, created_at, recipients, pushed FROM course_messages
      WHERE course_slug = $1 AND created_at > now() - make_interval(days => $2::int)
      ORDER BY created_at DESC LIMIT 50`,
    [slug, days],
  );
  return rows.map((r) => ({
    id: r.id,
    text: r.body,
    sentAt: new Date(r.created_at),
    recipients: Number(r.recipients),
    pushed: Number(r.pushed),
  }));
}

/** Zeilenumbrüche behalten (höchstens einer Leerzeile), sonst wie beim Namen. */
export function cleanMessage(raw: string): string {
  return raw
    .replace(/\r\n?/g, "\n")
    .replace(/[\p{Co}\p{Cn}\u200B-\u200F\u202A-\u202E\u2066-\u2069]/gu, "")
    .replace(/[^\S\n]+/g, " ")
    .replace(/ *\n */g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

export type SendResult =
  | { status: "ok"; recipients: number; pushed: number }
  | { status: "empty" | "too_long" | "disabled" | "too_soon" | "daily_limit" | "nobody" };

/**
 * Nachricht an alle, die gerade auf dem Platz sind. Wird zuerst gespeichert –
 * Geräte ohne Push holen sie so beim nächsten Lebenszeichen ab –, dann per
 * Push verschickt. Tokens, die Apple ablehnt, werden gelöscht.
 */
export async function sendCourseMessage(slug: string, operatorId: string, raw: string): Promise<SendResult> {
  const text = cleanMessage(raw);
  if (!text) return { status: "empty" };
  if (Array.from(text).length > MESSAGE_MAX_LENGTH) return { status: "too_long" };
  const status = await presenceStatus(slug);
  if (!status?.enabled) return { status: "disabled" };

  const recent = await queryOne<{ day: number; last: Date | null }>(
    `SELECT count(*)::int AS day, max(created_at) AS last FROM course_messages
      WHERE course_slug = $1 AND created_at > now() - interval '24 hours'`,
    [slug],
  );
  if ((recent?.day ?? 0) >= MESSAGES_PER_DAY) return { status: "daily_limit" };
  if (recent?.last && Date.now() - new Date(recent.last).getTime() < MESSAGE_GAP_SECONDS * 1000) {
    return { status: "too_soon" };
  }

  const players = await query<{ id: string; push_token: string | null; push_env: PushEnv | null }>(
    `SELECT id, push_token, push_env FROM course_presence
      WHERE course_slug = $1 AND seen_at > now() - interval '${ACTIVE_HOURS} hours'`,
    [slug],
  );
  if (players.length === 0) return { status: "nobody" };

  const message = await queryOne<{ id: string }>(
    `INSERT INTO course_messages (course_slug, operator_id, body, recipients) VALUES ($1, $2, $3, $4) RETURNING id`,
    [slug, operatorId, text, players.length],
  );
  if (!message) return { status: "disabled" };

  const reachable = players.filter((p) => p.push_token && p.push_env);
  let pushed = 0;
  if (reachable.length > 0 && pushConfigured()) {
    const results = await sendPushes(
      reachable.map((p) => ({ token: p.push_token!, env: p.push_env! })),
      {
        aps: {
          alert: { title: status.courseName, body: text },
          sound: "default",
          "thread-id": `presence-${slug}`,
        },
        presenceMessage: { id: message.id, slug },
      },
    );
    pushed = results.filter((r) => r === "ok").length;
    const gone = reachable.filter((_, i) => results[i] === "gone").map((p) => p.id);
    if (gone.length > 0) {
      await query(`UPDATE course_presence SET push_token = NULL, push_env = NULL WHERE id = ANY($1::uuid[])`, [gone]);
    }
    await query(`UPDATE course_messages SET pushed = $2 WHERE id = $1`, [message.id, pushed]);
  }
  return { status: "ok", recipients: players.length, pushed };
}
