import Foundation

/// Spielregeln einer Minigolfanlage, vom Betreiber im Portal
/// (operator.golftrack.app → „Spielregeln“) gepflegt.
///
/// Dieselbe Form wie `web/src/lib/gameRules.ts` und das Feld `gameRules` im
/// Platz-Feed. Die Höchstschläge kommen dort als eigenes Feld `maxStrokes`,
/// Par je Bahn als `parValues` – beide stehen deshalb direkt am
/// `MinigolfCourseEntry`, nicht hier.
///
/// Gelesen wird **nachsichtig**: Fehlt ein Feld (älterer Server) oder steht
/// ein Wert drin, den diese Version nicht kennt, gilt die Vorgabe – eine neue
/// Regel im Portal darf alte Apps nicht aus dem Tritt bringen.
struct MinigolfGameRules: Codable, Hashable {

    /// Gleichstand: Platz teilen oder mehr Asse (Einer) liegt vorn.
    enum TieBreak: String, Codable, Hashable {
        case shared, aces

        init(from decoder: Decoder) throws {
            let raw = try decoder.singleValueContainer().decode(String.self)
            self = TieBreak(rawValue: raw) ?? .shared
        }
    }

    /// Dankeschön fürs anonyme Teilen der Runde – an der Kasse gegen den Code
    /// dieser Runde. Den Code vergibt der Server erst nach dem Teilen.
    struct Reward: Codable, Hashable {
        var enabled = false
        /// In den Worten des Betreibers, etwa „Ein Lutscher an der Kasse“.
        var text = ""
        /// Wie lange der Code nach Rundenende gilt. `nil` = ohne Ablauf.
        var validFor: RewardValidity? = nil

        init(enabled: Bool = false, text: String = "", validFor: RewardValidity? = nil) {
            self.enabled = enabled
            self.text = text
            self.validFor = validFor
        }

        init(from decoder: Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            enabled = (try? c.decodeIfPresent(Bool.self, forKey: .enabled)) ?? false
            text = (try? c.decodeIfPresent(String.self, forKey: .text)) ?? ""
            validFor = (try? c.decodeIfPresent(RewardValidity.self, forKey: .validFor)).flatMap { $0 }
        }
    }

    /// Gültigkeit des Codes ab Rundenende, wie `validFor` in
    /// `web/src/lib/gameRules.ts`: Minuten oder `"day"` (bis 23:59 deutscher Zeit).
    /// Ein unbekannter Wert gilt als „ohne Ablauf“ – angekündigt wird dann nichts.
    enum RewardValidity: Codable, Hashable {
        case minutes(Int)
        case endOfDay

        init(from decoder: Decoder) throws {
            let c = try decoder.singleValueContainer()
            if let minutes = try? c.decode(Int.self), minutes > 0 {
                self = .minutes(minutes)
            } else if (try? c.decode(String.self)) == "day" {
                self = .endOfDay
            } else {
                throw DecodingError.dataCorruptedError(in: c, debugDescription: "unbekannte Gültigkeit")
            }
        }

        func encode(to encoder: Encoder) throws {
            var c = encoder.singleValueContainer()
            switch self {
            case .minutes(let minutes): try c.encode(minutes)
            case .endOfDay: try c.encode("day")
            }
        }
    }

    /// Gesperrte Bahnen (1-basiert) – die Zählkarte überspringt sie.
    var closedLanes: [Int] = []
    /// Höchstens so viele Spieler pro Gruppe. `nil` = wie bisher (8).
    var maxPlayers: Int? = nil
    /// Gruppen dürfen an einer beliebigen Bahn beginnen und laufen im Kreis.
    var startAnyLane = false
    var tieBreak: TieBreak = .shared
    /// Hausregeln als kurzer Text – vor dem Start und während der Runde.
    var houseRules = ""
    /// Spielzeit in Minuten (Zeitfenster, etwa im Schwarzlicht). `nil` = keine.
    var playMinutes: Int? = nil
    var reward = Reward()

    static let none = MinigolfGameRules()

    #if DEBUG
    /// Regeln zum Ausprobieren im Simulator, ohne das Portal anzufassen:
    /// `GOLFTRACK_RULES='{"closedLanes":[3],"tieBreak":"aces","reward":{"enabled":true,"text":"Ein Lutscher"}}'`
    static var debugOverride: MinigolfGameRules? {
        guard let json = ProcessInfo.processInfo.environment["GOLFTRACK_RULES"],
              let data = json.data(using: .utf8) else { return nil }
        return try? JSONDecoder().decode(MinigolfGameRules.self, from: data)
    }
    #endif

    init(closedLanes: [Int] = [], maxPlayers: Int? = nil, startAnyLane: Bool = false,
         tieBreak: TieBreak = .shared, houseRules: String = "", playMinutes: Int? = nil,
         reward: Reward = Reward()) {
        self.closedLanes = closedLanes
        self.maxPlayers = maxPlayers
        self.startAnyLane = startAnyLane
        self.tieBreak = tieBreak
        self.houseRules = houseRules
        self.playMinutes = playMinutes
        self.reward = reward
    }

    init(from decoder: Decoder) throws {
        let c = try decoder.container(keyedBy: CodingKeys.self)
        closedLanes = (try? c.decodeIfPresent([Int].self, forKey: .closedLanes)) ?? []
        maxPlayers = (try? c.decodeIfPresent(Int.self, forKey: .maxPlayers)).flatMap { $0 }
        startAnyLane = (try? c.decodeIfPresent(Bool.self, forKey: .startAnyLane)) ?? false
        tieBreak = (try? c.decodeIfPresent(TieBreak.self, forKey: .tieBreak)) ?? .shared
        houseRules = ((try? c.decodeIfPresent(String.self, forKey: .houseRules)) ?? "")
            .trimmingCharacters(in: .whitespacesAndNewlines)
        playMinutes = (try? c.decodeIfPresent(Int.self, forKey: .playMinutes)).flatMap { $0 }
        reward = (try? c.decodeIfPresent(Reward.self, forKey: .reward)) ?? Reward()
    }

    /// Höchstens so viele Namen in der Aufstellung – Regel der Anlage, sonst 8.
    var playerLimit: Int { min(max(maxPlayers ?? 8, 1), 8) }

    /// Das angekündigte Dankeschön – nur, wenn eingeschaltet und mit Text.
    var rewardText: String? {
        let text = reward.text.trimmingCharacters(in: .whitespacesAndNewlines)
        return reward.enabled && !text.isEmpty ? text : nil
    }

    /// Offene Bahnen (0-basiert) in Bahnreihenfolge – für die Wahl der Startbahn.
    func openLanes(holes: Int) -> [Int] {
        let closed = Set(closedLanes)
        let open = (0..<max(holes, 0)).filter { !closed.contains($0 + 1) }
        return open.isEmpty ? Array(0..<max(holes, 0)) : open
    }

    /// Reihenfolge der Bahnen (0-basiert) für eine Runde: ab der Startbahn im
    /// Kreis, gesperrte übersprungen. Ist alles gesperrt, bleibt die volle
    /// Runde. Wie `laneOrder()` in `web/src/lib/gameRules.ts`.
    func laneOrder(holes: Int, startLane: Int = 0) -> [Int] {
        let all = route(holes: holes, startLane: startLane)
        let closed = Set(closedLanes.map { $0 - 1 })
        let open = all.filter { !closed.contains($0) }
        return open.isEmpty ? all : open
    }

    /// Alle Bahnen der Runde ab der Startbahn im Kreis – gesperrte
    /// eingeschlossen. Die Zählkarte zeigt sie in der Bahnleiste als ⊘ und
    /// auf der Bahn nur „nicht verfügbar“, statt sie verschwinden zu lassen
    /// (wie `route` in der Browser-Zählkarte).
    func route(holes: Int, startLane: Int = 0) -> [Int] {
        guard holes > 0 else { return [] }
        let start = startAnyLane ? min(max(startLane, 0), holes - 1) : 0
        return (0..<holes).map { (start + $0) % holes }
    }

    /// Gesperrte Bahnen (1-basiert), die es an der Anlage wirklich gibt,
    /// aufsteigend – für den Hinweis vor dem Start. Leer, wenn alles gesperrt
    /// ist (dann gilt die volle Runde).
    func closedLaneNumbers(holes: Int) -> [Int] {
        let valid = Set(closedLanes.filter { (1...max(holes, 1)).contains($0) })
        return valid.count >= holes ? [] : valid.sorted()
    }

    /// Platz je Spieler (0 = vorn). Weniger Schläge zuerst. Bei Gleichstand
    /// teilen sich beide den Platz – außer die Anlage wertet Asse: dann liegt
    /// vorn, wer mehr Bahnen mit einem Schlag hat. Wie `ranking()` in der
    /// Browser-Zählkarte.
    static func places(scores: [[Int]], tieBreak: TieBreak) -> [Int] {
        let totals = scores.map { $0.reduce(0, +) }
        let aces = scores.map { row in row.filter { $0 == 1 }.count }
        return totals.indices.map { player in
            totals.indices.filter { other in
                totals[other] < totals[player]
                    || (tieBreak == .aces && totals[other] == totals[player] && aces[other] > aces[player])
            }.count
        }
    }
}

/// Hausregel „höchstens so viele Schläge je Bahn“: Wer dann nicht eingelocht
/// hat, tippt noch einmal und bekommt einen Punkt mehr (6 → 7).
enum MinigolfStrokeCap {
    /// Ohne Hausregel bleibt es bei der bisherigen Obergrenze.
    static let defaultMax = 20

    /// Höchster Wert des Zählers – mit Hausregel Höchstschläge + 1.
    static func counterMax(maxStrokes: Int?) -> Int {
        guard let maxStrokes, maxStrokes > 0 else { return defaultMax }
        return min(maxStrokes + 1, defaultMax)
    }
}

/// Zustand der Einwilligung einer laufenden Runde. Gefragt wird vor der
/// ersten Bahn, für jede Runde neu – nie vorausgewählt (EuGH Planet49,
/// § 25 TDDDG). Wie `consent` in der Browser-Zählkarte.
enum MinigolfReportState: String, Codable, Hashable {
    /// Noch nichts gesendet.
    case idle
    case sending
    /// Angenommen oder endgültig abgelehnt – kein zweites Mal.
    case done
    /// Vorübergehend fehlgeschlagen (kein Netz, Server überlastet).
    case failed
}

/// Dankeschön des Betreibers nach dem Teilen: was es gibt und der Code dieser
/// Runde für die Kasse. Der Code kommt nur aus der Antwort des Servers, nie aus
/// dem Feed – mit Ablaufzeit, wenn die Anlage eine Frist eingestellt hat.
struct MinigolfPrize: Codable, Hashable {
    let text: String
    let code: String
    /// Bis wann der Code an der Kasse gilt; `nil` = ohne Ablauf. Optional,
    /// damit gesicherte Runden von vor der Frist weiter laden.
    var expiresAt: Date? = nil

    func isExpired(at now: Date) -> Bool {
        guard let expiresAt else { return false }
        return now >= expiresAt
    }
}
