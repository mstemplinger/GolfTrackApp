"use server";

import { currentOperator } from "@/lib/operatorAuth";
import { PRESENCE_FEATURE, sendCourseMessage, setPresenceEnabled, type SendResult } from "@/lib/presence";

/**
 * Server-Aktionen der Seite „Auf dem Platz“. Jede prüft Konto, Platz und
 * Freigabe selbst – eine Server-Aktion ist von außen aufrufbar.
 */

async function allowedOperator(slug: unknown) {
  const op = await currentOperator();
  if (!op || typeof slug !== "string" || !op.courses.includes(slug)) return null;
  if (!op.features.includes(PRESENCE_FEATURE)) return null;
  return op;
}

export async function switchPresence(slug: string, on: boolean): Promise<boolean> {
  if (!(await allowedOperator(slug))) return false;
  return setPresenceEnabled(slug, Boolean(on));
}

export async function sendMessage(slug: string, text: string): Promise<SendResult | { status: "failed" }> {
  const op = await allowedOperator(slug);
  if (!op || typeof text !== "string") return { status: "failed" };
  try {
    return await sendCourseMessage(slug, op.id, text.slice(0, 2000));
  } catch (error) {
    console.error("[presence] Nachricht:", (error as Error).message);
    return { status: "failed" };
  }
}
