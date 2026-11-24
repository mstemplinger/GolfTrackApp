import Foundation
import SwiftData
import Testing
@testable import GolfTrackApp

/// „Auf dem Platz“: was an den Club geht – und was nicht.
@MainActor
struct CoursePresenceTests {

    private func json(_ value: some Encodable) throws -> [String: Any] {
        let data = try JSONEncoder().encode(value)
        return try #require(try JSONSerialization.jsonObject(with: data, options: [.fragmentsAllowed]) as? [String: Any])
    }

    private func container() throws -> ModelContainer {
        try ModelContainer(
            for: Course.self, Round.self, HoleScore.self, Shot.self,
                 PlayerHoleScore.self, QuizResult.self, GolfClub.self, GolfBag.self, RoundTrack.self,
            configurations: ModelConfiguration(isStoredInMemoryOnly: true)
        )
    }

    @Test func registerBodyHasExactlyTheContractFields() throws {
        let body = try #require(PresenceRegisterBody(name: "  Tobi \n", holes: 18, hole: 4, companions: 2,
                                                     pushToken: "ABCDEF0123", pushEnv: "sandbox", lang: "de"))
        let object = try json(body)
        #expect(Set(object.keys) == ["name", "holes", "hole", "companions", "pushToken", "pushEnv", "lang"])
        #expect(object["name"] as? String == "Tobi")
        #expect(object["holes"] as? Int == 18)
        #expect(object["hole"] as? Int == 4)
        #expect(object["companions"] as? Int == 2)
        #expect(object["pushToken"] as? String == "abcdef0123")   // hex, kleingeschrieben
        #expect(object["pushEnv"] as? String == "sandbox")
        #expect(object["lang"] as? String == "de")
    }

    @Test func missingTokenIsSentAsNull() throws {
        let body = try #require(PresenceRegisterBody(name: "Tobi", holes: 9, hole: 1, companions: 0,
                                                     pushToken: nil, pushEnv: "production", lang: "en"))
        let object = try json(body)
        #expect(object["pushToken"] is NSNull)
        // Ohne Token keine Umgebung – der Server hätte nichts, wohin er schicken könnte.
        #expect(object["pushEnv"] is NSNull)
    }

    @Test func nameIsTrimmedAndCappedAtFortyCharacters() throws {
        let long = "   " + String(repeating: "a", count: 39) + " Bcdef   "
        let body = try #require(PresenceRegisterBody(name: long, holes: 18, hole: 1, companions: 0,
                                                     pushToken: nil, pushEnv: nil, lang: "de"))
        #expect(body.name == String(repeating: "a", count: 39))   // Leerzeichen am Schnitt entfernt
        #expect(body.name.utf16.count <= PresenceRegisterBody.maxNameLength)

        // Emojis zählen wie auf dem Server (UTF-16) und werden nicht zerschnitten.
        let emoji = try #require(PresenceRegisterBody.cleanName(String(repeating: "⛳️", count: 30)))
        #expect(emoji.utf16.count <= PresenceRegisterBody.maxNameLength)
        #expect(emoji.allSatisfy { $0 == "⛳️" })
    }

    @Test func emptyNameIsRejected() {
        #expect(PresenceRegisterBody.cleanName("   \n\t ") == nil)
        #expect(PresenceRegisterBody(name: " ", holes: 18, hole: 1, companions: 0,
                                     pushToken: nil, pushEnv: nil, lang: "de") == nil)
    }

    @Test func numbersAreClamped() throws {
        let body = try #require(PresenceRegisterBody(name: "Tobi", holes: 9, hole: 12, companions: 11,
                                                     pushToken: "", pushEnv: "sandbox", lang: "de"))
        #expect(body.hole == 9)
        #expect(body.companions == 7)
        #expect(body.pushToken == nil)
    }

    @Test func roundSendsOnlyTheNumberOfCompanions() throws {
        // Den Container festhalten – sonst ist der Kontext sofort verwaist.
        let modelContainer = try container()
        let context = modelContainer.mainContext
        let course = Course(name: "GC Testplatz", numberOfHoles: 18)
        context.insert(course)
        let round = Round(course: course)
        context.insert(round)
        round.otherPlayerNames = ["Anna Beispiel", "Bernd Muster", "Lobby-Lea"]
        // Lea spielt über die Lobby auf ihrem eigenen iPhone – nicht „auf diesem Handy“.
        round.lobbyMemberIDs = ["", "", "member-lea"]
        for number in 1...18 {
            let score = HoleScore(holeNumber: number, strokes: 0, putts: 0)
            context.insert(score)
            round.holeScores.append(score)
        }

        let body = try #require(CoursePresenceService.registerBody(for: round, name: "Tobi", hole: 3,
                                                                   pushToken: nil, lang: "de"))
        #expect(body.companions == 2)
        #expect(body.holes == 18)
        #expect(body.hole == 3)

        let text = try #require(String(data: try JSONEncoder().encode(body), encoding: .utf8))
        for name in ["Anna", "Bernd", "Lea", "Beispiel", "Muster"] {
            #expect(!text.contains(name))
        }
        withExtendedLifetime(modelContainer) {}
    }

    @Test func emptyUpdateIsAHeartbeat() throws {
        let data = try JSONEncoder().encode(PresenceUpdateBody())
        #expect(String(data: data, encoding: .utf8) == "{}")
        let hole = try json(PresenceUpdateBody(hole: 5))
        #expect(Set(hole.keys) == ["hole"])
    }

    @Test func messageDateParsesWithAndWithoutFractions() throws {
        let raw = #"[{"id":"m1","text":"Gewitter – bitte Platz verlassen","sentAt":"2026-11-24T14:05:09.123Z"},{"id":"m2","text":"Hallo","sentAt":"2026-11-24T14:05:09Z"}]"#
        let messages = try JSONDecoder().decode([PresenceMessage].self, from: Data(raw.utf8))
        #expect(messages.count == 2)
        #expect(messages[0].sentDate != nil)
        #expect(messages[1].sentDate != nil)
        #expect(messages[0].courseName == nil)
    }
}
