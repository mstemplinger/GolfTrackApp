import Foundation

/// „Auf dem Platz“ beim Minigolf – in App und App Clip.
///
/// Die Anlage sieht im Betreiber-Portal (Reiter „Auf dem Platz“), wer gerade
/// spielt: den Namen, den der Spieler selbst angibt, und die aktuelle Bahn.
/// Mitspieler gehen nur als Anzahl raus. Nur mit Zustimmung vor der ersten
/// Bahn, jederzeit über das Zahnrad der Zählkarte abschaltbar.
///
/// Anders als die Golfrunde (`CoursePresenceService`) ohne Push: Nachrichten
/// der Anlage kommen mit dem Lebenszeichen (einmal je Minute, solange die
/// Zählkarte offen ist) und erscheinen dort – wie in der Browser-Zählkarte.
/// Netzwerkfehler sind Beiwerk, die Runde zählt immer normal weiter.
enum MinigolfPresenceClient {

    /// Macht die Anlage mit? Nur dann fragt die Zählkarte überhaupt.
    struct Offer: Equatable {
        let enabled: Bool
        let courseName: String
    }

    enum Outcome: Equatable {
        /// Angenommen; dazu ungelesene Nachrichten der Anlage.
        case ok([PresenceMessage])
        /// 404 – Anmeldung weg (Anlage hat abgeschaltet, Runde zu alt).
        case gone
        /// Kein Netz o. Ä. – beim nächsten Lebenszeichen wieder.
        case failed
    }

    /// Lebenszeichen, solange die Zählkarte offen ist.
    static let heartbeatInterval: Duration = .seconds(60)

    /// In DEBUG lässt sich der Host über `GOLFTRACK_API_BASE` ersetzen, wie bei
    /// der Golfrunde (z. B. `http://localhost:3205` für den lokalen Server).
    static var apiBase: URL {
        #if DEBUG
        if let raw = ProcessInfo.processInfo.environment["GOLFTRACK_API_BASE"],
           let url = URL(string: raw), url.scheme != nil, url.host != nil {
            return url
        }
        #endif
        return URL(string: "https://golftrack.app")!
    }

    static func endpoint(slug: String, id: String? = nil) -> URL {
        var url = apiBase
            .appendingPathComponent("api")
            .appendingPathComponent("v1")
            .appendingPathComponent("courses")
            .appendingPathComponent(slug)
            .appendingPathComponent("presence")
        if let id { url.appendPathComponent(id) }
        return url
    }

    /// Zweibuchstabiger Sprachcode – für die Sprache der Nachrichten.
    static var languageCode: String {
        let preferred = Locale.preferredLanguages.first ?? "de"
        let code = Locale(identifier: preferred).language.languageCode?.identifier ?? "de"
        return code.count == 2 ? code.lowercased() : "en"
    }

    // MARK: Aufrufe

    static func offer(slug: String) async -> Offer? {
        struct Reply: Decodable { let enabled: Bool; let courseName: String? }
        guard case .success(let data) = await send("GET", endpoint(slug: slug)),
              let reply = try? JSONDecoder().decode(Reply.self, from: data) else { return nil }
        return Offer(enabled: reply.enabled, courseName: reply.courseName ?? "")
    }

    /// Anmelden. `lane` ist die echte Bahnnummer (1-basiert), `lanes` die
    /// Bahnenzahl der Anlage. Liefert die geheime Kennung oder `nil`.
    static func register(slug: String, name: String, lanes: Int, lane: Int, companions: Int) async -> String? {
        guard let body = PresenceRegisterBody(name: name, holes: lanes, hole: lane, companions: companions,
                                              pushToken: nil, pushEnv: nil, lang: languageCode),
              let data = try? JSONEncoder().encode(body) else { return nil }
        struct Reply: Decodable { let id: String? }
        guard case .success(let replyData) = await send("POST", endpoint(slug: slug), body: data),
              let id = (try? JSONDecoder().decode(Reply.self, from: replyData))?.id, !id.isEmpty else { return nil }
        return id
    }

    /// Bahn oder Name ändern; ohne beides ein reines Lebenszeichen.
    static func update(slug: String, id: String, lane: Int? = nil, name: String? = nil) async -> Outcome {
        let body = PresenceUpdateBody(hole: lane, name: name.flatMap(PresenceRegisterBody.cleanName))
        guard let data = try? JSONEncoder().encode(body) else { return .failed }
        switch await send("PATCH", endpoint(slug: slug, id: id), body: data) {
        case .success(let replyData):
            struct Reply: Decodable { let messages: [PresenceMessage]? }
            let messages = (try? JSONDecoder().decode(Reply.self, from: replyData))?.messages ?? []
            return .ok(messages.filter { !$0.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty })
        case .gone:
            return .gone
        case .failed:
            return .failed
        }
    }

    /// Abmelden – Rundenende, Schalter aus. Fehlschläge sind egal: Ohne
    /// Lebenszeichen verschwindet die Zeile im Portal von selbst.
    static func end(slug: String, id: String) async {
        _ = await send("DELETE", endpoint(slug: slug, id: id))
    }

    // MARK: Netz

    private enum Response {
        case success(Data)
        case gone
        case failed
    }

    private static let session: URLSession = {
        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest = 8
        config.timeoutIntervalForResource = 15
        config.waitsForConnectivity = false
        config.urlCache = nil
        return URLSession(configuration: config)
    }()

    private static func send(_ method: String, _ url: URL, body: Data? = nil) async -> Response {
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 8)
        request.httpMethod = method
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let body {
            request.httpBody = body
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        do {
            let (data, response) = try await session.data(for: request)
            switch (response as? HTTPURLResponse)?.statusCode ?? 0 {
            case 200..<300: return .success(data)
            case 404: return .gone
            default: return .failed
            }
        } catch {
            return .failed
        }
    }
}
