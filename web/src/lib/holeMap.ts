import type { Hole } from "./schema";
import type { MapHole, MapPoint } from "@/components/CourseHolesMap";

function point(lat: number | null, lon: number | null): MapPoint | null {
  return lat !== null && lon !== null ? { lat, lon } : null;
}

/**
 * `hole_data` → Daten für die Bahnkarte der Platzseite. Nur was die Karte
 * braucht, damit nicht der ganze Datensatz im Browser landet.
 */
export function mapHoles(holeData: Hole[], holes: number): MapHole[] {
  return Array.from({ length: holes }, (_, index) => {
    const hole = holeData.find((entry) => entry.number === index + 1);
    return {
      number: index + 1,
      par: hole?.par ?? null,
      length: hole?.length ?? null,
      tee: hole ? point(hole.teeLat, hole.teeLon) : null,
      flag: hole ? point(hole.flagLat, hole.flagLon) : null,
      path: (hole?.path ?? []).map((p) => ({ lat: p.lat, lon: p.lon })),
      tees: (hole?.tees ?? []).flatMap((tee) => {
        const at = point(tee.lat, tee.lon);
        return at ? [{ color: tee.color, point: at, length: tee.length }] : [];
      }),
    };
  });
}

/** Hat mindestens eine Bahn einen Punkt? Dann zeigt die Seite die Bahnkarte. */
export function hasMapPoints(holes: MapHole[]): boolean {
  return holes.some((hole) => hole.tee || hole.flag || hole.tees.length > 0);
}
