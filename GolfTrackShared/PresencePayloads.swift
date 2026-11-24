import Foundation

/// Datenvertrag von „Auf dem Platz“ (`web/src/lib/presence.ts`) – gemeinsam für
/// die Golfrunde der App (`CoursePresenceService`) und die Minigolf-Zählkarte in
/// App und App Clip (`MinigolfPresenceClient`).

// MARK: - Nutzlasten

/// Anmeldung beim Platz (POST `…/presence`). Bewusst **ohne** Mitspielernamen –
/// der Club sieht nur, wie viele auf diesem Handy mitspielen.
struct PresenceRegisterBody: Encodable, Equatable {
    let name: String
    let holes: Int
    let hole: Int
    let companions: Int
    let pushToken: String?
    let pushEnv: String?
    let lang: String

    /// Längster Name, den der Server annimmt.
    static let maxNameLength = 40
    static let maxCompanions = 7

    /// `nil`, wenn nach dem Aufräumen kein Name übrig bleibt.
    init?(name: String, holes: Int, hole: Int, companions: Int,
          pushToken: String?, pushEnv: String?, lang: String) {
        guard let clean = Self.cleanName(name) else { return nil }
        self.name = clean
        self.holes = max(holes, 1)
        self.hole = min(max(hole, 1), self.holes)
        self.companions = min(max(companions, 0), Self.maxCompanions)
        let token = pushToken?.lowercased()
        self.pushToken = (token?.isEmpty ?? true) ? nil : token
        // Ohne Token gibt es keine Umgebung, an die der Server schicken könnte.
        self.pushEnv = self.pushToken == nil ? nil : pushEnv
        self.lang = lang
    }

    private enum CodingKeys: String, CodingKey {
        case name, holes, hole, companions, pushToken, pushEnv, lang
    }

    /// `pushToken`/`pushEnv` gehen ausdrücklich als `null` raus statt zu
    /// fehlen – so steht es im Datenvertrag mit dem Server.
    func encode(to encoder: Encoder) throws {
        var c = encoder.container(keyedBy: CodingKeys.self)
        try c.encode(name, forKey: .name)
        try c.encode(holes, forKey: .holes)
        try c.encode(hole, forKey: .hole)
        try c.encode(companions, forKey: .companions)
        try c.encode(pushToken, forKey: .pushToken)
        try c.encode(pushEnv, forKey: .pushEnv)
        try c.encode(lang, forKey: .lang)
    }

    /// Getrimmt, Zeilenumbrüche und Steuerzeichen zu Leerzeichen, höchstens
    /// 40 Zeichen. Gezählt wird in UTF-16 wie auf dem Server (JavaScript), ohne
    /// ein Emoji mittendrin zu zerschneiden.
    static func cleanName(_ raw: String) -> String? {
        let flattened = String(raw.map { $0.isNewline || $0.unicodeScalars.allSatisfy { CharacterSet.controlCharacters.contains($0) } ? " " : $0 })
        var result = ""
        for character in flattened.trimmingCharacters(in: .whitespacesAndNewlines) {
            guard result.utf16.count + String(character).utf16.count <= maxNameLength else { break }
            result.append(character)
        }
        result = result.trimmingCharacters(in: .whitespacesAndNewlines)
        return result.isEmpty ? nil : result
    }
}

/// Teilaktualisierung (PATCH `…/presence/<id>`). Fehlende Felder bleiben
/// unverändert, ein leerer Body `{}` ist ein reines Lebenszeichen.
struct PresenceUpdateBody: Encodable, Equatable {
    var hole: Int?
    var pushToken: String?
    var pushEnv: String?
    var companions: Int?
    var name: String?
}

/// Nachricht des Clubs an alle, die gerade spielen.
struct PresenceMessage: Codable, Identifiable, Equatable {
    let id: String
    let text: String
    /// ISO-8601 vom Server – als Text, weil `JSONDecoder.iso8601` keine
    /// Sekundenbruchteile versteht (`toISOString()` liefert welche).
    let sentAt: String?
    /// Vom Gerät ergänzt, damit der Hinweis weiß, von wem er kommt.
    var courseName: String?

    var sentDate: Date? {
        guard let sentAt else { return nil }
        let fractional = ISO8601DateFormatter()
        fractional.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        return fractional.date(from: sentAt) ?? ISO8601DateFormatter().date(from: sentAt)
    }
}
