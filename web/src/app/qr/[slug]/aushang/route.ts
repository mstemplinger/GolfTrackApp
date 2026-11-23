import { readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import QRCode from "qrcode";
import { getCourse } from "@/lib/courses";
import { PLAY_URL } from "@/i18n/routes";
import { aushangHtml, spracheAusListe, vorauswahl } from "@/lib/aushang";
import { PRINT_LOOKS, printFontFaces } from "@/lib/printThemes";

/**
 * Der mehrsprachige Gäste-Aushang als PDF.
 *
 * `/qr/<kennung>/aushang?sprache=de&sprache=it` – die Sprachen kommen aus dem
 * Formular im Katalog. Ohne Angabe gilt die Landessprache plus Deutsch und
 * Englisch. Eine Sprache ergibt ein Hochformat, mehrere Querblätter (siehe
 * `lib/aushang.ts`).
 *
 * Farben, Schrift und Zierde folgen dem Theme der Anlage (Portal-Reiter
 * „Erscheinungsbild“); der QR-Code steht immer dunkel auf hellem Feld.
 *
 * Gedruckt wird mit Headless-Chrome. Fehlt der auf dem Server, kommt dasselbe
 * Blatt als HTML mit Druckknopf – „Als PDF speichern“ im Druckdialog liefert
 * dann das gleiche Ergebnis.
 */
export async function GET(request: Request, ctx: RouteContext<"/qr/[slug]/aushang">) {
  const { slug } = await ctx.params;
  const course = await getCourse(slug);
  if (!course || course.status !== "approved") {
    return Response.json({ error: "not_found" }, { status: 404 });
  }

  const params = new URL(request.url).searchParams;
  const gewaehlt = spracheAusListe(params.getAll("sprache"));
  const sprachen = gewaehlt.length ? gewaehlt : vorauswahl(course.country);

  const look = PRINT_LOOKS[course.theme];
  const link = `${PLAY_URL}/p/${course.slug}`;
  const qrDataUrl = await QRCode.toDataURL(link, {
    errorCorrectionLevel: "M",
    margin: 1,
    width: 900,
    color: { dark: look.qrDark, light: look.qrLight },
  });

  const daten = {
    name: course.name,
    ort: course.location,
    bahnen: course.holes,
    art: course.kind === "golf" ? ("golf" as const) : ("minigolf" as const),
    link,
    qrDataUrl,
    logoDataUrl: await logoDataUrl(),
    sprachen,
    theme: course.theme,
    schriften: await printFontFaces(look),
  };

  const datei = `GolfTrack-Aushang-${course.slug}-${sprachen.join("-").toUpperCase()}`;

  try {
    const pdf = await alsPdf(aushangHtml(daten));
    return new Response(new Uint8Array(pdf), {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${datei}.pdf"`,
        "Cache-Control": "private, max-age=600",
      },
    });
  } catch (fehler) {
    console.error("aushang: PDF fehlgeschlagen, liefere HTML", fehler);
    return new Response(aushangHtml({ ...daten, druckknopf: true }), {
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
}

async function alsPdf(html: string): Promise<Uint8Array> {
  // Erst hier laden: Chrome startet nur, wenn wirklich jemand druckt.
  const { default: puppeteer } = await import("puppeteer");
  // Der Dienst läuft als Nutzer golftrack, erbt aber von pm2 HOME=/root. Dort
  // darf er nicht schreiben, und Chromes Absturzmelder bricht dann den Start ab
  // („chrome_crashpad_handler: --database is required“) – die Route lieferte
  // still nur noch HTML. Deshalb ein eigener, beschreibbarer Ordner.
  const chromeHome = path.join(tmpdir(), "golftrack-chrome");
  const browser = await puppeteer.launch({
    // Ohne diese Schalter verweigert Chrome auf dem Server den Start.
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
    env: { ...process.env, XDG_CONFIG_HOME: chromeHome, XDG_CACHE_HOME: chromeHome },
  });
  try {
    const page = await browser.newPage();
    await page.setContent(html, { waitUntil: "load" });
    // Eingebettete Schriften (Neon, Abenteuer) lädt Chrome erst bei Bedarf –
    // ohne dieses Warten druckt er womöglich noch die Rückfallschrift.
    await page.evaluate(async () => {
      await document.fonts.ready;
    });
    // Seitenmaße kommen aus @page im Dokument.
    return await page.pdf({ printBackground: true, preferCSSPageSize: true });
  } finally {
    await browser.close();
  }
}

async function logoDataUrl(): Promise<string | null> {
  try {
    const bytes = await readFile(path.join(process.cwd(), "public", "logo.png"));
    return `data:image/png;base64,${bytes.toString("base64")}`;
  } catch {
    return null;
  }
}
