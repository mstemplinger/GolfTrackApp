import type { OperatorLang } from "./operator";

/**
 * Texte der Portal-Seite „Auf dem Platz“ (`/course/<kennung>/players`): wer
 * gerade spielt und Nachrichten an alle auf dem Platz.
 */
export interface OperatorPresenceCopy {
  metaTitle: string;
  intro: string;
  offTitle: string;
  offPoints: string[];
  switchOn: string;
  switchOff: string;
  switchOffHint: string;
  switching: string;
  composeTitle: string;
  composeLabel: string;
  composePlaceholder: string;
  composeRule: (perDay: number) => string;
  /** „Senden an 5 Spieler“ */
  send: (n: number) => string;
  sendNobody: string;
  confirm: (n: number) => string;
  confirmYes: string;
  cancel: string;
  sending: string;
  sent: (recipients: number, pushed: number) => string;
  errors: Record<"empty" | "too_long" | "disabled" | "too_soon" | "daily_limit" | "nobody" | "failed", string>;
  chars: (used: number, max: number) => string;
  onCourseTitle: string;
  /** „7 Spieler, dazu 9 Mitspieler“ */
  onCourseCount: (players: number, companions: number) => string;
  onCourseEmpty: string;
  hole: (n: number) => string;
  /** Anzahl Mitspieler hinter dem Namen: „+2“ */
  companions: (n: number) => string;
  companionsLong: (n: number) => string;
  since: (time: string) => string;
  lastSeen: (ago: string) => string;
  noPush: string;
  noPushShort: string;
  hiddenAfter: (hours: number) => string;
  historyTitle: string;
  historyEmpty: string;
  historyLine: (when: string, recipients: number, pushed: number) => string;
  minutes: (n: number) => string;
  hoursMinutes: (h: number, m: number) => string;
  lessThanMinute: string;
  yesterday: string;
  updated: (time: string) => string;
}

const de: OperatorPresenceCopy = {
  metaTitle: "Auf dem Platz",
  intro:
    "Hier sehen Sie, wer gerade auf Ihrem Platz spielt und an welchem Loch. Es erscheinen nur Spieler, die in der GolfTrack-App zugestimmt haben. Allen können Sie eine Nachricht schicken, sie kommt als Mitteilung aufs Handy.",
  offTitle: "So funktioniert es",
  offPoints: [
    "Vor der Runde fragt die App, ob der Spieler für Ihren Club sichtbar sein möchte. Ohne „Ja“ erscheint niemand.",
    "Sie sehen den Namen, den der Spieler angibt, und sein aktuelles Loch. Mitspieler erscheinen nur als Anzahl.",
    "Nachrichten gehen an alle, die gerade auf dem Platz sind. Gedacht für den Spielbetrieb, etwa Gewitter, Platzsperrung oder Verzögerungen, nicht für Werbung.",
    "Mit dem Rundenende verschwindet der Eintrag. Beim Ausschalten werden alle Einträge sofort gelöscht.",
  ],
  switchOn: "Für diesen Platz einschalten",
  switchOff: "Für diesen Platz ausschalten",
  switchOffHint: "Alle Einträge werden sofort gelöscht. Die App fragt dann nicht mehr.",
  switching: "Einen Moment …",
  composeTitle: "Nachricht an alle auf dem Platz",
  composeLabel: "Nachricht",
  composePlaceholder: "Zum Beispiel: Gewitter zieht auf. Bitte das Spiel unterbrechen und Schutz suchen.",
  composeRule: (perDay) =>
    `Nur Infos zum Spielbetrieb, keine Werbung. Höchstens ${perDay} Nachrichten in 24 Stunden.`,
  send: (n) => (n === 1 ? "An 1 Spieler senden" : `An ${n} Spieler senden`),
  sendNobody: "Gerade niemand auf dem Platz",
  confirm: (n) => (n === 1 ? "Wirklich an 1 Spieler senden?" : `Wirklich an ${n} Spieler senden?`),
  confirmYes: "Ja, senden",
  cancel: "Abbrechen",
  sending: "Wird gesendet …",
  sent: (recipients, pushed) =>
    `Gesendet an ${recipients} Spieler` +
    (pushed < recipients ? `, ${pushed} davon sofort per Mitteilung. Die anderen sehen sie beim nächsten Öffnen der App.` : "."),
  errors: {
    empty: "Bitte eine Nachricht eingeben.",
    too_long: "Die Nachricht ist zu lang.",
    disabled: "„Auf dem Platz“ ist für diesen Platz nicht eingeschaltet.",
    too_soon: "Gerade eben wurde schon gesendet. Bitte einen Moment warten.",
    daily_limit: "Für heute sind keine weiteren Nachrichten möglich.",
    nobody: "Gerade ist niemand auf dem Platz.",
    failed: "Das hat nicht geklappt. Bitte noch einmal versuchen.",
  },
  chars: (used, max) => `${used} / ${max}`,
  onCourseTitle: "Gerade auf dem Platz",
  onCourseCount: (players, companions) =>
    `${players} Spieler` + (companions > 0 ? `, dazu ${companions} Mitspieler` : ""),
  onCourseEmpty:
    "Gerade niemand. Sobald jemand in der App zustimmt und eine Runde spielt, erscheint er hier.",
  hole: (n) => `Loch ${n}`,
  companions: (n) => `+${n}`,
  companionsLong: (n) => (n === 1 ? "mit 1 Mitspieler" : `mit ${n} Mitspielern`),
  since: (time) => `seit ${time}`,
  lastSeen: (ago) => `zuletzt vor ${ago}`,
  noPush: "Mitteilungen aus, sieht Nachrichten beim Öffnen der App",
  noPushShort: "ohne Mitteilungen",
  hiddenAfter: (hours) => `Ohne Lebenszeichen nach ${hours} Std. ausgeblendet.`,
  historyTitle: "Gesendete Nachrichten (7 Tage)",
  historyEmpty: "Noch keine Nachricht gesendet.",
  historyLine: (when, recipients, pushed) => `${when} · an ${recipients}, ${pushed} per Mitteilung`,
  minutes: (n) => `${n} Min.`,
  hoursMinutes: (h, m) => `${h} Std. ${String(m).padStart(2, "0")} Min.`,
  lessThanMinute: "unter 1 Min.",
  yesterday: "gestern",
  updated: (time) => `Stand ${time}`,
};

const en: OperatorPresenceCopy = {
  metaTitle: "On course",
  intro:
    "See who is playing your course right now and on which hole. Only players who agreed in the GolfTrack app appear here. You can send everyone a message; it arrives as a notification on their phone.",
  offTitle: "How it works",
  offPoints: [
    "Before the round, the app asks whether the player wants to be visible to your club. Without a “yes”, nobody appears.",
    "You see the name the player enters and their current hole. Playing partners only appear as a number.",
    "Messages go to everyone currently on the course. Meant for course operations such as thunderstorms, closures or delays, not for advertising.",
    "The entry disappears when the round ends. Switching off deletes all entries immediately.",
  ],
  switchOn: "Switch on for this course",
  switchOff: "Switch off for this course",
  switchOffHint: "All entries are deleted immediately. The app stops asking.",
  switching: "One moment …",
  composeTitle: "Message everyone on the course",
  composeLabel: "Message",
  composePlaceholder: "For example: Thunderstorm approaching. Please stop play and take shelter.",
  composeRule: (perDay) => `Course operations only, no advertising. At most ${perDay} messages in 24 hours.`,
  send: (n) => (n === 1 ? "Send to 1 player" : `Send to ${n} players`),
  sendNobody: "Nobody on the course right now",
  confirm: (n) => (n === 1 ? "Really send to 1 player?" : `Really send to ${n} players?`),
  confirmYes: "Yes, send",
  cancel: "Cancel",
  sending: "Sending …",
  sent: (recipients, pushed) =>
    `Sent to ${recipients} ${recipients === 1 ? "player" : "players"}` +
    (pushed < recipients ? `, ${pushed} of them as an instant notification. The others see it when they next open the app.` : "."),
  errors: {
    empty: "Please enter a message.",
    too_long: "The message is too long.",
    disabled: "“On course” is not switched on for this course.",
    too_soon: "A message was sent just now. Please wait a moment.",
    daily_limit: "No more messages possible today.",
    nobody: "Nobody is on the course right now.",
    failed: "That didn't work. Please try again.",
  },
  chars: (used, max) => `${used} / ${max}`,
  onCourseTitle: "On the course now",
  onCourseCount: (players, companions) =>
    `${players} ${players === 1 ? "player" : "players"}` +
    (companions > 0 ? ` plus ${companions} ${companions === 1 ? "partner" : "partners"}` : ""),
  onCourseEmpty: "Nobody right now. As soon as someone agrees in the app and plays a round, they appear here.",
  hole: (n) => `Hole ${n}`,
  companions: (n) => `+${n}`,
  companionsLong: (n) => (n === 1 ? "with 1 partner" : `with ${n} partners`),
  since: (time) => `since ${time}`,
  lastSeen: (ago) => `last seen ${ago} ago`,
  noPush: "Notifications off, sees messages when opening the app",
  noPushShort: "no notifications",
  hiddenAfter: (hours) => `Hidden after ${hours} h without a sign of life.`,
  historyTitle: "Sent messages (7 days)",
  historyEmpty: "No message sent yet.",
  historyLine: (when, recipients, pushed) => `${when} · to ${recipients}, ${pushed} as notification`,
  minutes: (n) => `${n} min`,
  hoursMinutes: (h, m) => `${h} h ${String(m).padStart(2, "0")} min`,
  lessThanMinute: "under 1 min",
  yesterday: "yesterday",
  updated: (time) => `As of ${time}`,
};

export function operatorPresenceCopy(lang: OperatorLang): OperatorPresenceCopy {
  return lang === "en" ? en : de;
}
