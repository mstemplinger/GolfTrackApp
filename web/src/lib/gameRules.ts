import { z } from "zod";

/**
 * Spielregeln einer Minigolfanlage, vom Betreiber im Portal selbst gepflegt.
 * Ohne Server-Abhängigkeiten: Zählkarte (Client), Portal-Formular und Feed
 * lesen dieselbe Form.
 *
 * Die Höchstschläge liegen aus historischen Gründen in einer eigenen Spalte
 * (`courses.max_strokes`), Par je Bahn in `hole_data` – alles andere hier.
 */

export const TIE_BREAKS = ["shared", "aces"] as const;
export type TieBreak = (typeof TIE_BREAKS)[number];

/**
 * Wie lange ein Dankeschön-Code nach Rundenende gilt – zur Auswahl im Portal,
 * in Minuten. Dazu kommen „bis Tagesende“ (`"day"`, 23:59 deutscher Zeit) und
 * „ohne Ablauf“ (`null`; dann verschwindet der Code erst mit der Runde nach
 * 48 Stunden, siehe `lib/liveRounds.ts`).
 */
export const REWARD_VALID_MINUTES = [15, 30, 60, 120, 240, 1440] as const;

export const rewardValiditySchema = z
  .union([z.literal("day"), z.number().int().refine((n) => (REWARD_VALID_MINUTES as readonly number[]).includes(n))])
  .nullable();
export type RewardValidity = z.infer<typeof rewardValiditySchema>;

export const rewardSchema = z.object({
  /** Dankeschön fürs anonyme Teilen der Runde – an der Kasse gegen den Code der Runde. */
  enabled: z.boolean().default(false),
  /** Was es gibt, in den Worten des Betreibers: „Ein Lutscher an der Kasse“. */
  text: z.string().trim().max(120).default(""),
  /** Gültigkeit des Codes ab Rundenende. `null` = ohne Ablauf (bisheriges Verhalten). */
  validFor: rewardValiditySchema.default(null),
});

export const gameRulesSchema = z.object({
  /** Gesperrte Bahnen (1-basiert) – die Zählkarte überspringt sie. */
  closedLanes: z.array(z.number().int().min(1).max(36)).max(36).default([]),
  /** Höchstens so viele Spieler pro Gruppe. `null` = wie bisher (8). */
  maxPlayers: z.number().int().min(1).max(8).nullable().default(null),
  /** Gruppen dürfen an einer beliebigen Bahn beginnen und laufen im Kreis. */
  startAnyLane: z.boolean().default(false),
  /** Gleichstand: Platz teilen oder mehr Asse (Einer) gewinnt. */
  tieBreak: z.enum(TIE_BREAKS).default("shared"),
  /** Hausregeln als kurzer Text, vor dem Start und während der Runde abrufbar. */
  houseRules: z.string().trim().max(500).default(""),
  /** Spielzeit in Minuten (Zeitfenster, etwa im Schwarzlicht). `null` = keine. */
  playMinutes: z.number().int().min(10).max(600).nullable().default(null),
  reward: rewardSchema.default({ enabled: false, text: "", validFor: null }),
});

export type GameRules = z.infer<typeof gameRulesSchema>;
export type Reward = z.infer<typeof rewardSchema>;

export const DEFAULT_GAME_RULES: GameRules = gameRulesSchema.parse({});

/** Gespeichertes JSON lesen – kaputte oder alte Einträge fallen auf die Vorgaben zurück. */
export function parseGameRules(value: unknown): GameRules {
  const raw = typeof value === "string" ? safeJson(value) : value;
  const parsed = gameRulesSchema.safeParse(raw ?? {});
  return parsed.success ? parsed.data : DEFAULT_GAME_RULES;
}

function safeJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return {};
  }
}

/** Ob es überhaupt ein Dankeschön gibt – eingeschaltet und mit Text. */
export function hasReward(rules: GameRules): boolean {
  return rules.reward.enabled && rules.reward.text.length > 0;
}

/**
 * Reihenfolge der Bahnen (0-basiert) für eine Runde: ab der Startbahn im Kreis,
 * gesperrte Bahnen übersprungen. Ist alles gesperrt, bleibt die volle Runde.
 */
export function laneOrder(holes: number, closedLanes: number[], startLane = 0): number[] {
  const closed = new Set(closedLanes.map((lane) => lane - 1));
  const all = Array.from({ length: holes }, (_, i) => (startLane + i) % holes);
  const open = all.filter((lane) => !closed.has(lane));
  return open.length ? open : all;
}
