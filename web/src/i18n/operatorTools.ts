/**
 * Texte der Werkzeuge im Betreiber-Portal: Reiter je Platz, Gäste-Aushang,
 * Werbung in der Zählkarte und Werbemittel. Eigene Datei neben
 * `operator.ts`, damit die Statistik-Texte übersichtlich bleiben.
 */
import type { PrintItem } from "@/lib/printItems";
import type { OperatorLang } from "./operator";
import type { CourseTheme } from "@/lib/courseThemes";

export type CourseTab = "stats" | "players" | "live" | "sign" | "ads" | "print" | "rules" | "look";

export interface FormCopy {
  contact: string;
  name: string;
  email: string;
  phone: string;
  phoneHint: string;
  required: string;
  sending: string;
  invalid: string;
  failed: string;
  nameError: string;
  emailError: string;
}

export interface SignCopy {
  title: string;
  intro: string;
  languages: string;
  languagesHint: string;
  download: string;
  preparing: string;
  codeTitle: string;
  codeLeadsTo: string;
  tryIt: string;
  codeSvg: string;
  codePng: string;
  codeHint: string;
  notApproved: string;
  tipsTitle: string;
  tips: string[];
  langNames: Record<string, string>;
}

export interface AdsCopy {
  title: string;
  intro: string;
  mine: string;
  status: { draft: string; active: string; scheduled: (date: string) => string; ended: string; paused: string };
  onCourse: (name: string) => string;
  around: (km: number, name: string) => string;
  views: string;
  taps: string;
  last30: string;
  newTitle: string;
  newIntro: string;
  where: string;
  targetCourse: (name: string) => string;
  targetCourseHint: string;
  targetRadius: (name: string) => string;
  targetRadiusHint: string;
  noCoordinates: string;
  radiusLabel: (km: number) => string;
  radiusAria: string;
  reach: (n: number, km: number) => string;
  reachNone: (km: number) => string;
  andMore: (n: number) => string;
  split: (golf: number, minigolf: number) => string;
  ownCourse: string;
  duration: string;
  months: (n: number) => string;
  content: string;
  headline: string;
  subline: string;
  chars: (n: number, max: number) => string;
  link: string;
  linkHint: string;
  image: string;
  imageHint: string;
  advertiser: string;
  advertiserHint: string;
  note: string;
  noteHint: string;
  price: string;
  perMonth: string;
  total: (months: string, total: string) => string;
  discount: (percent: number) => string;
  operatorDiscount: (percent: number) => string;
  minimum: string;
  priceNote: string;
  terms: string;
  termsLink: string;
  submit: string;
  done: string;
  doneText: string;
  another: string;
  preview: string;
  previewHint: string;
  adLabel: string;
  errTitle: string;
  errUrl: string;
  errNoCourses: string;
  errTooMany: string;
  errNoLocation: string;
  errNotApproved: string;
}

export interface PrintCopy {
  title: string;
  introGolf: string;
  introMinigolf: string;
  columns: string;
  columnsText: string;
  fenceTee: string;
  fenceRange: string;
  fenceText: string;
  what: string;
  pickOne: string;
  items: Record<PrintItem, string>;
  message: string;
  messageHint: string;
  nonBinding: string;
  submit: string;
  done: string;
  doneText: string;
  another: string;
  writeDirectly: (email: string) => string;
}

export interface RulesCopy {
  title: string;
  intro: string;
  sectionScoring: string;
  maxStrokes: string;
  maxStrokesHint: string;
  noLimit: string;
  pars: string;
  parsHint: string;
  lane: (n: number) => string;
  sectionLanes: string;
  closedLanes: string;
  closedLanesHint: string;
  startAnyLane: string;
  startAnyLaneHint: string;
  sectionGroup: string;
  maxPlayers: string;
  maxPlayersHint: string;
  tieBreak: string;
  tieShared: string;
  tieAces: string;
  playMinutes: string;
  playMinutesHint: string;
  houseRules: string;
  houseRulesHint: string;
  housePlaceholder: string;
  sectionReward: string;
  rewardIntro: string;
  rewardEnabled: string;
  rewardText: string;
  rewardPlaceholder: string;
  rewardHint: string;
  /** Wie lange der Code nach Rundenende gilt – Auswahlfeld. */
  rewardValid: string;
  rewardValidHint: string;
  rewardValidNone: string;
  rewardValidDay: string;
  /** Auswahl in Minuten: „15 Minuten“, „1 Stunde“, „24 Stunden“ */
  rewardValidMinutes: (minutes: number) => string;
  todayCode: string;
  todayCodeHint: string;
  save: string;
  saving: string;
  saved: string;
  failed: string;
  invalid: string;
  liveNote: string;
  tryIt: string;
}

/** Reiter „Erscheinungsbild“: Theme der Zählkarte (lib/courseThemes.ts). */
export interface LookCopy {
  title: string;
  intro: string;
  choose: string;
  themes: Record<CourseTheme, { name: string; text: string }>;
  active: string;
  preview: string;
  previewTitle: (hole: number, holes: number) => string;
  previewTotal: (n: number) => string;
  previewBack: string;
  previewNext: string;
  note: string;
  save: string;
  saving: string;
  saved: string;
  failed: string;
  tryIt: string;
}

export interface OperatorToolsCopy {
  tabs: Record<CourseTab, string>;
  tabsLabel: string;
  form: FormCopy;
  sign: SignCopy;
  ads: AdsCopy;
  print: PrintCopy;
  rules: RulesCopy;
  look: LookCopy;
  titleSign: string;
  titleAds: string;
  titlePrint: string;
  titleRules: string;
  titleLook: string;
  toSign: string;
  /** Pop-up unten rechts bei ungespeicherten Änderungen. */
  unsaved: { message: string; undo: string; save: string; saving: string };
}

const de: OperatorToolsCopy = {
  tabs: { stats: "Statistik", players: "Auf dem Platz", live: "Codes", sign: "Aushang", ads: "Werbung", print: "Werbemittel", rules: "Spielregeln", look: "Erscheinungsbild" },
  tabsLabel: "Bereiche dieses Platzes",
  form: {
    contact: "Kontakt",
    name: "Name",
    email: "E-Mail",
    phone: "Telefon",
    phoneHint: "Freiwillig – manches klärt ein Anruf schneller.",
    required: "Pflichtfeld",
    sending: "Wird geschickt …",
    invalid: "Bitte die markierten Felder prüfen.",
    failed: "Das hat nicht geklappt. Bitte später noch einmal versuchen.",
    nameError: "Bitte einen Namen angeben.",
    emailError: "Bitte eine gültige Mailadresse angeben.",
  },
  sign: {
    title: "Gäste-Aushang",
    intro:
      "Ein Blatt für den ersten Abschlag, die Kasse oder den Eingang. Gäste scannen den Code und zählen ihre Runde – in der App, im App Clip ohne Installation oder direkt im Browser. Jede gemeldete Runde fließt in Ihre Statistik.",
    languages: "Sprachen auf dem Aushang",
    languagesHint:
      "Eine Sprache: A4 hoch. Zwei oder drei: A4 quer nebeneinander. Mehr: auf mehrere Blätter verteilt.",
    download: "PDF herunterladen",
    preparing: "PDF wird erstellt …",
    codeTitle: "Ihr QR-Code",
    codeLeadsTo: "Führt zu",
    tryIt: "Ausprobieren",
    codeSvg: "QR-Code als SVG",
    codePng: "QR-Code als PNG",
    codeHint: "Für eigene Schilder, Flyer oder Ihre Website. Der Code bleibt immer gleich.",
    notApproved:
      "Ihr Platz ist noch nicht freigegeben. Sobald er im Verzeichnis steht, gibt es hier Aushang und QR-Code.",
    tipsTitle: "So kommen mehr Runden zusammen",
    tips: [
      "Am ersten Abschlag bzw. an Bahn 1 aufhängen – dort, wo die Runde beginnt.",
      "Einen zweiten an Kasse oder Schlägerausgabe: Dort haben Gäste das Handy ohnehin in der Hand.",
      "Laminiert oder in einer Klarsichthülle hält er Regen und Sonne aus.",
    ],
    langNames: {
      de: "Deutsch",
      en: "Englisch",
      it: "Italienisch",
      fr: "Französisch",
      es: "Spanisch",
      pl: "Polnisch",
      cz: "Tschechisch",
    },
  },
  ads: {
    title: "Werbung in der Zählkarte",
    intro:
      "Während der ganzen Runde steht unter den Spielernamen eine Anzeige: Bild, Überschrift, eine Zeile Text und ein Ziel beim Antippen. Gut für Restaurant, Pro-Shop, Turniere oder Kurse.",
    mine: "Ihre Anzeigen",
    status: {
      draft: "In Prüfung",
      active: "Läuft",
      scheduled: (d) => `Ab ${d}`,
      ended: "Abgelaufen",
      paused: "Nicht geschaltet",
    },
    onCourse: (name) => `Nur auf ${name}`,
    around: (km, name) => `Umkreis ${km} km um ${name}`,
    views: "Einblendungen",
    taps: "Antipper",
    last30: "letzte 30 Tage",
    newTitle: "Neue Anzeige anfragen",
    newIntro:
      "Als Platzbetreiber zahlen Sie nur die Hälfte. Unverbindlich – geschaltet wird erst, wenn wir Text, Laufzeit und Preis per Mail bestätigt haben.",
    where: "Wo soll sie laufen?",
    targetCourse: (name) => `Nur auf ${name}`,
    targetCourseHint: "Ihre Gäste sehen sie während ihrer Runde.",
    targetRadius: (name) => `Im Umkreis um ${name}`,
    targetRadiusHint: "Auch Spieler auf den Plätzen ringsum sehen sie – damit sie mal bei Ihnen vorbeikommen.",
    noCoordinates: "Für Ihren Platz ist keine Lage hinterlegt – der Umkreis geht deshalb nicht.",
    radiusLabel: (km) => `Umkreis: ${km} km`,
    radiusAria: "Umkreis in Kilometern",
    reach: (n, km) => `${n} ${n === 1 ? "Platz" : "Plätze"} im Umkreis von ${km} km`,
    reachNone: (km) => `In ${km} km liegt kein eingetragener Platz – größeren Umkreis wählen.`,
    andMore: (n) => `und ${n} weitere`,
    split: (g, m) => `${g} Golf, ${m} Minigolf`,
    ownCourse: "Ihr Platz",
    duration: "Laufzeit",
    months: (n) => (n === 1 ? "1 Monat" : `${n} Monate`),
    content: "Was in der Anzeige steht",
    headline: "Überschrift",
    subline: "Zeile darunter",
    chars: (n, max) => `${n}/${max} Zeichen`,
    link: "Ziel beim Antippen",
    linkHint: "Website, Speisekarte oder Turnieranmeldung. Leer lassen, wenn es nichts zu öffnen gibt.",
    image: "Bild",
    imageHint: "Adresse eines quadratischen Bildes. Haben Sie keines, melden wir uns.",
    advertiser: "Wer wirbt",
    advertiserHint: "Der Name, der auf der Rechnung steht.",
    note: "Anmerkung",
    noteHint: "Wunschzeitraum, Fragen, alles was sonst noch dazugehört.",
    price: "Richtpreis",
    perMonth: "/ Monat",
    total: (months, total) => `${months}: ${total}`,
    discount: (p) => `−${p} % Laufzeitrabatt`,
    operatorDiscount: (p) => `−${p} % Betreiberrabatt`,
    minimum: "Mindestpreis",
    priceNote: "Netto, zzgl. MwSt. Verbindlich wird der Preis mit unserer Antwort.",
    terms: "Für eine Buchung gelten die",
    termsLink: "Bedingungen für Werbekunden",
    submit: "Anfrage schicken",
    done: "Anfrage ist da",
    doneText: "Wir melden uns per Mail – meist innerhalb von zwei Tagen. Bis dahin steht sie unter „Ihre Anzeigen“ als „In Prüfung“.",
    another: "Weitere Anzeige anfragen",
    preview: "So sieht es aus",
    previewHint:
      "So steht die Anzeige während der Runde unter den Spielernamen. Wer GolfTrack Pro hat, sieht die Fläche nicht.",
    adLabel: "Anzeige",
    errTitle: "Mindestens 2 Zeichen.",
    errUrl: "Bitte eine vollständige Adresse mit https:// angeben.",
    errNoCourses: "In diesem Umkreis liegt noch kein Platz – bitte einen größeren wählen.",
    errTooMany: "Es liegen schon mehrere offene Anfragen von Ihnen vor. Wir melden uns – danach geht es weiter.",
    errNoLocation: "Für Ihren Platz ist keine Lage hinterlegt – bitte „Nur auf diesem Platz“ wählen.",
    errNotApproved: "Ihr Platz ist noch nicht freigegeben – Werbung gibt es erst danach.",
  },
  print: {
    title: "Werbemittel für Ihren Platz",
    introGolf:
      "Werbesäulen fürs Clubhaus, eine Plane für den Zaun am ersten Abschlag, Plakate und Flyer – alle mit dem QR-Code, der Ihre Spieler direkt zur Scorekarte bringt. Wir melden uns mit Vorschlag, Lieferzeit und Konditionen.",
    introMinigolf:
      "Eine Werbesäule für den Eingang im Look Ihrer Zählkarte (klassisch, Schwarzlicht oder Abenteuer), dazu Plakate und Flyer für die Kasse – alle mit dem QR-Code, der Ihre Gäste direkt zur Zählkarte bringt. Wir melden uns mit Vorschlag, Lieferzeit und Konditionen.",
    columns: "Werbesäulen",
    columnsText: "Stabile Wellpappe, vorne und hinten bedruckt. Stehen ohne Sockel und ohne Strom.",
    fenceTee: "Bauzaunplane Abschlag",
    fenceRange: "Bauzaunplane Driving Range",
    fenceText: "340 × 173 cm mit Ösen – passt an jeden Standard-Bauzaun.",
    what: "Was darf es sein?",
    pickOne: "Bitte mindestens ein Werbemittel wählen.",
    items: {
      "saeule-golf": "Werbesäule Golf · 60 × 200 cm",
      "saeule-minigolf": "Werbesäule Minigolf · 60 × 180 cm",
      "saeule-lernen": "Werbesäule Golf lernen · 50 × 155 cm",
      "saeule-neon": "Werbesäule Schwarzlicht · 60 × 180 cm",
      "saeule-abenteuer": "Werbesäule Abenteuer · 60 × 180 cm",
      "plane-abschlag": "Bauzaunplane Abschlag · 340 × 173 cm",
      "plane-range": "Bauzaunplane Driving Range · 340 × 173 cm",
      plakate: "Plakate und Flyer",
    },
    message: "Nachricht",
    messageHint: "Wo soll es stehen oder hängen? Stückzahl, Wunschtermin, Fragen.",
    nonBinding: "Unverbindlich. Die Anfrage geht per Mail an uns, wir antworten an Ihre Adresse.",
    submit: "Werbemittel anfragen",
    done: "Anfrage ist da",
    doneText: "Wir melden uns per Mail – meist innerhalb von zwei Tagen – mit einem Vorschlag für Ihren Platz.",
    another: "Noch etwas anfragen",
    writeDirectly: (email) => `Bitte schreiben Sie uns direkt an ${email}.`,
  },
  rules: {
    title: "Spielregeln",
    intro: "So zählt die Zählkarte auf Ihrer Anlage. Änderungen gelten sofort für neue Runden im Browser; App und App Clip folgen mit dem nächsten Update.",
    sectionScoring: "Wertung",
    maxStrokes: "Höchstschläge je Bahn",
    maxStrokesHint: "Wer dann nicht eingelocht hat, bekommt einen Punkt mehr – bei 6 also 7.",
    noLimit: "Keine Grenze",
    pars: "Par je Bahn",
    parsHint: "Leer lassen, wenn Ihre Anlage kein Par hat. Mit Par sehen Gäste, wie sie zum Par liegen.",
    lane: (n) => `Bahn ${n}`,
    sectionLanes: "Bahnen",
    closedLanes: "Gesperrte Bahnen",
    closedLanesHint: "Angehakte Bahnen überspringt die Zählkarte – etwa bei Reparatur oder im Winter.",
    startAnyLane: "Start an beliebiger Bahn",
    startAnyLaneHint: "Gruppen wählen ihre Startbahn und spielen im Kreis – praktisch, wenn viel los ist.",
    sectionGroup: "Gruppe und Spielzeit",
    maxPlayers: "Höchstens Spieler pro Gruppe",
    maxPlayersHint: "Mehr Namen lassen sich in der Zählkarte nicht eintragen.",
    tieBreak: "Bei Gleichstand",
    tieShared: "Platz teilen",
    tieAces: "Mehr Asse gewinnt",
    playMinutes: "Spielzeit in Minuten",
    playMinutesHint: "Für feste Zeitfenster. Die Zählkarte zeigt die verbleibende Zeit.",
    houseRules: "Hausregeln",
    houseRulesHint: "Kurz und klar – Gäste sehen den Text vor dem Start und jederzeit während der Runde.",
    housePlaceholder: "z. B. Ball eine Schlägerlänge vom Rand legen. Bei Aus: +1, weiter an der Austrittsstelle.",
    sectionReward: "Dankeschön fürs Teilen",
    rewardIntro: "Wer seine Runde anonym mit Ihnen teilt, bekommt in der Zählkarte einen Code. Zeigt er ihn an der Kasse, gibt es, was Sie hier eintragen.",
    rewardEnabled: "Dankeschön anbieten",
    rewardText: "Was gibt es?",
    rewardPlaceholder: "z. B. Ein Lutscher an der Kasse",
    rewardHint: "Gäste sehen das schon bei der Frage, ob sie teilen möchten.",
    rewardValid: "Code gilt nach Rundenende",
    rewardValidHint:
      "Gezählt ab dem Ende der Runde. Danach lässt sich der Code im Reiter „Codes“ nicht mehr einlösen. Gäste sehen die Frist vor der Runde und unter ihrem Code. Gilt für Codes, die ab jetzt ausgegeben werden.",
    rewardValidNone: "Ohne Ablauf",
    rewardValidDay: "Bis Tagesende (23:59 Uhr)",
    rewardValidMinutes: (minutes) =>
      minutes < 60 ? `${minutes} Minuten` : minutes === 60 ? "1 Stunde" : `${minutes / 60} Stunden`,
    todayCode: "Codes an der Kasse",
    todayCodeHint: "Jede Gruppe bekommt ihren eigenen Code. Welche Codes gerade spielen und welche fertig sind – mit Dauer und Spielerzahl –, sehen Sie live im Reiter „Codes“.",
    save: "Speichern",
    saving: "Speichert …",
    saved: "Gespeichert – gilt ab der nächsten Runde.",
    failed: "Speichern hat nicht geklappt. Bitte versuchen Sie es noch einmal.",
    invalid: "Bitte prüfen Sie die markierten Angaben.",
    liveNote: "Nur für Minigolfanlagen.",
    tryIt: "Zählkarte ansehen",
  },
  look: {
    title: "Erscheinungsbild der Zählkarte",
    intro: "So sehen Ihre Gäste die Zählkarte – im Browser unter play.golftrack.app, in der App und im App Clip. Regeln, Hinweise und Statistik bleiben, wie sie sind.",
    choose: "Theme wählen",
    themes: {
      classic: { name: "Klassisch", text: "Grün und Gold wie GolfTrack. Passt zu jeder Anlage." },
      neon: { name: "Schwarzlicht", text: "Neon auf Schwarz für UV- und Schwarzlichthallen. Blendet im Dunkeln nicht." },
      adventure: { name: "Abenteuer", text: "Pergament, Holzschild und Schatzkarte für Abenteuer-, Piraten- und Dschungelanlagen." },
    },
    active: "Aktiv bei Ihren Gästen",
    preview: "Vorschau",
    previewTitle: (hole, holes) => `Bahn ${hole} / ${holes}`,
    previewTotal: (n) => `Gesamt: ${n}`,
    previewBack: "‹ Zurück",
    previewNext: "Weiter ›",
    note: "Im Browser und auf dem Aushang gilt das Theme sofort – laden Sie den Aushang danach einfach neu herunter. App und App Clip zeigen es ab ihrem nächsten Update.",
    save: "Speichern",
    saving: "Speichert …",
    saved: "Gespeichert.",
    failed: "Speichern hat nicht geklappt. Bitte versuchen Sie es noch einmal.",
    tryIt: "Zählkarte ansehen",
  },
  titleRules: "Spielregeln · GolfTrack für Betreiber",
  titleLook: "Erscheinungsbild · GolfTrack für Betreiber",
  titleSign: "Aushang · GolfTrack für Betreiber",
  titleAds: "Werbung · GolfTrack für Betreiber",
  titlePrint: "Werbemittel · GolfTrack für Betreiber",
  toSign: "Aushang herunterladen",
  unsaved: { message: "Nicht gespeicherte Änderungen", undo: "Rückgängig", save: "Speichern", saving: "Speichert …" },
};

const en: OperatorToolsCopy = {
  tabs: { stats: "Statistics", players: "On course", live: "Codes", sign: "Sign", ads: "Advertising", print: "Print", rules: "Game rules", look: "Appearance" },
  tabsLabel: "Sections for this course",
  form: {
    contact: "Contact",
    name: "Name",
    email: "Email",
    phone: "Phone",
    phoneHint: "Optional – some things are quicker on the phone.",
    required: "Required",
    sending: "Sending …",
    invalid: "Please check the highlighted fields.",
    failed: "That didn't work. Please try again later.",
    nameError: "Please enter a name.",
    emailError: "Please enter a valid email address.",
  },
  sign: {
    title: "Guest sign",
    intro:
      "A sheet for the first tee, the till or the entrance. Guests scan the code and keep score – in the app, in the App Clip without installing anything, or right in the browser. Every reported round feeds your statistics.",
    languages: "Languages on the sign",
    languagesHint: "One language: A4 portrait. Two or three: A4 landscape, side by side. More: spread over several sheets.",
    download: "Download PDF",
    preparing: "Creating PDF …",
    codeTitle: "Your QR code",
    codeLeadsTo: "Leads to",
    tryIt: "Try it",
    codeSvg: "QR code as SVG",
    codePng: "QR code as PNG",
    codeHint: "For your own signs, flyers or website. The code never changes.",
    notApproved: "Your course hasn't been approved yet. Once it's in the directory, the sign and QR code appear here.",
    tipsTitle: "How to get more rounds",
    tips: [
      "Put it up at the first tee or hole 1 – where the round starts.",
      "Add a second one at the till or club hire: guests have their phone in hand there anyway.",
      "Laminated or in a plastic sleeve it survives rain and sun.",
    ],
    langNames: {
      de: "German",
      en: "English",
      it: "Italian",
      fr: "French",
      es: "Spanish",
      pl: "Polish",
      cz: "Czech",
    },
  },
  ads: {
    title: "Advertising on the scorecard",
    intro:
      "Throughout the round an ad sits below the player names: image, headline, one line of text and a link when tapped. Good for your restaurant, pro shop, tournaments or lessons.",
    mine: "Your ads",
    status: {
      draft: "Under review",
      active: "Running",
      scheduled: (d) => `From ${d}`,
      ended: "Ended",
      paused: "Not running",
    },
    onCourse: (name) => `Only at ${name}`,
    around: (km, name) => `${km} km around ${name}`,
    views: "Impressions",
    taps: "Taps",
    last30: "last 30 days",
    newTitle: "Request a new ad",
    newIntro:
      "As a course operator you pay only half. Non-binding – it only goes live once we've confirmed text, duration and price by email.",
    where: "Where should it run?",
    targetCourse: (name) => `Only at ${name}`,
    targetCourseHint: "Your guests see it during their round.",
    targetRadius: (name) => `Around ${name}`,
    targetRadiusHint: "Players at nearby courses see it too – so they drop by at yours.",
    noCoordinates: "No location is stored for your course, so the radius option isn't available.",
    radiusLabel: (km) => `Radius: ${km} km`,
    radiusAria: "Radius in kilometres",
    reach: (n, km) => `${n} ${n === 1 ? "course" : "courses"} within ${km} km`,
    reachNone: (km) => `No listed course within ${km} km – choose a larger radius.`,
    andMore: (n) => `and ${n} more`,
    split: (g, m) => `${g} golf, ${m} mini golf`,
    ownCourse: "your course",
    duration: "Duration",
    months: (n) => (n === 1 ? "1 month" : `${n} months`),
    content: "What the ad says",
    headline: "Headline",
    subline: "Line below",
    chars: (n, max) => `${n}/${max} characters`,
    link: "Link when tapped",
    linkHint: "Website, menu or tournament sign-up. Leave empty if there's nothing to open.",
    image: "Image",
    imageHint: "Address of a square image. If you don't have one, we'll get in touch.",
    advertiser: "Advertiser",
    advertiserHint: "The name that goes on the invoice.",
    note: "Note",
    noteHint: "Preferred dates, questions, anything else.",
    price: "Guide price",
    perMonth: "/ month",
    total: (months, total) => `${months}: ${total}`,
    discount: (p) => `−${p} % duration discount`,
    operatorDiscount: (p) => `−${p} % operator discount`,
    minimum: "Minimum price",
    priceNote: "Net, plus VAT. The price becomes binding with our reply.",
    terms: "Bookings are subject to the",
    termsLink: "terms for advertisers (German)",
    submit: "Send request",
    done: "Request received",
    doneText: "We'll reply by email – usually within two days. Until then it's listed under “Your ads” as “Under review”.",
    another: "Request another ad",
    preview: "Preview",
    previewHint: "This is how the ad appears below the player names during a round. GolfTrack Pro subscribers don't see the slot.",
    adLabel: "Ad",
    errTitle: "At least 2 characters.",
    errUrl: "Please enter a full address starting with https://.",
    errNoCourses: "There's no course within this radius yet – please choose a larger one.",
    errTooMany: "You already have several open requests. We'll be in touch – then you can continue.",
    errNoLocation: "No location is stored for your course – please choose “Only at this course”.",
    errNotApproved: "Your course hasn't been approved yet – ads are only possible afterwards.",
  },
  print: {
    title: "Print materials for your course",
    introGolf:
      "Display columns for the clubhouse, a banner for the fence at the first tee, posters and flyers – all with the QR code that takes your players straight to the scorecard. We'll reply with a proposal, delivery time and terms.",
    introMinigolf:
      "A display column for the entrance in your scorecard's look (classic, black light or adventure), plus posters and flyers for the till – all with the QR code that takes your guests straight to the scorecard. We'll reply with a proposal, delivery time and terms.",
    columns: "Display columns",
    columnsText: "Sturdy corrugated board, printed front and back. Free-standing, no base, no power.",
    fenceTee: "Fence banner, first tee",
    fenceRange: "Fence banner, driving range",
    fenceText: "340 × 173 cm with eyelets – fits any standard construction fence.",
    what: "What would you like?",
    pickOne: "Please choose at least one item.",
    items: {
      "saeule-golf": "Display column Golf · 60 × 200 cm",
      "saeule-minigolf": "Display column Mini golf · 60 × 180 cm",
      "saeule-lernen": "Display column Learn golf · 50 × 155 cm",
      "saeule-neon": "Display column Black light · 60 × 180 cm",
      "saeule-abenteuer": "Display column Adventure · 60 × 180 cm",
      "plane-abschlag": "Fence banner, first tee · 340 × 173 cm",
      "plane-range": "Fence banner, driving range · 340 × 173 cm",
      plakate: "Posters and flyers",
    },
    message: "Message",
    messageHint: "Where should it stand or hang? Quantity, preferred date, questions.",
    nonBinding: "Non-binding. The request reaches us by email and we reply to your address.",
    submit: "Request print materials",
    done: "Request received",
    doneText: "We'll reply by email – usually within two days – with a proposal for your course.",
    another: "Request something else",
    writeDirectly: (email) => `Please write to us directly at ${email}.`,
  },
  rules: {
    title: "Game rules",
    intro: "How the scorecard counts at your venue. Changes apply right away to new rounds in the browser; the app and App Clip follow with the next update.",
    sectionScoring: "Scoring",
    maxStrokes: "Maximum strokes per hole",
    maxStrokesHint: "Anyone who hasn't holed out by then gets one point more – so 7 with a limit of 6.",
    noLimit: "No limit",
    pars: "Par per hole",
    parsHint: "Leave empty if your venue has no par. With par, guests see how they stand against it.",
    lane: (n) => `Hole ${n}`,
    sectionLanes: "Holes",
    closedLanes: "Closed holes",
    closedLanesHint: "The scorecard skips ticked holes – for repairs or in winter, say.",
    startAnyLane: "Start at any hole",
    startAnyLaneHint: "Groups pick their starting hole and play round in a loop – handy when it's busy.",
    sectionGroup: "Group and playing time",
    maxPlayers: "Maximum players per group",
    maxPlayersHint: "The scorecard won't take more names than this.",
    tieBreak: "On a tie",
    tieShared: "Share the place",
    tieAces: "More aces wins",
    playMinutes: "Playing time in minutes",
    playMinutesHint: "For fixed time slots. The scorecard shows the time left.",
    houseRules: "House rules",
    houseRulesHint: "Short and clear – guests see the text before they start and any time during the round.",
    housePlaceholder: "e.g. Place the ball one club length from the edge. Out of bounds: +1, play on from where it left.",
    sectionReward: "Thank-you for sharing",
    rewardIntro: "Anyone who shares their round anonymously with you gets a code in the scorecard. Show it at the till and they get whatever you enter here.",
    rewardEnabled: "Offer a thank-you",
    rewardText: "What do they get?",
    rewardPlaceholder: "e.g. A lollipop at the till",
    rewardHint: "Guests see this already when asked whether they want to share.",
    rewardValid: "Code valid after the round",
    rewardValidHint:
      "Counted from the end of the round. After that, the code can no longer be redeemed in the “Codes” tab. Guests see the deadline before the round and below their code. Applies to codes issued from now on.",
    rewardValidNone: "Doesn't expire",
    rewardValidDay: "Until the end of the day (23:59)",
    rewardValidMinutes: (minutes) =>
      minutes < 60 ? `${minutes} minutes` : minutes === 60 ? "1 hour" : `${minutes / 60} hours`,
    todayCode: "Codes at the till",
    todayCodeHint: "Every group gets its own code. Which codes are playing right now and which have finished – with duration and number of players – you can see live in the “Codes” tab.",
    save: "Save",
    saving: "Saving …",
    saved: "Saved – applies from the next round.",
    failed: "Saving didn't work. Please try again.",
    invalid: "Please check the highlighted entries.",
    liveNote: "Mini golf venues only.",
    tryIt: "Open the scorecard",
  },
  look: {
    title: "Scorecard appearance",
    intro: "How your guests see the scorecard – in the browser at play.golftrack.app, in the app and in the App Clip. Rules, notes and statistics stay as they are.",
    choose: "Choose a theme",
    themes: {
      classic: { name: "Classic", text: "Green and gold like GolfTrack. Suits any venue." },
      neon: { name: "Blacklight", text: "Neon on black for UV and blacklight halls. Doesn't dazzle in the dark." },
      adventure: { name: "Adventure", text: "Parchment, a wooden sign and a treasure map for adventure, pirate and jungle courses." },
    },
    active: "Live for your guests",
    preview: "Preview",
    previewTitle: (hole, holes) => `Hole ${hole} / ${holes}`,
    previewTotal: (n) => `Total: ${n}`,
    previewBack: "‹ Back",
    previewNext: "Next ›",
    note: "The theme applies right away in the browser and on the printable sign – just download the sign again. The app and App Clip show it from their next update.",
    save: "Save",
    saving: "Saving …",
    saved: "Saved.",
    failed: "Saving didn't work. Please try again.",
    tryIt: "Open the scorecard",
  },
  titleRules: "Game rules · GolfTrack for operators",
  titleLook: "Appearance · GolfTrack for operators",
  titleSign: "Sign · GolfTrack for operators",
  titleAds: "Advertising · GolfTrack for operators",
  titlePrint: "Print materials · GolfTrack for operators",
  toSign: "Download the sign",
  unsaved: { message: "Unsaved changes", undo: "Undo", save: "Save", saving: "Saving …" },
};

const COPY: Record<OperatorLang, OperatorToolsCopy> = { de, en };

export function operatorToolsCopy(lang: OperatorLang): OperatorToolsCopy {
  return COPY[lang];
}
