import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Footer, Header } from "@/components/Chrome";
import { CourseHintList } from "@/components/CourseHintList";
import { CourseHolesMap } from "@/components/CourseHolesMap";
import { CourseTees } from "@/components/CourseTees";
import { JsonLd, courseDescription, courseSchema } from "@/components/JsonLd";
import { OG_IMAGE } from "@/components/Shell";
import { ReportCourseButton } from "@/components/ReportCourseButton";
import { getCourse } from "@/lib/courses";
import { hasMapPoints, mapHoles } from "@/lib/holeMap";
import { ratingsFromHandicapReport } from "@/lib/courseReports";
import { t } from "@/i18n/content";
import { APP_STORE_URL, PLAY_URL, SITE_URL } from "@/i18n/routes";

/**
 * Der Katalogeintrag eines Golfplatzes – das Gegenstück zu `/minigolf/<slug>`.
 *
 * Zum Spielen geht es von hier weiter auf `play.golftrack.app/p/<kennung>`;
 * dort entscheidet sich App, App Clip oder Browser. Bewusst **kein**
 * `apple-itunes-app`-Hinweis auf dieser Seite: Wer im Verzeichnis stöbert,
 * soll nicht bei jedem Platz eine App-Clip-Karte vorgesetzt bekommen.
 */
export async function generateMetadata({
  params,
}: PageProps<"/golf/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const course = await getCourse(slug);
  // Dieselbe Bedingung wie in der Seite: Ungeprüfte Einreichungen dürfen
  // ihren Namen und Begrüßungstext nicht über Titel und Linkvorschau zeigen.
  if (!course || course.status !== "approved" || course.kind !== "golf") {
    return { title: "Platz nicht gefunden · GolfTrack", robots: { index: false } };
  }

  return {
    title: `${course.name} · Golf mit GolfTrack`,
    description: courseDescription(course),
    alternates: { canonical: `${SITE_URL}/golf/${course.slug}` },
    // Eigene Vorschau, sonst erbt die Seite Titel und Adresse der Startseite.
    openGraph: {
      title: course.name,
      description: courseDescription(course),
      url: `${SITE_URL}/golf/${course.slug}`,
      siteName: "GolfTrack",
      locale: "de-DE",
      type: "website",
      images: [OG_IMAGE],
    },
    robots: { index: true, follow: true },
  };
}

export default async function GolfLandingPage({ params }: PageProps<"/golf/[slug]">) {
  const { slug } = await params;
  const course = await getCourse(slug);
  if (!course || course.status !== "approved" || course.kind !== "golf") notFound();

  const pars = course.holeData
    .map((hole) => hole.par)
    .filter((par): par is number => par !== null);
  const totalPar = pars.length === course.holes ? pars.reduce((sum, p) => sum + p, 0) : null;

  const mapped = mapHoles(course.holeData, course.holes);

  return (
    <>
      <JsonLd data={courseSchema(course)} />
      <Header lang="de" />
      <main className="mx-auto max-w-3xl px-5 py-20 text-center sm:px-8">
        <p className="marginal">Golfplatz</p>
        <h1 className="mt-4 font-display text-[clamp(2.2rem,6vw,3.6rem)] leading-[1.03] tracking-[-0.02em]">
          {course.name}
        </h1>
        {course.location ? <p className="mt-3 text-cream/55">{course.location}</p> : null}

        <p className="mx-auto mt-8 max-w-lg text-lg leading-relaxed text-cream/75">
          {course.welcome || "Schön, dass du da bist! Ab jetzt zählen wir für dich mit – Loch für Loch."}
        </p>

        <dl className="mx-auto mt-10 grid max-w-md gap-px overflow-hidden rounded-sm border rule bg-brass/15 sm:grid-cols-2">
          <div className="bg-night/85 p-5">
            <dt className="marginal">Löcher</dt>
            <dd className="mt-1.5 font-mono text-3xl text-brass">{course.holes}</dd>
          </div>
          <div className="bg-night/85 p-5">
            <dt className="marginal">Par</dt>
            <dd className="mt-1.5 font-mono text-3xl text-cream/80">{totalPar ?? "–"}</dd>
          </div>
        </dl>

        <CourseTees course={course} />

        {/*
          Führt auf die Spielseite, nicht direkt in die App. Diese Seite hier
          ist der Katalogeintrag – wer sie durchblättert, sucht einen Platz und
          will nicht mitten im Stöbern eine App-Clip-Karte vorgesetzt bekommen.
          Erst auf play.golftrack.app entscheidet sich App, App Clip oder
          Browser, und zwar dann, wenn jemand wirklich spielen will.
        */}
        <div className="mt-10 flex flex-wrap justify-center gap-3">
          <a href={`${PLAY_URL}/p/${course.slug}`} className="btn-brass">
            Runde starten
          </a>
          <a href={APP_STORE_URL} target="_blank" rel="noreferrer" className="btn-ghost">
            GolfTrack laden
          </a>
        </div>
        <p className="mt-4 text-sm text-cream/45">
          Mit App, ohne Installation oder direkt im Browser – das entscheidet sich beim Start.
        </p>

        {/* Gibt es eine Bahnkarte, stehen die Hinweise dort mit drauf. */}
        <CourseHintList hints={course.facilityHints} showMap={!hasMapPoints(mapped)} />

        <CourseHolesMap holes={mapped} hints={course.facilityHints} isGolf={true} />

        {course.facilityNotes ? (
          <p className="mx-auto mt-10 max-w-lg rounded-sm border rule bg-moss/30 p-5 text-sm leading-relaxed text-cream/65">
            {course.facilityNotes}
          </p>
        ) : null}

        {ratingsFromHandicapReport(course) ? (
          <p className="mt-10 text-xs text-cream/50">
            Platzwertungen mit freundlicher Genehmigung von{" "}
            <a href="https://handicap.report" target="_blank" rel="noreferrer" className="underline underline-offset-4">
              handicap.report
            </a>
            .
          </p>
        ) : null}

        <div className="mt-8">
          <ReportCourseButton slug={course.slug} courseName={course.name} copy={t("de").directory.report} />
        </div>

        <p className="mt-8 text-sm">
          <Link href="/plaetze" className="text-brass underline underline-offset-4">
            Alle Plätze
          </Link>
        </p>
      </main>
      <Footer lang="de" />
    </>
  );
}
