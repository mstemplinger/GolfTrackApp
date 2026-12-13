import { liveProgressSchema, progressLiveRound } from "@/lib/liveRounds";
import { clientAddress, createRateLimit } from "@/lib/rateLimit";

/**
 * Stand einer angemeldeten Runde: welche Bahn gerade dran ist. Zugleich das
 * Lebenszeichen – ohne Meldung gilt eine Runde nach einer Weile als
 * abgebrochen und verschwindet aus „Gerade auf der Anlage“.
 */

const allowed = createRateLimit(60 * 60_000);
// Eine Runde meldet sich je Bahn, auch beim Zurückblättern – großzügig lassen.
const MAX_PER_ADDRESS = 600;
const noStore = { "Cache-Control": "no-store" };

export async function PATCH(request: Request, ctx: RouteContext<"/api/v1/courses/[slug]/live-rounds/[id]">) {
  const { slug, id } = await ctx.params;
  if (!allowed(clientAddress(request), MAX_PER_ADDRESS)) {
    return Response.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": "3600" } });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400, headers: noStore });
  }
  const parsed = liveProgressSchema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: "invalid_body" }, { status: 400, headers: noStore });

  const ok = await progressLiveRound(slug, id, parsed.data);
  return ok
    ? Response.json({ ok: true }, { headers: noStore })
    : Response.json({ error: "not_found" }, { status: 404, headers: noStore });
}
