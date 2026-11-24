import { presenceStartSchema, presenceStatus, registerPresence } from "@/lib/presence";
import { clientAddress, createRateLimit } from "@/lib/rateLimit";

/**
 * „Auf dem Platz“ für die App (`lib/presence.ts`).
 *
 * GET:  Macht der Platz mit? Die App fragt das beim Rundenstart, bevor sie den
 *       Spieler um Zustimmung bittet.
 * POST: Runde nach dem „Ja“ anmelden – Antwort ist die geheime Kennung.
 *
 * Kein Zugriffsprotokoll (deploy/nginx-golftrack.conf), die Bremse zählt nur
 * im Speicher.
 */

const allowed = createRateLimit(60 * 60_000);
const MAX_PER_ADDRESS = 30;
const MAX_PER_ADDRESS_AND_COURSE = 10;
const noStore = { "Cache-Control": "no-store" };

export async function GET(_request: Request, ctx: RouteContext<"/api/v1/courses/[slug]/presence">) {
  const { slug } = await ctx.params;
  const status = await presenceStatus(slug);
  return Response.json(
    { enabled: Boolean(status?.enabled), courseName: status?.courseName ?? "" },
    { headers: noStore },
  );
}

export async function POST(request: Request, ctx: RouteContext<"/api/v1/courses/[slug]/presence">) {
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
  const parsed = presenceStartSchema.safeParse(payload);
  if (!parsed.success) return Response.json({ error: "invalid_body" }, { status: 400, headers: noStore });

  const id = await registerPresence(slug, parsed.data);
  // Platz macht nicht (mehr) mit – für die App kein Fehler.
  if (!id) return Response.json({ id: null }, { status: 200, headers: noStore });
  return Response.json({ id }, { status: 201, headers: noStore });
}
