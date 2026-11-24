import Foundation
import Testing
@testable import GolfTrackApp

/// Spielregeln der Minigolfanlagen – dieselben Fälle wie in der
/// Browser-Zählkarte (`web/src/lib/gameRules.ts`, `ranking()` in `WebScorecard`).
@MainActor
struct MinigolfRulesTests {

    @Test func laneOrderSkipsClosedLanesAndWraps() {
        let rules = MinigolfGameRules(closedLanes: [3], startAnyLane: true)
        #expect(rules.laneOrder(holes: 6, startLane: 4) == [4, 5, 0, 1, 3])
        // Ohne freien Start zählt die gewählte Startbahn nicht.
        let fixed = MinigolfGameRules(closedLanes: [3])
        #expect(fixed.laneOrder(holes: 6, startLane: 4) == [0, 1, 3, 4, 5])
        // Alles gesperrt: dann eben die volle Runde.
        let allClosed = MinigolfGameRules(closedLanes: [1, 2, 3])
        #expect(allClosed.laneOrder(holes: 3) == [0, 1, 2])
        #expect(allClosed.openLanes(holes: 3) == [0, 1, 2])
    }

    @Test func tieBreakByAces() {
        // Beide 6 Schläge; Spieler 1 hat zwei Asse, Spieler 0 keins.
        let scores = [[2, 2, 2], [1, 1, 4], [3, 3, 3]]
        #expect(MinigolfGameRules.places(scores: scores, tieBreak: .shared) == [0, 0, 2])
        #expect(MinigolfGameRules.places(scores: scores, tieBreak: .aces) == [1, 0, 2])
    }

    @Test func counterEndsOneAboveMaxStrokes() {
        #expect(MinigolfStrokeCap.counterMax(maxStrokes: 6) == 7)
        #expect(MinigolfStrokeCap.counterMax(maxStrokes: nil) == 20)
        #expect(MinigolfStrokeCap.counterMax(maxStrokes: 0) == 20)
    }

    @Test func decodesFeedLeniently() throws {
        let json = """
        {"closedLanes":[2],"maxPlayers":4,"startAnyLane":true,"tieBreak":"neu",
         "houseRules":"  Keine Schuhe auf den Bahnen. ","playMinutes":60,
         "reward":{"enabled":true,"text":"Ein Lutscher"},"spaeter":"egal"}
        """
        let rules = try JSONDecoder().decode(MinigolfGameRules.self, from: Data(json.utf8))
        #expect(rules.closedLanes == [2])
        #expect(rules.playerLimit == 4)
        #expect(rules.startAnyLane)
        #expect(rules.tieBreak == .shared)          // unbekannter Wert → Vorgabe
        #expect(rules.houseRules == "Keine Schuhe auf den Bahnen.")
        #expect(rules.playMinutes == 60)
        #expect(rules.rewardText == "Ein Lutscher")

        let empty = try JSONDecoder().decode(MinigolfGameRules.self, from: Data("{}".utf8))
        #expect(empty == .none)
        #expect(empty.rewardText == nil)
        #expect(empty.playerLimit == 8)

        let off = MinigolfGameRules(reward: .init(enabled: false, text: "Ein Lutscher"))
        #expect(off.rewardText == nil)
    }

    @Test func savedGameWithoutRulesStillLoads() throws {
        // Gespeichert von einer Version vor den Spielregeln.
        let json = """
        {"playerNames":["A"],"numberOfHoles":3,"scores":[[1,0,0]],"currentHole":1}
        """
        let game = try JSONDecoder().decode(SavedMinigolfGame.self, from: Data(json.utf8))
        let config = MinigolfConfig.resuming(game)
        #expect(config.rules == .none)
        #expect(config.maxStrokes == nil)
        // Ohne Antwort gilt beim Fortsetzen „nicht gefragt“ – am Ende steht der Knopf.
        #expect(config.resumedRoundState?.consent == nil)
    }
}

/// Dankeschön-Code je Runde – wie die Browser-Zählkarte seit den Live-Runden
/// (`web/src/lib/liveRounds.ts`): Frist aus den Regeln, Ablauf aus der Antwort.
@MainActor
struct MinigolfRewardTests {

    @Test func decodesValidity() throws {
        func rules(_ validFor: String) throws -> MinigolfGameRules {
            let json = #"{"reward":{"enabled":true,"text":"Eis","validFor":\#(validFor)}}"#
            return try JSONDecoder().decode(MinigolfGameRules.self, from: Data(json.utf8))
        }
        #expect(try rules("30").reward.validFor == .minutes(30))
        #expect(try rules(#""day""#).reward.validFor == .endOfDay)
        #expect(try rules("null").reward.validFor == nil)
        // Unbekannt → ohne Ablauf, der Rest der Regel bleibt lesbar.
        #expect(try rules(#""week""#).reward.validFor == nil)
        #expect(try rules(#""week""#).rewardText == "Eis")
    }

    @Test func decodesRewardWithExpiry() throws {
        let json = #"{"accepted":true,"reward":{"text":"Eis","code":"K7QX","expiresAt":"2026-11-24T15:30:00.000Z"}}"#
        struct Answer: Decodable { let reward: RoundStatsService.Reward? }
        let reward = try #require(try JSONDecoder().decode(Answer.self, from: Data(json.utf8)).reward)
        #expect(reward.code == "K7QX")
        #expect(reward.expiresAt == Date(timeIntervalSince1970: 1_795_534_200))   // 24.11.2026, 15:30 UTC

        let open = #"{"reward":{"text":"Eis","code":"K7QX","expiresAt":null}}"#
        #expect(try JSONDecoder().decode(Answer.self, from: Data(open.utf8)).reward?.expiresAt == nil)
    }

    @Test func prizeExpires() {
        let end = Date(timeIntervalSince1970: 1_000)
        let prize = MinigolfPrize(text: "Eis", code: "K7QX", expiresAt: end)
        #expect(!prize.isExpired(at: end.addingTimeInterval(-1)))
        #expect(prize.isExpired(at: end))
        #expect(!MinigolfPrize(text: "Eis", code: "K7QX").isExpired(at: .distantFuture))
    }

    /// Gesicherte Runden von vor der Frist (ohne `expiresAt`, ohne `liveID`) laden weiter.
    @Test func oldSavedPrizeStillLoads() throws {
        let json = #"{"consent":true,"reported":true,"prize":{"text":"Eis","code":"AB12"}}"#
        let state = try JSONDecoder().decode(SavedMinigolfGame.RoundState.self, from: Data(json.utf8))
        #expect(state.prize?.code == "AB12")
        #expect(state.prize?.expiresAt == nil)
        #expect(state.liveID == nil)
    }
}
