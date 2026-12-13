/**
 * Browser-Seite der Live-Runden (Gegenstück: `lib/liveRounds.ts`). Beide
 * Aufrufe sind Beiwerk: Scheitern sie, zählt die Karte ganz normal weiter –
 * die Gruppe bekommt ihren Code am Ende dann eben ohne Live-Anzeige.
 */

function endpoint(slug: string, id?: string): string {
  const base = `/api/v1/courses/${encodeURIComponent(slug)}/live-rounds`;
  return id ? `${base}/${encodeURIComponent(id)}` : base;
}

/** Runde anmelden; liefert die geheime Kennung oder `null` (kein Dankeschön, offline, Fehler). */
export async function startLiveRound(slug: string, players: number, lanes: number): Promise<string | null> {
  try {
    const response = await fetch(endpoint(slug), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ players, lanes }),
    });
    if (!response.ok) return null;
    const data = (await response.json().catch(() => null)) as { id?: string | null } | null;
    return typeof data?.id === "string" ? data.id : null;
  } catch {
    return null;
  }
}

/** Aktuelle Bahn melden (1 = erste der Runde). Feuern und vergessen. */
export function reportLiveLane(slug: string, id: string, lane: number): void {
  void fetch(endpoint(slug, id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ lane }),
    keepalive: true,
  }).catch(() => {});
}
