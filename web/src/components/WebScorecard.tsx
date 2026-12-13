"use client";

import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { createPortal } from "react-dom";
import type { CourseHint, CourseKind } from "@/lib/schema";
import { CHALLENGES, results as challengeResults, type ChallengeResult } from "@/lib/minigolfChallenges";
import { playCopy, siteLang, type PlayCopy, type PlayLang } from "@/i18n/play";
import {
  DEFAULT_GAME_RULES,
  laneOrder,
  type GameRules,
  type RewardValidity,
  type TieBreak,
} from "@/lib/gameRules";
import { SCORECARD_LOOKS, type CourseTheme, type ScorecardLook } from "@/lib/courseThemes";
import { reportLiveLane, startLiveRound } from "@/lib/liveRoundClient";
import {
  endPresence,
  presenceOffer,
  registerPresence,
  updatePresence,
  type PresenceMessage,
} from "@/lib/presenceClient";
import { linkifyHint } from "./CourseHintList";
import { HintMap } from "./HintMap";
import { HintRouteLink } from "./HintRoute";
import { hintMapCopy } from "@/i18n/hintMap";
import { HintIcon } from "./HintIcon";

/**
 * Mitzählen im Browser – für alle, die weder App noch App Clip bekommen:
 * Android, Rechner, und iPhones, deren Besitzer die Clip-Karte weggewischt
 * haben.
 *
 * Die laufende Runde nimmt den ganzen Bildschirm ein und sieht aus wie die
 * Zählkarte in der App: dieselben Farben, dieselbe Anordnung, dieselben
 * Knöpfe. Wer den Code am Abschlag scannt, soll nicht merken, auf welchem
 * der drei Wege er gerade zählt.
 *
 * Der Stand liegt im `localStorage` des Geräts, damit eine unterbrochene
 * Runde nicht verloren ist. Was hier fehlt – Laufspur, Statistik über alle
 * Runden, Uhr – ist genau das, wofür es die App gibt.
 *
 * Alle Texte kommen aus `i18n/play.ts`, in den sieben Sprachen der App.
 */

const MAX_PLAYERS = 8;
const MAX_STROKES = 20;

/**
 * Farben der Zählkarte je nach Theme der Anlage (lib/courseThemes.ts).
 * `classic` sind die Werte aus `GolfTrackShared/AppTheme.swift`, damit es wirkt
 * wie die App; `neon` entspricht `CourseTheme.swift`. Jede Teilansicht holt sie
 * sich mit `useLook()` – auch durch das Portal des Vollbilds hindurch.
 */
const LookContext = createContext<ScorecardLook>(SCORECARD_LOOKS.classic);

function useLook(): ScorecardLook {
  return useContext(LookContext);
}

/** Karte in Theme-Farbe. Der Rand ist ein Innenschatten, damit `classic` keinen Pixel verrutscht. */
function cardStyle(look: ScorecardLook): React.CSSProperties {
  return { backgroundColor: look.card, boxShadow: `inset 0 0 0 1px ${look.cardBorder}` };
}

/** Titel und Schlagzahlen: im Neon-Theme in Leuchtröhrenschrift mit Schein. */
function glowText(color: string, glow: string, look: ScorecardLook): React.CSSProperties {
  return { color, textShadow: glow, fontFamily: look.displayFont ?? undefined };
}

interface SavedRound {
  players: string[];
  scores: number[][];
  hole: number;
  finished: boolean;
  /** Eingeschaltete Wettkämpfe. Fehlt bei Runden von vor der Einführung. */
  challenges?: string[];
  /** Beginn der Runde (ms) – nur für die Dauer in der Rundenstatistik. */
  startedAt?: number | null;
  /** Schon anonym an die Anlage gemeldet – kein zweites Mal. */
  reported?: boolean;
  /**
   * Antwort auf die Frage vor dem ersten Loch. `null` = noch nicht gefragt.
   * Fehlt bei Runden von vor der Frage – die bekommen am Ende den Knopf.
   */
  consent?: Consent | null;
  /** Gewählte Startbahn (0-basiert), wenn die Anlage freie Startbahn erlaubt. */
  startLane?: number;
  /** Dankeschön mit Code nach dem Teilen – bleibt bis zur nächsten Runde stehen. */
  prize?: Prize | null;
  /**
   * Geheime Kennung der beim Server angemeldeten Runde (Live-Anzeige im
   * Betreiber-Portal). Nur mit „Ja“ und nur, wenn die Anlage ein Dankeschön hat.
   */
  liveId?: string | null;
  /** „Auf dem Platz“: in dieser Runde schon gefragt – egal mit welcher Antwort. */
  presenceAsked?: boolean;
  /** Geheime Kennung der Anmeldung beim Betreiber – nur nach „Sichtbar sein“. */
  presenceId?: string | null;
  /** Name der Anlage, wie der Server ihn für Frage und Nachrichten liefert. */
  presenceClub?: string | null;
}

/** Einwilligung in die anonyme Rundenstatistik – nie vorausgewählt (Planet49). */
type Consent = "yes" | "no";

/**
 * Dankeschön des Betreibers: was es gibt und der Code der Runde für die Kasse.
 * `expiresAt` (ISO) nur, wenn die Anlage eine Frist eingestellt hat.
 */
type Prize = { text: string; code: string; expiresAt?: string | null };

/** Uhrzeit für den Rundenbeginn – nur aus Ereignissen heraus aufgerufen, nie beim Rendern. */
function jetzt(): number {
  return Date.now();
}

/** Wie viele Namensfelder am Anfang dastehen. */
function emptyNames(kind: CourseKind): string[] {
  return kind === "golf" ? [""] : ["", ""];
}

/**
 * Gespeicherte Runde lesen. Läuft auch beim ersten Rendern im Browser, nicht
 * erst in einem Effekt – sonst blitzt die leere Aufstellung auf, bevor der
 * Stand zurückkommt.
 */
function loadSaved(key: string, holes: number): SavedRound | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return null;
    const saved = JSON.parse(raw) as SavedRound;
    if (
      !Array.isArray(saved.players) ||
      !Array.isArray(saved.scores) ||
      !saved.scores.every((row) => Array.isArray(row) && row.length === holes)
    ) {
      return null;
    }
    return saved;
  } catch {
    // Privater Modus oder beschädigter Eintrag: dann eben ohne Fortsetzen.
    return null;
  }
}

/**
 * Erst nach dem Anhängen an das serverseitig gelieferte Markup darf
 * abweichen, was der Browser aus seinem Speicher kennt. Bis dahin zeigen
 * Server und Browser dasselbe, sonst beschwert sich React über den
 * Unterschied.
 */
function useHydrated(): boolean {
  return useSyncExternalStore(
    () => () => {},
    () => true,
    () => false,
  );
}

export function WebScorecard({
  theme = "classic",
  ...props
}: React.ComponentProps<typeof ScorecardBody> & {
  /** Erscheinungsbild der Anlage aus dem Betreiber-Portal. */
  theme?: CourseTheme;
}) {
  return (
    <LookContext value={SCORECARD_LOOKS[theme]}>
      <ScorecardBody {...props} />
    </LookContext>
  );
}

function ScorecardBody({
  slug,
  kind,
  holes,
  pars,
  maxStrokes = null,
  rules = DEFAULT_GAME_RULES,
  hints = [],
  lang,
}: {
  slug: string;
  kind: CourseKind;
  holes: number;
  /** Leer, wenn das Verzeichnis für diesen Platz keine vollständigen Par-Werte hat. */
  pars: number[];
  /**
   * Hausregel der Anlage: höchstens so viele Schläge je Bahn. Wer dann nicht
   * eingelocht hat, tippt noch einmal und bekommt einen Punkt mehr (6 → 7).
   */
  maxStrokes?: number | null;
  /** Spielregeln der Anlage aus dem Betreiber-Portal (nur Minigolf). */
  rules?: GameRules;
  /** Hinweise der Anlage (Toiletten, Getränke …) – auch während der Runde zu sehen. */
  hints?: CourseHint[];
  lang: PlayLang;
}) {
  const copy = playCopy(lang);
  const look = useLook();
  // Mit Hausregel endet der Zähler bei Höchstschlägen + 1, sonst bei 20.
  const cap = maxStrokes ? maxStrokes + 1 : MAX_STROKES;
  const storageKey = `golftrack.play.${slug}`;
  // Par gibt es jetzt auch beim Minigolf – wenn der Betreiber es für alle Bahnen pflegt.
  const hasPar = pars.length === holes;
  const maxPlayers = rules.maxPlayers ?? MAX_PLAYERS;
  const reward = rules.reward.enabled && rules.reward.text ? rules.reward.text : null;
  const hydrated = useHydrated();

  const [saved] = useState(() => loadSaved(storageKey, holes));
  const [names, setNames] = useState<string[]>(() => saved?.players ?? emptyNames(kind));
  const [scores, setScores] = useState<number[][] | null>(() => saved?.scores ?? null);
  const [hole, setHole] = useState(() =>
    saved ? Math.min(Math.max(saved.hole, 0), holes - 1) : 0,
  );
  const [finished, setFinished] = useState(() => Boolean(saved?.finished));
  /** Eingeschaltete Wettkämpfe – nur bei Minigolf, wie in der App. */
  const [challenges, setChallenges] = useState<string[]>(() => saved?.challenges ?? []);
  /** Runde läuft, aber der Gast hat den Zähler zugeklappt. */
  const [minimized, setMinimized] = useState(false);
  const [startedAt, setStartedAt] = useState<number | null>(() => saved?.startedAt ?? null);
  const [report, setReport] = useState<ReportState>(() => (saved?.reported ? "done" : "idle"));
  // Alte gespeicherte Runden kennen die Frage nicht: nicht mitten in der Runde
  // nachfragen, sondern wie bisher den Knopf am Ende zeigen.
  const [consent, setConsent] = useState<Consent | null>(() =>
    saved ? (saved.consent === undefined ? "no" : saved.consent) : null,
  );
  /** Startbahn (0-basiert) – nur wählbar, wenn die Anlage es erlaubt. */
  const [startLane, setStartLane] = useState(() => saved?.startLane ?? 0);
  /** Dankeschön mit Code, kommt vom Server nach dem Teilen. */
  const [prize, setPrize] = useState<Prize | null>(() => saved?.prize ?? null);
  /** Kennung der angemeldeten Runde – für die Live-Anzeige im Betreiber-Portal. */
  const [liveId, setLiveId] = useState<string | null>(() => saved?.liveId ?? null);
  /** Namensseite offen – der Schritt zwischen „Starten“ und der ersten Bahn. */
  const [naming, setNaming] = useState(false);
  // „Auf dem Platz“ (lib/presenceClient.ts): Macht die Anlage mit, fragt die
  // Karte einmal je Runde, ob der Betreiber Name und Loch sehen darf, und holt
  // danach seine Nachrichten ab – Push gibt es im Browser nicht.
  const [presenceAsked, setPresenceAsked] = useState(() => Boolean(saved?.presenceAsked));
  const [presenceId, setPresenceId] = useState<string | null>(() => saved?.presenceId ?? null);
  const [presenceClub, setPresenceClub] = useState<string | null>(() => saved?.presenceClub ?? null);
  /** Die Anlage macht mit, die Frage steht noch aus. */
  const [presenceOffered, setPresenceOffered] = useState(false);
  /** Noch nicht bestätigte Nachrichten des Betreibers, älteste zuerst. */
  const [inbox, setInbox] = useState<PresenceMessage[]>([]);

  // Reihenfolge der Bahnen: ab Startbahn im Kreis. `order` sind die offenen
  // Bahnen (Zählung, Ergebnis, Live-Anzeige), `route` alle Bahnen der Runde –
  // gesperrte bleiben darin stehen und zeigen nur „nicht verfügbar“, statt
  // einfach zu verschwinden.
  const startAt = rules.startAnyLane ? startLane : 0;
  const order = laneOrder(holes, rules.closedLanes, startAt);
  const route = laneOrder(holes, [], startAt);
  const closedSet = new Set(route.filter((lane) => !order.includes(lane)));
  // Am Ende ist die Runde ab der letzten offenen Bahn – auch wenn danach noch gesperrte kommen.
  const lastOpenPos = route.indexOf(order[order.length - 1]);

  // Vollbild: die laufende Runde oder schon die Namensseite davor.
  const fullscreen = hydrated && (scores ? !minimized : naming);
  // Wie vielte offene Bahn der Runde gerade dran ist (1 = erste) – für die Live-Anzeige.
  const routePos = Math.max(route.indexOf(hole), 0);
  const lanePos = Math.max(1, route.slice(0, routePos + 1).filter((lane) => !closedSet.has(lane)).length);

  // Stand sichern. Der Effekt schreibt nur nach außen und rührt keinen
  // Zustand an – genau wofür Effekte da sind.
  useEffect(() => {
    try {
      if (!scores) {
        window.localStorage.removeItem(storageKey);
        return;
      }
      const payload: SavedRound = {
        players: names,
        scores,
        hole,
        finished,
        challenges,
        startedAt,
        reported: report === "done",
        consent,
        startLane,
        prize,
        liveId,
        presenceAsked,
        presenceId,
        presenceClub,
      };
      window.localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // Nicht speichern können ist ärgerlich, aber kein Grund abzubrechen.
    }
  }, [
    storageKey,
    names,
    scores,
    hole,
    finished,
    challenges,
    startedAt,
    report,
    consent,
    startLane,
    prize,
    liveId,
    presenceAsked,
    presenceId,
    presenceClub,
  ]);

  // „Auf dem Platz“: Macht die Anlage mit? Erst fragen, wenn eine Runde läuft
  // und die Frage in dieser Runde noch nicht beantwortet ist.
  const playing = scores !== null;
  useEffect(() => {
    if (!playing || finished || presenceAsked) return;
    let cancelled = false;
    void presenceOffer(slug).then((offer) => {
      if (cancelled || !offer) return;
      setPresenceClub(offer.courseName);
      setPresenceOffered(true);
    });
    return () => {
      cancelled = true;
    };
  }, [slug, playing, finished, presenceAsked]);

  // Angemeldet: jedes Loch melden (zugleich Lebenszeichen) und dabei die
  // Nachrichten des Betreibers abholen – außerdem jede Minute und sobald die
  // Seite wieder sichtbar wird. Der Server gibt jede Nachricht nur einmal
  // heraus, deshalb wird eine Antwort auch nach einem Lochwechsel noch
  // ausgewertet.
  const presenceHole = hole + 1;
  useEffect(() => {
    if (!presenceId || finished) return;
    const poll = (body: { hole?: number }) => {
      void updatePresence(slug, presenceId, body).then((result) => {
        if (result === null) return;
        if (result === "gone") {
          setPresenceId(null);
          return;
        }
        if (result.length === 0) return;
        setInbox((current) => [...current, ...result.filter((m) => !current.some((c) => c.id === m.id))]);
        navigator.vibrate?.([120, 80, 120]);
      });
    };
    poll({ hole: presenceHole });
    const onVisible = () => {
      if (document.visibilityState === "visible") poll({});
    };
    const timer = window.setInterval(onVisible, 60_000);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [slug, presenceId, presenceHole, finished]);

  // Live-Anzeige im Betreiber-Portal: jede Bahn meldet sich (zugleich das
  // Lebenszeichen der Runde). Nur nach außen, kein Zustand.
  useEffect(() => {
    if (!liveId || finished) return;
    reportLiveLane(slug, liveId, lanePos);
  }, [slug, liveId, lanePos, finished]);

  // Solange der Zähler den Bildschirm füllt, gibt es die Seite darunter
  // nicht: `scorecard-open` blendet alles außer der Zählkarte aus (siehe
  // globals.css). `overflow: hidden` allein reicht in Safari nicht – dort
  // ließ sich die Seite trotzdem verschieben, und hinter der schwebenden
  // Adressleiste und der Statusleiste schien ihr Text durch.
  useEffect(() => {
    if (!fullscreen) return;
    const root = document.documentElement;
    root.classList.add("scorecard-open");
    // Hintergrund hinter den Safari-Leisten in der Farbe des Themes.
    root.style.setProperty("--scorecard-bg", look.bg);
    window.scrollTo(0, 0);
    return () => {
      root.classList.remove("scorecard-open");
      root.style.removeProperty("--scorecard-bg");
    };
  }, [fullscreen, look.bg]);

  function start() {
    const gefuellt = names.map((name, index) => name.trim() || copy.player(index + 1));
    setNames(gefuellt);
    setScores(gefuellt.map(() => Array.from({ length: holes }, () => 0)));
    setHole(order[0]);
    setFinished(false);
    setMinimized(false);
    setNaming(false);
    setStartedAt(jetzt());
    setReport("idle");
    setConsent(null);
    setPrize(null);
    setLiveId(null);
    stopPresence();
    setPresenceAsked(false);
    setPresenceOffered(false);
  }

  /**
   * „Auf dem Platz“: Antwort auf die Frage des Betreibers. Bei „Sichtbar sein“
   * meldet sich die Runde mit dem angegebenen Namen und dem aktuellen Loch an,
   * Mitspieler nur als Anzahl.
   */
  function answerPresence(allow: boolean, name: string) {
    setPresenceAsked(true);
    setPresenceOffered(false);
    if (!allow || !scores) return;
    void registerPresence(slug, {
      name,
      holes,
      hole: hole + 1,
      companions: Math.min(Math.max(scores.length - 1, 0), 7),
      lang,
    }).then((id) => {
      if (id) setPresenceId(id);
    });
  }

  /** Runde vorbei oder Zustimmung zurückgezogen: beim Betreiber abmelden. */
  function stopPresence() {
    if (presenceId) endPresence(slug, presenceId);
    setPresenceId(null);
    setInbox([]);
  }

  /**
   * Antwort auf die Frage vor der ersten Bahn. Bei „Ja“ meldet sich die Runde
   * an – der Server nimmt sie nur, wenn die Anlage ein Dankeschön hat. Dann
   * sieht der Betreiber live Code, Dauer und Spielerzahl, nie Namen.
   */
  function answerConsent(answer: Consent) {
    setConsent(answer);
    if (answer !== "yes" || kind !== "minigolf" || !reward || !scores || liveId) return;
    void startLiveRound(slug, scores.length, order.length).then((id) => {
      if (id) setLiveId(id);
    });
  }

  /**
   * Ergebnis zeigen. Mit Einwilligung geht die Statistik gleich mit – aber nur
   * an der letzten Bahn der Runde. Wer zwischendurch aufs Ergebnis schaut und
   * dann weiterzählt, soll keine halbe Runde melden.
   */
  function finish() {
    setFinished(true);
    if (routePos < lastOpenPos) return;
    if (consent === "yes") void sendReport();
    // Runde zu Ende – der Betreiber sieht den Spieler nicht mehr auf dem Platz.
    stopPresence();
  }

  /** Anonyme Rundenstatistik – nur mit Einwilligung vor dem ersten Loch oder per Knopf am Ende. */
  async function sendReport() {
    if (!scores || report === "sending" || report === "done") return;
    const body = roundStatsPayload(kind, scores, startedAt);
    if (!body) return;
    setReport("sending");
    try {
      const response = await fetch(`/api/v1/courses/${encodeURIComponent(slug)}/round-stats`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // `round` verbindet nur mit der Live-Runde (Code) – die Statistik speichert es nicht.
        body: JSON.stringify(liveId ? { ...body, round: liveId } : body),
      });
      // Ein 4xx wird auch beim zweiten Mal nicht besser – dann gilt es als erledigt.
      const final = response.ok || (response.status >= 400 && response.status < 500 && response.status !== 429);
      setReport(final ? "done" : "failed");
      if (response.ok) {
        // Dankeschön des Betreibers: Text und Code der Runde für die Kasse.
        const data = (await response.json().catch(() => null)) as { reward?: Prize | null } | null;
        if (data?.reward?.code) {
          setPrize({ text: data.reward.text, code: data.reward.code, expiresAt: data.reward.expiresAt ?? null });
        }
      }
    } catch {
      setReport("failed");
    }
  }

  function change(player: number, delta: number) {
    setScores((current) => {
      if (!current) return current;
      const next = current.map((row) => [...row]);
      next[player][hole] = Math.min(Math.max(next[player][hole] + delta, 0), cap);
      return next;
    });
  }

  function reset() {
    setScores(null);
    setFinished(false);
    setMinimized(false);
    setNaming(false);
    setHole(0);
    setNames(emptyNames(kind));
    setStartedAt(null);
    setReport("idle");
    setConsent(null);
    setPrize(null);
    setLiveId(null);
    stopPresence();
    setPresenceAsked(false);
    setPresenceOffered(false);
  }

  /**
   * „Neue Runde“ im Ergebnis: gleich auf die Namensseite, dieselben Spieler
   * schon eingetragen. Platzhalter wie „Spieler 1“ kommen nicht mit.
   */
  function newRound() {
    const behalten = names.map((name, index) => (name === copy.player(index + 1) ? "" : name));
    reset();
    setNames(behalten);
    setNaming(true);
  }

  // Der Server kennt den Speicher des Geräts nicht. Solange sein Markup noch
  // nicht übernommen ist, zeigen beide Seiten dasselbe: den Start-Knopf. Ein
  // Tipp darauf zählt schon jetzt – auf langsamen Handys ginge er sonst verloren.
  if (!hydrated) {
    return <StartButton copy={copy} onStart={() => setNaming(true)} />;
  }

  if (!scores) {
    if (!naming) return <StartButton copy={copy} onStart={() => setNaming(true)} />;
    return (
      <FullScreen>
        <Setup
          copy={copy}
          kind={kind}
          names={names}
          setNames={setNames}
          onStart={start}
          onBack={() => setNaming(false)}
          holes={holes}
          maxPlayers={maxPlayers}
          rules={rules}
          startLane={startLane}
          setStartLane={setStartLane}
        />
      </FullScreen>
    );
  }

  // Nachricht des Betreibers – über allem, auch über dem zugeklappten Zähler.
  const message =
    inbox.length > 0 ? (
      <ClubMessage
        copy={copy}
        lang={lang}
        club={presenceClub ?? ""}
        message={inbox[0]}
        onOk={() => setInbox((current) => current.slice(1))}
      />
    ) : null;

  if (minimized) {
    return (
      <>
        <Resume
          copy={copy}
          kind={kind}
          hole={hole}
          holes={holes}
          onResume={() => setMinimized(false)}
          onDiscard={reset}
        />
        {message ? <FullScreen>{message}</FullScreen> : null}
      </>
    );
  }

  return (
    <FullScreen>
      {consent === null && !finished ? (
        <ConsentAsk
          copy={copy}
          lang={lang}
          reward={reward}
          validFor={rules.reward.validFor ?? null}
          onAnswer={answerConsent}
        />
      ) : presenceOffered && !presenceAsked && !finished ? (
        <PresenceAsk
          copy={copy}
          lang={lang}
          club={presenceClub ?? ""}
          golf={kind === "golf"}
          suggestedName={names[0] === copy.player(1) ? "" : names[0]}
          onAnswer={answerPresence}
        />
      ) : finished ? (
        <Result
          copy={copy}
          names={names}
          scores={scores}
          pars={hasPar ? order.map((lane) => pars[lane]) : []}
          awards={challengeResults(challenges, scores, names)}
          report={report}
          consent={consent}
          tieBreak={rules.tieBreak}
          prize={prize}
          lang={lang}
          reward={reward}
          onReport={sendReport}
          onBack={() => setFinished(false)}
          onReset={newRound}
          onClose={() => setMinimized(true)}
        />
      ) : (
        <Scoring
          copy={copy}
          lang={lang}
          names={names}
          scores={scores}
          hole={hole}
          holes={holes}
          par={hasPar ? pars[hole] : null}
          cap={cap}
          rule={maxStrokes ? copy.maxStrokesRule(maxStrokes) : null}
          order={route}
          closed={closedSet}
          tieBreak={rules.tieBreak}
          houseRules={rules.houseRules}
          hints={hints}
          playMinutes={rules.playMinutes}
          startedAt={startedAt}
          kind={kind}
          challenges={challenges}
          setChallenges={setChallenges}
          onChange={change}
          onHole={setHole}
          onFinish={finish}
          onClose={() => setMinimized(true)}
          presence={presenceId && presenceClub ? { club: presenceClub, onStop: stopPresence } : null}
        />
      )}
      {message}
    </FullScreen>
  );
}

/**
 * Nimmt den ganzen Bildschirm ein – wie die Zählkarte in der App. Hängt
 * direkt an `body`, damit sie stehen bleibt, wenn der Rest der Seite
 * ausgeblendet wird. Gerendert wird sie erst nach der Hydrierung, `document`
 * gibt es dann also.
 */
function FullScreen({ children }: { children: React.ReactNode }) {
  const APP = useLook();
  return createPortal(
    <div
      className="scorecard-layer fixed inset-0 z-50 flex flex-col text-left"
      data-look={APP.id}
      style={{ backgroundColor: APP.bg, color: APP.text, fontFamily: APP.bodyFont ?? undefined }}
    >
      {children}
    </div>,
    document.body,
  );
}

/**
 * Vollbild-Frage zwischen Aufstellung und erstem Loch. Bewusst knapp:
 * was gesendet wird, an wen, ohne Namen. „Ja“ und „Nein“ gleich groß –
 * eine Einwilligung darf nicht leichter sein als die Ablehnung.
 *
 * Hat die Anlage ein Dankeschön eingestellt, steht hier offen, wie man es
 * bekommt: Code am Ende der Runde, an der Kasse zeigen – und wie lange er
 * gilt. Ohne Dankeschön gibt es keinen Code – dann fehlt auch der Hinweis.
 */
function ConsentAsk({
  copy,
  lang,
  reward,
  validFor,
  onAnswer,
}: {
  copy: PlayCopy;
  lang: PlayLang;
  /** Dankeschön des Betreibers – offen angekündigt, nicht versteckt. */
  reward: string | null;
  /** Frist des Codes nach der Runde; `null` = ohne Ablauf. */
  validFor: RewardValidity;
  onAnswer: (answer: Consent) => void;
}) {
  const APP = useLook();
  const privacy = siteLang(lang) === "de" ? "/datenschutz" : "/en/privacy";
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 pb-10 pt-16">
      <h2 className="text-center text-2xl font-bold leading-snug">{copy.consentTitle}</h2>
      <p className="mt-3 text-center text-sm leading-relaxed text-cream/60">{copy.consentText}</p>
      {reward ? (
        <div
          className="mt-6 rounded-2xl p-4 text-center"
          style={{ backgroundColor: APP.card, boxShadow: `inset 0 0 0 1.5px ${APP.gold}` }}
        >
          <p className="text-base font-semibold" style={{ color: APP.gold }}>
            🎁 {copy.rewardOffer(reward)}
          </p>
          <p className="mt-1.5 text-sm leading-relaxed text-cream/70">
            {copy.consentRewardHow}
            {validFor !== null ? ` ${copy.rewardValid(validFor)}` : null}
          </p>
        </div>
      ) : null}
      <div className="mt-8 grid grid-cols-2 gap-3">
        <button
          type="button"
          className="rounded-xl py-3.5 text-base font-semibold"
          style={{ backgroundColor: APP.cardAlt }}
          onClick={() => onAnswer("no")}
        >
          {copy.consentNo}
        </button>
        <button
          type="button"
          className="rounded-xl py-3.5 text-base font-semibold"
          style={{ backgroundColor: APP.gold, color: APP.ink, boxShadow: APP.accentGlow }}
          onClick={() => onAnswer("yes")}
        >
          {copy.consentYes}
        </button>
      </div>
      <a
        href={privacy}
        target="_blank"
        rel="noreferrer"
        className="mt-6 self-center text-xs text-cream/40 underline underline-offset-4"
      >
        {copy.consentPrivacy}
      </a>
    </div>
  );
}

/**
 * „Auf dem Platz“: Frage des Betreibers, ob er Name und aktuelles Loch sehen
 * darf. Wie in der App zwei gleichwertige Knöpfe – keiner hervorgehoben oder
 * vorausgewählt (aktive Einwilligung). Der Name ist vorbelegt mit dem ersten
 * Spieler, Platzhalter wie „Spieler 1“ bleiben draußen.
 */
function PresenceAsk({
  copy,
  lang,
  club,
  golf,
  suggestedName,
  onAnswer,
}: {
  copy: PlayCopy;
  lang: PlayLang;
  club: string;
  golf: boolean;
  suggestedName: string;
  onAnswer: (allow: boolean, name: string) => void;
}) {
  const APP = useLook();
  const [name, setName] = useState(suggestedName);
  const clean = name.replace(/\s+/g, " ").trim().slice(0, 40);
  const privacy = siteLang(lang) === "de" ? "/datenschutz" : "/en/privacy";
  const knopf: React.CSSProperties = { backgroundColor: APP.cardAlt, boxShadow: `inset 0 0 0 1px ${APP.cardBorder}` };
  return (
    <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-6 pb-10 pt-16">
      <h2 className="text-center text-2xl font-bold leading-snug">{copy.presenceTitle(club)}</h2>
      <p className="mt-3 text-center text-sm leading-relaxed text-cream/70">{copy.presenceText(club, golf)}</p>
      <label className="mt-6 block text-sm font-semibold">
        {copy.presenceNameLabel}
        <input
          type="text"
          value={name}
          maxLength={40}
          autoComplete="name"
          autoCapitalize="words"
          onChange={(event) => setName(event.target.value)}
          className="mt-1.5 block w-full rounded-xl px-4 py-3 text-base font-normal outline-none"
          style={{ backgroundColor: APP.card, color: APP.text, boxShadow: `inset 0 0 0 1.5px ${APP.cardBorder}` }}
        />
      </label>
      <div className="mt-6 grid grid-cols-2 gap-3">
        <button
          type="button"
          className="rounded-xl py-3.5 text-base font-semibold"
          style={knopf}
          onClick={() => onAnswer(false, "")}
        >
          {copy.presenceNo}
        </button>
        <button
          type="button"
          className="rounded-xl py-3.5 text-base font-semibold disabled:opacity-40"
          style={knopf}
          disabled={!clean}
          onClick={() => onAnswer(true, clean)}
        >
          {copy.presenceYes}
        </button>
      </div>
      <p className="mt-5 text-center text-xs leading-relaxed text-cream/50">{copy.presenceWebNote}</p>
      <a
        href={privacy}
        target="_blank"
        rel="noreferrer"
        className="mt-4 self-center text-xs text-cream/40 underline underline-offset-4"
      >
        {copy.consentPrivacy}
      </a>
    </div>
  );
}

/**
 * Nachricht des Betreibers (Gewitterwarnung, Sperrung …) über der Karte. Text
 * unverändert, darunter die Uhrzeit – eine Warnung von vor einer Stunde liest
 * sich anders als eine von eben. Mehrere kommen nacheinander.
 */
function ClubMessage({
  copy,
  lang,
  club,
  message,
  onOk,
}: {
  copy: PlayCopy;
  lang: PlayLang;
  club: string;
  message: PresenceMessage;
  onOk: () => void;
}) {
  const APP = useLook();
  const sent = new Date(message.sentAt);
  const time = Number.isNaN(sent.getTime())
    ? null
    : sent.toLocaleTimeString(timeLocale(lang), { hour: "2-digit", minute: "2-digit" });
  return (
    <div
      className="absolute inset-0 z-[60] flex items-center justify-center p-6"
      style={{ backgroundColor: "rgb(0 0 0 / 0.55)" }}
      role="alertdialog"
      aria-modal="true"
      aria-labelledby="club-message-title"
    >
      <div
        className="w-full max-w-sm rounded-2xl p-5"
        style={{ backgroundColor: APP.card, color: APP.text, boxShadow: `inset 0 0 0 1.5px ${APP.gold}` }}
      >
        <h2 id="club-message-title" className="text-sm font-semibold" style={{ color: APP.gold }}>
          {copy.messageFrom(club)}
        </h2>
        <p className="mt-2 whitespace-pre-line text-lg leading-snug">{message.text}</p>
        {time ? <p className="mt-3 text-xs text-cream/50">{copy.messageSent(time)}</p> : null}
        <button
          type="button"
          className="mt-5 w-full rounded-xl py-3 text-base font-semibold"
          style={{ backgroundColor: APP.gold, color: APP.ink }}
          onClick={onOk}
          autoFocus
        >
          {copy.messageOk}
        </button>
      </div>
    </div>
  );
}

// MARK: – Start und Namen

/**
 * Der eine große Knopf auf der QR-Seite. Mehr soll dort nicht stehen – wer
 * gescannt hat, muss sofort sehen, was zu tun ist. Die Farbe kommt aus dem
 * Theme der Seite (`.btn-brass`, in Neon und Abenteuer umgefärbt).
 */
function StartButton({ copy, onStart }: { copy: PlayCopy; onStart: () => void }) {
  return (
    <button
      type="button"
      onClick={onStart}
      className="btn-brass mx-auto mt-8 flex w-full max-w-lg gap-3 rounded-2xl py-6 text-2xl shadow-[0_10px_30px_-10px_var(--color-brass)]"
    >
      {copy.startPlay}
      <svg aria-hidden viewBox="0 0 16 16" className="h-5 w-5" fill="currentColor">
        <path d="M4 2.5v11a.5.5 0 0 0 .77.42l8.5-5.5a.5.5 0 0 0 0-.84l-8.5-5.5A.5.5 0 0 0 4 2.5Z" />
      </svg>
    </button>
  );
}

/** „‹ Zurück“ ohne Pfeil – für die Beschriftung des Zurück-Knopfs. */
function backLabel(copy: PlayCopy): string {
  return copy.back.replace(/[‹›]/g, "").trim();
}

/**
 * Namensseite im Vollbild zwischen „Starten“ und der ersten Bahn. Nur das
 * Nötigste: Namen (leer lassen geht auch), bei Bedarf Startbahn und
 * Hausregeln der Anlage, dann der Knopf. Wettkämpfe lassen sich während der
 * Runde dazunehmen – hier würden sie nur von den Namen ablenken.
 */
function Setup({
  copy,
  kind,
  names,
  setNames,
  onStart,
  onBack,
  holes,
  maxPlayers,
  rules,
  startLane,
  setStartLane,
}: {
  kind: CourseKind;
  names: string[];
  setNames: (next: string[]) => void;
  onStart: () => void;
  /** Zurück zur QR-Seite mit dem Start-Knopf. */
  onBack: () => void;
  holes: number;
  /** Höchstens so viele Namen – Regel der Anlage, sonst 8. */
  maxPlayers: number;
  rules: GameRules;
  startLane: number;
  setStartLane: (lane: number) => void;
  copy: PlayCopy;
}) {
  const APP = useLook();
  const closed = new Set(rules.closedLanes);
  const openLanes = Array.from({ length: holes }, (_, i) => i).filter((i) => !closed.has(i + 1));
  const playable = openLanes.length || holes;
  // Gesperrte Bahnen (1-basiert, sortiert) – stehen unter dem Start-Knopf.
  const closedList = openLanes.length
    ? [...new Set(rules.closedLanes)].filter((lane) => lane >= 1 && lane <= holes).sort((a, b) => a - b)
    : [];
  const entfernen = copy.removePlayer.replace(/^[−-]\s*/, "");

  /** Eingabetaste springt ins nächste Namensfeld, im letzten schließt sie die Tastatur. */
  function weiter(event: React.KeyboardEvent<HTMLInputElement>, index: number) {
    if (event.key !== "Enter") return;
    event.preventDefault();
    const felder = document.querySelectorAll<HTMLInputElement>("input[data-player-name]");
    const naechstes = felder[index + 1];
    if (naechstes) naechstes.focus();
    else event.currentTarget.blur();
  }

  return (
    <>
      <TitleBar onClose={onBack} closeLabel={backLabel(copy)} />

      <div className="flex-1 overflow-y-auto px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
        <div className="mx-auto max-w-lg">
          <h2 className="text-center text-2xl font-bold leading-snug" style={glowText(APP.title, APP.titleGlow, APP)}>
            {copy.setupTitle}
          </h2>
          <p className="mt-2 text-center text-sm leading-relaxed text-cream/55">{copy.setupText}</p>

          <ul className="mt-5 flex flex-col gap-2.5">
            {names.map((name, index) => (
              <li
                key={index}
                className="flex items-center gap-3 rounded-2xl py-1.5 pl-4 pr-1.5"
                style={cardStyle(APP)}
              >
                <span
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-sm font-semibold"
                  style={{ backgroundColor: APP.gold, color: APP.ink }}
                >
                  {index + 1}
                </span>
                <input
                  data-player-name
                  className="min-h-12 w-full min-w-0 flex-1 bg-transparent text-lg text-cream outline-none placeholder:text-cream/35"
                  value={name}
                  maxLength={24}
                  autoComplete="off"
                  autoCapitalize="words"
                  enterKeyHint={index < names.length - 1 ? "next" : "done"}
                  placeholder={copy.player(index + 1)}
                  aria-label={copy.playerName(index + 1)}
                  onKeyDown={(event) => weiter(event, index)}
                  onChange={(event) => {
                    const next = [...names];
                    next[index] = event.target.value;
                    setNames(next);
                  }}
                />
                {names.length > 1 ? (
                  <button
                    type="button"
                    aria-label={`${entfernen}: ${name.trim() || copy.player(index + 1)}`}
                    className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-lg text-cream/40"
                    onClick={() => setNames(names.filter((_, i) => i !== index))}
                  >
                    ✕
                  </button>
                ) : null}
              </li>
            ))}
          </ul>

          {names.length < maxPlayers ? (
            <button
              type="button"
              className="mt-2.5 w-full rounded-2xl py-3.5 text-center text-base font-semibold"
              style={{ border: `1.5px dashed ${APP.gold}99`, color: APP.gold }}
              onClick={() => setNames([...names, ""])}
            >
              {copy.addPlayer}
            </button>
          ) : null}

          {/* Startbahn wählen – nur wenn die Anlage freien Start erlaubt. */}
          {rules.startAnyLane && openLanes.length > 1 ? (
            <label className="mt-5 flex items-center justify-between gap-3 rounded-2xl px-4 py-2" style={cardStyle(APP)}>
              <span className="text-sm font-semibold">{copy.startLane}</span>
              <select
                className="min-h-11 rounded-lg bg-transparent text-right text-[0.95rem] text-cream outline-none"
                value={openLanes.includes(startLane) ? startLane : openLanes[0]}
                onChange={(event) => setStartLane(Number(event.target.value))}
              >
                {openLanes.map((lane) => (
                  <option key={lane} value={lane} style={{ backgroundColor: APP.card }}>
                    {copy.holeUnit(kind)} {lane + 1}
                  </option>
                ))}
              </select>
            </label>
          ) : null}

          {rules.houseRules ? (
            <div className="mt-5 rounded-2xl px-4 py-3 text-sm leading-relaxed" style={cardStyle(APP)}>
              <p className="text-xs font-semibold uppercase tracking-[0.14em]" style={{ color: APP.gold }}>
                {copy.houseRules}
              </p>
              <p className="mt-1.5 whitespace-pre-line text-cream/75">{rules.houseRules}</p>
            </div>
          ) : null}

          <button
            type="button"
            className="mt-6 w-full rounded-2xl py-4 text-center font-display text-lg font-semibold"
            style={{ backgroundColor: APP.gold, color: APP.ink, boxShadow: APP.accentGlow }}
            onClick={onStart}
          >
            {copy.startRound(playable, copy.holesUnit(kind))}
          </button>

          {closedList.length ? (
            <p
              className="mt-3 flex items-start justify-center gap-2 text-center text-sm leading-snug"
              style={{ color: APP.muted }}
            >
              <span className="mt-px">
                <ClosedMark size={17} color={APP.muted} />
              </span>
              <span>{copy.closedLanes(closedList)}</span>
            </p>
          ) : null}
        </div>
      </div>
    </>
  );
}

/** Zugeklappte Runde: der Weg zurück in den Zähler. */
function Resume({
  copy,
  kind,
  hole,
  holes,
  onResume,
  onDiscard,
}: {
  kind: CourseKind;
  hole: number;
  holes: number;
  onResume: () => void;
  onDiscard: () => void;
  copy: PlayCopy;
}) {
  const APP = useLook();
  return (
    <section
      className="mx-auto mt-12 max-w-lg rounded-2xl p-6 text-left"
      style={cardStyle(APP)}
    >
      <h2 className="font-display text-xl">{copy.resumeTitle}</h2>
      <p className="mt-1.5 text-sm text-cream/55">{copy.holeOf(copy.holeUnit(kind), hole + 1, holes)}</p>
      <div className="mt-5 flex gap-3">
        <button
          type="button"
          className="flex-1 rounded-xl py-3 text-center font-semibold"
          style={{ backgroundColor: APP.gold, color: APP.ink, boxShadow: APP.accentGlow }}
          onClick={onResume}
        >
          {copy.keepCounting}
        </button>
        <button
          type="button"
          className="flex-1 rounded-xl bg-red-500/10 py-3 text-center font-semibold text-red-400"
          onClick={onDiscard}
        >
          {copy.discard}
        </button>
      </div>
    </section>
  );
}

// MARK: – Zählen

function Scoring({
  copy,
  lang,
  names,
  scores,
  hole,
  holes,
  par,
  cap,
  rule,
  order,
  closed,
  tieBreak,
  houseRules,
  hints,
  playMinutes,
  startedAt,
  kind,
  challenges,
  setChallenges,
  onChange,
  onHole,
  onFinish,
  onClose,
  presence,
}: {
  lang: PlayLang;
  names: string[];
  scores: number[][];
  hole: number;
  holes: number;
  par: number | null;
  /** Höchster Wert des Zählers – mit Hausregel Höchstschläge + 1. */
  cap: number;
  /** Hausregel als kurzer Text unter der Bahnnummer, sonst `null`. */
  rule: string | null;
  /** Alle Bahnen in Spielreihenfolge (0-basiert), ab der Startbahn – gesperrte eingeschlossen. */
  order: number[];
  /** Gesperrte Bahnen (0-basiert): zeigen nur „nicht verfügbar“. */
  closed: Set<number>;
  tieBreak: TieBreak;
  houseRules: string;
  hints: CourseHint[];
  playMinutes: number | null;
  startedAt: number | null;
  kind: CourseKind;
  challenges: string[];
  setChallenges: (next: string[]) => void;
  onChange: (player: number, delta: number) => void;
  onHole: (hole: number) => void;
  onFinish: () => void;
  onClose: () => void;
  copy: PlayCopy;
  /** „Auf dem Platz“ aktiv: für wen sichtbar und wie man es beendet. */
  presence: { club: string; onStop: () => void } | null;
}) {
  const APP = useLook();
  const [zeigeAuswahl, setZeigeAuswahl] = useState(false);
  const [zeigeRegeln, setZeigeRegeln] = useState(false);
  const einheit = copy.holeUnit(kind);
  // Position in der Spielreihenfolge – eine inzwischen gesperrte Bahn zählt als Anfang.
  const pos = Math.max(order.indexOf(hole), 0);
  const letzte = pos === order.length - 1;
  // Rang wie in der App: wenige Schläge zuerst, bei Gleichstand je nach Regel.
  const gesamt = names.map((_, i) => scores[i].reduce((sum, value) => sum + value, 0));
  const plaetze = ranking(scores, tieBreak);
  const platzVon = (player: number) => plaetze[player];
  const restMinuten = useRemainingMinutes(playMinutes, startedAt);
  const bahnName = (bahn: number) => `${einheit} ${bahn + 1}`;
  // Vorlesen in der Bahnleiste: gesperrte Bahnen mit „nicht verfügbar“.
  const leistenName = (bahn: number) =>
    closed.has(bahn) ? `${bahnName(bahn)} – ${copy.laneUnavailable}` : bahnName(bahn);
  // Gesperrte Bahn: kein Zähler, keine Warnung – nur der Hinweis.
  const gesperrt = closed.has(hole);
  const erstePos = Math.max(
    order.findIndex((bahn) => !closed.has(bahn)),
    0,
  );

  // Wer auf dieser Bahn noch bei 0 steht, hat nichts eingetragen – beim
  // Minigolf wie beim Golf braucht jede Bahn mindestens einen Schlag.
  const fehlt = names.map((_, player) => !gesperrt && scores[player][hole] === 0);
  // „Weiter“ trotz Lücke: Der erste Druck zeigt, wo etwas fehlt, der zweite
  // geht weiter. Gilt nur für die Bahn, auf der gewarnt wurde.
  const [warnBahn, setWarnBahn] = useState<number | null>(null);
  const warnung = warnBahn === hole && fehlt.some(Boolean);
  // Auf der ersten Bahn erklärt eine Zeile, wofür Plus und Minus da sind. Sie
  // bleibt stehen, bis es weitergeht – verschwände sie beim ersten Tipp,
  // sprängen die Karten unter dem Finger nach oben.
  const nochNichts =
    !gesperrt && pos === erstePos && scores.every((row) => row.every((value, bahn) => value === 0 || bahn === hole));
  // Bahnleiste: fertig ist eine Bahn, wenn alle Spieler etwas eingetragen haben.
  const fertig = order.map((bahn) => scores.every((row) => row[bahn] > 0));

  // Bahnwechsel sichtbar machen: Nummer und Spieler gleiten von der Seite
  // herein, aus der man kommt. Ohne das sah „Weiter“ aus, als sei nichts
  // passiert – dieselben Karten, wieder 0, nur die kleine Zahl oben anders.
  const nummerRef = useRef<HTMLDivElement>(null);
  const listeRef = useRef<HTMLUListElement>(null);
  const vorherRef = useRef(pos);
  useEffect(() => {
    const vorher = vorherRef.current;
    vorherRef.current = pos;
    if (vorher === pos || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const richtung = pos > vorher ? 1 : -1;
    const weich = "cubic-bezier(.2,.8,.2,1)";
    nummerRef.current?.animate(
      [
        { opacity: 0, transform: `translateX(${richtung * 18}px) scale(.85)` },
        { opacity: 1, transform: "none" },
      ],
      { duration: 260, easing: weich },
    );
    listeRef.current?.animate(
      [
        { opacity: 0, transform: `translateX(${richtung * 32}px)` },
        { opacity: 1, transform: "none" },
      ],
      { duration: 260, easing: weich },
    );
  }, [pos]);

  function weiter() {
    if (fehlt.some(Boolean) && !warnung) {
      setWarnBahn(hole);
      return;
    }
    if (letzte) onFinish();
    else onHole(order[pos + 1]);
  }

  return (
    <>
      <TitleBar
        center={
          <div ref={nummerRef} aria-live="polite">
            <p className="text-[11px] font-semibold uppercase leading-none tracking-[0.24em]" style={{ color: APP.muted }}>
              {einheit}
            </p>
            <p className="mt-1 text-5xl font-bold leading-none tabular-nums" style={glowText(APP.title, APP.titleGlow, APP)}>
              {hole + 1}
            </p>
          </div>
        }
        onClose={onClose}
        closeLabel={copy.closeCounter}
        right={
          <button
            type="button"
            className="text-sm font-semibold"
            style={{ color: APP.gold }}
            onClick={onFinish}
          >
            {copy.result}
          </button>
        }
      />

      <p className="px-4 text-center text-xs" style={{ color: APP.muted }}>
        {[copy.holesTotal(holes), par ? `Par ${par}` : null, rule].filter(Boolean).join(" · ")}
      </p>

      {/* Wo man steht: eine Leiste aller Bahnen – antippen springt hin. Im
          Abenteuer-Theme als Route auf der Schatzkarte. */}
      {APP.progress === "map" ? (
        <MapProgress
          done={pos + 1}
          total={order.length}
          labels={order.map(leistenName)}
          closed={order.map((bahn) => closed.has(bahn))}
          onPick={(index) => onHole(order[index])}
        />
      ) : (
        <HoleStrip order={order} pos={pos} done={fertig} closed={closed} label={leistenName} onPick={onHole} />
      )}

      <div className="flex-1 overflow-y-auto px-4 py-4">
        {restMinuten !== null ? (
          <p
            className="mx-auto mb-2.5 max-w-lg text-center text-xs font-semibold"
            style={{ color: restMinuten > 0 ? APP.gold : APP.danger }}
          >
            ⏱ {restMinuten > 0 ? copy.timeLeft(restMinuten) : copy.timeUp}
          </p>
        ) : null}
        {gesperrt ? (
          // Gesperrte Bahn: nichts zu zählen – nur der Hinweis, „Weiter“ führt zur nächsten.
          <div
            className="mx-auto mt-4 flex max-w-lg flex-col items-center rounded-2xl px-6 py-10 text-center"
            style={cardStyle(APP)}
          >
            <ClosedMark size={56} color={APP.muted} />
            <p className="mt-4 text-lg font-semibold leading-snug" style={{ color: APP.text }}>
              {copy.closedLanes([hole + 1])}
            </p>
            <p className="mt-2 text-sm leading-relaxed" style={{ color: APP.muted }}>
              {copy.laneClosedNext}
            </p>
          </div>
        ) : (
          <>
          {nochNichts ? (
            <p className="mx-auto mb-2.5 max-w-lg text-center text-sm leading-snug" style={{ color: APP.text }}>
              {copy.plusHint}
            </p>
          ) : null}
          <ul ref={listeRef} className="mx-auto flex max-w-lg flex-col gap-2.5">
            {names.map((name, player) => (
              <li
                key={player}
                className="flex items-center gap-3 rounded-2xl p-4"
                style={
                  warnung && fehlt[player]
                    ? { backgroundColor: APP.card, boxShadow: `inset 0 0 0 2px ${APP.danger}` }
                    : spielerKarte(APP, platzVon(player) === 0 && names.length > 1)
                }
              >
                <span
                  className="grid h-6 w-6 shrink-0 place-items-center rounded-full text-xs font-semibold text-white"
                  style={rangStil(platzVon(player), APP)}
                >
                  {platzVon(player) + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-semibold">{name}</p>
                  {warnung && fehlt[player] ? (
                    <p className="text-xs font-semibold" style={{ color: APP.danger }}>
                      {copy.noStrokesYet}
                    </p>
                  ) : (
                    <p className="text-xs text-cream/50">{copy.total(gesamt[player])}</p>
                  )}
                </div>
                <Stepper
                  value={scores[player][hole]}
                  max={cap}
                  name={name}
                  copy={copy}
                  pulse={nochNichts}
                  onLess={() => onChange(player, -1)}
                  onMore={() => onChange(player, +1)}
                />
              </li>
            ))}
          </ul>

          {/* Wettkämpfe laufen neben der Schlagwertung mit – wie in der App. */}
          {kind === "minigolf" ? (
            <div className="mx-auto mt-2.5 max-w-lg">
              {zeigeAuswahl ? (
                <div className="rounded-2xl p-4" style={cardStyle(APP)}>
                  <ChallengePicker copy={copy} challenges={challenges} setChallenges={setChallenges} />
                  <button
                    type="button"
                    className="mt-4 w-full rounded-xl py-3 text-center text-sm font-semibold"
                    style={{ backgroundColor: APP.cardAlt }}
                    onClick={() => setZeigeAuswahl(false)}
                  >
                    {copy.done}
                  </button>
                </div>
              ) : (
                <ChallengeLiveCard
                  copy={copy}
                  results={challengeResults(challenges, scores, names)}
                  onEdit={() => setZeigeAuswahl(true)}
                />
              )}
            </div>
          ) : null}

          {/* Hausregeln der Anlage – jederzeit nachzulesen, ohne Platz zu kosten. */}
          {houseRules ? (
            <div className="mx-auto mt-2.5 max-w-lg rounded-2xl p-4" style={cardStyle(APP)}>
              <button
                type="button"
                className="flex w-full items-center justify-between text-sm font-semibold"
                onClick={() => setZeigeRegeln((offen) => !offen)}
                aria-expanded={zeigeRegeln}
              >
                {copy.houseRules}
                <span style={{ color: APP.gold }}>{zeigeRegeln ? "−" : "+"}</span>
              </button>
              {zeigeRegeln ? (
                <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-cream/70">{houseRules}</p>
              ) : null}
            </div>
          ) : null}

          {/* Hinweise der Anlage ganz unten – wer sucht, wo es Getränke oder
              die Toilette gibt, muss die Runde dafür nicht verlassen. */}
          {hints.length ? <HintsCard hints={hints} title={copy.goodToKnow} lang={lang} /> : null}

          {/* Widerruf so leicht wie die Zustimmung – jederzeit, ohne die Runde zu verlassen. */}
          {presence ? (
            <div
              className="mx-auto mt-2.5 flex max-w-lg items-center justify-between gap-3 rounded-2xl px-4 py-3 text-sm"
              style={cardStyle(APP)}
            >
              <span className="text-cream/70">{copy.presenceVisible(presence.club)}</span>
              <button
                type="button"
                className="shrink-0 font-semibold"
                style={{ color: APP.link }}
                onClick={presence.onStop}
              >
                {copy.presenceStop}
              </button>
            </div>
          ) : null}
          </>
        )}
      </div>

      <nav className="flex gap-3 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
        <button
          type="button"
          className="min-w-0 flex-[1_1_0] truncate rounded-xl px-2 py-3.5 text-center text-sm font-semibold disabled:opacity-30"
          style={cardStyle(APP)}
          disabled={pos === 0}
          onClick={() => onHole(order[pos - 1])}
        >
          {pos > 0 ? `‹ ${bahnName(order[pos - 1])}` : copy.back}
        </button>
        <button
          type="button"
          className="min-w-0 flex-[1.6_1_0] truncate rounded-xl px-2 py-3.5 text-center text-sm font-semibold"
          style={
            warnung
              ? { backgroundColor: APP.card, color: APP.danger, boxShadow: `inset 0 0 0 2px ${APP.danger}` }
              : { backgroundColor: APP.gold, color: APP.ink, boxShadow: APP.accentGlow }
          }
          onClick={weiter}
        >
          {warnung ? copy.nextAnyway : letzte ? copy.result : copy.nextTo(bahnName(order[pos + 1]))}
        </button>
      </nav>
    </>
  );
}

/**
 * Die Hinweise der Anlage in der Zählkarte, in den Farben des Themes. Dieselben
 * Icons wie auf der Startseite (`CourseHintList`), Links und Koordinaten
 * ebenso antippbar.
 */
function HintsCard({ hints, title, lang }: { hints: CourseHint[]; title: string; lang: PlayLang }) {
  const APP = useLook();
  const mapCopy = hintMapCopy(lang);
  // Im Schwarzlicht leuchten die Icons wie kleine Röhren.
  const glow = APP.id === "neon" ? `drop-shadow(0 0 3px ${APP.link})` : undefined;
  return (
    <section className="mx-auto mt-2.5 max-w-lg rounded-2xl p-4" style={cardStyle(APP)}>
      <h2 className="text-sm font-semibold">{title}</h2>
      <ul className="mt-3 space-y-2.5">
        {hints.map((hint, index) => (
          <li key={index} className="flex items-start gap-3">
            <span className="flex h-5 shrink-0 items-center" style={{ color: APP.link, filter: glow }}>
              <HintIcon kind={hint.kind} className="h-[18px] w-[18px]" />
            </span>
            <span className="min-w-0 flex-1 text-sm leading-5 text-cream/75">{linkifyHint(hint.text)}</span>
            {typeof hint.lat === "number" && typeof hint.lon === "number" ? (
              <HintRouteLink
                lat={hint.lat}
                lon={hint.lon}
                label={mapCopy.route}
                title={mapCopy.routeTitle(hint.text)}
                className="shrink-0 text-sm leading-5"
                style={{ color: APP.link }}
              />
            ) : null}
          </li>
        ))}
      </ul>
      <div style={{ color: APP.link }}>
        <HintMap hints={hints} lang={lang} frameClassName="text-cream" />
      </div>
    </section>
  );
}

/**
 * Platz je Spieler (0 = Erster). Weniger Schläge zuerst. Bei Gleichstand teilen
 * sich beide den Platz – außer die Anlage wertet Asse: dann liegt vorn, wer
 * mehr Bahnen mit einem Schlag hat.
 */
function ranking(scores: number[][], tieBreak: TieBreak): number[] {
  const totals = scores.map((row) => row.reduce((sum, value) => sum + value, 0));
  const aces = scores.map((row) => row.filter((value) => value === 1).length);
  return totals.map((total, player) =>
    totals.filter(
      (other, j) => other < total || (tieBreak === "aces" && other === total && aces[j] > aces[player]),
    ).length,
  );
}

/** Verbleibende Spielzeit in ganzen Minuten, alle 20 Sekunden neu – `null` ohne Zeitfenster. */
function useRemainingMinutes(playMinutes: number | null, startedAt: number | null): number | null {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!playMinutes || !startedAt) return;
    const timer = window.setInterval(() => setNow(Date.now()), 20_000);
    return () => window.clearInterval(timer);
  }, [playMinutes, startedAt]);
  if (!playMinutes || !startedAt) return null;
  return Math.max(0, Math.ceil((startedAt + playMinutes * 60_000 - now) / 60_000));
}

/**
 * Rangabzeichen: Gold, Silber, Bronze – wie die Ränge in der App. Im
 * Neon-Theme als leuchtender Ring in der Rangfarbe statt gefüllt.
 */
function rangStil(rang: number, look: ScorecardLook): React.CSSProperties {
  const stufe = Math.min(rang, 3);
  const farbe = look.ranks[stufe];
  if (!look.rankRings) {
    // Abenteuer: Gold-, Silber-, Bronzemünze mit Rand; klassisch nur die Fläche.
    return {
      backgroundColor: farbe,
      color: look.rankText?.[stufe],
      border: look.rankEdge ? `2px solid ${look.rankEdge[stufe]}` : undefined,
    };
  }
  return { border: `2px solid ${farbe}`, color: farbe, boxShadow: `0 0 8px ${farbe}, inset 0 0 6px ${farbe}` };
}

/** Karte eines Spielers; wer vorne liegt, leuchtet im Neon-Theme leicht gelb. */
function spielerKarte(look: ScorecardLook, vorne: boolean): React.CSSProperties {
  if (!vorne || look.leaderGlow === "none") return cardStyle(look);
  return { backgroundColor: look.card, boxShadow: `inset 0 0 0 1px ${look.leaderBorder}, ${look.leaderGlow}` };
}

/**
 * Alle Bahnen als Punktleiste in Spielreihenfolge: die aktuelle groß in der
 * Hauptfarbe, fertige (alle Spieler eingetragen) gefüllt, offene als Ring.
 * Jeder Punkt springt zu seiner Bahn – so lässt sich auch eine frühere Bahn
 * nachtragen. Die Trefferfläche ist die ganze Spalte, nicht nur der Punkt.
 */
function HoleStrip({
  order,
  pos,
  done,
  closed,
  label,
  onPick,
}: {
  order: number[];
  pos: number;
  done: boolean[];
  /** Gesperrte Bahnen – als durchgestrichener Kreis statt Punkt. */
  closed: Set<number>;
  label: (hole: number) => string;
  onPick: (hole: number) => void;
}) {
  const APP = useLook();
  return (
    <div className="mx-auto mt-1 flex w-full max-w-lg px-3">
      {order.map((bahn, index) => {
        const aktuell = index === pos;
        const groesse = aktuell ? 14 : 9;
        return (
          <button
            key={bahn}
            type="button"
            aria-label={label(bahn)}
            aria-current={aktuell ? "step" : undefined}
            className="grid h-8 min-w-0 flex-1 place-items-center"
            onClick={() => onPick(bahn)}
          >
            {closed.has(bahn) ? (
              <ClosedMark size={aktuell ? 16 : 11} color={aktuell ? APP.gold : APP.muted} />
            ) : (
              <span
                className="block rounded-full transition-all duration-200"
                style={{
                  width: groesse,
                  height: groesse,
                  backgroundColor: aktuell ? APP.gold : done[index] ? APP.link : "transparent",
                  opacity: !aktuell && done[index] ? 0.7 : 1,
                  border: aktuell || done[index] ? "none" : `1.5px solid ${APP.muted}`,
                  boxShadow: aktuell ? APP.accentGlow : "none",
                }}
              />
            )}
          </button>
        );
      })}
    </div>
  );
}

/** Durchgestrichener Kreis für gesperrte Bahnen – in der Bahnleiste, auf der Namensseite und auf der Bahn selbst. */
function ClosedMark({ size, color }: { size: number; color: string }) {
  return (
    <svg
      aria-hidden
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke={color}
      strokeWidth={2.4}
      strokeLinecap="round"
      className="block shrink-0"
    >
      <circle cx="12" cy="12" r="9.5" />
      <path d="M5.3 18.7 18.7 5.3" />
    </svg>
  );
}

/**
 * Fortschritt im Abenteuer-Theme: eine Route über die Bahnen wie auf einer
 * Schatzkarte – gespielte Bahnen als Tintenpunkte mit durchgezogener Linie,
 * kommende gestrichelt, die aktuelle als roter Marker und am Ende ein X.
 * Mit `onPick` springt ein Tipp auf einen Punkt zu dieser Bahn.
 */
function MapProgress({
  done,
  total,
  labels,
  closed,
  onPick,
}: {
  done: number;
  total: number;
  labels?: string[];
  /** Je Punkt: gesperrte Bahn – durchgestrichener Kreis statt Tintenpunkt. */
  closed?: boolean[];
  onPick?: (index: number) => void;
}) {
  const APP = useLook();
  const punkte = Array.from({ length: total }, (_, i) => ({
    x: total > 1 ? 3 + (i / (total - 1)) * 94 : 50,
    y: 20 + 8 * Math.sin(i * 0.95),
  }));
  const linie = (bis: number) => punkte.slice(0, bis).map((p) => `${p.x},${p.y}`).join(" ");
  const aktuell = Math.min(Math.max(done - 1, 0), total - 1);
  return (
    <div aria-hidden={onPick ? undefined : true} className="relative mx-4 h-10">
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 40" preserveAspectRatio="none" fill="none">
        <polyline
          points={linie(total)}
          stroke={APP.muted}
          strokeOpacity={0.6}
          strokeWidth={2}
          strokeDasharray="2 5"
          strokeLinecap="round"
          vectorEffect="non-scaling-stroke"
        />
        <polyline
          points={linie(aktuell + 1)}
          stroke={APP.text}
          strokeWidth={2.5}
          strokeLinecap="round"
          strokeLinejoin="round"
          vectorEffect="non-scaling-stroke"
        />
      </svg>
      {punkte.map((p, i) => {
        const letzte = i === total - 1;
        const istAktuell = i === aktuell;
        const groesse = istAktuell ? 16 : i < aktuell ? 8 : 7;
        const marke = closed?.[i] ? (
          <ClosedMark size={istAktuell ? 18 : 12} color={istAktuell ? APP.ace : APP.muted} />
        ) : letzte && !istAktuell ? (
          <span className="text-lg font-bold leading-none" style={{ color: APP.ace }}>
            ✕
          </span>
        ) : (
          <span
            className="block rounded-full"
            style={{
              width: groesse,
              height: groesse,
              backgroundColor: istAktuell ? APP.ace : i < aktuell ? APP.text : APP.cardAlt,
              border: istAktuell ? `3px solid ${APP.card}` : i < aktuell ? "none" : `1.5px solid ${APP.muted}`,
              boxShadow: istAktuell ? `0 0 0 2px ${APP.ace}` : "none",
            }}
          />
        );
        const ort = { left: `${p.x}%`, top: `${(p.y / 40) * 100}%` };
        // Antippbar: eine 28-px-Fläche um den Punkt, der Punkt selbst bleibt klein.
        return onPick ? (
          <button
            key={i}
            type="button"
            aria-label={labels?.[i]}
            aria-current={istAktuell ? "step" : undefined}
            className="absolute grid h-7 w-7 -translate-x-1/2 -translate-y-1/2 place-items-center"
            style={ort}
            onClick={() => onPick(i)}
          >
            {marke}
          </button>
        ) : (
          <span key={i} className="absolute grid -translate-x-1/2 -translate-y-1/2 place-items-center" style={ort}>
            {marke}
          </span>
        );
      })}
    </div>
  );
}

function Stepper({
  value,
  max,
  name,
  copy,
  pulse = false,
  onLess,
  onMore,
}: {
  value: number;
  max: number;
  name: string;
  copy: PlayCopy;
  /** Plus-Knopf pulsiert, solange in der Runde noch nichts gezählt ist. */
  pulse?: boolean;
  onLess: () => void;
  onMore: () => void;
}) {
  const APP = useLook();
  // Unter der Zahl steht, was sie zählt – eine nackte 0 lasen viele als
  // fertigen Wert und nicht als „hier tippen“. Solange 0, bleibt sie blass.
  return (
    <div className="flex shrink-0 items-center gap-1">
      <RoundButton label={copy.strokeLess(name)} disabled={value === 0} onClick={onLess} ring>
        −
      </RoundButton>
      <div className="flex w-12 flex-col items-center">
        <output
          className="font-mono text-2xl font-bold leading-none tabular-nums"
          style={value > 0 ? glowText(APP.number, APP.numberGlow, APP) : glowText(APP.muted, "none", APP)}
        >
          {value}
        </output>
        <span className="mt-1 text-[10px] leading-none" style={{ color: APP.muted }}>
          {copy.strokesWord(value)}
        </span>
      </div>
      <RoundButton label={copy.strokeMore(name)} disabled={value >= max} onClick={onMore} pulse={pulse && value === 0}>
        +
      </RoundButton>
    </div>
  );
}

function RoundButton({
  label,
  disabled,
  onClick,
  ring = false,
  pulse = false,
  children,
}: {
  label: string;
  disabled: boolean;
  onClick: () => void;
  /** Minus-Knopf: im Neon-Theme ein Leuchtring statt gefüllt. */
  ring?: boolean;
  /** Sanft pulsieren, um den Blick auf den Knopf zu lenken. */
  pulse?: boolean;
  children: React.ReactNode;
}) {
  const APP = useLook();
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!pulse || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const animation = ref.current?.animate(
      [{ transform: "scale(1)" }, { transform: "scale(1.14)" }, { transform: "scale(1)" }],
      { duration: 1100, iterations: Infinity, easing: "ease-in-out" },
    );
    return () => animation?.cancel();
  }, [pulse]);
  const style: React.CSSProperties =
    ring && APP.lessRing
      ? {
          backgroundColor: "transparent",
          border: `2px solid ${disabled ? APP.disabledLine : APP.lessRing}`,
          color: disabled ? APP.disabledText : APP.lessRing,
          boxShadow:
            disabled || !APP.rankRings ? "none" : `0 0 10px ${APP.lessRing}66, inset 0 0 6px ${APP.lessRing}44`,
        }
      : {
          backgroundColor: disabled ? APP.disabledBg : APP.gold,
          color: disabled ? APP.disabledText : APP.ink,
          boxShadow: disabled ? "none" : APP.accentGlow,
        };
  return (
    <button
      ref={ref}
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid h-11 w-11 place-items-center rounded-full text-2xl leading-none"
      style={style}
    >
      {children}
    </button>
  );
}

// MARK: – Ergebnis

type ReportState = "idle" | "sending" | "done" | "failed";

/**
 * Zusammenfassung für `/api/v1/courses/[slug]/round-stats` – dieselben Regeln
 * wie `RoundStatsService.payload` in der App: Ortszeit des Geräts, Dauer nur
 * wenn plausibel und auf 15 Minuten gerundet, keine Namen.
 */
function roundStatsPayload(kind: CourseKind, scores: number[][], startedAt: number | null) {
  const rows = scores
    .slice(0, MAX_PLAYERS)
    .map((row) => row.map((v) => Math.min(Math.max(Math.round(v), 0), MAX_STROKES)));
  if (!rows.length || !rows[0].length) return null;
  const holesPlayed = rows[0].filter((_, hole) => rows.some((row) => row[hole] > 0)).length;
  if (!holesPlayed) return null;

  const now = new Date();
  const ref = startedAt ? new Date(startedAt) : now;
  const pad = (n: number) => String(n).padStart(2, "0");
  const day = `${ref.getFullYear()}-${pad(ref.getMonth() + 1)}-${pad(ref.getDate())}`;
  const hour = ref.getHours();
  const slot = hour < 11 ? "morning" : hour < 14 ? "midday" : hour < 18 ? "afternoon" : "evening";
  const weekday = ((ref.getDay() + 6) % 7) + 1;

  let durationMinutes: number | null = null;
  if (startedAt) {
    const minutes = (now.getTime() - startedAt) / 60_000;
    const perHole = minutes / holesPlayed;
    const [lo, hi] = kind === "golf" ? [3, 30] : [0.5, 10];
    if (perHole >= lo && perHole <= hi) {
      durationMinutes = Math.min(Math.max(Math.round(minutes / 15) * 15, 15), 600);
    }
  }

  return {
    version: 1,
    kind,
    day,
    slot,
    weekday,
    holesPlayed,
    durationMinutes,
    teeColor: null,
    strokes: rows,
    putts: null,
    source: "web",
  };
}

function Result({
  copy,
  names,
  scores,
  pars,
  awards,
  report,
  consent,
  tieBreak,
  prize,
  lang,
  reward,
  onReport,
  onBack,
  onReset,
  onClose,
}: {
  lang: PlayLang;
  names: string[];
  scores: number[][];
  /** Par der gespielten Bahnen; leer ohne vollständige Par-Werte. */
  pars: number[];
  /** Wettkämpfe der Runde – leer, wenn keiner eingeschaltet war. */
  awards: ChallengeResult[];
  report: ReportState;
  /** „yes“: schon beim Start zugestimmt, gesendet wird von selbst. */
  consent: Consent | null;
  tieBreak: TieBreak;
  /** Dankeschön mit Code der Runde – erst nach dem Teilen vorhanden. */
  prize: Prize | null;
  /** Angekündigtes Dankeschön der Anlage, damit der Knopf es nennen kann. */
  reward: string | null;
  onReport: () => void;
  onBack: () => void;
  onReset: () => void;
  onClose: () => void;
  copy: PlayCopy;
}) {
  const APP = useLook();
  const parGesamt = pars.reduce((sum, par) => sum + par, 0);
  const gesamt = scores.map((row) => row.reduce((sum, value) => sum + value, 0));
  // Gleichstand teilt den Platz – zweimal Gold, dann Bronze. Mit Asse-Regel entscheiden die Einer.
  const plaetze = ranking(scores, tieBreak);
  const reihenfolge = gesamt
    .map((total, player) => ({ player, total, platz: plaetze[player] }))
    .sort((a, b) => a.platz - b.platz || a.total - b.total);

  return (
    <>
      <TitleBar
        title={copy.result}
        subtitle={parGesamt ? `Par ${parGesamt}` : null}
        onClose={onClose}
        closeLabel={copy.closeCounter}
      />

      <div className="flex-1 overflow-y-auto px-4 py-6">
        <ol className="mx-auto flex max-w-lg flex-col gap-2.5">
          {reihenfolge.map(({ platz, ...row }) => (
            <li
              key={row.player}
              className="flex items-center gap-3 rounded-2xl p-4"
              style={cardStyle(APP)}
            >
              <span
                className="grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-semibold text-white"
                style={rangStil(platz, APP)}
              >
                {platz + 1}
              </span>
              <span className="min-w-0 flex-1 truncate font-semibold">{names[row.player]}</span>
              {parGesamt ? (
                <span className="font-mono text-xs text-cream/50">{zuPar(row.total - parGesamt)}</span>
              ) : null}
              <span className="font-mono text-2xl font-bold tabular-nums" style={{ color: APP.gold }}>
                {row.total}
              </span>
            </li>
          ))}
        </ol>

        {awards.length ? (
          <section className="mx-auto mt-8 max-w-lg">
            <h2 className="mb-2.5 font-display text-lg">{copy.trophies}</h2>
            <ul className="flex flex-col gap-2">
              {awards.map((result) => (
                <li
                  key={result.challenge.id}
                  className="flex items-center gap-3 rounded-2xl p-4"
                  style={cardStyle(APP)}
                >
                  <span aria-hidden className="text-xl">
                    {result.challenge.trophy}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-xs text-cream/50">
                      {copy.challenges[result.challenge.id].name}
                    </span>
                    <span className="block truncate font-semibold">
                      {result.leaders.length ? result.leaderNames : copy.nobody}
                    </span>
                  </span>
                  {result.leaders.length ? (
                    <span className="font-mono text-xs" style={{ color: APP.gold }}>
                      {leaderValue(result, copy)}
                    </span>
                  ) : null}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {/* Dankeschön des Betreibers: groß, damit man es an der Kasse einfach hinhält. */}
        {prize ? <PrizeCard prize={prize} copy={copy} lang={lang} /> : null}

        <section className="mx-auto mt-8 max-w-lg rounded-2xl p-4" style={cardStyle(APP)}>
          {reward && report !== "done" && consent !== "yes" ? (
            <p className="mb-2.5 text-sm font-semibold" style={{ color: APP.gold }}>
              🎁 {copy.rewardOffer(reward)}
            </p>
          ) : null}
          {report === "done" || (consent === "yes" && report === "sending") ? (
            <p className="text-sm font-semibold" style={{ color: APP.gold }}>
              ✓ {copy.reportRoundDone}
            </p>
          ) : (
            <button
              type="button"
              className="w-full rounded-xl py-3 text-sm font-semibold disabled:opacity-60"
              style={{ backgroundColor: APP.gold, color: APP.ink, boxShadow: APP.accentGlow }}
              disabled={report === "sending"}
              onClick={onReport}
            >
              {report === "failed" ? copy.reportRoundFailed : copy.reportRound}
            </button>
          )}
          {/* Wer schon zugestimmt hat, braucht die Erklärung nicht noch einmal. */}
          {consent === "yes" && report !== "failed" ? null : (
            <p className="mt-2.5 text-xs leading-relaxed text-cream/50">{copy.reportRoundInfo}</p>
          )}
        </section>
      </div>

      <nav className="flex gap-3 px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-2">
        <button
          type="button"
          className="flex-1 rounded-xl py-3.5 text-center text-sm font-semibold"
          style={cardStyle(APP)}
          onClick={onBack}
        >
          {copy.keepCounting}
        </button>
        <button
          type="button"
          className="flex-1 rounded-xl py-3.5 text-center text-sm font-semibold"
          style={{ backgroundColor: APP.gold, color: APP.ink, boxShadow: APP.accentGlow }}
          onClick={onReset}
        >
          {copy.newRound}
        </button>
      </nav>
    </>
  );
}

/** Sprache für Uhrzeiten – Englisch mit 24-Stunden-Uhr wie im Portal. */
function timeLocale(lang: PlayLang): string {
  return lang === "en" ? "en-GB" : lang;
}

/**
 * Jetzt-Zeit, die sich alle 20 Sekunden erneuert – nur solange `active`.
 * Beim Rendern nie direkt `Date.now()`, damit es rein bleibt.
 */
function useNow(active: boolean): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => setNow(Date.now()), 20_000);
    return () => window.clearInterval(timer);
  }, [active]);
  return now;
}

/**
 * Code fürs Dankeschön, groß zum Hinhalten an der Kasse. Mit Frist steht
 * darunter, bis wann er gilt; danach wird die Karte grau und sagt, dass er
 * abgelaufen ist – die Runde bleibt im Browser gespeichert, Gäste kommen
 * also auch später noch hierher zurück.
 */
function PrizeCard({ prize, copy, lang }: { prize: Prize; copy: PlayCopy; lang: PlayLang }) {
  const APP = useLook();
  const parsed = prize.expiresAt ? new Date(prize.expiresAt) : null;
  const expires = parsed && !Number.isNaN(parsed.getTime()) ? parsed : null;
  const now = useNow(Boolean(expires));
  const expired = expires ? now >= expires.getTime() : false;
  // Heute nur die Uhrzeit, an einem anderen Tag mit Wochentag („Di., 15:30“).
  const sameDay = expires ? new Date(now).toDateString() === expires.toDateString() : true;
  const until = expires
    ? new Intl.DateTimeFormat(
        timeLocale(lang),
        sameDay ? { hour: "2-digit", minute: "2-digit" } : { weekday: "short", hour: "2-digit", minute: "2-digit" },
      ).format(expires)
    : null;

  return (
    <section
      className="mx-auto mt-8 max-w-lg rounded-2xl p-5 text-center"
      style={expired ? cardStyle(APP) : { backgroundColor: APP.gold, color: APP.ink, boxShadow: APP.accentGlow }}
    >
      <p className="text-xs font-semibold uppercase tracking-[0.16em]">{copy.rewardTitle}</p>
      <p
        className="mt-2 font-mono text-5xl font-bold tracking-[0.25em]"
        style={expired ? { color: APP.muted } : undefined}
      >
        {prize.code}
      </p>
      <p className="mt-2 text-sm font-semibold">{prize.text}</p>
      {expired ? (
        <p className="mt-2 text-sm font-semibold" style={{ color: APP.gold }}>
          {copy.rewardExpired}
        </p>
      ) : (
        <p className="mt-1 text-xs">{copy.rewardShow}</p>
      )}
      {until ? (
        <p className="mt-1 text-xs font-semibold" style={expired ? { color: APP.muted } : undefined}>
          {copy.rewardValidUntil(until)}
        </p>
      ) : null}
    </section>
  );
}

/** Kopfzeile wie die Navigationsleiste der App. */
function TitleBar({
  title,
  subtitle,
  center,
  onClose,
  closeLabel,
  right,
}: {
  /** Fehlt auf der Namensseite – dort steht die Frage groß darunter. */
  title?: string;
  subtitle?: string | null;
  /** Eigene Mitte statt Titel und Unterzeile – die große Bahnnummer. */
  center?: React.ReactNode;
  onClose: () => void;
  closeLabel: string;
  right?: React.ReactNode;
}) {
  const APP = useLook();
  return (
    <header className="flex items-center gap-3 px-3 pb-2 pt-[max(0.75rem,env(safe-area-inset-top))]">
      <button
        type="button"
        aria-label={closeLabel}
        className="grid h-11 w-11 shrink-0 place-items-center rounded-full text-2xl leading-none"
        style={{ color: APP.link }}
        onClick={onClose}
      >
        ‹
      </button>
      <div className="min-w-0 flex-1 text-center">
        {center}
        {title ? (
          <p className="truncate font-semibold" style={glowText(APP.title, APP.titleGlow, APP)}>
            {title}
          </p>
        ) : null}
        {subtitle ? <p className="text-xs text-cream/50">{subtitle}</p> : null}
      </div>
      <div className="flex h-11 w-20 shrink-0 items-center justify-end pr-1">{right}</div>
    </header>
  );
}

/** Golfnotation: ±0 heißt „Par", sonst mit Vorzeichen. */
function zuPar(delta: number): string {
  if (delta === 0) return "Par";
  return delta > 0 ? `+${delta}` : `${delta}`;
}

// MARK: – Wettkämpfe

/** Wert der Führenden mit Einheit in der gewählten Sprache, z. B. „4 in Folge". */
function leaderValue(result: ChallengeResult, copy: PlayCopy): string {
  return `${result.leaders[0]?.value ?? 0} ${copy.challenges[result.challenge.id].unit}`;
}

/**
 * Auswahl der Wettkämpfe während der Runde. Vor dem Start gibt es sie nicht
 * mehr – die Namensseite soll nur nach Namen fragen.
 */
function ChallengePicker({
  copy,
  challenges,
  setChallenges,
}: {
  copy: PlayCopy;
  challenges: string[];
  setChallenges: (next: string[]) => void;
}) {
  const APP = useLook();

  function umschalten(id: string) {
    setChallenges(
      challenges.includes(id) ? challenges.filter((c) => c !== id) : [...challenges, id],
    );
  }

  return (
    <div>
      <div className="flex items-center gap-2">
        <span className="font-semibold">{copy.contests}</span>
        <span className="font-mono text-xs text-cream/50">
          {challenges.length ? copy.contestsActive(challenges.length) : copy.contestsNone}
        </span>
      </div>

      <p className="mt-1.5 text-xs leading-relaxed text-cream/50">{copy.contestsExplain}</p>
      <ul className="mt-3 flex flex-col gap-2">
        {CHALLENGES.map((challenge) => {
          const an = challenges.includes(challenge.id);
          return (
            <li key={challenge.id}>
              <button
                type="button"
                aria-pressed={an}
                onClick={() => umschalten(challenge.id)}
                className="flex w-full items-start gap-3 rounded-xl p-3 text-left"
                style={{
                  backgroundColor: APP.cardAlt,
                  outline: an ? `1.5px solid ${APP.gold}` : "none",
                }}
              >
                <span aria-hidden className="text-lg leading-6">
                  {challenge.trophy}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">
                    {copy.challenges[challenge.id].name}
                  </span>
                  <span className="block text-xs leading-snug text-cream/50">
                    {copy.challenges[challenge.id].rule}
                  </span>
                </span>
                <span
                  aria-hidden
                  className="mt-0.5 text-sm"
                  style={{ color: an ? APP.gold : APP.disabledText }}
                >
                  {an ? "✓" : "+"}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** Der Zwischenstand der Wettkämpfe während der Runde. */
function ChallengeLiveCard({
  copy,
  results,
  onEdit,
}: {
  copy: PlayCopy;
  results: ChallengeResult[];
  onEdit: () => void;
}) {
  const APP = useLook();
  return (
    <div className="rounded-2xl p-4" style={cardStyle(APP)}>
      <div className="flex items-baseline gap-2">
        <span className="text-sm font-semibold">{copy.contests}</span>
        <button
          type="button"
          className="ml-auto text-xs font-semibold"
          style={{ color: APP.gold }}
          onClick={onEdit}
        >
          {results.length ? copy.change : copy.add}
        </button>
      </div>

      {results.length ? (
        <ul className="mt-2.5 flex flex-col gap-1.5">
          {results.map((result) => (
            <li key={result.challenge.id} className="flex items-center gap-2 text-xs">
              <span aria-hidden>{result.challenge.trophy}</span>
              <span className="text-cream/50">{copy.challenges[result.challenge.id].name}</span>
              {result.leaders.length ? (
                <>
                  <span className="ml-auto truncate font-semibold">{result.leaderNames}</span>
                  <span className="font-mono tabular-nums" style={{ color: APP.gold }}>
                    {leaderValue(result, copy)}
                  </span>
                </>
              ) : (
                <span className="ml-auto text-cream/40">{copy.stillOpen}</span>
              )}
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-1.5 text-xs text-cream/40">
          {copy.contestsTeaser}
        </p>
      )}
    </div>
  );
}
