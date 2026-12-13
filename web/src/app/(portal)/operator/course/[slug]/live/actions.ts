"use server";

import { getCourse } from "@/lib/courses";
import { setAbandonMinutes, setRedeemed, type RedeemResult } from "@/lib/liveRounds";
import { currentOperator } from "@/lib/operatorAuth";

/**
 * Code an der Kasse als eingelöst markieren (oder zurück). Prüft Konto und
 * Platz selbst – eine Server-Aktion ist von außen aufrufbar. „expired“: Der
 * Code ist über seine Frist und lässt sich nicht mehr einlösen.
 */
export async function markRedeemed(slug: string, id: string, redeemed: boolean): Promise<RedeemResult> {
  const op = await currentOperator();
  if (!op || typeof slug !== "string" || typeof id !== "string" || !op.courses.includes(slug)) return "failed";
  const course = await getCourse(slug);
  if (!course || course.kind !== "minigolf") return "failed";
  return setRedeemed(slug, id, Boolean(redeemed));
}

/** Nach wie vielen Minuten ohne Lebenszeichen eine laufende Runde als abgebrochen gilt. */
export async function saveAbandonMinutes(slug: string, minutes: number): Promise<boolean> {
  const op = await currentOperator();
  if (!op || typeof slug !== "string" || typeof minutes !== "number" || !op.courses.includes(slug)) return false;
  const course = await getCourse(slug);
  if (!course || course.kind !== "minigolf") return false;
  return setAbandonMinutes(slug, minutes);
}
