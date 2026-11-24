import Foundation

/// Anonyme Rundenstatistik für Platzbetreiber.
///
/// Nach einer Runde auf einem Platz aus dem Verzeichnis schickt das Gerät –
/// nur mit Einwilligung – eine grobe Zusammenfassung an golftrack.app:
/// Spieltag, Tagesabschnitt (vormittags/mittags/nachmittags/abends), Dauer in
/// 15-Minuten-Stufen, Gruppengröße und Schläge (Golf: auch Putts) je Loch.
///
/// **Nicht** gesendet werden: Namen, Uhrzeit, Laufspur, Koordinaten, Schläger,
/// Handicap, Geräte- oder Rundenkennung. Der Server speichert auch keinen
/// Eingangszeitpunkt und keine Netzadresse (`web/src/lib/roundStats.ts`).
/// Betreiber sehen später nur Summen ab zehn Runden.
///
/// Liegt in GolfTrackShared, weil App und App Clip ihn gleichermaßen nutzen.
/// Ohne Netz bleibt der Beitrag liegen und geht beim nächsten Start raus.
@MainActor
final class RoundStatsService {

    static let shared = RoundStatsService()

    // MARK: Einwilligung

    static let consentKey = "roundStats.consent"
    static let askedKey = "roundStats.asked"

    /// Vom Spieler erlaubt – Standard: aus.
    static var hasConsent: Bool {
        get { UserDefaults.standard.bool(forKey: consentKey) }
        set {
            UserDefaults.standard.set(newValue, forKey: consentKey)
            UserDefaults.standard.set(true, forKey: askedKey)
        }
    }

    /// Ob die Frage schon einmal gestellt wurde (egal mit welcher Antwort).
    static var wasAsked: Bool { UserDefaults.standard.bool(forKey: askedKey) }

    // MARK: Konfiguration

    /// Datenschutzerklärung der Website – deutsch oder englisch.
    static var privacyURL: URL {
        Locale.current.language.languageCode?.identifier == "de"
            ? URL(string: "https://golftrack.app/datenschutz")!
            : URL(string: "https://golftrack.app/en/privacy")!
    }

    static var coursesBase: URL {
        var base = URL(string: "https://golftrack.app/api/v1/courses")!
        #if DEBUG
        // Zum Ausprobieren gegen einen lokalen Server, ohne echte Runden zu melden:
        // `GOLFTRACK_ROUNDSTATS_BASE=http://localhost:3000/api/v1/courses`
        if let raw = ProcessInfo.processInfo.environment["GOLFTRACK_ROUNDSTATS_BASE"],
           let custom = URL(string: raw) { base = custom }
        #endif
        return base
    }

    static func endpoint(slug: String) -> URL {
        coursesBase
            .appendingPathComponent(slug)
            .appendingPathComponent("round-stats")
    }

    /// Live-Runden (Dankeschön-Code): `POST …/live-rounds` meldet eine Runde
    /// an, `PATCH …/live-rounds/<id>` die laufende Bahn.
    static func liveEndpoint(slug: String, id: String? = nil) -> URL {
        let base = coursesBase
            .appendingPathComponent(slug)
            .appendingPathComponent("live-rounds")
        guard let id else { return base }
        return base.appendingPathComponent(id)
    }

    /// Liegengebliebene Beiträge werden nach dieser Zeit verworfen
    /// (der Server nimmt ohnehin nichts älter als 30 Tage an).
    static let pendingLifetime: TimeInterval = 14 * 24 * 60 * 60
    private static let pendingKey = "roundStats.pending"

    private var isFlushing = false

    private init() {}

    // MARK: Nutzlast

    enum Kind: String, Codable { case golf, minigolf }
    enum Source: String, Codable { case app, clip, web }

    struct Payload: Codable, Equatable {
        var version = 1
        let kind: Kind
        let day: String
        let slot: String
        let weekday: Int
        let holesPlayed: Int
        let durationMinutes: Int?
        let teeColor: String?
        let strokes: [[Int]]
        let putts: [[Int]]?
        let source: Source
    }

    struct PendingUpload: Codable {
        let slug: String
        let payload: Payload
        let createdAt: Date
        /// Für genau diese Runde eingewilligt (Minigolf fragt vor jeder
        /// Runde). Solche Beiträge hängen nicht an der allgemeinen
        /// Einwilligung `hasConsent`. Fehlt bei älteren Einträgen.
        var consentedForRound: Bool? = nil
        /// Kennung der angemeldeten Live-Runde – verbindet die Meldung mit dem
        /// Code dieser Runde. Wird nicht mit der Statistik gespeichert.
        var round: String? = nil
    }

    /// Was tatsächlich gesendet wird: die Zusammenfassung, bei angemeldeter
    /// Runde dazu `round` (wie die Browser-Zählkarte).
    private struct Body: Encodable {
        let payload: Payload
        let round: String?

        private enum Key: String, CodingKey { case round }

        func encode(to encoder: Encoder) throws {
            try payload.encode(to: encoder)
            var c = encoder.container(keyedBy: Key.self)
            try c.encodeIfPresent(round, forKey: .round)
        }
    }

    /// Baut die Zusammenfassung. `strokes`/`putts`: je Spieler ein Feld mit
    /// den Schlägen je Loch, 0 = nicht gespielt. `startedAt` nur, wenn der
    /// Beginn wirklich bekannt ist – sonst bleibt die Dauer leer.
    static func payload(kind: Kind,
                        startedAt: Date?,
                        endedAt: Date,
                        strokes: [[Int]],
                        putts: [[Int]]? = nil,
                        teeColor: String? = nil,
                        source: Source,
                        calendar: Calendar = .current) -> Payload? {
        let rows = strokes.map { $0.map { min(max($0, 0), 20) } }
        guard let first = rows.first, !first.isEmpty, rows.count <= 8,
              rows.allSatisfy({ $0.count == first.count }) else { return nil }
        let holesPlayed = (0..<first.count).filter { hole in rows.contains { $0[hole] > 0 } }.count
        guard holesPlayed > 0 else { return nil }

        let reference = startedAt ?? endedAt
        return Payload(kind: kind,
                       day: dayString(reference, calendar: calendar),
                       slot: slot(for: reference, calendar: calendar),
                       weekday: isoWeekday(reference, calendar: calendar),
                       holesPlayed: holesPlayed,
                       durationMinutes: duration(kind: kind, from: startedAt, to: endedAt, holes: holesPlayed),
                       teeColor: kind == .golf ? teeColor : nil,
                       strokes: rows,
                       putts: kind == .golf ? putts?.map { $0.map { min(max($0, 0), 20) } } : nil,
                       source: source)
    }

    static func dayString(_ date: Date, calendar: Calendar) -> String {
        let c = calendar.dateComponents([.year, .month, .day], from: date)
        return String(format: "%04d-%02d-%02d", c.year ?? 0, c.month ?? 0, c.day ?? 0)
    }

    /// Vormittag < 11 Uhr, Mittag < 14, Nachmittag < 18, sonst Abend.
    static func slot(for date: Date, calendar: Calendar) -> String {
        switch calendar.component(.hour, from: date) {
        case ..<11: return "morning"
        case ..<14: return "midday"
        case ..<18: return "afternoon"
        default: return "evening"
        }
    }

    /// 1 = Montag … 7 = Sonntag (Foundation zählt ab Sonntag = 1).
    static func isoWeekday(_ date: Date, calendar: Calendar) -> Int {
        let w = calendar.component(.weekday, from: date)
        return (w + 5) % 7 + 1
    }

    /// Dauer auf 15 Minuten gerundet – nur, wenn sie zur Lochzahl passt.
    /// Golf: 3–30 min je Loch; Minigolf: 0,5–10 min je Bahn.
    static func duration(kind: Kind, from start: Date?, to end: Date, holes: Int) -> Int? {
        guard let start, holes > 0 else { return nil }
        let minutes = end.timeIntervalSince(start) / 60
        let perHole = minutes / Double(holes)
        let range: ClosedRange<Double> = kind == .golf ? 3...30 : 0.5...10
        guard range.contains(perHole) else { return nil }
        let rounded = Int((minutes / 15).rounded()) * 15
        return min(max(rounded, 15), 600)
    }

    // MARK: Senden

    /// Nach dem Abschluss einer Runde: Beitrag vormerken und senden, wenn
    /// erlaubt. Tut sonst nichts.
    func contribute(slug: String, payload: Payload) {
        guard Self.hasConsent, !slug.isEmpty else { return }
        var pending = loadPending()
        pending.append(PendingUpload(slug: slug, payload: payload, createdAt: .now))
        savePending(pending)
        Task { await flushPending() }
    }

    /// Schickt liegengebliebene Beiträge. Wird nach dem Abschluss einer Runde
    /// und beim Start aufgerufen.
    func flushPending() async {
        guard !isFlushing else { return }
        isFlushing = true
        defer { isFlushing = false }

        // Allgemeine Einwilligung zurückgezogen → nichts mehr senden, auch
        // nichts Altes. Ausgenommen sind Runden, für die einzeln eingewilligt
        // wurde – die Antwort galt genau dieser Runde.
        var remaining: [PendingUpload] = []
        for upload in loadPending() where upload.createdAt.timeIntervalSinceNow > -Self.pendingLifetime {
            guard upload.consentedForRound == true || Self.hasConsent else { continue }
            if case .retryLater = await send(upload) { remaining.append(upload) }
        }
        savePending(remaining)
    }

    // MARK: Senden mit Einwilligung je Runde (Minigolf)

    /// Dankeschön aus der Antwort des Servers: Text, Code dieser Runde für die
    /// Kasse und – wenn die Anlage eine Frist eingestellt hat – bis wann er gilt.
    struct Reward: Decodable, Equatable {
        let text: String
        let code: String
        let expiresAt: Date?

        init(text: String, code: String, expiresAt: Date? = nil) {
            self.text = text
            self.code = code
            self.expiresAt = expiresAt
        }

        private enum CodingKeys: String, CodingKey { case text, code, expiresAt }

        init(from decoder: Decoder) throws {
            let c = try decoder.container(keyedBy: CodingKeys.self)
            text = (try? c.decodeIfPresent(String.self, forKey: .text)) ?? ""
            code = try c.decode(String.self, forKey: .code)
            expiresAt = (try? c.decodeIfPresent(String.self, forKey: .expiresAt))
                .flatMap { $0 }
                .flatMap(Self.parseDate)
        }

        /// `toISOString()` liefert Millisekunden („…T15:30:00.000Z“) – beides annehmen.
        static func parseDate(_ text: String) -> Date? {
            let precise = ISO8601DateFormatter()
            precise.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
            return precise.date(from: text) ?? ISO8601DateFormatter().date(from: text)
        }
    }

    enum Outcome: Equatable {
        /// Angenommen – mit Dankeschön, wenn die Anlage eines anbietet.
        case accepted(Reward?)
        /// Endgültig abgelehnt (4xx außer 429) – ein zweiter Versuch hilft nicht.
        case rejected
        /// Kein Netz oder Server überlastet – später noch einmal.
        case retryLater
    }

    /// Schickt eine Runde sofort, für die der Spieler gerade eingewilligt hat
    /// (Frage vor der ersten Bahn oder Knopf im Ergebnis). Prüft die
    /// allgemeine Einwilligung bewusst **nicht** – die Antwort galt genau
    /// dieser Runde. Klappt es nicht (kein Netz), bleibt die Runde vorgemerkt
    /// und geht beim nächsten Start raus – dann ohne Dankeschön, der Code gilt
    /// ohnehin nur am Spieltag.
    func submit(slug: String, payload: Payload, round: String? = nil) async -> Outcome {
        guard !slug.isEmpty else { return .rejected }
        let upload = PendingUpload(slug: slug, payload: payload, createdAt: .now,
                                   consentedForRound: true, round: round)
        let outcome = await send(upload)
        // Ein erneuter Versuch per Knopf ersetzt die vorgemerkte Runde, statt sie zu doppeln.
        var pending = loadPending().filter { !($0.slug == slug && $0.payload == payload) }
        if case .retryLater = outcome { pending.append(upload) }
        savePending(pending)
        return outcome
    }

    private func send(_ upload: PendingUpload) async -> Outcome {
        var request = URLRequest(url: Self.endpoint(slug: upload.slug))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.timeoutInterval = 20
        guard let body = try? JSONEncoder().encode(Body(payload: upload.payload, round: upload.round)) else {
            return .rejected
        }
        request.httpBody = body
        do {
            let (data, response) = try await URLSession.shared.data(for: request)
            let status = (response as? HTTPURLResponse)?.statusCode ?? 0
            if status == 429 || status >= 500 || status == 0 { return .retryLater }
            guard (200..<300).contains(status) else { return .rejected }
            struct Answer: Decodable { let reward: Reward? }
            let reward = (try? JSONDecoder().decode(Answer.self, from: data))?.reward
            return .accepted(reward.flatMap { $0.code.isEmpty ? nil : $0 })
        } catch {
            return .retryLater
        }
    }

    // MARK: Live-Runde (Dankeschön)

    /// Meldet eine Runde mit Dankeschön an – nach „Ja“ vor der ersten Bahn.
    /// Der Betreiber sieht sie dann unter „Gerade auf der Anlage“ (Code, seit
    /// wann, Spielerzahl, Bahn x von y – nie Namen). Liefert die geheime
    /// Kennung oder `nil` (kein Dankeschön, offline, Fehler); ohne Kennung
    /// zählt die Karte ganz normal weiter und bekommt ihren Code am Ende.
    func startLiveRound(slug: String, players: Int, lanes: Int) async -> String? {
        guard !slug.isEmpty, players > 0, lanes > 0 else { return nil }
        var request = URLRequest(url: Self.liveEndpoint(slug: slug))
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.timeoutInterval = 15
        request.httpBody = try? JSONEncoder().encode(["players": min(players, 8), "lanes": min(lanes, 36)])
        do {
            let (data, response) = try await URLSession.shared.data(for: request)
            guard let status = (response as? HTTPURLResponse)?.statusCode, (200..<300).contains(status) else {
                return nil
            }
            struct Answer: Decodable { let id: String? }
            return (try? JSONDecoder().decode(Answer.self, from: data))?.id
        } catch {
            return nil
        }
    }

    /// Aktuelle Bahn melden (1 = erste Bahn der Runde) – zugleich das
    /// Lebenszeichen. Feuern und vergessen: Scheitert es, fehlt nur die
    /// Live-Anzeige, die Runde zählt weiter.
    func reportLiveLane(slug: String, id: String, lane: Int) {
        guard !slug.isEmpty, !id.isEmpty, lane > 0 else { return }
        var request = URLRequest(url: Self.liveEndpoint(slug: slug, id: id))
        request.httpMethod = "PATCH"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.timeoutInterval = 15
        request.httpBody = try? JSONEncoder().encode(["lane": min(lane, 36)])
        Task.detached { _ = try? await URLSession.shared.data(for: request) }
    }

    private func loadPending() -> [PendingUpload] {
        guard let data = UserDefaults.standard.data(forKey: Self.pendingKey) else { return [] }
        return (try? JSONDecoder().decode([PendingUpload].self, from: data)) ?? []
    }

    private func savePending(_ uploads: [PendingUpload]) {
        if uploads.isEmpty {
            UserDefaults.standard.removeObject(forKey: Self.pendingKey)
        } else if let data = try? JSONEncoder().encode(Array(uploads.suffix(20))) {
            UserDefaults.standard.set(data, forKey: Self.pendingKey)
        }
    }
}
