import { z } from "zod";
import { TEE_COLORS, type TeeColor } from "./tees";
import { gameRulesSchema } from "./gameRules";
import { courseThemeSchema } from "./courseThemes";

/** Abschlagfarben – Liste und Anzeige in `tees.ts`. */
export const teeColor = z.enum(TEE_COLORS);
export type { TeeColor };

/** Ein Abschlag des Platzes mit eigener Wertung (nur Golf). */
export const courseTeeSchema = z.object({
  color: teeColor,
  courseRating: z.number().min(50).max(90).nullable().default(null),
  slopeRating: z.number().int().min(55).max(155).nullable().default(null),
});
export type CourseTee = z.infer<typeof courseTeeSchema>;

/** Länge und Position eines Abschlags an einem Loch. */
export const holeTeeSchema = z.object({
  color: teeColor,
  length: z.number().int().min(1).max(1200).nullable().default(null),
  lat: z.number().min(-90).max(90).nullable().default(null),
  lon: z.number().min(-180).max(180).nullable().default(null),
});
export type HoleTee = z.infer<typeof holeTeeSchema>;

/** Ein Knickpunkt der Spiellinie einer Bahn. */
export const holePathPointSchema = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});

/**
 * Ein Loch bzw. eine Bahn. Bei Minigolf sind par/hcp/length meist leer.
 * `length`/`teeLat`/`teeLon` beschreiben den Standardabschlag – ältere
 * App-Versionen kennen nur diesen; `tees` ergänzt die einzelnen Farben.
 */
export const holeSchema = z.object({
  number: z.number().int().min(1).max(36),
  par: z.number().int().min(1).max(8).nullable().default(null),
  hcp: z.number().int().min(1).max(36).nullable().default(null),
  length: z.number().int().min(1).max(1200).nullable().default(null),
  teeLat: z.number().min(-90).max(90).nullable().default(null),
  teeLon: z.number().min(-180).max(180).nullable().default(null),
  flagLat: z.number().min(-90).max(90).nullable().default(null),
  flagLon: z.number().min(-180).max(180).nullable().default(null),
  tees: z.array(holeTeeSchema).max(8).default([]),
  /**
   * Knickpunkte der Spiellinie zwischen Abschlag und Grün, in Spielrichtung –
   * für Bahnen, die um die Kurve gehen (Dogleg). Leer = gerade Linie.
   */
  path: z.array(holePathPointSchema).max(8).default([]),
});

export type Hole = z.infer<typeof holeSchema>;

export const courseKind = z.enum(["golf", "minigolf"]);

/**
 * Art eines Platzhinweises. Die Werte stehen genauso in `CourseHintKind`
 * (Swift) – wer hier etwas ergänzt, muss es dort ebenfalls tun, sonst fällt
 * der Hinweis im Gerät auf das Fragezeichen zurück.
 */
export const hintKind = z.enum([
  "toilet",
  "shelter",
  "drinks",
  "food",
  "rental",
  "parking",
  "water",
  "firstAid",
  "info",
]);

export type HintKind = z.infer<typeof hintKind>;
export const courseStatus = z.enum(["pending", "approved", "rejected"]);

export type CourseKind = z.infer<typeof courseKind>;
export type CourseStatus = z.infer<typeof courseStatus>;

const trimmed = (max: number) => z.string().trim().max(max);
const optionalUrl = z
  .string()
  .trim()
  .max(200)
  .refine((v) => v === "" || /^https?:\/\/\S+\.\S+/.test(v), "invalid_url")
  .default("");

/**
 * Ein einzelner Hinweis der Anlage – „Toiletten beim Clubhaus", „Unterstellhaus
 * an Bahn 5". Im App Clip stehen sie an der Stelle, an der die volle App
 * Werbung zeigt; dort ist Werbung untersagt (Richtlinie 2.5.16(a)).
 */
export const hintSchema = z
  .object({
    kind: hintKind,
    text: trimmed(200).min(2),
    /**
     * Standort des Hinweises (WGS84) – z. B. wo die Toilette steht. Damit
     * zeigen App, App Clip und Website ihn auf der Karte und bieten eine
     * Route dorthin an. Beide oder keiner; ältere App-Versionen ignorieren
     * die Felder.
     */
    lat: z.number().min(-90).max(90).nullable().optional(),
    lon: z.number().min(-180).max(180).nullable().optional(),
  })
  .refine((hint) => (hint.lat == null) === (hint.lon == null), { message: "incomplete_location", path: ["lat"] })
  .transform((hint): CourseHint =>
    hint.lat == null || hint.lon == null
      ? { kind: hint.kind, text: hint.text }
      : { kind: hint.kind, text: hint.text, lat: round6(hint.lat), lon: round6(hint.lon) },
  );

/** Sechs Nachkommastellen sind gut zehn Zentimeter – genauer misst kein Handy. */
function round6(value: number) {
  return Math.round(value * 1e6) / 1e6;
}

export interface CourseHint {
  kind: HintKind;
  text: string;
  lat?: number;
  lon?: number;
}

/** Hat der Hinweis einen Standort? */
export function hintLocation(hint: { lat?: number | null; lon?: number | null }): { lat: number; lon: number } | null {
  return typeof hint.lat === "number" && typeof hint.lon === "number" ? { lat: hint.lat, lon: hint.lon } : null;
}

/**
 * Abschläge prüfen: jede Farbe nur einmal, und ein Loch darf nur Farben
 * nennen, die der Platz auch führt. Gemeinsam für Formular und Adminpanel.
 */
function checkTees(
  tees: CourseTee[] | undefined,
  holeData: Hole[] | undefined,
  ctx: z.RefinementCtx,
) {
  const colors = new Set((tees ?? []).map((tee) => tee.color));
  if (tees && colors.size !== tees.length) {
    ctx.addIssue({ code: "custom", path: ["tees"], message: "tee_not_unique" });
  }
  for (const hole of holeData ?? []) {
    const holeColors = hole.tees.map((tee) => tee.color);
    if (new Set(holeColors).size !== holeColors.length) {
      ctx.addIssue({ code: "custom", path: ["holeData"], message: "hole_tee_not_unique" });
      return;
    }
    // Ohne `tees` im selben Aufruf (Adminpanel, Teilupdate) lässt sich das nicht prüfen.
    if (tees && holeColors.some((color) => !colors.has(color))) {
      ctx.addIssue({ code: "custom", path: ["holeData"], message: "hole_tee_unknown" });
      return;
    }
  }
}

/** Was das öffentliche Formular schickt. */
export const submissionSchema = z
  .object({
    kind: courseKind,
    name: trimmed(120).min(2),
    location: trimmed(160).default(""),
    country: trimmed(2).default("DE"),
    holes: z.number().int().min(1).max(36),
    latitude: z.number().min(-90).max(90).nullable().default(null),
    longitude: z.number().min(-180).max(180).nullable().default(null),
    /**
     * Standort des ersten Abschlags bzw. der ersten Bahn – getrennt von der
     * Adresse der Anlage, weil die App darüber erkennt, dass jemand
     * tatsächlich am Platz steht und nicht am Parkplatz nebenan.
     */
    firstTeeLat: z.number().min(-90).max(90).nullable().default(null),
    firstTeeLon: z.number().min(-180).max(180).nullable().default(null),
    courseRating: z.number().min(50).max(90).nullable().default(null),
    slopeRating: z.number().int().min(55).max(155).nullable().default(null),
    holeData: z.array(holeSchema).max(36).default([]),
    /** Abschläge nach Farbe – nur Golf, Minigolf schickt `[]`. */
    tees: z.array(courseTeeSchema).max(8).default([]),
    facilityNotes: trimmed(2000).default(""),
    facilityHints: z.array(hintSchema).max(12).default([]),
    welcome: trimmed(400).default(""),
    website: optionalUrl,
    phone: trimmed(60).default(""),
    publicEmail: z.union([z.literal(""), z.string().trim().email()]).default(""),
    submitterName: trimmed(120).min(2),
    submitterEmail: z.string().trim().email(),
    submitterRole: trimmed(120).default(""),
    consent: z.literal(true),
    /** Honigtopf – Bots füllen ihn aus, Menschen sehen ihn nicht. */
    company: z.string().max(0).default(""),
  })
  .superRefine((value, ctx) => {
    if (value.holeData.length && value.holeData.length !== value.holes) {
      ctx.addIssue({ code: "custom", path: ["holeData"], message: "hole_count_mismatch" });
    }
    const hcps = value.holeData.map((h) => h.hcp).filter((h): h is number => h !== null);
    if (new Set(hcps).size !== hcps.length) {
      ctx.addIssue({ code: "custom", path: ["holeData"], message: "hcp_not_unique" });
    }
    if (value.kind === "golf" && value.holeData.some((h) => h.par === null)) {
      ctx.addIssue({ code: "custom", path: ["holeData"], message: "par_required" });
    }
    checkTees(value.tees, value.holeData, ctx);
  });

export type SubmissionInput = z.infer<typeof submissionSchema>;

/** Änderungen aus dem Adminpanel. */
export const adminUpdateSchema = z
  .object({
    name: trimmed(120).min(2).optional(),
    location: trimmed(160).optional(),
    country: trimmed(2).optional(),
    holes: z.number().int().min(1).max(36).optional(),
    latitude: z.number().min(-90).max(90).nullable().optional(),
    longitude: z.number().min(-180).max(180).nullable().optional(),
    firstTeeLat: z.number().min(-90).max(90).nullable().optional(),
    firstTeeLon: z.number().min(-180).max(180).nullable().optional(),
    courseRating: z.number().min(50).max(90).nullable().optional(),
    slopeRating: z.number().int().min(55).max(155).nullable().optional(),
    holeData: z.array(holeSchema).max(36).optional(),
    tees: z.array(courseTeeSchema).max(8).optional(),
    facilityNotes: trimmed(2000).optional(),
    facilityHints: z.array(hintSchema).max(12).optional(),
    /** Hausregel Minigolf: höchstens N Schläge je Bahn, dann N + 1. */
    maxStrokes: z.number().int().min(2).max(15).nullable().optional(),
    /** Spielregeln und Dankeschön (lib/gameRules.ts) – nur aus dem Betreiber-Portal. */
    gameRules: gameRulesSchema.optional(),
    /** Erscheinungsbild der Zählkarte (lib/courseThemes.ts). */
    theme: courseThemeSchema.optional(),
    welcome: trimmed(400).optional(),
    website: optionalUrl.optional(),
    phone: trimmed(60).optional(),
    publicEmail: z.union([z.literal(""), z.string().trim().email()]).optional(),
    adminNotes: trimmed(2000).optional(),
    slug: z
      .string()
      .trim()
      .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "invalid_slug")
      .max(80)
      .optional(),
  })
  .superRefine((value, ctx) => checkTees(value.tees, value.holeData, ctx));

export type AdminUpdate = z.infer<typeof adminUpdateSchema>;

// MARK: – Werbung

/** `draft` = nur im Adminpanel, `active` = wird ausgeliefert, `paused` = ruht. */
export const adStatus = z.enum(["draft", "active", "paused"]);
/**
 * Wo eine Anzeige in der App steht. Die Werte müssen genauso in `AdPlacement`
 * (Swift) stehen – wer hier etwas ergänzt, muss es dort ebenfalls tun, sonst
 * findet die App die Anzeige nie.
 */
export const adPlacement = z.enum(["minigolf_scoring", "golf_scoring"]);

export type AdStatus = z.infer<typeof adStatus>;
export type AdPlacement = z.infer<typeof adPlacement>;

const slugOrEmpty = z
  .string()
  .trim()
  .max(80)
  .refine((v) => v === "" || /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(v), "invalid_slug")
  .default("");

/**
 * Tagesdatum aus `<input type="date">`. `null` heißt „unbegrenzt"; die leere
 * Eingabe wandelt der Aufrufer vorher um – so wie bei den Zahlenfeldern auch.
 */
const dateOrNull = z
  .string()
  .trim()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "invalid_date")
  .nullable()
  .default(null);

/**
 * Eine Anzeige. Die Längen sind an den Platz im Banner angelehnt: mehr passt
 * auf 64 Punkt Höhe nicht, ohne dass die Schrift unlesbar klein wird.
 */
export const adSchema = z
  .object({
    status: adStatus.default("draft"),
    placement: adPlacement.default("minigolf_scoring"),
    /** Leer = überall bzw. per Umkreis. Sonst nur auf dieser Anlage. */
    courseSlug: slugOrEmpty,
    /**
     * Umkreis-Werbung: Mittelpunkt und Reichweite. Welche Plätze das trifft,
     * rechnet das Gerät aus – es kennt die Koordinaten des Platzes, auf dem
     * gerade gespielt wird. Ohne Radius gilt die Anzeige wie bisher überall.
     */
    latitude: z.number().min(-90).max(90).nullable().default(null),
    longitude: z.number().min(-180).max(180).nullable().default(null),
    radiusKm: z.number().int().min(1).max(500).nullable().default(null),
    /** Ortsangabe im Klartext, nur zur Anzeige im Adminpanel. */
    placeName: trimmed(120).default(""),
    /** Gewünschte Laufzeit aus dem Formular; die echte steht in startsOn/endsOn. */
    requestedMonths: z.number().int().min(1).max(36).nullable().default(null),
    title: trimmed(40).min(2),
    subtitle: trimmed(80).default(""),
    imageURL: optionalUrl,
    linkURL: optionalUrl,
    advertiser: trimmed(120).default(""),
    weight: z.number().int().min(1).max(100).default(1),
    startsOn: dateOrNull,
    endsOn: dateOrNull,
    adminNotes: trimmed(2000).default(""),
  })
  .superRefine((value, ctx) => {
    if (value.startsOn && value.endsOn && value.startsOn > value.endsOn) {
      ctx.addIssue({ code: "custom", path: ["endsOn"], message: "end_before_start" });
    }
    // Ein Radius ohne Mittelpunkt trifft nichts – das wäre still wirkungslos.
    const hasCentre = value.latitude !== null && value.longitude !== null;
    if (value.radiusKm !== null && !hasCentre) {
      ctx.addIssue({ code: "custom", path: ["radiusKm"], message: "radius_without_centre" });
    }
  });

export type AdInput = z.infer<typeof adSchema>;

/**
 * Was ein Anlagenbetreiber auf `/werbung` einreicht. Daraus wird ein Entwurf
 * im Adminpanel – geschaltet wird erst nach Rückfrage und von Hand.
 */
export const adRequestSchema = z.object({
  /**
   * Umkreis statt einzelner Platz: Wer wirbt, sitzt an einem Ort und will die
   * Gäste der Plätze ringsum erreichen – nicht die eines bestimmten.
   */
  latitude: z.number().min(-90).max(90),
  longitude: z.number().min(-180).max(180),
  radiusKm: z.number().int().min(5).max(100),
  placeName: trimmed(120).default(""),
  /** Wunschlaufzeit in Monaten. Preis und genaue Daten klärt die Rückfrage. */
  requestedMonths: z.number().int().min(1).max(36),
  title: trimmed(40).min(2),
  subtitle: trimmed(80).default(""),
  linkURL: optionalUrl,
  imageURL: optionalUrl,
  advertiser: trimmed(120).default(""),
  submitterName: trimmed(120).min(2),
  submitterEmail: z.string().trim().email(),
  submitterPhone: trimmed(60).default(""),
  requestNote: trimmed(2000).default(""),
  consent: z.literal(true),
  /** Honigtopf – Bots füllen ihn aus, Menschen sehen ihn nicht. */
  company: z.string().max(0).default(""),
});

export type AdRequestInput = z.infer<typeof adRequestSchema>;

/**
 * Werbeanfrage aus dem Betreiber-Portal. Der Platz steht fest (aus der
 * Adresse, vom Server gegen das Konto geprüft): entweder nur auf diesem Platz
 * oder im Umkreis um ihn. Kein Honigtopf, keine Einwilligung – das Konto ist
 * angemeldet und bekannt.
 */
export const operatorAdRequestSchema = z.object({
  target: z.enum(["course", "radius"]),
  radiusKm: z.number().int().min(5).max(100),
  requestedMonths: z.number().int().min(1).max(36),
  title: trimmed(40).min(2),
  subtitle: trimmed(80).default(""),
  linkURL: optionalUrl,
  imageURL: optionalUrl,
  advertiser: trimmed(120).default(""),
  submitterName: trimmed(120).min(2),
  submitterEmail: z.string().trim().email(),
  submitterPhone: trimmed(60).default(""),
  requestNote: trimmed(2000).default(""),
});

export type OperatorAdRequestInput = z.infer<typeof operatorAdRequestSchema>;

/** Zählmeldung aus der App. Ohne Schlüssel, deshalb nach oben gedeckelt. */
export const adEventBatchSchema = z.object({
  events: z
    .array(
      z.object({
        id: z.string().uuid(),
        type: z.enum(["impression", "click"]),
        count: z.number().int().min(1).max(100).default(1),
      }),
    )
    .min(1)
    .max(50),
});

export type AdEventBatch = z.infer<typeof adEventBatchSchema>;
