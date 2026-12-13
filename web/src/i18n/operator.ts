/**
 * Texte des Betreiber-Portals (operator.golftrack.app) – Deutsch und
 * Englisch. Welche Sprache gilt, entscheidet `lib/operatorLang.ts`.
 */

export const OPERATOR_LANGS = ["de", "en"] as const;
export type OperatorLang = (typeof OPERATOR_LANGS)[number];
export const OPERATOR_LANG_COOKIE = "gt_operator_lang";
/** Mindestlänge, wenn Betreiber ihr Passwort selbst setzen. */
export const MIN_OPERATOR_PASSWORD = 10;

export function isOperatorLang(v: unknown): v is OperatorLang {
  return v === "de" || v === "en";
}

export interface ReportCopy {
  locale: string;
  rounds: string;
  duration: string;
  durationNote: (n: number) => string;
  group: string;
  players: (n: number) => string;
  source: string;
  sources: Record<string, string>;
  anomaly: (unit: string, hole: number, delta: string, before: string, recent: string, minigolf: boolean) => string;
  perWeek: string;
  busy: string;
  weekdays: string[];
  slots: string[];
  difficulty: (unit: string) => string;
  par: string;
  hcpReal: string;
  hcpRealHint: string;
  avgStrokes: string;
  overPar: string;
  avgPutts: string;
  ace: string;
  samples: string;
  length: string;
  tees: string;
  noData: string;
  weekOf: (date: string) => string;
  unitHole: string;
  unitLane: string;
  unitHoles: string;
  unitLanes: string;
  teeNames: Record<string, string>;
  period: (days: number) => string;
  periodLabel: string;
}

export interface AccountCopy {
  nav: string;
  title: string;
  intro: string;
  profile: string;
  name: string;
  nameHint: string;
  email: string;
  emailHint: string;
  currentPassword: string;
  currentPasswordHint: string;
  save: string;
  saving: string;
  saved: string;
  passwordTitle: string;
  newPassword: string;
  newPasswordHint: (min: number) => string;
  repeatPassword: string;
  changePassword: string;
  passwordChanged: string;
  errWrongPassword: string;
  errEmailTaken: string;
  errEmailInvalid: string;
  errNameRequired: string;
  errTooShort: (min: number) => string;
  errMismatch: string;
  errSame: string;
  errLocked: string;
  coursesTitle: string;
  coursesIntro: string;
  courseName: string;
  requestChange: string;
  requested: string;
  pendingSince: (date: string) => string;
  errNameUnchanged: string;
  withdraw: string;
}

/** „Passwort vergessen“ und „Neues Passwort“ (Link aus der Mail). */
export interface ResetCopy {
  forgot: string;
  forgotTitle: string;
  forgotIntro: string;
  sendLink: string;
  sending: string;
  sent: string;
  backToLogin: string;
  newTitle: string;
  newIntro: string;
  save: string;
  saving: string;
  done: string;
  invalidTitle: string;
  invalidText: string;
  requestNew: string;
  titleForgot: string;
  titleReset: string;
}

export interface OperatorCopy {
  report: ReportCopy;
  account: AccountCopy;
  reset: ResetCopy;
  portal: string;
  forOperators: string;
  signIn: string;
  signingIn: string;
  signInIntro: string;
  email: string;
  password: string;
  wrongCredentials: string;
  locked: string;
  noAccess: string;
  signOut: string;
  myCourses: string;
  roundStats: string;
  myCoursesIntro: (min: number) => string;
  noCourses: string;
  golfCourse: string;
  minigolf: string;
  minigolfFacility: string;
  roundsIn30: string;
  back: string;
  tooFew: string;
  tooFewText: (min: number) => string;
  nothingShared: string;
  footnote: string;
  titleLogin: string;
  titleHome: string;
  titleCourse: string;
}

const de: OperatorCopy = {
  report: {
    locale: "de-DE",
    rounds: "Gemeldete Runden",
    duration: "Ø Spieldauer (Median)",
    durationNote: (n) => `aus ${n} Runden mit Dauer`,
    group: "Ø Gruppengröße",
    players: (n) => `${n} Spieler`,
    source: "Quelle",
    sources: { app: "App", clip: "App Clip", web: "Browser" },
    anomaly: (unit, hole, delta, before, recent, minigolf) =>
      `${unit} ${hole} ist in den letzten 14 Tagen im Schnitt ${delta} Schläge schwerer als davor (${before} → ${recent}).${minigolf ? " Vielleicht beschädigt?" : ""}`,
    perWeek: "Runden pro Woche",
    busy: "Wann ist viel los?",
    weekdays: ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"],
    slots: ["vormittags", "mittags", "nachmittags", "abends"],
    difficulty: (unit) => `Schwierigkeit je ${unit}`,
    par: "Par",
    hcpReal: "HCP · real",
    hcpRealHint: "Schwierigkeitsrang laut Scorecard / laut Runden",
    avgStrokes: "Ø Schläge",
    overPar: "über Par",
    avgPutts: "Ø Putts",
    ace: "Hole-in-one",
    samples: "Werte",
    length: "Gespielte Länge",
    tees: "Abschläge",
    noData: "Keine Angaben.",
    weekOf: (d) => `Woche ab ${d}`,
    unitHole: "Loch",
    unitLane: "Bahn",
    unitHoles: "Löcher",
    unitLanes: "Bahnen",
    teeNames: {},
    period: (d) => (d === 365 ? "1 Jahr" : `${d} Tage`),
    periodLabel: "Zeitraum",
  },
  account: {
    nav: "Ihr Konto",
    title: "Ihr Konto",
    intro: "Ihre Angaben, Ihr Passwort und die Namen Ihrer Plätze.",
    profile: "Angaben",
    name: "Name",
    nameHint: "So erscheinen Sie im Portal und in unseren E-Mails.",
    email: "E-Mail (Anmeldename)",
    emailHint: "Damit melden Sie sich an. Wir schicken einen Hinweis an die bisherige Adresse.",
    currentPassword: "Aktuelles Passwort",
    currentPasswordHint: "Nur nötig, wenn Sie die E-Mail-Adresse ändern.",
    save: "Speichern",
    saving: "Speichert …",
    saved: "Gespeichert.",
    passwordTitle: "Passwort ändern",
    newPassword: "Neues Passwort",
    newPasswordHint: (min) => `Mindestens ${min} Zeichen. Andere Geräte werden danach abgemeldet.`,
    repeatPassword: "Neues Passwort wiederholen",
    changePassword: "Passwort ändern",
    passwordChanged: "Passwort geändert. Andere Geräte sind abgemeldet.",
    errWrongPassword: "Das aktuelle Passwort stimmt nicht.",
    errEmailTaken: "Diese E-Mail-Adresse gehört schon zu einem anderen Konto.",
    errEmailInvalid: "Diese E-Mail-Adresse sieht nicht gültig aus.",
    errNameRequired: "Bitte einen Namen eintragen.",
    errTooShort: (min) => `Das neue Passwort braucht mindestens ${min} Zeichen.`,
    errMismatch: "Die beiden neuen Passwörter stimmen nicht überein.",
    errSame: "Das neue Passwort ist dasselbe wie das bisherige.",
    errLocked: "Zu viele Fehlversuche. Bitte in einer Viertelstunde noch einmal versuchen.",
    coursesTitle: "Namen Ihrer Plätze",
    coursesIntro:
      "Der Name erscheint in der GolfTrack-App, im App Clip und auf golftrack.app. Änderungen prüfen wir kurz, bevor sie überall sichtbar werden.",
    courseName: "Name",
    requestChange: "Änderung beantragen",
    requested: "Danke – wir prüfen die Änderung und schalten sie frei.",
    pendingSince: (d) => `Wartet auf Freigabe (seit ${d}):`,
    errNameUnchanged: "Der Name ist unverändert.",
    withdraw: "Zurückziehen",
  },
  reset: {
    forgot: "Passwort vergessen?",
    forgotTitle: "Passwort vergessen",
    forgotIntro:
      "Geben Sie die E-Mail-Adresse Ihres Zugangs ein. Wir schicken Ihnen einen Link, mit dem Sie ein neues Passwort festlegen.",
    sendLink: "Link senden",
    sending: "Wird gesendet …",
    sent: "Falls es zu dieser Adresse einen Zugang gibt, ist eine E-Mail unterwegs. Der Link darin gilt eine Stunde. Nichts angekommen? Schauen Sie bitte auch im Spam-Ordner nach.",
    backToLogin: "← Zur Anmeldung",
    newTitle: "Neues Passwort",
    newIntro: "Legen Sie ein neues Passwort für Ihren Zugang fest. Danach sind Sie gleich angemeldet; alle anderen Anmeldungen enden.",
    save: "Passwort speichern",
    saving: "Wird gespeichert …",
    done: "Gespeichert – Sie werden angemeldet …",
    invalidTitle: "Link nicht mehr gültig",
    invalidText:
      "Der Link ist abgelaufen, wurde schon benutzt oder durch einen neueren ersetzt. Fordern Sie einfach einen neuen an.",
    requestNew: "Neuen Link anfordern",
    titleForgot: "Passwort vergessen · GolfTrack für Betreiber",
    titleReset: "Neues Passwort · GolfTrack für Betreiber",
  },
  portal: "Betreiber",
  forOperators: "Für Platzbetreiber",
  signIn: "Anmelden",
  signingIn: "Anmelden …",
  signInIntro:
    "Die anonyme Rundenstatistik Ihrer Anlage – wann viel los ist, wie lange gespielt wird, welche Bahnen schwer sind. Dazu Ihr QR-Aushang, Werbung in der Zählkarte und Werbemittel für den Platz.",
  email: "E-Mail",
  password: "Passwort",
  wrongCredentials: "E-Mail oder Passwort stimmen nicht – oder das Konto ist gesperrt.",
  locked: "Zu viele Fehlversuche. Bitte in einer Viertelstunde noch einmal versuchen.",
  noAccess: "Noch keinen Zugang? Schreiben Sie an",
  signOut: "Abmelden",
  myCourses: "Ihre Plätze",
  roundStats: "Rundenstatistik",
  myCoursesIntro: (min) =>
    `Anonym gemeldete Runden von Spielern, die zugestimmt haben. Zahlen erscheinen ab ${min} Runden im gewählten Zeitraum.`,
  noCourses: "Ihrem Zugang ist noch kein Platz zugewiesen. Bitte melden Sie sich bei contact@golftrack.app.",
  golfCourse: "Golfplatz",
  minigolf: "Minigolf",
  minigolfFacility: "Minigolfanlage",
  roundsIn30: "Runden in 30 Tagen",
  back: "← Ihre Plätze",
  tooFew: "Noch zu wenige Runden für eine Auswertung",
  tooFewText: (min) =>
    `Damit niemand auf einzelne Spielgruppen schließen kann, zeigen wir Zahlen erst ab ${min} gemeldeten Runden im gewählten Zeitraum. Ein längerer Zeitraum hilft oft schon. Mehr Runden kommen zusammen, wenn Ihre Gäste mit GolfTrack zählen – den QR-Code-Aushang dafür finden Sie unter „Aushang“.`,
  nothingShared: "Für Ihren Zugang ist noch keine Auswertung freigeschaltet.",
  footnote:
    "Grundlage sind Runden, die Spieler in der GolfTrack-App, im App Clip oder in der Browser-Zählkarte freiwillig und anonym gemeldet haben – keine Namen, keine Uhrzeiten, keine Standorte. Die Zahlen bilden deshalb nur einen Teil aller Runden ab.",
  titleLogin: "Anmelden · GolfTrack für Betreiber",
  titleHome: "Ihre Plätze · GolfTrack für Betreiber",
  titleCourse: "Platz-Statistik · GolfTrack für Betreiber",
};

const en: OperatorCopy = {
  report: {
    locale: "en-GB",
    rounds: "Rounds reported",
    duration: "Ø duration (median)",
    durationNote: (n) => `from ${n} rounds with a duration`,
    group: "Ø group size",
    players: (n) => `${n} players`,
    source: "Source",
    sources: { app: "App", clip: "App Clip", web: "Browser" },
    anomaly: (unit, hole, delta, before, recent, minigolf) =>
      `${unit} ${hole} has been ${delta} strokes harder on average over the last 14 days than before (${before} → ${recent}).${minigolf ? " Possibly damaged?" : ""}`,
    perWeek: "Rounds per week",
    busy: "When is it busy?",
    weekdays: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    slots: ["morning", "midday", "afternoon", "evening"],
    difficulty: () => "Difficulty per hole",
    par: "Par",
    hcpReal: "HCP · actual",
    hcpRealHint: "Difficulty rank per scorecard / per rounds played",
    avgStrokes: "Ø strokes",
    overPar: "over par",
    avgPutts: "Ø putts",
    ace: "Hole-in-one",
    samples: "Values",
    length: "Length played",
    tees: "Tees",
    noData: "No data.",
    weekOf: (d) => `Week of ${d}`,
    unitHole: "Hole",
    unitLane: "Hole",
    unitHoles: "holes",
    unitLanes: "holes",
    teeNames: {
      black: "Black",
      white: "White",
      gold: "Gold",
      blue: "Blue",
      yellow: "Yellow",
      red: "Red",
      orange: "Orange",
      green: "Green",
      unbekannt: "unknown",
    },
    period: (d) => (d === 365 ? "1 year" : `${d} days`),
    periodLabel: "Period",
  },
  account: {
    nav: "Your account",
    title: "Your account",
    intro: "Your details, your password and the names of your courses.",
    profile: "Details",
    name: "Name",
    nameHint: "How you appear in the portal and in our emails.",
    email: "Email (username)",
    emailHint: "You sign in with it. We send a notice to the previous address.",
    currentPassword: "Current password",
    currentPasswordHint: "Only needed when you change the email address.",
    save: "Save",
    saving: "Saving …",
    saved: "Saved.",
    passwordTitle: "Change password",
    newPassword: "New password",
    newPasswordHint: (min) => `At least ${min} characters. Other devices are signed out afterwards.`,
    repeatPassword: "Repeat new password",
    changePassword: "Change password",
    passwordChanged: "Password changed. Other devices have been signed out.",
    errWrongPassword: "The current password is wrong.",
    errEmailTaken: "This email address already belongs to another account.",
    errEmailInvalid: "This email address doesn't look valid.",
    errNameRequired: "Please enter a name.",
    errTooShort: (min) => `The new password needs at least ${min} characters.`,
    errMismatch: "The two new passwords don't match.",
    errSame: "The new password is the same as the current one.",
    errLocked: "Too many failed attempts. Please try again in fifteen minutes.",
    coursesTitle: "Names of your courses",
    coursesIntro:
      "The name appears in the GolfTrack app, the App Clip and on golftrack.app. We briefly review changes before they go live everywhere.",
    courseName: "Name",
    requestChange: "Request change",
    requested: "Thanks – we'll review the change and publish it.",
    pendingSince: (d) => `Awaiting review (since ${d}):`,
    errNameUnchanged: "The name hasn't changed.",
    withdraw: "Withdraw",
  },
  reset: {
    forgot: "Forgot password?",
    forgotTitle: "Forgot password",
    forgotIntro: "Enter the email address of your account. We'll send you a link to choose a new password.",
    sendLink: "Send link",
    sending: "Sending …",
    sent: "If there is an account for this address, an email is on its way. The link in it works for one hour. Nothing arrived? Please check your spam folder too.",
    backToLogin: "← Back to sign in",
    newTitle: "New password",
    newIntro: "Choose a new password for your account. You'll be signed in right away; all other sessions end.",
    save: "Save password",
    saving: "Saving …",
    done: "Saved – signing you in …",
    invalidTitle: "Link no longer valid",
    invalidText: "The link has expired, was already used or was replaced by a newer one. Just request a new one.",
    requestNew: "Request a new link",
    titleForgot: "Forgot password · GolfTrack for operators",
    titleReset: "New password · GolfTrack for operators",
  },
  portal: "Operator",
  forOperators: "For course operators",
  signIn: "Sign in",
  signingIn: "Signing in …",
  signInIntro:
    "The anonymous round statistics for your course – when it gets busy, how long rounds take, which holes are hard. Plus your QR code sign, advertising on the scorecard and print materials for the course.",
  email: "Email",
  password: "Password",
  wrongCredentials: "Email or password is wrong – or the account is disabled.",
  locked: "Too many failed attempts. Please try again in fifteen minutes.",
  noAccess: "No access yet? Write to",
  signOut: "Sign out",
  myCourses: "Your courses",
  roundStats: "Round statistics",
  myCoursesIntro: (min) =>
    `Rounds reported anonymously by players who agreed to it. Figures appear from ${min} rounds in the selected period.`,
  noCourses: "No course has been assigned to your account yet. Please contact contact@golftrack.app.",
  golfCourse: "Golf course",
  minigolf: "Mini golf",
  minigolfFacility: "Mini golf course",
  roundsIn30: "rounds in 30 days",
  back: "← Your courses",
  tooFew: "Not enough rounds for an evaluation yet",
  tooFewText: (min) =>
    `So that nobody can draw conclusions about individual groups, we only show figures from ${min} reported rounds in the selected period. A longer period often helps. More rounds come in when your guests keep score with GolfTrack – you'll find the QR code sign for that under “Sign”.`,
  nothingShared: "No evaluation has been enabled for your account yet.",
  footnote:
    "Based on rounds that players reported voluntarily and anonymously in the GolfTrack app, the App Clip or the browser scorecard – no names, no times of day, no locations. The figures therefore cover only part of all rounds played.",
  titleLogin: "Sign in · GolfTrack for operators",
  titleHome: "Your courses · GolfTrack for operators",
  titleCourse: "Course statistics · GolfTrack for operators",
};

const COPY: Record<OperatorLang, OperatorCopy> = { de, en };

export function operatorCopy(lang: OperatorLang): OperatorCopy {
  return COPY[lang];
}

/** Deutsch, wenn der Browser Deutsch zuerst nennt – sonst Englisch. */
export function operatorLangFromAccept(header: string | null | undefined): OperatorLang {
  const first = (header ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  return first.startsWith("de") ? "de" : "en";
}
