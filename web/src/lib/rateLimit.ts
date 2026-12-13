import "server-only";

/**
 * Einfache Bremse je Schlüssel (meist Netzadresse), nur im Speicher: zählt
 * Anfragen in einem festen Fenster und vergisst danach. Nichts davon landet
 * in einer Datei oder Datenbank.
 */
export function createRateLimit(windowMs: number) {
  const counters = new Map<string, { count: number; resetAt: number }>();
  return function allowed(key: string, max: number): boolean {
    const now = Date.now();
    const entry = counters.get(key);
    if (!entry || entry.resetAt < now) {
      counters.set(key, { count: 1, resetAt: now + windowMs });
      if (counters.size > 5000) {
        for (const [k, v] of counters) if (v.resetAt < now) counters.delete(k);
      }
      return true;
    }
    entry.count += 1;
    return entry.count <= max;
  };
}

/** Netzadresse des Aufrufers hinter nginx – nur zum Zählen, nie gespeichert. */
export function clientAddress(request: Request): string {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}
