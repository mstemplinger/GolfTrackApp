import Image from "next/image";
import Link from "next/link";
import { APP_STORE_URL, alternatePath, path, type Lang, type RouteKey } from "@/i18n/routes";
import { t } from "@/i18n/content";
import { outfit } from "@/lib/fonts";

/**
 * Logo: das Zeichen der App plus der Schriftzug „GolfTrack“ (Outfit SemiBold,
 * das „o“ ist der Golfball aus dem Icon, f und T sind verbunden).
 *
 * Zwei Dateien statt einer: Das Icon gibt es nur als PNG, der Schriftzug ist
 * ein SVG und bleibt in jeder Größe scharf.
 *
 * Quellen: `GolfTrackApp/Assets.xcassets/AppLogo.imageset/AppLogo.png` und
 * `public/golftrack-wortmarke.svg`, erzeugt von `marketing/logo/build.py`.
 */
export function LogoLockup() {
  return (
    <>
      <Image
        src="/logo.png"
        alt=""
        aria-hidden
        width={192}
        height={192}
        sizes="36px"
        className="h-9 w-9 shrink-0 rounded-[0.6rem]"
        priority
      />
      <Image
        src="/golftrack-wortmarke.svg"
        alt="GolfTrack"
        width={909}
        height={166}
        // Unter 360 px (iPhone SE 1) stieße der Schriftzug an die Knöpfe der Kopfleiste – dort nur das Icon.
        className="h-[1.3rem] w-auto max-[359px]:hidden"
        priority
      />
    </>
  );
}

export function Wordmark({ lang, className = "" }: { lang: Lang; className?: string }) {
  return (
    <Link href={path("home", lang)} aria-label="GolfTrack" className={`tap shrink-0 gap-2.5 ${className}`}>
      <LogoLockup />
    </Link>
  );
}

const NAV: { key: RouteKey; label: (l: Lang) => string; langs?: Lang[] }[] = [
  { key: "directory", label: (l) => t(l).nav.directory },
  { key: "submit", label: (l) => t(l).nav.submit },
  // Nur im deutschen Menü: die Seite dahinter gibt es nicht auf Englisch.
  { key: "advertise", label: (l) => t(l).nav.advertise, langs: ["de"] },
  { key: "support", label: (l) => t(l).nav.support },
];

/**
 * Kopfleiste. Die Höhe bleibt über alle Breiten gleich; ab 64rem stehen die
 * Verweise nebeneinander, darunter liegen sie hinter einem Menüknopf. Das
 * Menü ist ein `details`-Element und braucht deshalb kein Skript.
 */
export function Header({
  lang,
  current,
  langSwitch = true,
}: {
  lang: Lang;
  current?: RouteKey;
  /** Aus im Spielbereich: der hat eine eigene Sprachleiste mit allen sieben Sprachen. */
  langSwitch?: boolean;
}) {
  const copy = t(lang);
  const langHref = current ? alternatePath(current, lang) : alternatePath("home", lang);

  // Deckend, nicht durchscheinend: Bei 85 % Deckkraft lief der Inhalt beim
  // Scrollen sichtbar hinter der Leiste durch. Das obere Polster reicht in die
  // Statusleiste hinein, seit die Seite mit `viewport-fit=cover` bis dort
  // hinaufgeht.
  return (
    <header className="sticky top-0 z-50 border-b rule bg-[#0a1d12] pt-[env(safe-area-inset-top)]">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-2.5 sm:px-8">
        <Wordmark lang={lang} />

        <nav aria-label={copy.nav.menu} className="hidden items-center gap-7 whitespace-nowrap text-sm text-cream/75 lg:flex">
          {NAV.filter((item) => !item.langs || item.langs.includes(lang)).map((item) => (
            <Link
              key={item.key}
              href={path(item.key, lang)}
              className={`tap transition-colors hover:text-brass ${current === item.key ? "text-brass" : ""}`}
            >
              {item.label(lang)}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-1 sm:gap-3">
          {langSwitch ? (
            <Link
              href={langHref}
              hrefLang={lang === "de" ? "en" : "de"}
              className="tap hidden px-2 text-xs uppercase tracking-[0.16em] text-cream/60 transition-colors hover:text-brass lg:inline-flex"
            >
              {copy.nav.langSwitch}
            </Link>
          ) : null}

          <Link href={path("android", lang)} className="btn-brass min-h-11 whitespace-nowrap !px-4 !py-2 text-sm">
            <span className="xl:hidden">APK</span>
            <span className="hidden xl:inline">{copy.nav.androidDownload}</span>
          </Link>

          <a
            href={APP_STORE_URL}
            className="btn-brass min-h-11 whitespace-nowrap !px-4 !py-2 text-sm"
            target="_blank"
            rel="noreferrer"
          >
            <span className="sm:hidden">App</span>
            <span className="hidden sm:inline xl:hidden">App Store</span>
            <span className="hidden xl:inline">{copy.nav.appStore}</span>
          </a>

          {/*
            Menü: klappt wie eine Fahne auf, die Einträge rollen nacheinander
            herein, unten rollt ein Ball ins Loch. Das Symbol wird beim Öffnen
            zur Fahne. Reine CSS-Animation (`.nav-menu` in globals.css).
          */}
          <details className="nav-menu relative lg:hidden">
            <summary
              className="tap cursor-pointer list-none px-2 text-cream/75 transition-colors hover:text-brass"
              aria-label={copy.nav.menu}
            >
              <span className="relative block h-6 w-6">
                <svg viewBox="0 0 24 24" aria-hidden className="nav-menu-burger absolute inset-0" fill="none" stroke="currentColor" strokeWidth="1.7">
                  <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
                </svg>
                <svg viewBox="0 0 24 24" aria-hidden className="nav-menu-flag absolute inset-0 text-brass" fill="none">
                  <ellipse cx="9" cy="20.5" rx="5" ry="1.4" fill="currentColor" opacity="0.35" />
                  <path d="M9 20.5V3.5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
                  <path className="nav-menu-cloth" d="M9.8 3.8l9 3.6-9 3.6z" fill="currentColor" />
                </svg>
              </span>
            </summary>
            <div
              className={`nav-menu-panel ${outfit.className} absolute right-0 top-[calc(100%+0.7rem)] z-50 w-60 overflow-hidden rounded-sm border rule bg-[#0a1d12]/97 p-2 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.9)] backdrop-blur-md`}
            >
              <ul className="divide-y divide-brass/15">
                {[
                  ...NAV.filter((item) => !item.langs || item.langs.includes(lang)).map((item) => ({
                    key: item.key as string,
                    href: path(item.key, lang),
                    label: item.label(lang),
                    active: current === item.key,
                    hrefLang: undefined as Lang | undefined,
                  })),
                  { key: "api", href: path("api", lang), label: copy.nav.api, active: current === "api", hrefLang: undefined },
                  ...(langSwitch
                    ? [{ key: "lang", href: langHref, label: copy.nav.langSwitch, active: false, hrefLang: (lang === "de" ? "en" : "de") as Lang }]
                    : []),
                ].map((entry, index) => (
                  <li key={entry.key} className="nav-menu-item" style={{ ["--i" as string]: index }}>
                    <Link
                      href={entry.href}
                      hrefLang={entry.hrefLang}
                      className={`tap w-full gap-2.5 px-3 text-[0.98rem] tracking-[-0.01em] transition-colors hover:text-brass ${
                        entry.active ? "text-brass" : "text-cream/85"
                      }`}
                    >
                      <span aria-hidden className={`nav-menu-dot h-1.5 w-1.5 shrink-0 rounded-full ${entry.active ? "bg-brass" : "bg-cream/25"}`} />
                      {entry.label}
                    </Link>
                  </li>
                ))}
              </ul>
              <svg viewBox="0 0 220 30" aria-hidden className="mt-1 block h-[30px] w-full">
                <path d="M6 24.5H214" stroke="currentColor" className="text-brass/25" strokeWidth="1" />
                <ellipse cx="186" cy="24.5" rx="7" ry="2.2" fill="#020805" />
                <g className="nav-menu-pin">
                  <path d="M186 24V4" stroke="#efe6cf" strokeOpacity="0.8" strokeWidth="1.2" strokeLinecap="round" />
                  <path className="nav-menu-cloth" d="M186.6 4.2l13 4.6-13 4.6z" fill="var(--color-brass)" />
                </g>
                <g className="nav-menu-ball">
                  <circle cx="16" cy="20.6" r="3.9" fill="#f6f1e3" />
                  <circle cx="15" cy="19.6" r="0.55" fill="#0a1d12" opacity="0.25" />
                  <circle cx="17.2" cy="21.2" r="0.55" fill="#0a1d12" opacity="0.25" />
                </g>
              </svg>
            </div>
          </details>
        </div>
      </div>
    </header>
  );
}

export function Footer({ lang }: { lang: Lang }) {
  const copy = t(lang);
  const year = new Date().getFullYear();
  return (
    <footer className="mt-24 border-t rule bg-black/20 pb-[env(safe-area-inset-bottom)]">
      <div className="mx-auto grid max-w-6xl gap-8 px-5 py-14 sm:px-8 md:grid-cols-[1.4fr_1fr_1fr_1fr] md:gap-10">
        <div>
          <Wordmark lang={lang} />
          <p className="mt-4 max-w-xs text-sm leading-relaxed text-cream/60">{copy.footer.tagline}</p>
          <p className="mt-4 text-xs text-cream/60">{copy.footer.madeIn}</p>
        </div>
        <FooterColumn title={copy.footer.product}>
          <FooterLink href={APP_STORE_URL} external>
            {copy.nav.appStore}
          </FooterLink>
          <FooterLink href={path("android", lang)}>{copy.nav.android}</FooterLink>
          <FooterLink href={path("directory", lang)}>{copy.nav.directory}</FooterLink>
          <FooterLink href={path("support", lang)}>{copy.nav.support}</FooterLink>
        </FooterColumn>
        <FooterColumn title={copy.footer.forCourses}>
          <FooterLink href={path("submit", lang)}>{copy.nav.submit}</FooterLink>
          <FooterLink href={path("api", lang)}>{copy.nav.api}</FooterLink>
        </FooterColumn>
        <FooterColumn title={copy.footer.legal}>
          <FooterLink href={path("imprint", lang)}>{copy.legal.imprintTitle}</FooterLink>
          <FooterLink href={path("privacy", lang)}>{copy.legal.privacyTitle}</FooterLink>
        </FooterColumn>
      </div>
      <div className="border-t rule">
        <p className="mx-auto max-w-6xl px-5 py-5 text-xs text-cream/60 sm:px-8">
          © {year} Tobias Aufschläger · GolfTrack
        </p>
      </div>
    </footer>
  );
}

function FooterColumn({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h2 className="marginal mb-1">{title}</h2>
      <ul className="divide-y rule border-t rule md:divide-y-0 md:border-0">{children}</ul>
    </div>
  );
}

function FooterLink({
  href,
  children,
  external,
}: {
  href: string;
  children: React.ReactNode;
  external?: boolean;
}) {
  const style = "tap text-sm text-cream/70 transition-colors hover:text-brass";
  return (
    <li>
      {external ? (
        <a href={href} target="_blank" rel="noreferrer" className={style}>
          {children}
        </a>
      ) : (
        <Link href={href} className={style}>
          {children}
        </Link>
      )}
    </li>
  );
}

/**
 * Kopf einer Unterseite.
 *
 * Alle Seiten benutzen dieselbe Hülle (`max-w-6xl`), damit die linke Kante
 * über die ganze Website an derselben Stelle liegt. Die Zeilenlänge wird an
 * den Kindern begrenzt, nicht an der Hülle.
 */
export function PageHeader({
  index,
  title,
  lead,
}: {
  index: string;
  title: string;
  lead?: string;
}) {
  return (
    <div className="border-b rule">
      <div className="mx-auto max-w-6xl px-5 py-14 sm:px-8 sm:py-16">
        <p className="marginal">{index}</p>
        <h1 className="mt-3 max-w-3xl font-display text-[clamp(2.1rem,5vw,3.4rem)] font-extrabold leading-[1.0] tracking-[-0.035em]">
          {title}
        </h1>
        {lead ? <p className="mt-4 max-w-2xl leading-relaxed text-cream/70">{lead}</p> : null}
      </div>
    </div>
  );
}

/**
 * Abschnittsüberschrift mit Nummer am Rand, wie in einem Heft.
 * `align` bestimmt, ob der Block links steht oder mittig – damit nicht jeder
 * Abschnitt gleich aussieht.
 */
export function SectionHeading({
  index,
  title,
  lead,
  align = "left",
  className = "",
}: {
  index: string;
  title: string;
  lead?: string;
  align?: "left" | "center";
  className?: string;
}) {
  const centred = align === "center";
  return (
    <div className={`${centred ? "mx-auto max-w-2xl text-center" : "max-w-2xl"} ${className}`}>
      <p className="marginal">{index}</p>
      <h2 className="mt-3 font-display text-3xl leading-[1.08] tracking-[-0.03em] sm:text-4xl">{title}</h2>
      {lead ? (
        <p className="mt-4 leading-relaxed text-cream/70">
          <Sentences text={lead} />
        </p>
      ) : null}
    </div>
  );
}

/**
 * Jeder Satz auf eine eigene Zeile. Getrennt wird nur, wenn nach dem
 * Satzzeichen ein Großbuchstabe oder eine Ziffer folgt – „z. B.“ bleibt so
 * zusammen.
 */
export function Sentences({ text }: { text: string }) {
  const parts = text.split(/(?<=[.!?])\s+(?=[A-ZÄÖÜ0-9„"])/);
  if (parts.length < 2) return <>{text}</>;
  return (
    <>
      {parts.map((sentence, index) => (
        <span key={index} className="block">
          {sentence}
        </span>
      ))}
    </>
  );
}
