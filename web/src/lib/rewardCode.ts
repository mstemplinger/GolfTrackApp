import "server-only";
import { createHmac } from "node:crypto";

/**
 * Tagescode fürs Dankeschön an der Kasse. Gäste, die ihre Runde anonym
 * teilen, sehen ihn in der Zählkarte; der Betreiber sieht denselben Code im
 * Portal und vergleicht. Er wechselt jeden Tag (Ortszeit Deutschland) und ist
 * je Anlage verschieden – ein Bildschirmfoto von gestern hilft also nicht.
 *
 * Kein Zähler, keine Kennung: Wer den Code einmal hat, kann ihn am selben Tag
 * weitergeben. Das ist der Preis dafür, dass nichts über den Gast gespeichert
 * wird – für einen Lutscher an der Kasse genügt es.
 */

// Ohne 0/O und 1/I/L – an der Kasse gut vorzulesen.
const ALPHABET = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";

function secret(): string {
  return process.env.REWARD_SECRET || process.env.ADMIN_SECRET || "golftrack-reward";
}

/** Kalendertag in Europe/Berlin als `YYYY-MM-DD`. */
export function berlinDay(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Berlin" }).format(date);
}

export function rewardCode(slug: string, day = berlinDay()): string {
  const digest = createHmac("sha256", secret()).update(`${slug}:${day}`).digest();
  let code = "";
  for (let i = 0; i < 4; i++) code += ALPHABET[digest[i] % ALPHABET.length];
  return code;
}
