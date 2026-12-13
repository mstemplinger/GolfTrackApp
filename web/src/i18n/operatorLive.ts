import type { OperatorLang } from "./operator";

/**
 * Texte der Portal-Seite „Codes“ (`/course/<kennung>/live`): welche Gruppen
 * gerade mit Dankeschön-Code spielen und welche fertig sind.
 */
export interface OperatorLiveCopy {
  title: string;
  metaTitle: string;
  intro: string;
  playingTitle: string;
  playingEmpty: string;
  finishedTitle: string;
  finishedEmpty: string;
  redeemedTitle: string;
  /** „seit 34 Min.“ */
  since: (duration: string) => string;
  players: (n: number) => string;
  lane: (lane: number, lanes: number) => string;
  /** „fertig um 14:32“ bzw. „fertig gestern 18:10“ */
  finishedAt: (when: string) => string;
  played: (duration: string) => string;
  durationUnknown: string;
  /** Fertige Runde unmöglich schnell: „mindestens 24 Min.“, „gespielt 2 Min.“ */
  tooFast: (players: number, lanes: number, minimum: string, played: string) => string;
  /** Laufende Runde schneller, als es gehen kann. */
  tooFastPlaying: (minimum: string) => string;
  redeem: string;
  redeemed: (when: string) => string;
  undo: string;
  yesterday: string;
  minutes: (n: number) => string;
  hoursMinutes: (h: number, m: number) => string;
  lessThanMinute: string;
  rewardOff: string;
  rewardOffLink: string;
  /** Eingestellte Belohnung, oben auf der Seite. */
  rewardIs: (text: string) => string;
  rewardChange: string;
  updated: (time: string) => string;
  /** Knopf für die Vollbild-Ansicht (Tablet, Monitor an der Kasse). */
  enlarge: string;
  shrink: string;
  /** Fußnote mit der eingestellten Abbruchzeit, etwa „2 Std.“ */
  footnote: (abandon: string) => string;
  failed: string;
  hours: (h: number) => string;
  abandonLabel: string;
  abandonHint: string;
  tomorrow: string;
  /** Gültigkeit hinter der Belohnung oben: ohne Ablauf, bis Tagesende, x nach Rundenende. */
  validNone: string;
  validDay: string;
  validFor: (span: string) => string;
  /** In der Zeile eines offenen Codes: „gültig bis 15:32“ */
  validUntil: (time: string) => string;
  /** Statt des Knopfs bei abgelaufenen Codes: „abgelaufen um 15:32“ */
  expiredAt: (when: string) => string;
  expiredTitle: string;
  /** Beim Einlösen gerade abgelaufen. */
  expiredNow: string;
}

const de: OperatorLiveCopy = {
  title: "Dankeschön-Codes",
  metaTitle: "Codes · GolfTrack für Betreiber",
  intro:
    "Jede Gruppe, die ihre Runde anonym teilt, bekommt einen eigenen Code. Hier sehen Sie live, welche Codes gerade spielen – und an der Kasse, ob ein Code echt ist, wie lange gespielt wurde und mit wie vielen.",
  playingTitle: "Gerade auf der Anlage",
  playingEmpty: "Gerade spielt keine Gruppe mit Code.",
  finishedTitle: "Fertig – Code an der Kasse",
  finishedEmpty: "Gerade wartet kein fertiger Code auf die Kasse.",
  redeemedTitle: "Schon eingelöst",
  since: (duration) => `seit ${duration}`,
  players: (n) => (n === 1 ? "1 Spieler" : `${n} Spieler`),
  lane: (lane, lanes) => `Bahn ${lane} von ${lanes}`,
  finishedAt: (when) => `fertig ${when}`,
  played: (duration) => `gespielt ${duration}`,
  durationUnknown: "Dauer unbekannt – nicht prüfbar",
  tooFast: (players, lanes, minimum, played) =>
    `Zu schnell: nur ${played} gespielt, ${players} Spieler × ${lanes} ${lanes === 1 ? "Bahn" : "Bahnen"} brauchen aber mindestens ${minimum} – das kann eigentlich nicht sein. Der Code wurde vermutlich ohne echte Runde erzeugt.`,
  tooFastPlaying: (minimum) =>
    `Ungewöhnlich schnell – für die bisherigen Bahnen wären mindestens ${minimum} nötig.`,
  redeem: "Eingelöst",
  redeemed: (when) => `Eingelöst ${when}`,
  undo: "Rückgängig",
  yesterday: "gestern",
  minutes: (n) => `${n} Min.`,
  hoursMinutes: (h, m) => `${h} Std. ${String(m).padStart(2, "0")} Min.`,
  lessThanMinute: "unter 1 Min.",
  rewardOff: "Das Dankeschön ist ausgeschaltet – Gäste bekommen gerade keinen Code.",
  rewardOffLink: "Belohnung einstellen unter Spielregeln",
  rewardIs: (text) => `Belohnung für geteilte Runden: „${text}“`,
  rewardChange: "Belohnung ändern unter Spielregeln",
  updated: (time) => `Aktualisiert sich von selbst · Stand ${time}`,
  enlarge: "Großansicht",
  shrink: "Verkleinern",
  footnote: (abandon) =>
    `Hier erscheinen nur Gruppen, die vor der ersten Bahn „Ja“ zum anonymen Teilen gesagt haben – ohne Namen. Runden aus der App und dem App Clip stehen erst nach dem Spiel unter „Fertig“. Meldet sich eine Runde ${abandon} lang nicht, gilt sie als abgebrochen. Unter 30 Sekunden je Spieler und Bahn ist eine Runde nicht zu schaffen – solche Codes sind rot markiert. Wie lange ein Code nach Rundenende gilt, stellen Sie unter Spielregeln ein; abgelaufene Codes stehen ganz unten und lassen sich nicht mehr einlösen. Nach 48 Stunden verschwindet jede Runde von selbst.`,
  failed: "Das hat nicht geklappt. Bitte noch einmal versuchen.",
  hours: (h) => `${h} Std.`,
  abandonLabel: "Laufende Runde gilt als abgebrochen nach",
  abandonHint: "So lange ohne Lebenszeichen (keine neue Bahn) bleibt eine Gruppe unter „Gerade auf der Anlage“.",
  tomorrow: "morgen",
  validNone: "Code ohne Ablauf",
  validDay: "Code gilt bis Tagesende",
  validFor: (span) => `Code gilt ${span} nach Rundenende`,
  validUntil: (time) => `gültig bis ${time}`,
  expiredAt: (when) => `abgelaufen ${when}`,
  expiredTitle: "Abgelaufen – nicht mehr einlösbar",
  expiredNow: "Dieser Code ist gerade abgelaufen und lässt sich nicht mehr einlösen.",
};

const en: OperatorLiveCopy = {
  title: "Thank-you codes",
  metaTitle: "Codes · GolfTrack for operators",
  intro:
    "Every group that shares its round anonymously gets its own code. Here you can see live which codes are playing right now – and at the till, whether a code is genuine, how long the group played and how many of them there were.",
  playingTitle: "On the course right now",
  playingEmpty: "No group with a code is playing right now.",
  finishedTitle: "Finished – code at the till",
  finishedEmpty: "No finished code is waiting at the till right now.",
  redeemedTitle: "Already redeemed",
  since: (duration) => `for ${duration}`,
  players: (n) => (n === 1 ? "1 player" : `${n} players`),
  lane: (lane, lanes) => `Hole ${lane} of ${lanes}`,
  finishedAt: (when) => `finished ${when}`,
  played: (duration) => `played ${duration}`,
  durationUnknown: "duration unknown – can't be checked",
  tooFast: (players, lanes, minimum, played) =>
    `Too fast: only ${played} played, but ${players} ${players === 1 ? "player" : "players"} × ${lanes} ${lanes === 1 ? "hole" : "holes"} need at least ${minimum} – that can't really be. The code was probably created without a real round.`,
  tooFastPlaying: (minimum) =>
    `Unusually fast – the holes played so far would take at least ${minimum}.`,
  redeem: "Redeemed",
  redeemed: (when) => `Redeemed ${when}`,
  undo: "Undo",
  yesterday: "yesterday",
  minutes: (n) => `${n} min`,
  hoursMinutes: (h, m) => `${h} h ${String(m).padStart(2, "0")} min`,
  lessThanMinute: "under 1 min",
  rewardOff: "The thank-you is switched off – guests currently get no code.",
  rewardOffLink: "Set up the reward under Game rules",
  rewardIs: (text) => `Reward for shared rounds: “${text}”`,
  rewardChange: "Change the reward under Game rules",
  updated: (time) => `Updates by itself · as of ${time}`,
  enlarge: "Full screen",
  shrink: "Exit full screen",
  footnote: (abandon) =>
    `Only groups that said “Yes” to anonymous sharing before the first hole appear here – without names. Rounds from the app and the App Clip only show up under “Finished” after the game. A round that sends no sign of life for ${abandon} counts as abandoned. Less than 30 seconds per player and hole is impossible – such codes are marked in red. How long a code stays valid after the round is set under Game rules; expired codes are listed at the bottom and can no longer be redeemed. Every round disappears by itself after 48 hours.`,
  failed: "That didn't work. Please try again.",
  hours: (h) => `${h} h`,
  abandonLabel: "A running round counts as abandoned after",
  abandonHint: "This long without a sign of life (no new hole) a group stays under “On the course right now”.",
  tomorrow: "tomorrow",
  validNone: "Code doesn't expire",
  validDay: "Code valid until the end of the day",
  validFor: (span) => `Code valid for ${span} after the round`,
  validUntil: (time) => `valid until ${time}`,
  expiredAt: (when) => `expired ${when}`,
  expiredTitle: "Expired – can no longer be redeemed",
  expiredNow: "This code has just expired and can no longer be redeemed.",
};

export function operatorLiveCopy(lang: OperatorLang): OperatorLiveCopy {
  return lang === "en" ? en : de;
}
