import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Footer } from "@/components/Chrome";
import { CourseHintList } from "@/components/CourseHintList";
import { PlayLangPicker } from "@/components/PlayLangPicker";
import { WebScorecard } from "@/components/WebScorecard";
import { getCourse } from "@/lib/courses";
import { PLAY_URL, SITE_URL } from "@/i18n/routes";
import { playCopy, siteLang } from "@/i18n/play";
import { playLang } from "@/lib/playLang";

/**
 * Das Ziel des QR-Codes am Abschlag: `play.golftrack.app/p/<kennung>`.
 *
 * Eine Adresse, drei Wege – wer welchen nimmt, entscheidet das Gerät, nicht
 * diese Seite:
 *
 * 1. **GolfTrack installiert** → iOS fängt den Universal Link ab, die App
 *    öffnet die Runde. Diese Seite wird nie geladen.
 * 2. **iPhone ohne App** → Safari bietet über `apple-itunes-app` die
 *    App-Clip-Karte an, der Clip startet ohne Installation.
 * 3. **Alles andere** – Android, Rechner, oder Karte weggewischt → die
 *    Zählkarte hier im Browser.
 *
 * Die Platzart steht bewusst nicht in der Adresse; sie kommt aus dem
 * Verzeichnis. Ein Schild am Abschlag soll nicht davon abhängen, ob jemand
 * „golf" oder „minigolf" richtig abschreibt.
 *
 * Die Seite spricht sieben Sprachen (`i18n/play.ts`) – ganz oben steht die
 * Sprachleiste, sonst keine Kopfzeile. Begrüßung und Hinweise schreibt der
 * Betreiber selbst; die bleiben in seiner Sprache.
 *
 * Bewusst so schlicht wie möglich: Name der Anlage, Begrüßung, ein großer
 * Knopf „Starten“. Dahinter folgen Namen, die Frage nach der anonymen
 * Statistik und die Zählkarte (`WebScorecard`).
 */

const APP_STORE_ID = "6767996957";
const APP_CLIP_BUNDLE_ID = "com.TobiasAufschlaeger.GolfTrackandwatch.Clip";

export async function generateMetadata({
  params,
  searchParams,
}: PageProps<"/p/[slug]">): Promise<Metadata> {
  const { slug } = await params;
  const copy = playCopy(await playLang((await searchParams).lang));
  const course = await getCourse(slug);
  // Dieselbe Bedingung wie in der Seite: Ungeprüfte Einreichungen dürfen
  // ihren Namen und Begrüßungstext nicht über Titel und Linkvorschau zeigen.
  if (!course || course.status !== "approved") {
    return { title: copy.notFound, robots: { index: false } };
  }

  return {
    title: copy.playMetaTitle(course.name),
    description: course.welcome || copy.playMetaDescription(course.name),
    alternates: { canonical: `${PLAY_URL}/p/${course.slug}` },
    // Die Seite ist das Ziel eines Codes vor Ort, kein Suchergebnis. Der
    // ausführliche Eintrag steht unter /golf/<slug> bzw. /minigolf/<slug>.
    robots: { index: false, follow: true },
    other: {
      // `app-clip-display=card` ist der Unterschied zwischen dem schmalen
      // Standardbanner („Öffnen" für die App) und der großen App-Clip-Karte.
      // Ohne den Zusatz sieht jemand ohne App den Clip gar nicht angeboten.
      "apple-itunes-app": `app-id=${APP_STORE_ID}, app-clip-bundle-id=${APP_CLIP_BUNDLE_ID}, app-clip-display=card`,
    },
  };
}

/**
 * Farbe für Browser, die `theme-color` noch auswerten. Im Neon-Theme fast
 * Schwarz – ein grüner Streifen über der Schwarzlicht-Seite fiele auf –, im
 * Abenteuer-Theme das Holz der Kopfzeile. Safari ab iOS 26 färbt stattdessen
 * nach dem festen Element am oberen Rand; dafür darf hier kein
 * `viewportFit: "cover"` stehen (siehe `.safari-bar` in globals.css).
 */
export async function generateViewport({ params }: PageProps<"/p/[slug]">): Promise<Viewport> {
  const { slug } = await params;
  const course = await getCourse(slug);
  const theme = course?.status === "approved" && course.kind === "minigolf" ? course.theme : "classic";
  const themeColor = theme === "neon" ? "#07050F" : theme === "adventure" ? "#4A2F17" : "#08180f";
  return { themeColor };
}

export default async function PlayPage({ params, searchParams }: PageProps<"/p/[slug]">) {
  const { slug } = await params;
  const lang = await playLang((await searchParams).lang);
  const copy = playCopy(lang);
  const site = siteLang(lang);
  const course = await getCourse(slug);
  if (!course || course.status !== "approved") notFound();

  const isGolf = course.kind === "golf";
  const detailPath = `/${course.kind}/${course.slug}`;
  const pars = course.holeData
    .map((hole) => hole.par)
    .filter((par): par is number => par !== null);
  // Theme der Anlage aus dem Betreiber-Portal – nur Minigolf kennt welche.
  const theme = course.kind === "minigolf" ? course.theme : "classic";
  const neon = theme === "neon";
  const adventure = theme === "adventure";

  const page = (
    <>
      {/*
        Statt der Kopfzeile mit Logo, Menü und Download-Knöpfen nur die
        Sprachleiste. Wer am Abschlag scannt, will spielen – nicht die Website
        erkunden. Am Handy ist sie die feste, deckende Leiste, nach der Safari
        seine schwebenden Leisten färbt (`.safari-bar` in globals.css); ohne sie
        schiene beim Scrollen Text hinter der Statusleiste durch.
      */}
      <div className="safari-bar-slot play-lang-bar">
        <div className="safari-bar flex items-center justify-center px-2 py-3">
          <PlayLangPicker lang={lang} label={copy.langLabel} />
        </div>
      </div>

      <main lang={lang} className="mx-auto max-w-3xl px-5 pb-16 pt-6 text-center sm:px-8 sm:pt-10">
        {neon ? (
          // Schwarzlicht: der Name als Leuchtröhre in einem Neonrahmen (globals.css, .theme-neon).
          <div className="neon-frame mx-auto max-w-lg rounded-[1.6rem] px-4 py-5">
            <h1 className="neon-tube text-[clamp(2rem,8vw,3.2rem)] leading-[1.05]">{course.name}</h1>
          </div>
        ) : adventure ? (
          // Abenteuer: der Name als Holzschild mit Nägeln (globals.css, .theme-adventure).
          <div className="wood-sign mx-auto max-w-lg px-5 py-5">
            <h1 className="wood-title text-[clamp(1.9rem,7.5vw,2.9rem)] leading-[1.1]">{course.name}</h1>
          </div>
        ) : (
          <h1 className="font-display text-[clamp(2rem,5.5vw,3.2rem)] leading-[1.05] tracking-[-0.02em]">
            {course.name}
          </h1>
        )}
        {course.location ? <p className="mt-3 text-cream/55">{course.location}</p> : null}

        <p className="mx-auto mt-5 max-w-lg text-lg leading-relaxed text-cream/75">
          {course.welcome || (isGolf ? copy.welcomeGolf : copy.welcomeMinigolf)}
        </p>

        {/*
          Ein einziger großer Knopf „Starten“ – er führt zur Namensseite, von
          dort geht es in die Runde. Wer die App hat, landet gar nicht hier:
          iOS fängt die Adresse dann selbst ab. Der Anker `#zaehlkarte` bleibt
          für ältere Links.
        */}
        <div id="zaehlkarte" className="scroll-mt-20">
          <WebScorecard
            slug={course.slug}
            kind={course.kind}
            holes={course.holes}
            pars={pars}
            maxStrokes={course.kind === "minigolf" ? course.maxStrokes : null}
            rules={course.kind === "minigolf" ? course.gameRules : undefined}
            hints={course.facilityHints}
            theme={theme}
            lang={lang}
          />
        </div>

        <CourseHintList hints={course.facilityHints} lang={lang} />

        <p className="mx-auto mt-12 max-w-lg text-sm leading-relaxed text-cream/45">
          {copy.playFootnote}{" "}
          <a href={`${SITE_URL}/laden`} className="whitespace-nowrap underline underline-offset-4">
            {copy.getApp}
          </a>
        </p>

        <p className="mt-6 text-sm">
          <Link href={detailPath} className={`${neon ? "text-[#2EF2FF]" : adventure ? "font-bold text-[#2F5D3A]" : "text-brass"} underline underline-offset-4`}>
            {copy.moreAbout(course.name)}
          </Link>
        </p>
      </main>
      <Footer lang={site} />
    </>
  );

  // Die Klasse färbt Fläche, Kopf, Knöpfe und Hinweise um; der Aufbau bleibt.
  if (neon) return <div className="theme-neon">{page}</div>;
  if (adventure) return <div className="theme-adventure">{page}</div>;
  return page;
}
