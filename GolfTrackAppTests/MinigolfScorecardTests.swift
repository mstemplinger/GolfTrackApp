import Foundation
import Testing
@testable import GolfTrackApp

/// Zählkarte wie im Browser: Spielreihenfolge, Par, Hausregel und das Wort
/// unter der Schlagzahl in allen sieben Sprachen.
@MainActor
struct MinigolfScorecardTests {

    private func config(holes: Int = 6, rules: MinigolfGameRules? = nil, startLane: Int = 0,
                        pars: [Int] = [], maxStrokes: Int? = nil) -> MinigolfConfig {
        MinigolfConfig(playerNames: ["A", "B"], numberOfHoles: holes,
                       maxStrokes: maxStrokes, pars: pars, rules: rules ?? .none, startLane: startLane)
    }

    @Test func ohneRegelnAlleBahnenDerReiheNach() {
        #expect(config().playOrder == [0, 1, 2, 3, 4, 5])
        #expect(config().route == [0, 1, 2, 3, 4, 5])
        #expect(config().closedLanes.isEmpty)
    }

    /// Startbahn 3, Bahn 5 gesperrt – wie `laneOrder` im Browser. Die Route
    /// behält die gesperrte Bahn (Bahnleiste zeigt sie als ⊘), gezählt wird ohne.
    @Test func reihenfolgeAbStartbahnMitGesperrter() {
        let c = config(rules: MinigolfGameRules(closedLanes: [5], startAnyLane: true), startLane: 2)
        #expect(c.playOrder == [2, 3, 5, 0, 1])
        #expect(c.route == [2, 3, 4, 5, 0, 1])
        #expect(c.closedLanes == [4])
    }

    /// Unpassende Startbahn wird begrenzt; ist alles gesperrt, gilt die volle Runde.
    @Test func unpassendeWerteWerdenBereinigt() {
        let wild = config(rules: MinigolfGameRules(closedLanes: [9, 0], startAnyLane: true), startLane: 40)
        #expect(wild.route.first == 5)
        #expect(wild.closedLanes.isEmpty)
        let allClosed = config(rules: MinigolfGameRules(closedLanes: [1, 2, 3, 4, 5, 6]))
        #expect(allClosed.playOrder == [0, 1, 2, 3, 4, 5])
        #expect(allClosed.closedLanes.isEmpty)
        #expect(MinigolfGameRules(closedLanes: [1, 2, 3, 4, 5, 6]).closedLaneNumbers(holes: 6).isEmpty)
        #expect(MinigolfGameRules(closedLanes: [5, 2, 2, 9]).closedLaneNumbers(holes: 6) == [2, 5])
    }

    @Test func parNurWennFuerAlleBahnenGepflegt() {
        #expect(config(pars: [2, 3, 3, 2, 3, 4]).par(at: 5) == 4)
        #expect(config(pars: [2, 3]).par(at: 0) == nil)
        #expect(config().par(at: 0) == nil)
    }

    /// Mit Hausregel endet der Zähler bei Höchstschlägen + 1 (6 → 7), sonst bei 20.
    @Test func zaehlerGrenze() {
        #expect(config().strokeCap == 20)
        #expect(config(maxStrokes: 6).strokeCap == 7)
        #expect(config(maxStrokes: 0).strokeCap == 20)
    }

    /// Bahnleiste in klassisch und Neon, Schatzkarte im Abenteuer.
    @Test func fortschrittJeTheme() {
        #expect(CourseTheme.classic.style.progress == .strip)
        #expect(CourseTheme.neon.style.progress == .strip)
        #expect(CourseTheme.adventure.style.progress == .map)
    }

    // MARK: Wort unter der Schlagzahl

    /// Nur das Wort, ohne Zahl – mit der Mehrzahl der jeweiligen Sprache,
    /// wie `strokesWord` in `web/src/i18n/play.ts`. Geprüft wird, was
    /// wirklich im gebauten Katalog der App steht.
    @Test(arguments: [
        ("de", 0, "Schläge"), ("de", 1, "Schlag"), ("de", 2, "Schläge"),
        ("en", 0, "strokes"), ("en", 1, "stroke"), ("en", 3, "strokes"),
        ("fr", 0, "coup"), ("fr", 1, "coup"), ("fr", 2, "coups"),
        ("it", 1, "colpo"), ("it", 4, "colpi"),
        ("es", 1, "golpe"), ("es", 0, "golpes"),
        ("pl", 0, "uderzeń"), ("pl", 1, "uderzenie"), ("pl", 2, "uderzenia"), ("pl", 4, "uderzenia"),
        ("pl", 5, "uderzeń"), ("pl", 12, "uderzeń"), ("pl", 22, "uderzenia"),
        ("cs", 0, "úderů"), ("cs", 1, "úder"), ("cs", 3, "údery"), ("cs", 5, "úderů"),
    ])
    func schlagwort(language: String, count: Int, expected: String) throws {
        let url = try #require(Bundle.main.url(forResource: language, withExtension: "lproj"))
        let bundle = try #require(Bundle(url: url))
        let key = StrokesWord.resource(for: count, language: language).key
        #expect(bundle.localizedString(forKey: key, value: "fehlt", table: nil) == expected)
    }
}
