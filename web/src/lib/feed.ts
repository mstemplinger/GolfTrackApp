import type { AdRecord } from "./ads";
import type { CourseRecord } from "./courses";
import type { CourseHint } from "./schema";
import type { GameRules } from "./gameRules";
import type { CourseTheme } from "./courseThemes";

/**
 * Öffentliches JSON für die App. Die Feldnamen entsprechen bewusst
 * `BundledCourseEntry` bzw. `MinigolfCourseEntry` in der iOS-App, damit der
 * Import dort ohne Umrechnung auskommt.
 */
export interface FeedCourse {
  id: string;
  kind: "golf" | "minigolf";
  name: string;
  location: string;
  country: string;
  holes: number;
  lat: number | null;
  lon: number | null;
  /** Erster Abschlag – der Punkt, an dem die App den Platz vorschlägt. */
  firstTeeLat: number | null;
  firstTeeLon: number | null;
  parValues: number[];
  hcpValues: number[];
  holeLengths: number[];
  courseRating: number | null;
  slopeRating: number | null;
  facilityNotes: string;
  /** Einzelne Hinweise mit Art – im App Clip stehen sie statt Werbung. */
  facilityHints: CourseHint[];
  /** Hausregel: höchstens so viele Schläge je Bahn, danach zählt es einen mehr. `null` = keine. */
  maxStrokes: number | null;
  /**
   * Spielregeln der Anlage (lib/gameRules.ts). Vom Dankeschön nur ob und was –
   * der Tagescode für die Kasse steht nie im Feed, er kommt erst nach dem Teilen.
   */
  gameRules: GameRules;
  /**
   * Erscheinungsbild der Zählkarte (lib/courseThemes.ts). Die App liest es als
   * Text und nimmt bei Unbekanntem `classic` – neue Themes brechen alte Apps nicht.
   */
  theme: CourseTheme;
  welcome: string;
  website: string;
  phone: string;
  email: string;
  teeLatitudes: number[];
  teeLongitudes: number[];
  flagLatitudes: number[];
  flagLongitudes: number[];
  /**
   * Abschläge nach Farbe. Die drei Arrays haben je Loch einen Eintrag in
   * Lochreihenfolge, `null` = unbekannt. Immer vorhanden, ohne Angaben leer.
   */
  tees: FeedTee[];
  /**
   * Abschlag- und Grünposition je Loch, `[lat, lon]` oder `null` für unbekannt.
   * Anders als `teeLatitudes` & Co. auch mit Lücken – die Crowd-Positionen
   * füllen einen Platz Loch für Loch. Ältere App-Versionen lesen das Feld
   * nicht; für sie bleiben die vollständigen Arrays oben.
   */
  teePositions: ([number, number] | null)[];
  flagPositions: ([number, number] | null)[];
  updatedAt: string;
}

export interface FeedTee {
  color: string;
  courseRating: number | null;
  slopeRating: number | null;
  holeLengths: (number | null)[];
  teeLatitudes: (number | null)[];
  teeLongitudes: (number | null)[];
}

export interface Feed {
  version: number;
  generatedAt: string;
  count: number;
  courses: FeedCourse[];
}

/** Liefert das Array nur, wenn für *jedes* Loch ein Wert vorliegt. */
function column<T>(record: CourseRecord, pick: (hole: CourseRecord["holeData"][number]) => T | null): T[] {
  const holes = [...record.holeData].sort((a, b) => a.number - b.number);
  if (holes.length !== record.holes) return [];
  const values = holes.map(pick);
  return values.every((value) => value !== null && value !== undefined) ? (values as T[]) : [];
}

/** Ein Eintrag je Loch 1…holes, `null` wo etwas fehlt. */
function positions(
  record: CourseRecord,
  pick: (hole: CourseRecord["holeData"][number]) => [number | null, number | null],
): ([number, number] | null)[] {
  if (record.kind !== "golf") return [];
  const byNumber = new Map(record.holeData.map((hole) => [hole.number, hole]));
  return Array.from({ length: record.holes }, (_, index) => {
    const hole = byNumber.get(index + 1);
    if (!hole) return null;
    const [lat, lon] = pick(hole);
    return lat != null && lon != null ? [lat, lon] : null;
  });
}

/**
 * Anders als `column` mit Lücken: ein Abschlag ist auch dann nützlich, wenn
 * nur ein Teil der Längen bekannt ist. Ein Eintrag je Loch 1…holes.
 */
function feedTees(record: CourseRecord): FeedTee[] {
  if (record.kind !== "golf") return [];
  const byNumber = new Map(record.holeData.map((hole) => [hole.number, hole]));
  const numbers = Array.from({ length: record.holes }, (_, index) => index + 1);
  return record.tees.map((tee) => {
    const entries = numbers.map((n) => byNumber.get(n)?.tees?.find((t) => t.color === tee.color));
    return {
      color: tee.color,
      courseRating: tee.courseRating ?? null,
      slopeRating: tee.slopeRating ?? null,
      holeLengths: entries.map((e) => e?.length ?? null),
      teeLatitudes: entries.map((e) => e?.lat ?? null),
      teeLongitudes: entries.map((e) => e?.lon ?? null),
    };
  });
}

export function toFeedCourse(record: CourseRecord): FeedCourse {
  return {
    id: record.slug,
    kind: record.kind,
    name: record.name,
    location: record.location,
    country: record.country,
    holes: record.holes,
    lat: record.latitude,
    lon: record.longitude,
    firstTeeLat: record.firstTeeLat,
    firstTeeLon: record.firstTeeLon,
    parValues: column(record, (h) => h.par),
    hcpValues: column(record, (h) => h.hcp),
    holeLengths: column(record, (h) => h.length),
    courseRating: record.courseRating,
    slopeRating: record.slopeRating,
    facilityNotes: record.facilityNotes,
    facilityHints: record.facilityHints,
    maxStrokes: record.maxStrokes,
    gameRules: record.gameRules,
    theme: record.theme,
    welcome: record.welcome,
    website: record.website,
    phone: record.phone,
    email: record.publicEmail,
    teeLatitudes: column(record, (h) => h.teeLat),
    teeLongitudes: column(record, (h) => h.teeLon),
    flagLatitudes: column(record, (h) => h.flagLat),
    flagLongitudes: column(record, (h) => h.flagLon),
    tees: feedTees(record),
    teePositions: positions(record, (h) => [h.teeLat, h.teeLon]),
    flagPositions: positions(record, (h) => [h.flagLat, h.flagLon]),
    updatedAt: record.updatedAt,
  };
}

export function toFeed(records: CourseRecord[]): Feed {
  const courses = records.map(toFeedCourse);
  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    count: courses.length,
    courses,
  };
}

// MARK: – Werbung

/**
 * Die Anzeige, wie sie im Gerät ankommt. `courseID` ist die Kennung der
 * Anlage – leer heißt „überall". Die Feldnamen entsprechen `RemoteAd` in der
 * iOS-App.
 */
export interface FeedAd {
  id: string;
  placement: string;
  courseID: string;
  title: string;
  subtitle: string;
  imageURL: string;
  linkURL: string;
  advertiser: string;
  weight: number;
  startsOn: string | null;
  endsOn: string | null;
  /**
   * Umkreis: Mittelpunkt und Reichweite in Kilometern. Ob ein Platz darin
   * liegt, rechnet das Gerät aus – es kennt dessen Koordinaten und braucht
   * dafür kein Netz.
   */
  lat: number | null;
  lon: number | null;
  radiusKm: number | null;
}

export interface AdFeed {
  version: number;
  generatedAt: string;
  count: number;
  ads: FeedAd[];
}

export function toFeedAd(record: AdRecord): FeedAd {
  return {
    id: record.id,
    placement: record.placement,
    courseID: record.courseSlug,
    title: record.title,
    subtitle: record.subtitle,
    imageURL: record.imageURL,
    linkURL: record.linkURL,
    advertiser: record.advertiser,
    weight: record.weight,
    startsOn: record.startsOn,
    endsOn: record.endsOn,
    lat: record.latitude,
    lon: record.longitude,
    radiusKm: record.radiusKm,
  };
}

export function toAdFeed(records: AdRecord[]): AdFeed {
  const ads = records.map(toFeedAd);
  return {
    version: 1,
    generatedAt: new Date().toISOString(),
    count: ads.length,
    ads,
  };
}
