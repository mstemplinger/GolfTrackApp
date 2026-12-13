import { liveStartSchema, startLiveRound } from "@/lib/liveRounds";
import { clientAddress, createRateLimit } from "@/lib/rateLimit";

/**
 * Runde mit Dankeschön anmelden (Browser-Zählkarte, nach „Ja“ vor der ersten
 * Bahn). Antwortet mit der geheimen Kennung der Runde – nicht mit dem Code,
 * den gibt es erst nach dem Teilen der Rundenstatistik.
 *
 * Kein Zugriffsprotokoll (deploy/nginx-golftrack.conf), die Bremse zählt nur
 * im Speicher.
 */

const allowed = createRateLimit(60 * 60_000);
const MAX_PER_ADDRESS = 30;
const MAX_PER_ADDRESS_AND_COURSE = 10;
const noStore = { "Cache-Control": "no-store" };

export async function POST(request: Request, ctx: RouteContext<"/api/v1/courses/[slug]/live-rounds">) {
  const { slug } = await ctx.params;
  const address = clientAddress(request);
  if (!allowed(address, MAX_PER_ADDRESS) || !allowed(`${address}|${slug}`, MAX_PER_ADDRESS_AND_COURSE)) {
    return Response.json({ error: "rate_limited" }, { status: 429, headers: { "Retry-After": "3600" } });
  }

  let payload: unknown;
  try {
    payload = await request.json();
  } catch {
    return Response.json({ error: "invalid_json" }, { status: 400, headers: noStore });
  }
  const parsed = liveStartSchema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: "invalid_body" }, { status: 400, headers: noStore });

  const id = await startLiveRound(slug, parsed.data);
  // Ohne Dankeschön gibt es nichts anzumelden – für die Zählkarte kein Fehler.
  if (!id) return Response.json({ id: null }, { status: 200, headers: noStore });
  return Response.json({ id }, { status: 201, headers: noStore });
}
