import "server-only";
import { query, queryOne } from "./db";
import { ensureSchema } from "./migrations";
import { parseGameRules, type GameRules } from "./gameRules";
import { parseCourseTheme, type CourseTheme } from "./courseThemes";
import type {
  AdminUpdate,
  CourseHint,
  CourseKind,
  CourseStatus,
  CourseTee,
  Hole,
  SubmissionInput,
} from "./schema";

export interface CourseRecord {
  id: string;
  slug: string;
  kind: CourseKind;
  status: CourseStatus;
  name: string;
  location: string;
  country: string;
  holes: number;
  latitude: number | null;
  longitude: number | null;
  /** Erster Abschlag bzw. erste Bahn – daran erkennt die App den Platz. */
  firstTeeLat: number | null;
  firstTeeLon: number | null;
  courseRating: number | null;
  slopeRating: number | null;
  holeData: Hole[];
  /** Abschläge nach Farbe mit eigener Wertung – nur Golf. */
  tees: CourseTee[];
  facilityNotes: string;
  facilityHints: CourseHint[];
  /**
   * Hausregel: höchstens so viele Schläge je Bahn; wer dann nicht eingelocht
   * hat, bekommt einen Punkt mehr (6 → 7). `null` = keine Regel.
   */
  maxStrokes: number | null;
  /** Spielregeln und Dankeschön, vom Betreiber im Portal gepflegt. */
  gameRules: GameRules;
  /** Erscheinungsbild der Zählkarte in App, App Clip und Browser. */
  theme: CourseTheme;
  welcome: string;
  website: string;
  phone: string;
  publicEmail: string;
  submitterName: string;
  submitterEmail: string;
  submitterRole: string;
  adminNotes: string;
  source: string;
  createdAt: string;
  updatedAt: string;
  reviewedAt: string | null;
  publishedAt: string | null;
}

type DbRow = Record<string, unknown>;

/**
 * jsonb-Werte werden **roh** an den Treiber gegeben, nicht als Zeichenkette.
 *
 * `postgres` erfährt über den Prepare-Schritt, dass der Platzhalter jsonb ist,
 * und serialisiert den Wert selbst. Wer vorher `JSON.stringify` anwendet,
 * bekommt eine doppelt kodierte Zeichenkette in der Spalte – lesbar nur noch
 * über `JSON.parse`, und für jede jsonb-Abfrage in SQL verloren. Genau so lag
 * `hole_data` bis zum 11.09.2026 in der Datenbank; `migrations.ts` rückt die
 * Altbestände zurecht, `mapRow` versteht weiterhin beides.
 */
const asString = (v: unknown) => (v == null ? "" : String(v));
const asNumber = (v: unknown) => (v == null ? null : Number(v));
const asDate = (v: unknown) => (v == null ? null : new Date(v as string).toISOString());

function mapRow(row: DbRow): CourseRecord {
  const holeData = typeof row.hole_data === "string" ? JSON.parse(row.hole_data) : row.hole_data;
  const hints =
    typeof row.facility_hints === "string" ? JSON.parse(row.facility_hints) : row.facility_hints;
  const tees = typeof row.tees === "string" ? JSON.parse(row.tees) : row.tees;
  return {
    id: asString(row.id),
    slug: asString(row.slug),
    kind: asString(row.kind) as CourseKind,
    status: asString(row.status) as CourseStatus,
    name: asString(row.name),
    location: asString(row.location),
    country: asString(row.country),
    holes: Number(row.holes),
    latitude: asNumber(row.latitude),
    longitude: asNumber(row.longitude),
    firstTeeLat: asNumber(row.first_tee_lat),
    firstTeeLon: asNumber(row.first_tee_lon),
    courseRating: asNumber(row.course_rating),
    slopeRating: asNumber(row.slope_rating),
    // Ältere Einträge kennen `tees` je Loch noch nicht – leer ergänzen.
    holeData: ((holeData as Hole[]) ?? []).map((hole) => ({ ...hole, tees: hole.tees ?? [] })),
    tees: (tees as CourseTee[]) ?? [],
    facilityNotes: asString(row.facility_notes),
    facilityHints: (hints as CourseHint[]) ?? [],
    maxStrokes: asNumber(row.max_strokes),
    gameRules: parseGameRules(row.game_rules),
    theme: parseCourseTheme(row.theme),
    welcome: asString(row.welcome),
    website: asString(row.website),
    phone: asString(row.phone),
    publicEmail: asString(row.public_email),
    submitterName: asString(row.submitter_name),
    submitterEmail: asString(row.submitter_email),
    submitterRole: asString(row.submitter_role),
    adminNotes: asString(row.admin_notes),
    source: asString(row.source),
    createdAt: asDate(row.created_at) ?? new Date(0).toISOString(),
    updatedAt: asDate(row.updated_at) ?? new Date(0).toISOString(),
    reviewedAt: asDate(row.reviewed_at),
    publishedAt: asDate(row.published_at),
  };
}

/** URL-taugliche Kennung. Bleibt nach dem Druck von QR-Codes unverändert. */
export function slugify(input: string): string {
  return input
    .toLowerCase()
    .replace(/ä/g, "ae")
    .replace(/ö/g, "oe")
    .replace(/ü/g, "ue")
    .replace(/ß/g, "ss")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/**
 * Kurze, sprechende Kennung: erst nur der Name, bei Kollision der Ort dazu,
 * danach durchnummeriert. Sie steht später in QR-Codes und bleibt bestehen.
 */
async function uniqueSlug(name: string, location: string): Promise<string> {
  const candidates = [slugify(name) || "platz"];
  const withLocation = slugify(`${name} ${location}`);
  if (location && withLocation !== candidates[0]) candidates.push(withLocation);

  for (const candidate of candidates) {
    const existing = await queryOne("SELECT 1 FROM courses WHERE slug = $1", [candidate]);
    if (!existing) return candidate;
  }

  const root = candidates[candidates.length - 1];
  for (let attempt = 2; attempt < 60; attempt += 1) {
    const candidate = `${root}-${attempt}`;
    const existing = await queryOne("SELECT 1 FROM courses WHERE slug = $1", [candidate]);
    if (!existing) return candidate;
  }
  return `${root}-${Date.now().toString(36)}`;
}

export async function createSubmission(input: SubmissionInput): Promise<CourseRecord> {
  await ensureSchema();
  // Abschlagfarben gibt es nur beim Golf – Minigolf bekommt sie gar nicht erst.
  const golf = input.kind === "golf";
  const holeData = (input.holeData ?? []).map((hole) => (golf ? hole : { ...hole, tees: [] }));
  const slug = await uniqueSlug(input.name, input.location);
  const rows = await query<DbRow>(
    `INSERT INTO courses (
       slug, kind, status, name, location, country, holes, latitude, longitude,
       first_tee_lat, first_tee_lon,
       course_rating, slope_rating, hole_data, facility_notes, facility_hints, welcome,
       website, phone, public_email, submitter_name, submitter_email, submitter_role, tees, source
     ) VALUES ($1,$2,'pending',$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13::jsonb,$14,$15::jsonb,$16,$17,$18,$19,$20,$21,$22,$23::jsonb,'form')
     RETURNING *`,
    [
      slug,
      input.kind,
      input.name,
      input.location,
      input.country || "DE",
      input.holes,
      input.latitude,
      input.longitude,
      input.firstTeeLat,
      input.firstTeeLon,
      input.courseRating,
      input.slopeRating,
      holeData,
      input.facilityNotes,
      input.facilityHints ?? [],
      input.welcome,
      input.website,
      input.phone,
      input.publicEmail,
      input.submitterName,
      input.submitterEmail,
      input.submitterRole,
      golf ? (input.tees ?? []) : [],
    ],
  );
  return mapRow(rows[0]);
}

export async function listCourses(options: {
  status?: CourseStatus;
  kind?: CourseKind;
  limit?: number;
} = {}): Promise<CourseRecord[]> {
  await ensureSchema();
  const conditions: string[] = [];
  const params: unknown[] = [];
  if (options.status) {
    params.push(options.status);
    conditions.push(`status = $${params.length}`);
  }
  if (options.kind) {
    params.push(options.kind);
    conditions.push(`kind = $${params.length}`);
  }
  const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
  params.push(options.limit ?? 500);
  const rows = await query<DbRow>(
    `SELECT * FROM courses ${where} ORDER BY created_at DESC LIMIT $${params.length}`,
    params,
  );
  return rows.map(mapRow);
}

export type CourseSort = "new" | "old" | "name";

export interface CourseSearch {
  q?: string;
  status?: CourseStatus;
  kind?: CourseKind;
  sort?: CourseSort;
  limit: number;
  offset: number;
}

/** % und _ wörtlich nehmen – sonst wäre „100%“ in der Suche ein Platzhalter. */
function likePattern(q: string): string {
  return `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
}

/** WHERE-Teil für Suche und Filter des Adminpanels. */
function searchWhere(o: { q?: string; status?: CourseStatus; kind?: CourseKind }, params: unknown[]): string {
  const conditions: string[] = [];
  if (o.status) {
    params.push(o.status);
    conditions.push(`status = $${params.length}`);
  }
  if (o.kind) {
    params.push(o.kind);
    conditions.push(`kind = $${params.length}`);
  }
  const q = o.q?.trim();
  if (q) {
    params.push(likePattern(q));
    const i = params.length;
    conditions.push(`(name ILIKE $${i} OR location ILIKE $${i} OR slug ILIKE $${i} OR submitter_email ILIKE $${i})`);
  }
  return conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
}

/** Anlagenliste im Adminpanel: Suche, Filter, Sortierung, seitenweise. */
export async function searchCourses(o: CourseSearch): Promise<{ courses: CourseRecord[]; total: number }> {
  await ensureSchema();
  const params: unknown[] = [];
  const where = searchWhere(o, params);
  const order = o.sort === "name" ? "name ASC" : o.sort === "old" ? "created_at ASC" : "created_at DESC";
  const totalRow = await query<DbRow>(`SELECT COUNT(*) AS total FROM courses ${where}`, params);
  params.push(o.limit, o.offset);
  const rows = await query<DbRow>(
    `SELECT * FROM courses ${where} ORDER BY ${order} LIMIT $${params.length - 1} OFFSET $${params.length}`,
    params,
  );
  return { courses: rows.map(mapRow), total: Number(totalRow[0]?.total ?? 0) };
}

/**
 * Zähler für die Filter-Chips: je Status (bei gewählter Art und Suche) und je
 * Art (bei gewähltem Status und Suche) – so stimmt jede Zahl mit dem, was ein
 * Klick auf den Chip zeigen würde.
 */
export async function courseFacets(o: { q?: string; status?: CourseStatus; kind?: CourseKind }): Promise<{
  status: Record<CourseStatus | "all", number>;
  kind: Record<CourseKind | "all", number>;
}> {
  await ensureSchema();
  const sp: unknown[] = [];
  const sRows = await query<DbRow>(
    `SELECT status, COUNT(*) AS total FROM courses ${searchWhere({ q: o.q, kind: o.kind }, sp)} GROUP BY status`,
    sp,
  );
  const kp: unknown[] = [];
  const kRows = await query<DbRow>(
    `SELECT kind, COUNT(*) AS total FROM courses ${searchWhere({ q: o.q, status: o.status }, kp)} GROUP BY kind`,
    kp,
  );
  const status: Record<CourseStatus | "all", number> = { all: 0, pending: 0, approved: 0, rejected: 0 };
  for (const r of sRows) {
    status[asString(r.status) as CourseStatus] = Number(r.total);
    status.all += Number(r.total);
  }
  const kind: Record<CourseKind | "all", number> = { all: 0, golf: 0, minigolf: 0 };
  for (const r of kRows) {
    kind[asString(r.kind) as CourseKind] = Number(r.total);
    kind.all += Number(r.total);
  }
  return { status, kind };
}

export async function countByStatus(): Promise<Record<CourseStatus, number>> {
  await ensureSchema();
  const rows = await query<DbRow>("SELECT status, COUNT(*) AS total FROM courses GROUP BY status");
  const result: Record<CourseStatus, number> = { pending: 0, approved: 0, rejected: 0 };
  for (const row of rows) {
    result[asString(row.status) as CourseStatus] = Number(row.total);
  }
  return result;
}

export async function getCourse(idOrSlug: string): Promise<CourseRecord | null> {
  await ensureSchema();
  const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(idOrSlug);
  const row = isUuid
    ? await queryOne<DbRow>("SELECT * FROM courses WHERE id = $1", [idOrSlug])
    : await queryOne<DbRow>("SELECT * FROM courses WHERE slug = $1", [idOrSlug]);
  return row ? mapRow(row) : null;
}

const COLUMN_FOR: Record<keyof AdminUpdate, string> = {
  name: "name",
  location: "location",
  country: "country",
  holes: "holes",
  latitude: "latitude",
  longitude: "longitude",
  firstTeeLat: "first_tee_lat",
  firstTeeLon: "first_tee_lon",
  courseRating: "course_rating",
  slopeRating: "slope_rating",
  holeData: "hole_data",
  tees: "tees",
  facilityNotes: "facility_notes",
  facilityHints: "facility_hints",
  maxStrokes: "max_strokes",
  gameRules: "game_rules",
  theme: "theme",
  welcome: "welcome",
  website: "website",
  phone: "phone",
  publicEmail: "public_email",
  adminNotes: "admin_notes",
  slug: "slug",
};

export async function updateCourse(id: string, patch: AdminUpdate): Promise<CourseRecord | null> {
  await ensureSchema();
  const assignments: string[] = [];
  const params: unknown[] = [];
  for (const [key, value] of Object.entries(patch) as [keyof AdminUpdate, unknown][]) {
    if (value === undefined) continue;
    const column = COLUMN_FOR[key];
    if (!column) continue;
    params.push(value);
    if (key === "holeData" || key === "facilityHints" || key === "tees" || key === "gameRules") {
      assignments.push(`${column} = $${params.length}::jsonb`);
    } else {
      assignments.push(`${column} = $${params.length}`);
    }
  }
  if (!assignments.length) return getCourse(id);
  assignments.push("updated_at = now()");
  params.push(id);
  const rows = await query<DbRow>(
    `UPDATE courses SET ${assignments.join(", ")} WHERE id = $${params.length} RETURNING *`,
    params,
  );
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function setStatus(id: string, status: CourseStatus): Promise<CourseRecord | null> {
  await ensureSchema();
  const rows = await query<DbRow>(
    `UPDATE courses
        SET status = $1,
            reviewed_at = now(),
            updated_at = now(),
            published_at = CASE WHEN $1 = 'approved' AND published_at IS NULL THEN now() ELSE published_at END
      WHERE id = $2
      RETURNING *`,
    [status, id],
  );
  return rows[0] ? mapRow(rows[0]) : null;
}

export async function deleteCourse(id: string): Promise<void> {
  await ensureSchema();
  await query("DELETE FROM courses WHERE id = $1", [id]);
}

/** Einfaches Rate-Limit: maximal `max` Einreichungen pro IP und Stunde. */
export async function tooManyAttempts(ipHash: string, max = 5): Promise<boolean> {
  await ensureSchema();
  await query("DELETE FROM submission_attempts WHERE created_at < now() - interval '24 hours'");
  const row = await queryOne<DbRow>(
    "SELECT COUNT(*) AS total FROM submission_attempts WHERE ip_hash = $1 AND created_at > now() - interval '1 hour'",
    [ipHash],
  );
  return Number(row?.total ?? 0) >= max;
}

export async function recordAttempt(ipHash: string): Promise<void> {
  await query("INSERT INTO submission_attempts (ip_hash) VALUES ($1)", [ipHash]);
}

/** Wie viele Plätze ein Umkreis trifft, getrennt nach Art. */
export type CourseReach = { golf: number; minigolf: number; total: number };

/**
 * Wie viele freigegebene Plätze in einem Umkreis liegen.
 *
 * Grundlage der Umkreis-Werbung: Wer bucht, soll vorher sehen, wie viele
 * Anlagen er damit erreicht. Gerechnet wird mit der Haversine-Formel direkt
 * in SQL – für ein paar hundert Zeilen braucht es dafür kein PostGIS.
 *
 * Nach Art getrennt, weil daraus die Werbeplätze folgen: Golfplätze im
 * Umkreis heißen `golf_scoring`, Minigolfanlagen `minigolf_scoring`.
 */
export async function coursesWithin(
  latitude: number,
  longitude: number,
  radiusKm: number,
): Promise<CourseReach> {
  await ensureSchema();
  const rows = await query<{ kind: string; count: string }>(
    `SELECT kind, count(*) AS count FROM courses
      WHERE status = 'approved'
        AND latitude IS NOT NULL AND longitude IS NOT NULL
        AND 6371 * acos(
              least(1, greatest(-1,
                cos(radians($1)) * cos(radians(latitude))
                  * cos(radians(longitude) - radians($2))
                + sin(radians($1)) * sin(radians(latitude))
              ))
            ) <= $3
      GROUP BY kind`,
    [latitude, longitude, radiusKm],
  );
  const count = (kind: CourseKind) =>
    Number(rows.find((row) => row.kind === kind)?.count ?? 0);
  const golf = count("golf");
  const minigolf = count("minigolf");
  return { golf, minigolf, total: golf + minigolf };
}

/** Koordinaten aller freigegebenen Plätze – für die Umkreis-Vorschau im Formular. */
export async function courseMarkers(): Promise<
  { slug: string; name: string; kind: CourseKind; lat: number; lon: number }[]
> {
  await ensureSchema();
  const rows = await query<DbRow>(
    `SELECT slug, name, kind, latitude, longitude FROM courses
      WHERE status = 'approved' AND latitude IS NOT NULL AND longitude IS NOT NULL
      ORDER BY name
      LIMIT 2000`,
  );
  return rows.map((row) => ({
    slug: String(row.slug),
    name: String(row.name),
    kind: String(row.kind) as CourseKind,
    lat: Number(row.latitude),
    lon: Number(row.longitude),
  }));
}

/**
 * Stand des öffentlichen Katalogs – so knapp, dass die App ihn bei jedem
 * Start abfragen kann, ohne die ganze Liste zu laden. Ändert sich einer der
 * beiden Werte, holt sie den Katalog neu.
 *
 * `lastChangedAt` schaut auch auf abgelehnte Einträge: Wird ein freigegebener
 * Platz zurückgezogen, ändert sich dessen `updated_at`, der Katalog wird also
 * kleiner, ohne dass ein freigegebener Eintrag neu wäre. Gelöschte Plätze
 * fängt die Anzahl ab.
 */
export async function catalogStatus(): Promise<{ count: number; lastChangedAt: string | null }> {
  await ensureSchema();
  const row = await queryOne<Record<string, unknown>>(
    `SELECT COUNT(*) FILTER (WHERE status = 'approved') AS total,
            MAX(updated_at) FILTER (WHERE status <> 'pending') AS last_changed
       FROM courses`,
  );
  const last = row?.last_changed;
  return {
    count: Number(row?.total ?? 0),
    lastChangedAt: last instanceof Date ? last.toISOString() : last ? String(last) : null,
  };
}
