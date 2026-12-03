import Foundation

/// Zustand einer Minigolfrunde und ihre Ablage.
///
/// Liegt getrennt von den Ansichten, weil der App Clip diese Typen braucht,
/// die Anlagenliste in `MinigolfView` aber nicht mitkommen soll.

// MARK: - Config

struct MinigolfConfig: Identifiable, Hashable {
    let id = UUID()
    let playerNames: [String]
    let numberOfHoles: Int
    var initialScores: [[Int]]? = nil
    var initialHole: Int = 0
    /// Anlage, an der gespielt wird (per QR-Code gestartet) – sonst `nil`.
    var courseName: String? = nil
    /// Kennung derselben Anlage. Der Name steht auf der Karte, die Kennung
    /// entscheidet, welche Werbung im freien Feld darunter läuft.
    var courseID: String? = nil
    /// Aktive Nebenwertungen (Serie, Asse, …)
    var challenges: [MinigolfChallenge] = []
    /// Hinweise der Anlage. Im App Clip laufen sie während der Runde an der
    /// Stelle, an der die volle App Werbung zeigt.
    var hints: [CourseHint] = []
    /// Erscheinungsbild der Anlage. Freie Runden ohne Anlage bleiben klassisch.
    var theme: CourseTheme = .classic
    /// Hausregel der Anlage: höchstens so viele Schläge je Bahn (`nil` = keine).
    var maxStrokes: Int? = nil
    /// Par je Bahn – leer ohne vollständige Werte.
    var pars: [Int] = []
    /// Spielregeln der Anlage. Freie Runden haben keine.
    var rules: MinigolfGameRules = .none
    /// Gewählte Startbahn (0-basiert), wenn die Anlage freien Start erlaubt.
    var startLane: Int = 0
    /// Stand einer fortgesetzten Runde: Antwort auf die Frage nach der
    /// anonymen Rundenstatistik, ob schon gemeldet, und das Dankeschön.
    /// Fortgesetzte Runden ohne Antwort (von vor der Frage) bekommen am Ende
    /// den Knopf, statt mitten in der Runde gefragt zu werden.
    var resumedRoundState: SavedMinigolfGame.RoundState? = nil

    /// Gespielte Bahnen in Spielreihenfolge (0-basiert) – ab der Startbahn im
    /// Kreis, gesperrte ausgelassen. Freie Runden: 1 bis `numberOfHoles`.
    /// Zählt für Ergebnis, Statistik und Live-Anzeige.
    var playOrder: [Int] {
        rules.laneOrder(holes: numberOfHoles, startLane: startLane)
    }

    /// Alle Bahnen der Runde in Spielreihenfolge, gesperrte eingeschlossen –
    /// für Bahnleiste und Blättern. Gesperrte zeigen nur „nicht verfügbar“.
    var route: [Int] {
        rules.route(holes: numberOfHoles, startLane: startLane)
    }

    /// Gesperrte Bahnen dieser Runde (0-basiert). Leer, wenn alles gesperrt
    /// ist – dann gilt die volle Runde.
    var closedLanes: Set<Int> {
        Set(route).subtracting(playOrder)
    }

    /// Par der Bahn, sofern für alle Bahnen gepflegt.
    func par(at lane: Int) -> Int? {
        guard pars.count == numberOfHoles, pars.indices.contains(lane), pars[lane] > 0 else { return nil }
        return pars[lane]
    }

    /// Höchster Wert des Zählers: mit Hausregel Höchstschläge + 1, sonst 20.
    var strokeCap: Int { MinigolfStrokeCap.counterMax(maxStrokes: maxStrokes) }

    /// Konfiguration für das Fortsetzen einer gesicherten Runde – an einer
    /// Stelle, damit App, App Clip und Startseite dieselben Regeln mitnehmen.
    static func resuming(_ game: SavedMinigolfGame,
                         challenges: [MinigolfChallenge]? = nil,
                         hints: [CourseHint] = []) -> MinigolfConfig {
        MinigolfConfig(
            playerNames: game.playerNames,
            numberOfHoles: game.numberOfHoles,
            initialScores: game.scores,
            initialHole: game.currentHole,
            courseName: game.courseName,
            courseID: game.courseID,
            challenges: challenges ?? game.challenges ?? [],
            hints: hints,
            theme: game.courseTheme,
            maxStrokes: game.maxStrokes,
            pars: game.pars ?? [],
            rules: game.rules ?? .none,
            startLane: game.startLane ?? 0,
            resumedRoundState: game.roundState ?? SavedMinigolfGame.RoundState()
        )
    }
}

// MARK: - Persistence

struct SavedMinigolfGame: Codable {
    var playerNames: [String]
    var numberOfHoles: Int
    var scores: [[Int]]
    var currentHole: Int
    var savedAt: Date? = nil
    var courseName: String? = nil
    var courseID: String? = nil
    /// Optional, damit ältere gespeicherte Spiele weiter geladen werden können.
    var challenges: [MinigolfChallenge]? = nil
    /// Theme der Anlage als Rohwert – eine fortgesetzte Runde soll aussehen
    /// wie beim Start. Als Text gesichert, damit ein später unbekannter Wert
    /// das Laden nicht scheitern lässt.
    var theme: String? = nil
    /// Regeln der Anlage beim Start – eine fortgesetzte Runde zählt weiter
    /// wie begonnen, auch wenn der Betreiber inzwischen etwas ändert.
    var maxStrokes: Int? = nil
    var pars: [Int]? = nil
    var rules: MinigolfGameRules? = nil
    var startLane: Int? = nil
    var roundState: RoundState? = nil

    var courseTheme: CourseTheme { CourseTheme(feedValue: theme) }

    /// Was die Runde über die Einwilligung weiß. Alles optional: Fehlt es,
    /// stammt die Runde von vor der Frage.
    struct RoundState: Codable, Hashable {
        /// `true`/`false` = beantwortet, `nil` = nie gefragt.
        var consent: Bool? = nil
        var reported: Bool = false
        var prize: MinigolfPrize? = nil
        /// Beginn der Runde – für die Restspielzeit, auch nach dem Fortsetzen.
        var startedAt: Date? = nil
        /// Kennung der angemeldeten Live-Runde (Dankeschön-Code), sonst `nil`.
        var liveID: String? = nil
        /// „Auf dem Platz“: `nil` = nie gefragt, sonst die Antwort (änderbar
        /// über das Zahnrad).
        var presenceAllowed: Bool? = nil
        /// Name, den die Anlage sieht.
        var presenceName: String? = nil
        /// Kennung der Anmeldung bei der Anlage – zugleich ihr Geheimnis.
        var presenceID: String? = nil
        /// Runde im Ergebnis beendet (Statistik gesendet, Anmeldung beendet) –
        /// es bleibt nur noch Speichern & Schließen.
        var ended: Bool? = nil
    }
}

struct MinigolfHistoryEntry: Codable, Identifiable {
    var id = UUID()
    var date: Date
    var playerNames: [String]
    var numberOfHoles: Int
    var scores: [[Int]]
    var courseName: String? = nil
    var challenges: [MinigolfChallenge]? = nil
}

extension Notification.Name {
    /// Eine Minigolfrunde wurde abgeschlossen. Die volle App braucht das nicht;
    /// der App Clip hängt daran seinen Hinweis auf die richtige App.
    static let minigolfRoundFinished = Notification.Name("minigolf.roundFinished")
    /// Die Zählkarte wurde über das gehaltene Kreuz verlassen – die Runde ist
    /// gespeichert, nicht beendet. Die App schließt daraufhin alles bis Home,
    /// dort führt das Banner unter der Begrüßung zurück.
    static let minigolfRoundLeft = Notification.Name("minigolf.roundLeft")
}

enum MinigolfGameStore {
    private static let gameKey = "minigolf.savedGame"
    private static let namesKey = "minigolf.savedPlayerNames"
    private static let historyKey = "minigolf.history"
    private static let challengesKey = "minigolf.challenges"
    private static let migratedKey = "minigolf.movedToAppGroup"

    /// Gemeinsamer Ablageort von App und App Clip.
    ///
    /// Ohne ihn schreibt der Clip in seinen eigenen Sandkasten: Wer eine Runde
    /// im Clip spielt und danach die App installiert, stünde vor einem leeren
    /// Verlauf. Genau der Übergang ist der Sinn eines App Clips.
    static let appGroup = "group.com.TobiasAufschlaeger.GolfTrackappnew"

    /// Fällt auf den app-eigenen Speicher zurück, falls die Gruppe fehlt –
    /// dann verhält sich alles wie vorher, statt gar nicht zu sichern.
    private static let defaults: UserDefaults = {
        guard let shared = UserDefaults(suiteName: appGroup) else { return .standard }
        adoptExistingValues(into: shared)
        return shared
    }()

    /// Einmalige Übernahme der Werte aus dem alten Speicher.
    ///
    /// Es wird **kopiert, nicht verschoben**: Der alte Stand bleibt liegen. Und
    /// die Merkfahne steht in der Gruppe – sollte die wider Erwarten nicht
    /// halten, läuft die Übernahme beim nächsten Start eben noch einmal, statt
    /// dass jemand ohne Verlauf dasteht.
    private static func adoptExistingValues(into shared: UserDefaults) {
        guard !shared.bool(forKey: migratedKey) else { return }
        let old = UserDefaults.standard
        for key in [gameKey, namesKey, historyKey, challengesKey] {
            guard shared.object(forKey: key) == nil,
                  let value = old.object(forKey: key) else { continue }
            shared.set(value, forKey: key)
        }
        shared.set(true, forKey: migratedKey)
    }

    static func load() -> SavedMinigolfGame? {
        guard let data = defaults.data(forKey: gameKey) else { return nil }
        return try? JSONDecoder().decode(SavedMinigolfGame.self, from: data)
    }

    static func save(_ game: SavedMinigolfGame) {
        if let data = try? JSONEncoder().encode(game) {
            defaults.set(data, forKey: gameKey)
        }
    }

    static func clear() {
        defaults.removeObject(forKey: gameKey)
    }

    static func loadNames() -> [String]? {
        defaults.stringArray(forKey: namesKey)
    }

    static func saveNames(_ names: [String]) {
        defaults.set(names, forKey: namesKey)
    }

    /// Vorbelegung der Namensfelder: zuletzt gespielte Namen, Spieler 1
    /// aber immer mit dem Profilnamen – sofern der vom Standard „Golfer“
    /// abweicht. Der Profilname liegt per `@AppStorage("playerName")` in
    /// den Standard-Defaults der App; im App Clip fehlt er, dort bleibt es
    /// bei den gespeicherten Namen.
    static func initialNames(fallback: [String]) -> [String] {
        var names = loadNames().flatMap { $0.isEmpty ? nil : $0 } ?? fallback
        let profile = (UserDefaults.standard.string(forKey: "playerName") ?? "")
            .trimmingCharacters(in: .whitespaces)
        if !profile.isEmpty, profile != "Golfer" {
            if names.isEmpty { names = [profile] } else { names[0] = profile }
        }
        return names
    }

    /// Zuletzt gewählte Wettkämpfe – Vorschlag für die nächste Runde.
    static func loadChallenges() -> [MinigolfChallenge] {
        (defaults.stringArray(forKey: challengesKey) ?? [])
            .compactMap(MinigolfChallenge.init(rawValue:))
    }

    static func saveChallenges(_ challenges: [MinigolfChallenge]) {
        defaults.set(challenges.map(\.rawValue), forKey: challengesKey)
    }

    static func loadHistory() -> [MinigolfHistoryEntry] {
        guard let data = defaults.data(forKey: historyKey) else { return [] }
        return (try? JSONDecoder().decode([MinigolfHistoryEntry].self, from: data)) ?? []
    }

    static func saveHistory(_ entries: [MinigolfHistoryEntry]) {
        if let data = try? JSONEncoder().encode(entries) {
            defaults.set(data, forKey: historyKey)
        }
    }

    static func appendToHistory(_ entry: MinigolfHistoryEntry) {
        var entries = loadHistory()
        entries.insert(entry, at: 0)
        if entries.count > 50 { entries = Array(entries.prefix(50)) }
        saveHistory(entries)
    }
}

