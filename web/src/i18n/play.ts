import type { ChallengeId } from "@/lib/minigolfChallenges";

/**
 * Texte des Spielbereichs auf `play.golftrack.app` – Startseite, QR-Ziel
 * `/p/<kennung>` und die Zählkarte im Browser.
 *
 * Der Rest der Website kann nur Deutsch und Englisch. Hier stehen dagegen
 * Gäste am Abschlag, die den Code scannen – auch aus Frankreich, Italien,
 * Spanien, Polen oder Tschechien. Deshalb dieselben sieben Sprachen wie in der
 * App, mit denselben Begriffen wie in `Localizable.xcstrings` (Bahn heißt
 * „hole" / „piste" / „pista" / „tor" / „dráha", nie „lane").
 *
 * Die Adresse bleibt dabei für alle gleich – das Schild am Abschlag kennt nur
 * eine. Welche Sprache jemand sieht, entscheidet `lib/playLang.ts`: erst die
 * eigene Wahl (Cookie), dann die Sprache des Browsers, sonst Deutsch.
 */

export const PLAY_LANGS = ["de", "en", "fr", "it", "es", "pl", "cs"] as const;
export type PlayLang = (typeof PLAY_LANGS)[number];

export const PLAY_LANG_COOKIE = "gt_lang";

/** Jede Sprache in ihrem eigenen Namen – so findet sie auch, wer die anderen nicht liest. */
export const PLAY_LANG_NAMES: Record<PlayLang, string> = {
  de: "Deutsch",
  en: "English",
  fr: "Français",
  it: "Italiano",
  es: "Español",
  pl: "Polski",
  cs: "Čeština",
};

export function isPlayLang(value: unknown): value is PlayLang {
  return typeof value === "string" && (PLAY_LANGS as readonly string[]).includes(value);
}

/** Kopf- und Fußzeile gibt es nur auf Deutsch und Englisch. */
export function siteLang(lang: PlayLang): "de" | "en" {
  return lang === "de" ? "de" : "en";
}

interface ChallengeCopy {
  name: string;
  rule: string;
  unit: string;
}

export interface PlayCopy {
  langLabel: string;
  // Startseite
  startMarginal: string;
  startTitle: string;
  startIntro: string;
  startMetaTitle: string;
  startMetaDescription: string;
  startEmpty: string;
  startEmptyLink: string;
  startFootnote: string;
  startDirectory: string;
  // Platzauswahl
  searchLabel: string;
  searchPlaceholder: string;
  courseCount: (n: number) => string;
  courseCountFiltered: (shown: number, total: number) => string;
  searchNone: string;
  searchNoneAfter: string;
  // QR-Ziel
  welcomeGolf: string;
  welcomeMinigolf: string;
  getApp: string;
  /** Der eine große Knopf auf der QR-Seite – führt zur Namensseite. */
  startPlay: string;
  playFootnote: string;
  moreAbout: (name: string) => string;
  playMetaTitle: (name: string) => string;
  playMetaDescription: (name: string) => string;
  notFound: string;
  // Zählkarte
  holesUnit: (kind: "golf" | "minigolf") => string;
  holeUnit: (kind: "golf" | "minigolf") => string;
  setupTitle: string;
  setupText: string;
  player: (n: number) => string;
  playerName: (n: number) => string;
  addPlayer: string;
  removePlayer: string;
  startRound: (holes: number, unit: string) => string;
  resumeTitle: string;
  holeOf: (unit: string, hole: number, holes: number) => string;
  keepCounting: string;
  /** Anonyme Rundenstatistik an die Anlage (nur Plätze aus dem Verzeichnis). */
  reportRound: string;
  reportRoundDone: string;
  reportRoundFailed: string;
  reportRoundInfo: string;
  /** Frage vor dem ersten Loch: Runde anonym an die Anlage senden? */
  consentTitle: string;
  consentText: string;
  consentYes: string;
  consentNo: string;
  consentPrivacy: string;
  /** Nur mit Dankeschön der Anlage: wie man es bekommt (Code am Ende, an der Kasse zeigen). */
  consentRewardHow: string;
  /** Hausregel der Anlage, unter der Bahnnummer: „Max. 6 Schläge, dann 7“. */
  maxStrokesRule: (max: number) => string;
  /** Spielregeln der Anlage (Betreiber-Portal). */
  startLane: string;
  houseRules: string;
  /** Überschrift über den Hinweisen der Anlage während der Runde. */
  goodToKnow: string;
  timeLeft: (minutes: number) => string;
  timeUp: string;
  /** Dankeschön fürs Teilen: Ankündigung, Überschrift und Hinweis zum Code. */
  rewardOffer: (text: string) => string;
  rewardTitle: string;
  rewardShow: string;
  /** Frist des Codes vor der Runde – Minuten oder `"day"` (bis Tagesende). */
  rewardValid: (validFor: number | "day") => string;
  /** Unter dem Code: „Gültig bis 15:30“ */
  rewardValidUntil: (time: string) => string;
  rewardExpired: string;
  /** „Auf dem Platz“: Frage, ob der Betreiber Name und Loch sehen darf. */
  presenceTitle: (club: string) => string;
  presenceText: (club: string, golf: boolean) => string;
  presenceNameLabel: string;
  presenceYes: string;
  presenceNo: string;
  /** Im Browser gibt es keine Push-Mitteilungen – das muss man vorher wissen. */
  presenceWebNote: string;
  presenceVisible: (club: string) => string;
  presenceStop: string;
  messageFrom: (club: string) => string;
  messageSent: (time: string) => string;
  messageOk: string;
  discard: string;
  result: string;
  total: (n: number) => string;
  done: string;
  back: string;
  next: string;
  strokeLess: (name: string) => string;
  strokeMore: (name: string) => string;
  /** „von 18“ unter der großen Bahnnummer. */
  holesTotal: (holes: number) => string;
  /** Weiter-Knopf mit Ziel, etwa „Weiter zu Bahn 2 ›“. */
  nextTo: (hole: string) => string;
  /** Wort unter der Schlagzahl, mit Mehrzahl. */
  strokesWord: (n: number) => string;
  /** Hinweis über den Spielern, solange in der Runde noch nichts gezählt ist. */
  plusHint: string;
  /** Spielerkarte ohne Schläge, nachdem „Weiter“ gedrückt wurde. */
  noStrokesYet: string;
  /** Weiter-Knopf, wenn bei jemandem noch Schläge fehlen. */
  nextAnyway: string;
  /** Gesperrte Bahnen (Minigolf): „Die Bahnen 3 und 7 sind gerade nicht verfügbar.“ */
  closedLanes: (lanes: number[]) => string;
  /** Unter dem Hinweis auf einer gesperrten Bahn mitten in der Runde. */
  laneClosedNext: string;
  /** Kurz für die Bahnleiste (Vorlesen): „nicht verfügbar“. */
  laneUnavailable: string;
  trophies: string;
  nobody: string;
  newRound: string;
  closeCounter: string;
  contests: string;
  contestsActive: (n: number) => string;
  contestsNone: string;
  contestsExplain: string;
  change: string;
  add: string;
  stillOpen: string;
  contestsTeaser: string;
  challenges: Record<ChallengeId, ChallengeCopy>;
}

/**
 * Zeitspanne der Code-Frist in einer Sprache: Minuten unter einer Stunde,
 * sonst ganze Stunden. `forms` = [Minuten(n), eine Stunde, Stunden(n)].
 */
function validSpan(
  minutes: number,
  forms: [(n: number) => string, string, (n: number) => string],
): string {
  if (minutes < 60) return forms[0](minutes);
  return minutes === 60 ? forms[1] : forms[2](Math.round(minutes / 60));
}

/** Polnisch/Tschechisch: 1 – 2 bis 4 – ab 5 (pl: auch 22–24 wie 2–4). */
function slavic(n: number, few: string, many: string, pl: boolean): string {
  const last = n % 10;
  const teen = n % 100 >= 12 && n % 100 <= 14;
  const isFew = pl ? last >= 2 && last <= 4 && !teen : n >= 2 && n <= 4;
  return `${n} ${isFew ? few : many}`;
}

/** „3“, „3 und 7“, „3, 7 und 12“ – mit dem „und“ der jeweiligen Sprache. */
function joinLanes(lanes: number[], and: string): string {
  if (lanes.length < 2) return String(lanes[0] ?? "");
  return `${lanes.slice(0, -1).join(", ")} ${and} ${lanes[lanes.length - 1]}`;
}

const de: PlayCopy = {
  langLabel: "Sprache",
  startMarginal: "Spielen",
  startTitle: "Runde starten",
  startIntro:
    "Normalerweise scannst du den Code am Abschlag. Geht das nicht, such deinen Platz hier heraus – der Rest ist derselbe.",
  startMetaTitle: "Runde starten · GolfTrack",
  startMetaDescription:
    "Platz auswählen und mitzählen – mit der App, ohne Installation oder direkt im Browser.",
  startEmpty: "Noch kein Platz freigegeben.",
  startEmptyLink: "Trag deinen ein.",
  startFootnote:
    "Mit installierter App öffnet sich die Runde dort. Auf dem iPhone ohne App genügt der App Clip, ganz ohne Installation. Sonst zählst du im Browser mit.",
  startDirectory: "Alle Plätze im Verzeichnis",
  searchLabel: "Platz suchen",
  searchPlaceholder: "Platz oder Ort suchen",
  courseCount: (n) => `${n} Plätze`,
  courseCountFiltered: (shown, total) => `${shown} von ${total}`,
  searchNone:
    "Kein Platz gefunden. Steht deiner noch nicht im Verzeichnis, kann ihn der Betreiber unter",
  searchNoneAfter: "eintragen.",
  welcomeGolf: "Schön, dass du da bist! Ab jetzt zählen wir für dich mit – Loch für Loch.",
  welcomeMinigolf: "Schön, dass du da bist! Ab jetzt zählen wir für dich mit – Bahn für Bahn.",
  getApp: "GolfTrack laden",
  startPlay: "Starten",
  playFootnote:
    "Die Zählkarte hier reicht für die Runde. Laufspur, Schlagweiten, Handicap und die Auswertung über alle Runden gibt es in der App.",
  moreAbout: (name) => `Mehr zu ${name}`,
  playMetaTitle: (name) => `${name} · Runde mitzählen`,
  playMetaDescription: (name) =>
    `Zähl deine Runde auf ${name} mit – mit der App, ohne Installation oder direkt im Browser.`,
  notFound: "Platz nicht gefunden · GolfTrack",
  holesUnit: (kind) => (kind === "golf" ? "Löcher" : "Bahnen"),
  holeUnit: (kind) => (kind === "golf" ? "Loch" : "Bahn"),
  setupTitle: "Wer spielt mit?",
  setupText: "Namen eintragen – oder die Felder einfach leer lassen.",
  player: (n) => `Spieler ${n}`,
  playerName: (n) => `Name von Spieler ${n}`,
  addPlayer: "+ Hinzufügen",
  removePlayer: "− Entfernen",
  startRound: (holes, unit) => `Runde starten · ${holes} ${unit}`,
  resumeTitle: "Angefangene Runde",
  holeOf: (unit, hole, holes) => `${unit} ${hole} von ${holes}`,
  keepCounting: "Weiterzählen",
  reportRound: "Anonym an die Anlage melden",
  reportRoundDone: "An die Anlage gemeldet – danke!",
  reportRoundFailed: "Senden fehlgeschlagen – nochmal versuchen",
  reportRoundInfo:
    "Hilft dem Betreiber zu sehen, welche Bahnen schwer sind und wann viel los ist. Gesendet werden nur Tag, Tageszeit (grob), Dauer, Spielerzahl und Schläge je Bahn – keine Namen, kein Standort. Die Anlage sieht nur Summen ab zehn Runden.",
  consentTitle: "Runde anonym an die Anlage senden?",
  consentText: "Nur Schläge, Dauer und Spielerzahl. Keine Namen.",
  consentYes: "Ja",
  consentNo: "Nein",
  consentPrivacy: "Datenschutz",
  consentRewardHow: "Sagst du Ja, bekommst du am Ende der Runde einen Code. Den zeigst du an der Kasse.",
  maxStrokesRule: (max) => `Max. ${max} Schläge, dann ${max + 1}`,
  startLane: "Startbahn",
  houseRules: "Hausregeln",
  goodToKnow: "Gut zu wissen",
  timeLeft: (minutes) => `Noch ${minutes} Min. Spielzeit`,
  timeUp: "Spielzeit vorbei",
  rewardOffer: (text) => `Als Dankeschön: ${text}`,
  rewardTitle: "Dein Dankeschön",
  rewardShow: "Zeig diesen Code an der Kasse.",
  rewardValid: (validFor) =>
    validFor === "day"
      ? "Der Code gilt bis zum Ende des Tages."
      : `Der Code gilt ${validSpan(validFor, [(n) => `${n} Minuten`, "eine Stunde", (n) => `${n} Stunden`])} nach der Runde.`,
  rewardValidUntil: (time) => `Gültig bis ${time}`,
  rewardExpired: "Dieser Code ist abgelaufen.",
  presenceTitle: (club) => `Für ${club} sichtbar sein?`,
  presenceText: (club, golf) =>
    `${club} möchte sehen, wer gerade ${golf ? "auf dem Platz" : "auf der Anlage"} ist. Der Betreiber sieht deinen Namen und ${golf ? "dein aktuelles Loch" : "deine aktuelle Bahn"}, solange die Runde läuft, und kann dir Nachrichten zum Spielbetrieb schicken (z. B. Gewitterwarnung, Sperrung). Mitspieler erscheinen nur als Anzahl.`,
  presenceNameLabel: "Dein Name",
  presenceYes: "Sichtbar sein",
  presenceNo: "Nicht teilen",
  presenceWebNote: "Nachrichten erscheinen hier, solange die Zählkarte offen ist. Beenden kannst du das jederzeit während der Runde.",
  presenceVisible: (club) => `Sichtbar für ${club}`,
  presenceStop: "Nicht mehr teilen",
  messageFrom: (club) => `Nachricht von ${club}`,
  messageSent: (time) => `Gesendet um ${time}`,
  messageOk: "OK",
  discard: "Verwerfen",
  result: "Ergebnis",
  total: (n) => `Gesamt: ${n}`,
  done: "Fertig",
  back: "‹ Zurück",
  next: "Weiter ›",
  strokeLess: (name) => `Ein Schlag weniger für ${name}`,
  strokeMore: (name) => `Ein Schlag mehr für ${name}`,
  holesTotal: (n) => `von ${n}`,
  nextTo: (hole) => `Weiter zu ${hole} ›`,
  strokesWord: (n) => (n === 1 ? "Schlag" : "Schläge"),
  plusHint: "Bei jedem Schlag einmal auf + tippen. Vertippt? Mit − zurück.",
  noStrokesYet: "Noch keine Schläge",
  nextAnyway: "Trotzdem weiter ›",
  closedLanes: (lanes) =>
    lanes.length === 1
      ? `Bahn ${lanes[0]} ist gerade nicht verfügbar.`
      : `Die Bahnen ${joinLanes(lanes, "und")} sind gerade nicht verfügbar.`,
  laneClosedNext: "Einfach weiter zur nächsten Bahn – diese zählt nicht.",
  laneUnavailable: "nicht verfügbar",
  trophies: "Pokale",
  nobody: "niemand",
  newRound: "Neue Runde",
  closeCounter: "Zähler schließen",
  contests: "Wettkämpfe",
  contestsActive: (n) => `${n} aktiv`,
  contestsNone: "keine",
  contestsExplain:
    "Laufen neben der Schlagwertung mit. Gewertet wird immer die ganze Karte, egal wann du einen dazunimmst.",
  change: "Ändern",
  add: "Hinzufügen",
  stillOpen: "noch offen",
  contestsTeaser: "Serie, Asse, Bahnenduell und mehr – laufen nebenher mit.",
  challenges: {
    streak: {
      name: "Serie",
      rule: "Wer schafft die längste Serie an Bahnen hintereinander mit höchstens 2 Schlägen?",
      unit: "in Folge",
    },
    aces: { name: "Ass-Jäger", rule: "Wer locht am häufigsten mit dem ersten Schlag ein?", unit: "Asse" },
    holeWins: {
      name: "Bahnenduell",
      rule: "Wer gewinnt die meisten Bahnen allein? Bei Gleichstand auf einer Bahn bekommt sie niemand.",
      unit: "Bahnen",
    },
    steady: {
      name: "Nervenstark",
      rule: "Wer leistet sich die wenigsten Patzer mit 4 Schlägen oder mehr?",
      unit: "Patzer",
    },
    comeback: {
      name: "Aufholjagd",
      rule: "Wer spielt die zweite Hälfte am deutlichsten besser als die erste?",
      unit: "Schläge besser",
    },
    finish: {
      name: "Schlussspurt",
      rule: "Wer braucht auf den letzten 3 Bahnen die wenigsten Schläge?",
      unit: "Schläge",
    },
  },
};

const en: PlayCopy = {
  langLabel: "Language",
  startMarginal: "Play",
  startTitle: "Start a round",
  startIntro:
    "Usually you scan the code at the tee. If that doesn't work, pick your course here – everything else is the same.",
  startMetaTitle: "Start a round · GolfTrack",
  startMetaDescription:
    "Pick a course and keep score – in the app, without installing anything, or right in the browser.",
  startEmpty: "No course approved yet.",
  startEmptyLink: "Add yours.",
  startFootnote:
    "If the app is installed, the round opens there. On an iPhone without the app, the App Clip is enough – no installation needed. Otherwise you keep score in the browser.",
  startDirectory: "All courses in the directory",
  searchLabel: "Search course",
  searchPlaceholder: "Search course or town",
  courseCount: (n) => `${n} courses`,
  courseCountFiltered: (shown, total) => `${shown} of ${total}`,
  searchNone: "No course found. If yours isn't listed yet, the operator can add it at",
  searchNoneAfter: ".",
  welcomeGolf: "Great to have you here! From now on we keep score for you – hole by hole.",
  welcomeMinigolf: "Great to have you here! From now on we keep score for you – hole by hole.",
  getApp: "Get GolfTrack",
  startPlay: "Start",
  playFootnote:
    "The scorecard here is all you need for the round. Shot tracking, distances, handicap and stats across all your rounds are in the app.",
  moreAbout: (name) => `More about ${name}`,
  playMetaTitle: (name) => `${name} · Keep score`,
  playMetaDescription: (name) =>
    `Keep score of your round at ${name} – in the app, without installing anything, or right in the browser.`,
  notFound: "Course not found · GolfTrack",
  holesUnit: () => "holes",
  holeUnit: () => "Hole",
  setupTitle: "Who's playing?",
  setupText: "Enter the names – or just leave the fields empty.",
  player: (n) => `Player ${n}`,
  playerName: (n) => `Name of player ${n}`,
  addPlayer: "+ Add",
  removePlayer: "− Remove",
  startRound: (holes, unit) => `Start round · ${holes} ${unit}`,
  resumeTitle: "Round in progress",
  holeOf: (unit, hole, holes) => `${unit} ${hole} of ${holes}`,
  keepCounting: "Continue",
  reportRound: "Report anonymously to the course",
  reportRoundDone: "Reported to the course – thank you!",
  reportRoundFailed: "Sending failed – try again",
  reportRoundInfo:
    "Helps the operator see which holes are hard and when it gets busy. Only the day, rough time of day, duration, number of players and strokes per hole are sent – no names, no location. The course only sees totals from ten rounds upwards.",
  consentTitle: "Send this round anonymously to the course?",
  consentText: "Only strokes, duration and number of players. No names.",
  consentYes: "Yes",
  consentNo: "No",
  consentPrivacy: "Privacy",
  consentRewardHow: "Say yes and you'll get a code at the end of the round. Just show it at the till.",
  maxStrokesRule: (max) => `Max. ${max} strokes, then ${max + 1}`,
  startLane: "Starting hole",
  houseRules: "House rules",
  goodToKnow: "Good to know",
  timeLeft: (minutes) => `${minutes} min of playing time left`,
  timeUp: "Playing time is up",
  rewardOffer: (text) => `As a thank-you: ${text}`,
  rewardTitle: "Your thank-you",
  rewardShow: "Show this code at the till.",
  rewardValid: (validFor) =>
    validFor === "day"
      ? "The code is valid until the end of the day."
      : `The code is valid for ${validSpan(validFor, [(n) => `${n} minutes`, "one hour", (n) => `${n} hours`])} after the round.`,
  rewardValidUntil: (time) => `Valid until ${time}`,
  rewardExpired: "This code has expired.",
  presenceTitle: (club) => `Be visible to ${club}?`,
  presenceText: (club) =>
    `${club} would like to see who is playing right now. The operator sees your name and your current hole while the round is running and can send you messages about play (e.g. storm warning, closure). Other players only appear as a number.`,
  presenceNameLabel: "Your name",
  presenceYes: "Be visible",
  presenceNo: "Don't share",
  presenceWebNote: "Messages appear here while the scorecard is open. You can stop sharing at any time during the round.",
  presenceVisible: (club) => `Visible to ${club}`,
  presenceStop: "Stop sharing",
  messageFrom: (club) => `Message from ${club}`,
  messageSent: (time) => `Sent at ${time}`,
  messageOk: "OK",
  discard: "Discard",
  result: "Result",
  total: (n) => `Total: ${n}`,
  done: "Done",
  back: "‹ Back",
  next: "Next ›",
  strokeLess: (name) => `One stroke less for ${name}`,
  strokeMore: (name) => `One stroke more for ${name}`,
  holesTotal: (n) => `of ${n}`,
  nextTo: (hole) => `Next: ${hole} ›`,
  strokesWord: (n) => (n === 1 ? "stroke" : "strokes"),
  plusHint: "Tap + once for every stroke. Mistake? Tap − to undo.",
  noStrokesYet: "No strokes yet",
  nextAnyway: "Continue anyway ›",
  closedLanes: (lanes) =>
    lanes.length === 1
      ? `Hole ${lanes[0]} is currently unavailable.`
      : `Holes ${joinLanes(lanes, "and")} are currently unavailable.`,
  laneClosedNext: "Just move on to the next hole – this one doesn't count.",
  laneUnavailable: "unavailable",
  trophies: "Trophies",
  nobody: "nobody",
  newRound: "New round",
  closeCounter: "Close scorecard",
  contests: "Contests",
  contestsActive: (n) => `${n} active`,
  contestsNone: "none",
  contestsExplain:
    "They run alongside the stroke count. The whole card always counts, no matter when you add one.",
  change: "Change",
  add: "Add",
  stillOpen: "still open",
  contestsTeaser: "Streak, aces, hole duel and more – running alongside.",
  challenges: {
    streak: {
      name: "Streak",
      rule: "Who gets the longest run of holes in a row with at most 2 strokes?",
      unit: "in a row",
    },
    aces: { name: "Ace hunter", rule: "Who holes out with the first stroke most often?", unit: "aces" },
    holeWins: {
      name: "Hole duel",
      rule: "Who wins the most holes outright? A tied hole goes to nobody.",
      unit: "holes",
    },
    steady: {
      name: "Nerves of steel",
      rule: "Who has the fewest blow-ups of 4 strokes or more?",
      unit: "blow-ups",
    },
    comeback: {
      name: "Comeback",
      rule: "Who plays the second half most clearly better than the first?",
      unit: "strokes better",
    },
    finish: {
      name: "Final sprint",
      rule: "Who needs the fewest strokes on the last 3 holes?",
      unit: "strokes",
    },
  },
};

const fr: PlayCopy = {
  langLabel: "Langue",
  startMarginal: "Jouer",
  startTitle: "Démarrer la partie",
  startIntro:
    "D'habitude, tu scannes le code au départ. Si ça ne marche pas, choisis ton parcours ici – le reste est identique.",
  startMetaTitle: "Démarrer la partie · GolfTrack",
  startMetaDescription:
    "Choisis un parcours et compte tes coups – dans l'app, sans installation ou directement dans le navigateur.",
  startEmpty: "Aucun parcours validé pour l'instant.",
  startEmptyLink: "Ajoute le tien.",
  startFootnote:
    "Si l'app est installée, la partie s'y ouvre. Sur iPhone sans l'app, l'App Clip suffit, sans aucune installation. Sinon, tu comptes dans le navigateur.",
  startDirectory: "Tous les parcours de l'annuaire",
  searchLabel: "Rechercher un parcours",
  searchPlaceholder: "Parcours ou ville",
  courseCount: (n) => `${n} parcours`,
  courseCountFiltered: (shown, total) => `${shown} sur ${total}`,
  searchNone:
    "Aucun parcours trouvé. Si le tien n'est pas encore dans l'annuaire, l'exploitant peut l'ajouter sur",
  searchNoneAfter: ".",
  welcomeGolf: "Ravi de te voir ! Désormais, on compte pour toi – trou après trou.",
  welcomeMinigolf: "Ravi de te voir ! Désormais, on compte pour toi – piste après piste.",
  getApp: "Télécharger GolfTrack",
  startPlay: "Commencer",
  playFootnote:
    "La carte de score ici suffit pour la partie. Le tracé, les distances, le handicap et les statistiques de toutes tes parties sont dans l'app.",
  moreAbout: (name) => `En savoir plus sur ${name}`,
  playMetaTitle: (name) => `${name} · Compter ses coups`,
  playMetaDescription: (name) =>
    `Compte ta partie à ${name} – dans l'app, sans installation ou directement dans le navigateur.`,
  notFound: "Parcours introuvable · GolfTrack",
  holesUnit: (kind) => (kind === "golf" ? "trous" : "pistes"),
  holeUnit: (kind) => (kind === "golf" ? "Trou" : "Piste"),
  setupTitle: "Qui joue ?",
  setupText: "Saisis les noms – ou laisse simplement les champs vides.",
  player: (n) => `Joueur ${n}`,
  playerName: (n) => `Nom du joueur ${n}`,
  addPlayer: "+ Ajouter",
  removePlayer: "− Retirer",
  startRound: (holes, unit) => `Démarrer · ${holes} ${unit}`,
  resumeTitle: "Partie en cours",
  holeOf: (unit, hole, holes) => `${unit} ${hole} sur ${holes}`,
  keepCounting: "Continuer",
  reportRound: "Transmettre anonymement au parcours",
  reportRoundDone: "Transmis au parcours – merci !",
  reportRoundFailed: "Échec de l'envoi – réessayer",
  reportRoundInfo:
    "Aide l'exploitant à voir quelles pistes sont difficiles et quand il y a du monde. Seuls le jour, le moment de la journée (approximatif), la durée, le nombre de joueurs et les coups par piste sont envoyés – pas de noms, pas de position. Le parcours ne voit que des totaux à partir de dix parties.",
  consentTitle: "Envoyer la partie anonymement au parcours ?",
  consentText: "Seulement les coups, la durée et le nombre de joueurs. Aucun nom.",
  consentYes: "Oui",
  consentNo: "Non",
  consentPrivacy: "Confidentialité",
  consentRewardHow: "Si tu dis oui, tu reçois un code à la fin de la partie. Montre-le à la caisse.",
  maxStrokesRule: (max) => `${max} coups max., puis ${max + 1}`,
  startLane: "Piste de départ",
  houseRules: "Règles de la maison",
  goodToKnow: "Bon à savoir",
  timeLeft: (minutes) => `Encore ${minutes} min de jeu`,
  timeUp: "Temps de jeu écoulé",
  rewardOffer: (text) => `En remerciement : ${text}`,
  rewardTitle: "Votre remerciement",
  rewardShow: "Montrez ce code à la caisse.",
  rewardValid: (validFor) =>
    validFor === "day"
      ? "Le code est valable jusqu'à la fin de la journée."
      : `Le code est valable ${validSpan(validFor, [(n) => `${n} minutes`, "une heure", (n) => `${n} heures`])} après la partie.`,
  rewardValidUntil: (time) => `Valable jusqu'à ${time}`,
  rewardExpired: "Ce code a expiré.",
  presenceTitle: (club) => `Être visible pour ${club} ?`,
  presenceText: (club, golf) =>
    `${club} souhaite voir qui joue en ce moment. L'exploitant voit ton nom et ${golf ? "ton trou actuel" : "ta piste actuelle"} pendant la partie et peut t'envoyer des messages sur le jeu (p. ex. alerte orage, fermeture). Les autres joueurs n'apparaissent que sous forme de nombre.`,
  presenceNameLabel: "Ton nom",
  presenceYes: "Être visible",
  presenceNo: "Ne pas partager",
  presenceWebNote: "Les messages s'affichent ici tant que la carte de score est ouverte. Tu peux arrêter le partage à tout moment pendant la partie.",
  presenceVisible: (club) => `Visible pour ${club}`,
  presenceStop: "Arrêter le partage",
  messageFrom: (club) => `Message de ${club}`,
  messageSent: (time) => `Envoyé à ${time}`,
  messageOk: "OK",
  discard: "Abandonner",
  result: "Résultat",
  total: (n) => `Total : ${n}`,
  done: "Terminé",
  back: "‹ Retour",
  next: "Suivant ›",
  strokeLess: (name) => `Un coup de moins pour ${name}`,
  strokeMore: (name) => `Un coup de plus pour ${name}`,
  holesTotal: (n) => `sur ${n}`,
  nextTo: (hole) => `Suivant : ${hole} ›`,
  strokesWord: (n) => (n < 2 ? "coup" : "coups"),
  plusHint: "Touchez + à chaque coup. Une erreur ? Corrigez avec −.",
  noStrokesYet: "Aucun coup saisi",
  nextAnyway: "Continuer quand même ›",
  closedLanes: (lanes) =>
    lanes.length === 1
      ? `La piste ${lanes[0]} est actuellement indisponible.`
      : `Les pistes ${joinLanes(lanes, "et")} sont actuellement indisponibles.`,
  laneClosedNext: "Passe simplement à la piste suivante – celle-ci ne compte pas.",
  laneUnavailable: "indisponible",
  trophies: "Trophées",
  nobody: "personne",
  newRound: "Nouvelle partie",
  closeCounter: "Fermer la carte",
  contests: "Concours",
  contestsActive: (n) => `${n} actif${n > 1 ? "s" : ""}`,
  contestsNone: "aucun",
  contestsExplain:
    "Ils se jouent en parallèle du score. C'est toujours toute la carte qui compte, peu importe quand tu en ajoutes un.",
  change: "Modifier",
  add: "Ajouter",
  stillOpen: "en cours",
  contestsTeaser: "Série, as, duel de pistes et plus – en parallèle.",
  challenges: {
    streak: {
      name: "Série",
      rule: "Qui réussit la plus longue série de pistes d'affilée en 2 coups maximum ?",
      unit: "d'affilée",
    },
    aces: { name: "Chasseur d'as", rule: "Qui rentre le plus souvent la balle au premier coup ?", unit: "as" },
    holeWins: {
      name: "Duel de pistes",
      rule: "Qui gagne seul le plus de pistes ? En cas d'égalité sur une piste, personne ne l'emporte.",
      unit: "pistes",
    },
    steady: {
      name: "Sang-froid",
      rule: "Qui fait le moins de ratés à 4 coups ou plus ?",
      unit: "ratés",
    },
    comeback: {
      name: "Remontée",
      rule: "Qui joue la seconde moitié nettement mieux que la première ?",
      unit: "coups de mieux",
    },
    finish: {
      name: "Sprint final",
      rule: "Qui a besoin du moins de coups sur les 3 dernières pistes ?",
      unit: "coups",
    },
  },
};

const it: PlayCopy = {
  langLabel: "Lingua",
  startMarginal: "Gioca",
  startTitle: "Inizia giro",
  startIntro:
    "Di solito scansioni il codice alla partenza. Se non funziona, scegli qui il tuo campo – il resto è uguale.",
  startMetaTitle: "Inizia giro · GolfTrack",
  startMetaDescription:
    "Scegli un campo e segna i colpi – nell'app, senza installare nulla o direttamente nel browser.",
  startEmpty: "Nessun campo ancora approvato.",
  startEmptyLink: "Aggiungi il tuo.",
  startFootnote:
    "Se l'app è installata, il giro si apre lì. Su iPhone senza app basta l'App Clip, senza installazione. Altrimenti segni i colpi nel browser.",
  startDirectory: "Tutti i campi nell'elenco",
  searchLabel: "Cerca campo",
  searchPlaceholder: "Cerca campo o località",
  courseCount: (n) => `${n} campi`,
  courseCountFiltered: (shown, total) => `${shown} di ${total}`,
  searchNone:
    "Nessun campo trovato. Se il tuo non è ancora nell'elenco, il gestore può aggiungerlo su",
  searchNoneAfter: ".",
  welcomeGolf: "Che bello averti qui! Da ora contiamo noi per te – buca dopo buca.",
  welcomeMinigolf: "Che bello averti qui! Da ora contiamo noi per te – pista dopo pista.",
  getApp: "Scarica GolfTrack",
  startPlay: "Inizia",
  playFootnote:
    "Lo segnapunti qui basta per il giro. Tracciato, distanze, handicap e statistiche su tutti i giri sono nell'app.",
  moreAbout: (name) => `Di più su ${name}`,
  playMetaTitle: (name) => `${name} · Segna i colpi`,
  playMetaDescription: (name) =>
    `Segna il tuo giro a ${name} – nell'app, senza installare nulla o direttamente nel browser.`,
  notFound: "Campo non trovato · GolfTrack",
  holesUnit: (kind) => (kind === "golf" ? "buche" : "piste"),
  holeUnit: (kind) => (kind === "golf" ? "Buca" : "Pista"),
  setupTitle: "Chi gioca?",
  setupText: "Inserisci i nomi – oppure lascia semplicemente i campi vuoti.",
  player: (n) => `Giocatore ${n}`,
  playerName: (n) => `Nome del giocatore ${n}`,
  addPlayer: "+ Aggiungi",
  removePlayer: "− Rimuovi",
  startRound: (holes, unit) => `Inizia giro · ${holes} ${unit}`,
  resumeTitle: "Giro in corso",
  holeOf: (unit, hole, holes) => `${unit} ${hole} di ${holes}`,
  keepCounting: "Continua",
  reportRound: "Invia in forma anonima all'impianto",
  reportRoundDone: "Inviato all'impianto – grazie!",
  reportRoundFailed: "Invio non riuscito – riprova",
  reportRoundInfo:
    "Aiuta il gestore a capire quali buche sono difficili e quando c'è molta gente. Vengono inviati solo giorno, fascia oraria (approssimativa), durata, numero di giocatori e colpi per buca – niente nomi, nessuna posizione. L'impianto vede solo totali a partire da dieci giri.",
  consentTitle: "Inviare la partita in forma anonima all'impianto?",
  consentText: "Solo colpi, durata e numero di giocatori. Nessun nome.",
  consentYes: "Sì",
  consentNo: "No",
  consentPrivacy: "Privacy",
  consentRewardHow: "Se dici sì, alla fine del giro ricevi un codice. Mostralo alla cassa.",
  maxStrokesRule: (max) => `Max. ${max} colpi, poi ${max + 1}`,
  startLane: "Buca di partenza",
  houseRules: "Regole della casa",
  goodToKnow: "Buono a sapersi",
  timeLeft: (minutes) => `Ancora ${minutes} min di gioco`,
  timeUp: "Tempo di gioco scaduto",
  rewardOffer: (text) => `Come ringraziamento: ${text}`,
  rewardTitle: "Il tuo ringraziamento",
  rewardShow: "Mostra questo codice alla cassa.",
  rewardValid: (validFor) =>
    validFor === "day"
      ? "Il codice è valido fino a fine giornata."
      : `Il codice è valido per ${validSpan(validFor, [(n) => `${n} minuti`, "un'ora", (n) => `${n} ore`])} dopo il giro.`,
  rewardValidUntil: (time) => `Scade: ${time}`,
  rewardExpired: "Questo codice è scaduto.",
  presenceTitle: (club) => `Essere visibile per ${club}?`,
  presenceText: (club, golf) =>
    `${club} vuole vedere chi sta giocando in questo momento. Il gestore vede il tuo nome e ${golf ? "la buca" : "la pista"} in cui ti trovi finché la partita è in corso e può mandarti messaggi sul gioco (ad es. allerta temporale, chiusura). Gli altri giocatori compaiono solo come numero.`,
  presenceNameLabel: "Il tuo nome",
  presenceYes: "Essere visibile",
  presenceNo: "Non condividere",
  presenceWebNote: "I messaggi compaiono qui finché lo score è aperto. Puoi smettere di condividere in qualsiasi momento durante la partita.",
  presenceVisible: (club) => `Visibile per ${club}`,
  presenceStop: "Smetti di condividere",
  messageFrom: (club) => `Messaggio da ${club}`,
  messageSent: (time) => `Inviato alle ${time}`,
  messageOk: "OK",
  discard: "Scarta",
  result: "Risultato",
  total: (n) => `Totale: ${n}`,
  done: "Fatto",
  back: "‹ Indietro",
  next: "Avanti ›",
  strokeLess: (name) => `Un colpo in meno per ${name}`,
  strokeMore: (name) => `Un colpo in più per ${name}`,
  holesTotal: (n) => `di ${n}`,
  nextTo: (hole) => `Avanti: ${hole} ›`,
  strokesWord: (n) => (n === 1 ? "colpo" : "colpi"),
  plusHint: "Tocca + a ogni colpo. Errore? Correggi con −.",
  noStrokesYet: "Nessun colpo",
  nextAnyway: "Continua comunque ›",
  closedLanes: (lanes) =>
    lanes.length === 1
      ? `La pista ${lanes[0]} al momento non è disponibile.`
      : `Le piste ${joinLanes(lanes, "e")} al momento non sono disponibili.`,
  laneClosedNext: "Passa alla pista successiva – questa non conta.",
  laneUnavailable: "non disponibile",
  trophies: "Trofei",
  nobody: "nessuno",
  newRound: "Nuovo giro",
  closeCounter: "Chiudi segnapunti",
  contests: "Sfide",
  contestsActive: (n) => `${n} ${n === 1 ? "attiva" : "attive"}`,
  contestsNone: "nessuna",
  contestsExplain:
    "Si giocano accanto al punteggio. Conta sempre tutta la scheda, non importa quando ne aggiungi una.",
  change: "Modifica",
  add: "Aggiungi",
  stillOpen: "ancora aperta",
  contestsTeaser: "Serie, assi, duello di piste e altro – in parallelo.",
  challenges: {
    streak: {
      name: "Serie",
      rule: "Chi fa la serie più lunga di piste consecutive con al massimo 2 colpi?",
      unit: "di fila",
    },
    aces: { name: "Cacciatore di assi", rule: "Chi imbuca più spesso al primo colpo?", unit: "assi" },
    holeWins: {
      name: "Duello di piste",
      rule: "Chi vince da solo più piste? In caso di parità su una pista, non va a nessuno.",
      unit: "piste",
    },
    steady: {
      name: "Nervi saldi",
      rule: "Chi fa meno disastri da 4 colpi o più?",
      unit: "disastri",
    },
    comeback: {
      name: "Rimonta",
      rule: "Chi gioca la seconda metà nettamente meglio della prima?",
      unit: "colpi in meno",
    },
    finish: {
      name: "Volata finale",
      rule: "Chi usa meno colpi sulle ultime 3 piste?",
      unit: "colpi",
    },
  },
};

const es: PlayCopy = {
  langLabel: "Idioma",
  startMarginal: "Jugar",
  startTitle: "Empezar vuelta",
  startIntro:
    "Normalmente escaneas el código en la salida. Si no funciona, elige aquí tu campo – lo demás es igual.",
  startMetaTitle: "Empezar vuelta · GolfTrack",
  startMetaDescription:
    "Elige un campo y lleva la cuenta – en la app, sin instalar nada o directamente en el navegador.",
  startEmpty: "Todavía no hay ningún campo aprobado.",
  startEmptyLink: "Añade el tuyo.",
  startFootnote:
    "Si tienes la app instalada, la vuelta se abre allí. En un iPhone sin la app basta el App Clip, sin instalar nada. Si no, llevas la cuenta en el navegador.",
  startDirectory: "Todos los campos del directorio",
  searchLabel: "Buscar campo",
  searchPlaceholder: "Buscar campo o localidad",
  courseCount: (n) => `${n} campos`,
  courseCountFiltered: (shown, total) => `${shown} de ${total}`,
  searchNone:
    "No se encontró ningún campo. Si el tuyo aún no está en el directorio, el operador puede añadirlo en",
  searchNoneAfter: ".",
  welcomeGolf: "¡Qué bien que estés aquí! A partir de ahora contamos por ti – hoyo a hoyo.",
  welcomeMinigolf: "¡Qué bien que estés aquí! A partir de ahora contamos por ti – pista a pista.",
  getApp: "Descargar GolfTrack",
  startPlay: "Empezar",
  playFootnote:
    "La tarjeta de aquí basta para la vuelta. El recorrido, las distancias, el hándicap y las estadísticas de todas tus vueltas están en la app.",
  moreAbout: (name) => `Más sobre ${name}`,
  playMetaTitle: (name) => `${name} · Llevar la cuenta`,
  playMetaDescription: (name) =>
    `Lleva la cuenta de tu vuelta en ${name} – en la app, sin instalar nada o directamente en el navegador.`,
  notFound: "Campo no encontrado · GolfTrack",
  holesUnit: (kind) => (kind === "golf" ? "hoyos" : "pistas"),
  holeUnit: (kind) => (kind === "golf" ? "Hoyo" : "Pista"),
  setupTitle: "¿Quién juega?",
  setupText: "Escribe los nombres – o deja los campos vacíos.",
  player: (n) => `Jugador ${n}`,
  playerName: (n) => `Nombre del jugador ${n}`,
  addPlayer: "+ Añadir",
  removePlayer: "− Quitar",
  startRound: (holes, unit) => `Empezar vuelta · ${holes} ${unit}`,
  resumeTitle: "Vuelta en curso",
  holeOf: (unit, hole, holes) => `${unit} ${hole} de ${holes}`,
  keepCounting: "Seguir",
  reportRound: "Enviar de forma anónima a la instalación",
  reportRoundDone: "Enviado a la instalación – ¡gracias!",
  reportRoundFailed: "Error al enviar – inténtalo de nuevo",
  reportRoundInfo:
    "Ayuda al responsable a ver qué hoyos son difíciles y cuándo hay mucha gente. Solo se envían el día, la franja horaria (aproximada), la duración, el número de jugadores y los golpes por hoyo – sin nombres ni ubicación. La instalación solo ve totales a partir de diez vueltas.",
  consentTitle: "¿Enviar la partida de forma anónima a la instalación?",
  consentText: "Solo golpes, duración y número de jugadores. Sin nombres.",
  consentYes: "Sí",
  consentNo: "No",
  consentPrivacy: "Privacidad",
  consentRewardHow: "Si dices que sí, al final de la ronda recibes un código. Enséñalo en caja.",
  maxStrokesRule: (max) => `Máx. ${max} golpes, luego ${max + 1}`,
  startLane: "Hoyo de salida",
  houseRules: "Normas de la casa",
  goodToKnow: "Información útil",
  timeLeft: (minutes) => `Quedan ${minutes} min de juego`,
  timeUp: "Se acabó el tiempo de juego",
  rewardOffer: (text) => `Como agradecimiento: ${text}`,
  rewardTitle: "Tu agradecimiento",
  rewardShow: "Enseña este código en caja.",
  rewardValid: (validFor) =>
    validFor === "day"
      ? "El código es válido hasta el final del día."
      : `El código es válido durante ${validSpan(validFor, [(n) => `${n} minutos`, "una hora", (n) => `${n} horas`])} después de la ronda.`,
  rewardValidUntil: (time) => `Válido hasta: ${time}`,
  rewardExpired: "Este código ha caducado.",
  presenceTitle: (club) => `¿Ser visible para ${club}?`,
  presenceText: (club, golf) =>
    `${club} quiere ver quién está jugando ahora. El operador ve tu nombre y ${golf ? "el hoyo" : "la pista"} en que estás mientras dura la vuelta y puede enviarte mensajes sobre el juego (p. ej. aviso de tormenta, cierre). Los demás jugadores solo aparecen como número.`,
  presenceNameLabel: "Tu nombre",
  presenceYes: "Ser visible",
  presenceNo: "No compartir",
  presenceWebNote: "Los mensajes aparecen aquí mientras la tarjeta esté abierta. Puedes dejar de compartir en cualquier momento durante la vuelta.",
  presenceVisible: (club) => `Visible para ${club}`,
  presenceStop: "Dejar de compartir",
  messageFrom: (club) => `Mensaje de ${club}`,
  messageSent: (time) => `Enviado a las ${time}`,
  messageOk: "OK",
  discard: "Descartar",
  result: "Resultado",
  total: (n) => `Total: ${n}`,
  done: "Listo",
  back: "‹ Atrás",
  next: "Siguiente ›",
  strokeLess: (name) => `Un golpe menos para ${name}`,
  strokeMore: (name) => `Un golpe más para ${name}`,
  holesTotal: (n) => `de ${n}`,
  nextTo: (hole) => `Siguiente: ${hole} ›`,
  strokesWord: (n) => (n === 1 ? "golpe" : "golpes"),
  plusHint: "Toca + en cada golpe. ¿Error? Corrige con −.",
  noStrokesYet: "Sin golpes",
  nextAnyway: "Seguir de todos modos ›",
  closedLanes: (lanes) =>
    lanes.length === 1
      ? `La pista ${lanes[0]} no está disponible en este momento.`
      : `Las pistas ${joinLanes(lanes, "y")} no están disponibles en este momento.`,
  laneClosedNext: "Pasa a la siguiente pista – esta no cuenta.",
  laneUnavailable: "no disponible",
  trophies: "Trofeos",
  nobody: "nadie",
  newRound: "Nueva vuelta",
  closeCounter: "Cerrar tarjeta",
  contests: "Retos",
  contestsActive: (n) => `${n} ${n === 1 ? "activo" : "activos"}`,
  contestsNone: "ninguno",
  contestsExplain:
    "Se juegan junto a la puntuación. Siempre cuenta toda la tarjeta, da igual cuándo añadas uno.",
  change: "Cambiar",
  add: "Añadir",
  stillOpen: "pendiente",
  contestsTeaser: "Racha, ases, duelo de pistas y más – en paralelo.",
  challenges: {
    streak: {
      name: "Racha",
      rule: "¿Quién logra la racha más larga de pistas seguidas con 2 golpes como máximo?",
      unit: "seguidas",
    },
    aces: { name: "Cazador de ases", rule: "¿Quién emboca más veces al primer golpe?", unit: "ases" },
    holeWins: {
      name: "Duelo de pistas",
      rule: "¿Quién gana más pistas en solitario? Si hay empate en una pista, no es para nadie.",
      unit: "pistas",
    },
    steady: {
      name: "Nervios de acero",
      rule: "¿Quién comete menos fallos de 4 golpes o más?",
      unit: "fallos",
    },
    comeback: {
      name: "Remontada",
      rule: "¿Quién juega la segunda mitad claramente mejor que la primera?",
      unit: "golpes menos",
    },
    finish: {
      name: "Esprint final",
      rule: "¿Quién necesita menos golpes en las últimas 3 pistas?",
      unit: "golpes",
    },
  },
};

/** Polnisch: Zahlwörter je nach Endung (1 / 2–4 / 5+), wie in der App. */
function plPlural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  const mod10 = n % 10;
  const mod100 = n % 100;
  if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
  return many;
}

/** Tschechisch: 1 / 2–4 / 5+. */
function csPlural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  if (n >= 2 && n <= 4) return few;
  return many;
}

const pl: PlayCopy = {
  langLabel: "Język",
  startMarginal: "Graj",
  startTitle: "Rozpocznij rundę",
  startIntro:
    "Zwykle skanujesz kod przy starcie. Jeśli to nie działa, wybierz tutaj swoje pole – reszta jest taka sama.",
  startMetaTitle: "Rozpocznij rundę · GolfTrack",
  startMetaDescription:
    "Wybierz pole i licz uderzenia – w aplikacji, bez instalacji albo prosto w przeglądarce.",
  startEmpty: "Nie zatwierdzono jeszcze żadnego pola.",
  startEmptyLink: "Dodaj swoje.",
  startFootnote:
    "Jeśli aplikacja jest zainstalowana, runda otworzy się w niej. Na iPhonie bez aplikacji wystarczy App Clip – bez instalacji. W przeciwnym razie liczysz w przeglądarce.",
  startDirectory: "Wszystkie pola w katalogu",
  searchLabel: "Szukaj pola",
  searchPlaceholder: "Szukaj pola lub miejscowości",
  courseCount: (n) => `${n} ${plPlural(n, "pole", "pola", "pól")}`,
  courseCountFiltered: (shown, total) => `${shown} z ${total}`,
  searchNone:
    "Nie znaleziono pola. Jeśli twojego jeszcze nie ma w katalogu, zarządca może je dodać na",
  searchNoneAfter: ".",
  welcomeGolf: "Miło, że jesteś! Od teraz liczymy za ciebie – dołek po dołku.",
  welcomeMinigolf: "Miło, że jesteś! Od teraz liczymy za ciebie – tor po torze.",
  getApp: "Pobierz GolfTrack",
  startPlay: "Rozpocznij",
  playFootnote:
    "Ta karta wyników wystarczy na rundę. Ślad gry, odległości, handicap i statystyki ze wszystkich rund są w aplikacji.",
  moreAbout: (name) => `Więcej o ${name}`,
  playMetaTitle: (name) => `${name} · Licz uderzenia`,
  playMetaDescription: (name) =>
    `Licz swoją rundę na ${name} – w aplikacji, bez instalacji albo prosto w przeglądarce.`,
  notFound: "Nie znaleziono pola · GolfTrack",
  holesUnit: (kind) => (kind === "golf" ? "dołków" : "torów"),
  holeUnit: (kind) => (kind === "golf" ? "Dołek" : "Tor"),
  setupTitle: "Kto gra?",
  setupText: "Wpisz imiona – albo po prostu zostaw pola puste.",
  player: (n) => `Gracz ${n}`,
  playerName: (n) => `Imię gracza ${n}`,
  addPlayer: "+ Dodaj",
  removePlayer: "− Usuń",
  startRound: (holes, unit) => `Rozpocznij rundę · ${holes} ${unit}`,
  resumeTitle: "Rozpoczęta runda",
  holeOf: (unit, hole, holes) => `${unit} ${hole} z ${holes}`,
  keepCounting: "Licz dalej",
  reportRound: "Zgłoś anonimowo do obiektu",
  reportRoundDone: "Zgłoszono do obiektu – dziękujemy!",
  reportRoundFailed: "Wysyłanie nie powiodło się – spróbuj ponownie",
  reportRoundInfo:
    "Pomaga operatorowi zobaczyć, które dołki są trudne i kiedy jest tłoczno. Wysyłane są tylko dzień, pora dnia (w przybliżeniu), czas gry, liczba graczy i uderzenia na dołek – bez imion i lokalizacji. Obiekt widzi tylko sumy od dziesięciu rund.",
  consentTitle: "Wysłać rundę anonimowo do obiektu?",
  consentText: "Tylko uderzenia, czas gry i liczba graczy. Bez imion.",
  consentYes: "Tak",
  consentNo: "Nie",
  consentPrivacy: "Prywatność",
  consentRewardHow: "Jeśli się zgodzisz, na koniec rundy dostaniesz kod. Pokaż go przy kasie.",
  maxStrokesRule: (max) => `Maks. ${max} uderzeń, potem ${max + 1}`,
  startLane: "Dołek startowy",
  houseRules: "Zasady obiektu",
  goodToKnow: "Dobrze wiedzieć",
  timeLeft: (minutes) => `Zostało ${minutes} min gry`,
  timeUp: "Czas gry minął",
  rewardOffer: (text) => `W podziękowaniu: ${text}`,
  rewardTitle: "Twoje podziękowanie",
  rewardShow: "Pokaż ten kod przy kasie.",
  rewardValid: (validFor) =>
    validFor === "day"
      ? "Kod jest ważny do końca dnia."
      : `Kod jest ważny przez ${validSpan(validFor, [(n) => slavic(n, "minuty", "minut", true), "godzinę", (n) => slavic(n, "godziny", "godzin", true)])} po zakończeniu rundy.`,
  rewardValidUntil: (time) => `Ważny do ${time}`,
  rewardExpired: "Ten kod wygasł.",
  presenceTitle: (club) => `Być widocznym dla ${club}?`,
  presenceText: (club, golf) =>
    `${club} chce widzieć, kto teraz gra. Operator widzi twoje imię i ${golf ? "dołek" : "tor"}, na którym jesteś, dopóki trwa runda, i może wysyłać ci wiadomości o grze (np. ostrzeżenie przed burzą, zamknięcie). Współgracze widoczni są tylko jako liczba.`,
  presenceNameLabel: "Twoje imię",
  presenceYes: "Bądź widoczny",
  presenceNo: "Nie udostępniaj",
  presenceWebNote: "Wiadomości pojawiają się tutaj, dopóki karta wyników jest otwarta. Udostępnianie możesz wyłączyć w każdej chwili w trakcie rundy.",
  presenceVisible: (club) => `Widoczny dla ${club}`,
  presenceStop: "Przestań udostępniać",
  messageFrom: (club) => `Wiadomość od ${club}`,
  messageSent: (time) => `Wysłano o ${time}`,
  messageOk: "OK",
  discard: "Odrzuć",
  result: "Wynik",
  total: (n) => `Razem: ${n}`,
  done: "Gotowe",
  back: "‹ Wstecz",
  next: "Dalej ›",
  strokeLess: (name) => `Jedno uderzenie mniej dla: ${name}`,
  strokeMore: (name) => `Jedno uderzenie więcej dla: ${name}`,
  holesTotal: (n) => `z ${n}`,
  nextTo: (hole) => `Dalej: ${hole} ›`,
  strokesWord: (n) =>
    n === 1 ? "uderzenie" : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? "uderzenia" : "uderzeń",
  plusHint: "Przy każdym uderzeniu dotknij +. Pomyłka? Popraw przyciskiem −.",
  noStrokesYet: "Brak uderzeń",
  nextAnyway: "Mimo to dalej ›",
  closedLanes: (lanes) =>
    lanes.length === 1
      ? `Tor ${lanes[0]} jest obecnie niedostępny.`
      : `Tory ${joinLanes(lanes, "i")} są obecnie niedostępne.`,
  laneClosedNext: "Przejdź do następnego toru – ten się nie liczy.",
  laneUnavailable: "niedostępny",
  trophies: "Puchary",
  nobody: "nikt",
  newRound: "Nowa runda",
  closeCounter: "Zamknij kartę",
  contests: "Rywalizacje",
  contestsActive: (n) => `${n} ${plPlural(n, "aktywna", "aktywne", "aktywnych")}`,
  contestsNone: "brak",
  contestsExplain:
    "Toczą się obok liczenia uderzeń. Liczy się zawsze cała karta, niezależnie od tego, kiedy jakąś dodasz.",
  change: "Zmień",
  add: "Dodaj",
  stillOpen: "jeszcze otwarte",
  contestsTeaser: "Seria, asy, pojedynek na torach i więcej – równolegle.",
  challenges: {
    streak: {
      name: "Seria",
      rule: "Kto zrobi najdłuższą serię torów z rzędu, każdy w maksymalnie 2 uderzeniach?",
      unit: "z rzędu",
    },
    aces: { name: "Łowca asów", rule: "Kto najczęściej trafia do dołka pierwszym uderzeniem?", unit: "asy" },
    holeWins: {
      name: "Pojedynek na torach",
      rule: "Kto samodzielnie wygra najwięcej torów? Przy remisie na torze nie dostaje go nikt.",
      unit: "torów",
    },
    steady: {
      name: "Nerwy ze stali",
      rule: "Kto zaliczy najmniej wpadek po 4 uderzenia lub więcej?",
      unit: "wpadek",
    },
    comeback: {
      name: "Pogoń",
      rule: "Kto zagra drugą połowę wyraźnie lepiej niż pierwszą?",
      unit: "uderzeń lepiej",
    },
    finish: {
      name: "Finisz",
      rule: "Kto potrzebuje najmniej uderzeń na ostatnich 3 torach?",
      unit: "uderzeń",
    },
  },
};

const cs: PlayCopy = {
  langLabel: "Jazyk",
  startMarginal: "Hrát",
  startTitle: "Spustit kolo",
  startIntro:
    "Obvykle naskenuješ kód u odpaliště. Pokud to nejde, vyber si hřiště tady – zbytek je stejný.",
  startMetaTitle: "Spustit kolo · GolfTrack",
  startMetaDescription:
    "Vyber hřiště a počítej rány – v aplikaci, bez instalace nebo přímo v prohlížeči.",
  startEmpty: "Zatím není schválené žádné hřiště.",
  startEmptyLink: "Přidej své.",
  startFootnote:
    "Pokud máš aplikaci nainstalovanou, kolo se otevře v ní. Na iPhonu bez aplikace stačí App Clip – bez instalace. Jinak počítáš v prohlížeči.",
  startDirectory: "Všechna hřiště v adresáři",
  searchLabel: "Hledat hřiště",
  searchPlaceholder: "Hledat hřiště nebo obec",
  courseCount: (n) => `${n} ${csPlural(n, "hřiště", "hřiště", "hřišť")}`,
  courseCountFiltered: (shown, total) => `${shown} z ${total}`,
  searchNone:
    "Hřiště nenalezeno. Pokud tvoje ještě není v adresáři, provozovatel ho může přidat na",
  searchNoneAfter: ".",
  welcomeGolf: "Vítej! Od teď počítáme za tebe – jamku po jamce.",
  welcomeMinigolf: "Vítej! Od teď počítáme za tebe – dráhu po dráze.",
  getApp: "Stáhnout GolfTrack",
  startPlay: "Začít",
  playFootnote:
    "Tahle karta na kolo stačí. Záznam trasy, vzdálenosti, handicap a statistiky ze všech kol najdeš v aplikaci.",
  moreAbout: (name) => `Více o ${name}`,
  playMetaTitle: (name) => `${name} · Počítat rány`,
  playMetaDescription: (name) =>
    `Počítej své kolo na ${name} – v aplikaci, bez instalace nebo přímo v prohlížeči.`,
  notFound: "Hřiště nenalezeno · GolfTrack",
  holesUnit: (kind) => (kind === "golf" ? "jamek" : "drah"),
  holeUnit: (kind) => (kind === "golf" ? "Jamka" : "Dráha"),
  setupTitle: "Kdo hraje?",
  setupText: "Zadej jména – nebo pole prostě nech prázdná.",
  player: (n) => `Hráč ${n}`,
  playerName: (n) => `Jméno hráče ${n}`,
  addPlayer: "+ Přidat",
  removePlayer: "− Odebrat",
  startRound: (holes, unit) => `Spustit kolo · ${holes} ${unit}`,
  resumeTitle: "Rozehrané kolo",
  holeOf: (unit, hole, holes) => `${unit} ${hole} z ${holes}`,
  keepCounting: "Pokračovat",
  reportRound: "Anonymně nahlásit hřišti",
  reportRoundDone: "Nahlášeno hřišti – děkujeme!",
  reportRoundFailed: "Odeslání se nezdařilo – zkusit znovu",
  reportRoundInfo:
    "Pomáhá provozovateli zjistit, které jamky jsou těžké a kdy je plno. Odesílá se jen den, přibližná denní doba, délka hry, počet hráčů a údery na jamku – žádná jména, žádná poloha. Hřiště vidí jen součty od deseti kol.",
  consentTitle: "Odeslat hru anonymně hřišti?",
  consentText: "Jen údery, délka hry a počet hráčů. Žádná jména.",
  consentYes: "Ano",
  consentNo: "Ne",
  consentPrivacy: "Ochrana soukromí",
  consentRewardHow: "Když řekneš ano, dostaneš na konci hry kód. Ukaž ho u pokladny.",
  maxStrokesRule: (max) => `Max. ${max} úderů, pak ${max + 1}`,
  startLane: "Startovní jamka",
  houseRules: "Pravidla hřiště",
  goodToKnow: "Dobré vědět",
  timeLeft: (minutes) => `Zbývá ${minutes} min hry`,
  timeUp: "Čas hry vypršel",
  rewardOffer: (text) => `Jako poděkování: ${text}`,
  rewardTitle: "Tvoje poděkování",
  rewardShow: "Ukaž tento kód u pokladny.",
  rewardValid: (validFor) =>
    validFor === "day"
      ? "Kód platí do konce dne."
      : `Kód platí ${validSpan(validFor, [(n) => slavic(n, "minuty", "minut", false), "hodinu", (n) => slavic(n, "hodiny", "hodin", false)])} po skončení hry.`,
  rewardValidUntil: (time) => `Platí do ${time}`,
  rewardExpired: "Platnost tohoto kódu vypršela.",
  presenceTitle: (club) => `Být viditelný pro ${club}?`,
  presenceText: (club, golf) =>
    `${club} chce vidět, kdo právě hraje. Provozovatel vidí tvé jméno a ${golf ? "jamku" : "dráhu"}, na které jsi, dokud hra probíhá, a může ti posílat zprávy o provozu (např. varování před bouřkou, uzavření). Spoluhráči se zobrazí jen jako počet.`,
  presenceNameLabel: "Tvoje jméno",
  presenceYes: "Být viditelný",
  presenceNo: "Nesdílet",
  presenceWebNote: "Zprávy se zobrazí tady, dokud je karta otevřená. Sdílení můžeš kdykoli během hry ukončit.",
  presenceVisible: (club) => `Viditelný pro ${club}`,
  presenceStop: "Přestat sdílet",
  messageFrom: (club) => `Zpráva od ${club}`,
  messageSent: (time) => `Odesláno v ${time}`,
  messageOk: "OK",
  discard: "Zahodit",
  result: "Výsledek",
  total: (n) => `Celkem: ${n}`,
  done: "Hotovo",
  back: "‹ Zpět",
  next: "Další ›",
  strokeLess: (name) => `O ránu méně: ${name}`,
  strokeMore: (name) => `O ránu více: ${name}`,
  holesTotal: (n) => `z ${n}`,
  nextTo: (hole) => `Dál: ${hole} ›`,
  strokesWord: (n) => (n === 1 ? "úder" : n >= 2 && n <= 4 ? "údery" : "úderů"),
  plusHint: "Při každém úderu klepněte na +. Překlep? Opravte tlačítkem −.",
  noStrokesYet: "Žádné údery",
  nextAnyway: "Přesto pokračovat ›",
  closedLanes: (lanes) =>
    lanes.length === 1
      ? `Dráha ${lanes[0]} momentálně není k dispozici.`
      : `Dráhy ${joinLanes(lanes, "a")} momentálně nejsou k dispozici.`,
  laneClosedNext: "Pokračuj na další dráhu – tahle se nepočítá.",
  laneUnavailable: "není k dispozici",
  trophies: "Poháry",
  nobody: "nikdo",
  newRound: "Nové kolo",
  closeCounter: "Zavřít kartu",
  contests: "Soutěže",
  contestsActive: (n) => `${n} ${csPlural(n, "aktivní", "aktivní", "aktivních")}`,
  contestsNone: "žádné",
  contestsExplain:
    "Běží souběžně s počítáním ran. Hodnotí se vždy celá karta, ať soutěž přidáš kdykoli.",
  change: "Změnit",
  add: "Přidat",
  stillOpen: "zatím otevřené",
  contestsTeaser: "Série, esa, souboj na drahách a další – běží souběžně.",
  challenges: {
    streak: {
      name: "Série",
      rule: "Kdo zahraje nejdelší sérii drah za sebou, každou nejvýš na 2 rány?",
      unit: "za sebou",
    },
    aces: { name: "Lovec es", rule: "Kdo nejčastěji trefí jamku první ranou?", unit: "es" },
    holeWins: {
      name: "Souboj na drahách",
      rule: "Kdo vyhraje sám nejvíc drah? Při remíze na dráze ji nezíská nikdo.",
      unit: "drah",
    },
    steady: {
      name: "Ocelové nervy",
      rule: "Kdo má nejméně zaváhání na 4 rány a více?",
      unit: "zaváhání",
    },
    comeback: {
      name: "Stíhací jízda",
      rule: "Kdo zahraje druhou polovinu nejvýrazněji lépe než první?",
      unit: "ran lépe",
    },
    finish: {
      name: "Závěrečný finiš",
      rule: "Kdo potřebuje na posledních 3 drahách nejméně ran?",
      unit: "ran",
    },
  },
};

const COPY: Record<PlayLang, PlayCopy> = { de, en, fr, it, es, pl, cs };

export function playCopy(lang: PlayLang): PlayCopy {
  return COPY[lang];
}

/**
 * Bevorzugte Sprache aus dem `Accept-Language`-Kopf: die erste unterstützte,
 * nach Gewichtung sortiert. `de-AT` zählt als `de`, `cz` (wie auf manchen
 * Aushängen) als `cs`.
 */
export function langFromAcceptLanguage(header: string | null | undefined): PlayLang | null {
  if (!header) return null;
  const entries = header
    .split(",")
    .map((part, index) => {
      const [tag, ...params] = part.trim().split(";");
      const q = params.find((p) => p.trim().startsWith("q="));
      return { tag: tag.toLowerCase(), q: q ? Number(q.trim().slice(2)) || 0 : 1, index };
    })
    .filter((entry) => entry.tag && entry.q > 0)
    .sort((a, b) => b.q - a.q || a.index - b.index);

  for (const { tag } of entries) {
    const base = tag.split("-")[0];
    const lang = base === "cz" ? "cs" : base;
    if (isPlayLang(lang)) return lang;
  }
  return null;
}
