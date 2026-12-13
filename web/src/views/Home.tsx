import Link from "next/link";
import { Footer, Header, SectionHeading, Sentences } from "@/components/Chrome";
import { PhoneShot, WatchShot } from "@/components/Device";
import { HoleMap } from "@/components/HoleMap";
import { Scorecard } from "@/components/Scorecard";
import { t } from "@/i18n/content";
import { APP_STORE_URL, path, type Lang } from "@/i18n/routes";
import { AndroidCta } from "@/components/AndroidCta";

/**
 * Startseite.
 *
 * Der Rhythmus wechselt bewusst von Abschnitt zu Abschnitt: Bühne mit Gerät,
 * Filmstreifen, Rasterwand, Uhrenpaar, Zeichnung neben Foto, reine Typografie.
 * Getrennt wird nur mit Abstand, ohne Linien und ohne Farbflächen – der
 * Hintergrund läuft als ein einziger Verlauf durch (siehe `.glow`).
 */
export function Home({ lang }: { lang: Lang }) {
  const copy = t(lang);
  const home = copy.home;
  const [titleTop, titleBottom] = home.title.split("\n");

  return (
    <>
      <Header lang={lang} />

      <main>
        {/* 01 — Bühne: Text, Gerät, darüber gelegt die Papierkarte */}
        <section className="sect mx-auto max-w-6xl px-5 sm:px-8">
          <div className="grid grid-cols-[minmax(0,1fr)] items-center gap-phi-l lg:grid-cols-[minmax(0,1.618fr)_minmax(0,1fr)] lg:gap-phi-m">
            <div>
              <p className="marginal reveal">{home.eyebrow}</p>
              <h1
                className="h-hero reveal mt-phi-s font-display font-extrabold tracking-[-0.04em]"
                style={{ animationDelay: "80ms" }}
              >
                {titleTop}
                <br />
                <span className="text-brass">{titleBottom}</span>
              </h1>
              <p
                className="reveal mt-phi-m max-w-md text-base leading-relaxed sm:text-lg text-cream/75"
                style={{ animationDelay: "160ms" }}
              >
                <Sentences text={home.lead} />
              </p>
              <div className="reveal mt-phi-m flex flex-wrap gap-phi-xs" style={{ animationDelay: "80ms" }}>
                <a href={APP_STORE_URL} target="_blank" rel="noreferrer" className="btn-brass">
                  <AppleMark />
                  {home.ctaPrimary}
                </a>
                <Link href={path("submit", lang)} className="btn-ghost">
                  {home.ctaSecondary}
                </Link>
              </div>
              <div className="reveal mt-phi-s" style={{ animationDelay: "100ms" }}>
                <AndroidCta lang={lang} />
              </div>
            </div>

            <div className="reveal relative mx-auto w-full max-w-md lg:mx-0 lg:max-w-none" style={{ animationDelay: "120ms" }}>
              <div className="flex justify-center lg:justify-end lg:pr-6">
                <PhoneShot
                  shot="01-home"
                  alt={home.heroShotAlt}
                  lang={lang}
                  width={296}
                  priority
                  className="rotate-[-1.2deg]"
                />
              </div>
              <Scorecard
                labels={home.scorecardLabels}
                className="relative z-10 -mt-14 w-full rotate-[1.6deg] sm:-mt-20 lg:absolute lg:bottom-[-1.5rem] lg:left-0 lg:mt-0 lg:w-[21rem]"
              />
            </div>
          </div>
        </section>

        {/* 02 — Ablauf: vier Schritte als Filmstreifen */}
        <section id="runde">
          <div className="sect mx-auto max-w-6xl px-5 sm:px-8">
            <SectionHeading title={home.roundTitle} />
            {/*
              Am Handy steht das Gerät über dem Text, ab 40rem daneben, ab
              48rem stehen die vier Schritte nebeneinander wie ein Filmstreifen.
            */}
            <ol className="mt-phi-l grid gap-phi-l md:grid-cols-4 md:gap-phi-m">
              {home.roundSteps.map((step) => (
                <li
                  key={step.shot}
                  className="grid gap-phi-m sm:grid-cols-[minmax(0,13rem)_minmax(0,1fr)] sm:items-center md:block"
                >
                  <PhoneShot shot={step.shot} alt={step.alt} lang={lang} width={260} className="w-48 sm:w-full" />
                  <div className="md:mt-phi-s">
                    <h3 className="font-display text-xl tracking-tight">{step.title}</h3>
                    <p className="mt-phi-xs text-sm leading-relaxed text-cream/65"><Sentences text={step.body} /></p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* 03 — Rasterwand mit Haarlinien */}
        <section id="funktionen">
          <div className="sect mx-auto max-w-6xl px-5 sm:px-8">
            <SectionHeading title={home.featuresTitle} />
            <ul className="mt-phi-l grid gap-x-phi-l gap-y-phi-m sm:grid-cols-2 lg:grid-cols-3">
              {home.features.map((feature) => (
                <li key={feature.title}>
                  <h3 className="font-display text-xl tracking-tight">{feature.title}</h3>
                  <p className="mt-phi-xs text-sm leading-relaxed text-cream/65"><Sentences text={feature.body} /></p>
                </li>
              ))}
            </ul>
          </div>
        </section>

        {/* 04 — Uhr: zwei kleine Geräte neben dem Text */}
        <section id="watch">
          <div className="mx-auto grid max-w-6xl items-center gap-phi-l px-5 sm:px-8  lg:grid-cols-[0.9fr_1.1fr]">
            <div className="flex items-end justify-center gap-phi-m sm:gap-phi-m lg:order-2 lg:justify-end">
              <WatchShot shot="w1-setup" alt={home.watchAlts[0]} width={188} className="mb-phi-m" />
              <WatchShot shot="w2-tracker" alt={home.watchAlts[1]} width={214} />
            </div>
            <div className="lg:order-1">
              <SectionHeading index={home.watchEyebrow} title={home.watchTitle} lead={home.watchBody} />
              <ul className="mt-phi-m space-y-phi-xs">
                {home.watchPoints.map((point) => (
                  <li key={point} className="flex items-start gap-phi-xs text-sm text-cream/75">
                    <span aria-hidden className="mt-[0.45rem] h-1.5 w-1.5 shrink-0 rounded-full bg-brass" />
                    {point}
                  </li>
                ))}
              </ul>
              <p className="mt-phi-m max-w-md text-sm leading-relaxed text-cream/55">
                <Sentences text={home.watchNote} />
              </p>
            </div>
          </div>
        </section>

        {/* 05 — GPS: gezeichnetes Loch, echtes Bild daneben */}
        <section id="gps">
          <div className="sect mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid items-center gap-phi-l lg:grid-cols-[minmax(0,1.618fr)_minmax(0,1fr)]">
              <div>
                <SectionHeading index={home.trackingEyebrow} title={home.trackingTitle} lead={home.trackingBody} />
                <ul className="mt-phi-m grid gap-x-phi-m gap-y-phi-xs sm:grid-cols-2">
                  {home.trackingPoints.map((point) => (
                    <li key={point} className="flex items-start gap-phi-xs text-sm text-cream/75">
                      <span aria-hidden className="mt-[0.45rem] h-1.5 w-1.5 shrink-0 rounded-full bg-brass" />
                      {point}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex items-center justify-center gap-phi-m sm:gap-phi-l">
                <HoleMap label={home.trackingTitle} />
                <PhoneShot
                  shot="09-schlagkarte"
                  alt={home.trackingShotAlt}
                  lang={lang}
                  width={232}
                  className="hidden sm:block"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 06 — Zahlen: Text links, zwei versetzte Geräte rechts */}
        <section id="zahlen">
          <div className="mx-auto grid max-w-6xl items-center gap-phi-l px-5 sm:px-8  lg:grid-cols-[0.95fr_1.05fr]">
            <SectionHeading title={home.statsTitle} lead={home.statsBody} />
            <div className="flex items-start justify-center gap-phi-s sm:gap-phi-m lg:justify-end">
              <PhoneShot shot="02-profil-handicap" alt={home.statsAlts[0]} lang={lang} width={240} className="mt-10" />
              <PhoneShot shot="06-statistiken-chart" alt={home.statsAlts[1]} lang={lang} width={240} />
            </div>
          </div>
        </section>

        {/* 07 — Spielformen: nur Schrift, kein Bild */}
        <section id="spielformen">
          <div className="sect mx-auto max-w-6xl px-5 sm:px-8">
            <SectionHeading
              title={home.modesTitle}
              lead={home.modesLead}
              align="center"
            />
            <div className="mt-phi-l grid gap-phi-l sm:grid-cols-2 lg:grid-cols-3 lg:gap-phi-l">
              {home.modeGroups.map((group) => (
                <div key={group.title}>
                  <h3 className="marginal">{group.title}</h3>
                  <ul className="mt-phi-s space-y-phi-xs">
                    {group.items.map(([name, sub], index) => (
                      <li key={`${name}-${index}`} className="flex items-baseline gap-phi-xs">
                        <span className="font-display text-lg leading-tight tracking-tight">{name}</span>
                        {sub ? <span className="text-xs text-cream/55">{sub}</span> : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
            <p className="mt-phi-l text-center text-sm text-cream/55">{home.modesFooter}</p>
          </div>
        </section>

        {/* 08 — Preise */}
        <section id="preise">
          <div className="mx-auto grid max-w-6xl gap-phi-l px-5 sm:px-8  lg:grid-cols-[1.05fr_0.95fr]">
            <div>
              <SectionHeading title={home.priceTitle} lead={home.priceFree} />
              <dl className="mt-phi-m space-y-phi-m">
                {home.pricePlans.map((plan) => (
                  <div key={plan.title} className="grid gap-1 sm:grid-cols-[10rem_1fr] sm:gap-phi-m">
                    <dt className="font-display text-lg tracking-tight text-brass-soft">{plan.title}</dt>
                    <dd className="text-sm leading-relaxed text-cream/65"><Sentences text={plan.body} /></dd>
                  </div>
                ))}
              </dl>
              <p className="mt-phi-m text-sm text-cream/55"><Sentences text={home.priceNote} /></p>
            </div>
            <div className="flex justify-center lg:justify-end">
              <PhoneShot shot="12-training" alt={home.priceShotAlt} lang={lang} width={268} />
            </div>
          </div>
        </section>

        {/* 09 — Anlagen */}
        <section id="courses">
          <div className="sect mx-auto max-w-6xl px-5 sm:px-8">
            <div className="grid gap-phi-l lg:grid-cols-[minmax(0,1fr)_minmax(0,1.618fr)]">
              <SectionHeading title={home.coursesTitle} lead={home.coursesBody} />
              <div>
                <dl className="space-y-phi-m">
                  {home.coursesPoints.map((point) => (
                    <div key={point.title} className="grid gap-1 sm:grid-cols-[10rem_1fr] sm:gap-phi-m">
                      <dt className="font-display text-lg tracking-tight text-brass-soft">{point.title}</dt>
                      <dd className="text-sm leading-relaxed text-cream/65"><Sentences text={point.body} /></dd>
                    </div>
                  ))}
                </dl>
                <div className="mt-phi-m flex flex-wrap gap-phi-xs">
                  <Link href={path("submit", lang)} className="btn-brass">
                    {home.coursesCta}
                  </Link>
                  <Link href={path("directory", lang)} className="btn-ghost">
                    {home.directoryCta}
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* 10 — Schluss */}
        <section>
          <div className="mx-auto max-w-6xl px-5 py-16 text-center sm:px-8 sm:py-24">
            <h2 className="mx-auto max-w-2xl font-display text-3xl leading-[1.08] tracking-[-0.03em] sm:text-4xl">
              {home.closingTitle}
            </h2>
            <p className="mt-phi-s text-cream/70"><Sentences text={home.closingBody} /></p>
            <p className="mt-phi-m">
              <a href={APP_STORE_URL} target="_blank" rel="noreferrer" className="btn-brass">
                <AppleMark />
                {home.ctaPrimary}
              </a>
            </p>
            <div className="mt-phi-s">
              <AndroidCta lang={lang} align="center" />
            </div>
            <p className="mt-phi-m text-xs text-cream/60">{home.closingNote}</p>
          </div>
        </section>
      </main>

      <Footer lang={lang} />
    </>
  );
}

function AppleMark() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden className="h-4 w-4" fill="currentColor">
      <path d="M16.4 12.8c0-2.3 1.9-3.4 2-3.5-1.1-1.6-2.8-1.8-3.4-1.8-1.4-.1-2.8.9-3.5.9-.7 0-1.8-.9-3-.8-1.5 0-2.9.9-3.7 2.3-1.6 2.7-.4 6.8 1.1 9 .8 1.1 1.6 2.3 2.8 2.2 1.1 0 1.6-.7 2.9-.7 1.3 0 1.7.7 2.9.7 1.2 0 2-1.1 2.7-2.2.9-1.2 1.2-2.5 1.2-2.5s-2.4-.9-2.4-3.6zM14.2 5.9c.6-.8 1-1.8.9-2.9-.9 0-2 .6-2.6 1.4-.6.7-1.1 1.7-.9 2.8 1 0 2-.5 2.6-1.3z" />
    </svg>
  );
}
