import { endPresence, presenceUpdateSchema, updatePresence } from "@/lib/presence";
import { clientAddress, createRateLimit } from "@/lib/rateLimit";

/**
 * Stand einer angemeldeten Runde (`lib/presence.ts`).
 *
 * PATCH:  Loch, Push-Token o. Ä. melden – leerer Body ist ein reines
 *         Lebenszeichen. Antwortet mit Nachrichten des Betreibers, die diese
 *         Anmeldung noch nicht abgeholt hat (für Geräte ohne Push).
 * DELETE: Runde beendet oder Zustimmung zurückgezogen.
 *
 * 404 heißt: Anmeldung gibt es nicht mehr – die App vergisst sie.
 */

const allowed = createRateLimit(60 * 60_000);
// Je Loch eine Meldung plus Vordergrund-Wechsel – großzügig lassen.
const MAX_PER_ADDRESS = 600;
const noStore = { "Cache-Control": "no-store" };

export async function PATCH(request: Request, ctx: RouteContext<"/api/v1/courses/[slug]/presence/[id]">) {
  const { slug, id } = await ctx.params;
  if (!allowed(clientAddress(request), MAX_PER_ADDRESS)) {
    return Response.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": "3600" } });
  }

  let payload: unknown;
  try {
    const text = await request.text();
    payload = text.trim() ? JSON.parse(text) : {};
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400, headers: noStore });
  }
  const parsed = presenceUpdateSchema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: "invalid_body" }, { status: 400, headers: noStore });

  const messages = await updatePresence(slug, id, parsed.data);
  return messages
    ? Response.json({ ok: true, messages }, { headers: noStore })
    : Response.json({ error: "not_found" }, { status: 404, headers: noStore });
}

export async function DELETE(request: Request, ctx: RouteContext<"/api/v1/courses/[slug]/presence/[id]">) {
  const { slug, id } = await ctx.params;
  if (!allowed(clientAddress(request), MAX_PER_ADDRESS)) {
    return Response.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": "3600" } });
  }
  const ok = await endPresence(slug, id);
  return ok
    ? Response.json({ ok: true }, { headers: noStore })
    : Response.json({ error: "not_found" }, { status: 404, headers: noStore });
}
