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

    // Spielregeln der Anlage – wie in der Browser-Zählkarte
    // (`web/src/lib/gameRules.ts`). Ohne Angabe gilt, was eine freie Runde kennt.

    /// Par je Bahn (0-basiert). Leer, wenn die Anlage es nicht für alle Bahnen pflegt.
    var pars: [Int] = []
    /// Hausregel: höchstens so viele Schläge je Bahn. Wer dann nicht
    /// eingelocht hat, tippt noch einmal und bekommt einen mehr (6 → 7).
    var maxStrokes: Int? = nil
    /// Bahnen in Spielreihenfolge (0-basiert) – ab der Startbahn im Kreis,
    /// gesperrte Bahnen ausgelassen. `nil` = 1 bis `numberOfHoles`.
    var laneOrder: [Int]? = nil

    /// Spielreihenfolge, gegen unpassende Werte abgesichert: Was nicht zur
    /// Anlage passt, fällt weg; bleibt nichts übrig, gilt die volle Runde.
    var playOrder: [Int] {
        let all = Array(0..<numberOfHoles)
        guard let laneOrder else { return all }
        var seen = Set<Int>()
        let valid = laneOrder.filter { all.contains($0) && seen.insert($0).inserted }
        return valid.isEmpty ? all : valid
    }

    /// Par der Bahn, sofern für alle Bahnen gepflegt.
    func par(at lane: Int) -> Int? {
        guard pars.count == numberOfHoles, pars.indices.contains(lane) else { return nil }
        return pars[lane]
    }

    /// Höchster Wert des Zählers: mit Hausregel Höchstschläge + 1, sonst 20.
    var strokeCap: Int {
        guard let maxStrokes, maxStrokes > 0 else { return 20 }
        return maxStrokes + 1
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

    var courseTheme: CourseTheme { CourseTheme(feedValue: theme) }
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

