/**
 * Browser-Seite von „Auf dem Platz“ (Gegenstück: `lib/presence.ts`, Routen
 * `api/v1/courses/<slug>/presence`). Die Zählkarte fragt, ob die Anlage
 * mitmacht, meldet nach dem „Ja“ die Runde an, meldet jedes Loch (zugleich
 * Lebenszeichen) und holt dabei die Nachrichten des Betreibers ab.
 *
 * Push gibt es im Browser nicht – Nachrichten kommen an, solange die
 * Zählkarte offen ist (Abfrage bei jedem Loch, jede Minute und beim
 * Zurückkehren zur Seite). Alle Aufrufe sind Beiwerk: Scheitern sie, zählt
 * die Karte ganz normal weiter.
 */

export interface PresenceMessage {
  id: string;
  text: string;
  sentAt: string;
}

function endpoint(slug: string, id?: string): string {
  const base = `/api/v1/courses/${encodeURIComponent(slug)}/presence`;
  return id ? `${base}/${encodeURIComponent(id)}` : base;
}

/** Macht die Anlage mit? Liefert den Namen fürs Anzeigen oder `null` (nein, offline, Fehler). */
export async function presenceOffer(slug: string): Promise<{ courseName: string } | null> {
  try {
    const response = await fetch(endpoint(slug), { cache: "no-store" });
    if (!response.ok) return null;
    const data = (await response.json().catch(() => null)) as { enabled?: boolean; courseName?: string } | null;
    return data?.enabled ? { courseName: data.courseName ?? "" } : null;
  } catch {
    return null;
  }
}

/** Runde anmelden; liefert die geheime Kennung oder `null`. */
export async function registerPresence(
  slug: string,
  body: { name: string; holes: number; hole: number; companions: number; lang: string },
): Promise<string | null> {
  try {
    const response = await fetch(endpoint(slug), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!response.ok) return null;
    const data = (await response.json().catch(() => null)) as { id?: string | null } | null;
    return typeof data?.id === "string" ? data.id : null;
  } catch {
    return null;
  }
}

/**
 * Loch melden (oder leer: nur Lebenszeichen) und neue Nachrichten abholen.
 * `"gone"` = die Anmeldung gibt es nicht mehr (Runde vorbei, Betreiber hat
 * abgeschaltet) – dann vergisst die Karte sie. `null` = gerade nicht erreichbar.
 */
export async function updatePresence(
  slug: string,
  id: string,
  body: { hole?: number },
): Promise<PresenceMessage[] | "gone" | null> {
  try {
    const response = await fetch(endpoint(slug, id), {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.status === 404) return "gone";
    if (!response.ok) return null;
    const data = (await response.json().catch(() => null)) as { messages?: PresenceMessage[] } | null;
    return Array.isArray(data?.messages) ? data.messages : [];
  } catch {
    return null;
  }
}

/** Runde beendet oder Zustimmung zurückgezogen. Feuern und vergessen. */
export function endPresence(slug: string, id: string): void {
  void fetch(endpoint(slug, id), { method: "DELETE", keepalive: true }).catch(() => {});
}
