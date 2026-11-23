import Foundation
import SwiftUI
import Testing
@testable import GolfTrackApp

/// Das Theme kommt als freier Text aus dem Platzverzeichnis. Ein Wert, den
/// diese App-Version nicht kennt, darf weder den Feed noch eine gespeicherte
/// Runde unlesbar machen.
struct CourseThemeTests {

    @Test func bekannteWerte() {
        #expect(CourseTheme(feedValue: "neon") == .neon)
        #expect(CourseTheme(feedValue: "classic") == .classic)
        #expect(CourseTheme(feedValue: "adventure") == .adventure)
    }

    @Test func fehlendOderUnbekanntIstKlassisch() {
        #expect(CourseTheme(feedValue: nil) == .classic)
        #expect(CourseTheme(feedValue: "pirates") == .classic)
        #expect(CourseTheme(feedValue: "Adventure") == .classic)
        #expect(CourseTheme(feedValue: "") == .classic)
    }

    /// Nur das Abenteuer ist hell; klassisch und Neon bleiben dunkel wie bisher.
    @Test func hellUndDunkel() {
        #expect(CourseTheme.adventure.style.colorScheme == .light)
        #expect(CourseTheme.neon.style.colorScheme == .dark)
        #expect(CourseTheme.classic.style.colorScheme == .dark)
        #expect(CourseTheme.adventure.style.progress == .map)
        #expect(CourseTheme.adventure.style.coin(0) != nil)
        #expect(CourseTheme.classic.style.coin(0) == nil)
    }

    @Test func alteGespeicherteRundeOhneTheme() throws {
        let json = #"{"playerNames":["A"],"numberOfHoles":2,"scores":[[1,2]],"currentHole":1}"#
        let game = try JSONDecoder().decode(SavedMinigolfGame.self, from: Data(json.utf8))
        #expect(game.courseTheme == .classic)
    }

    @Test func gespeicherteRundeBehaeltNeon() throws {
        var game = SavedMinigolfGame(playerNames: ["A"], numberOfHoles: 2, scores: [[1, 2]], currentHole: 1)
        game.theme = CourseTheme.neon.rawValue
        let data = try JSONEncoder().encode(game)
        let decoded = try JSONDecoder().decode(SavedMinigolfGame.self, from: data)
        #expect(decoded.courseTheme == .neon)
    }

    @Test func feedOhneUndMitUnbekanntemTheme() throws {
        // Nur die Felder, die `RemoteCourse` verlangt – das Theme fehlt bzw. ist unbekannt.
        func course(theme: String?) -> String {
            let extra = theme.map { #","theme":"\#($0)""# } ?? ""
            return #"""
            {"id":"x","kind":"minigolf","name":"X","location":"","holes":18,"lat":null,"lon":null,
             "firstTeeLat":null,"firstTeeLon":null,"parValues":[],"hcpValues":[],"holeLengths":[],
             "courseRating":null,"slopeRating":null,"facilityNotes":"","welcome":"",
             "teeLatitudes":[],"teeLongitudes":[],"flagLatitudes":[],"flagLongitudes":[]\#(extra)}
            """#
        }
        let alt = try JSONDecoder().decode(RemoteCourse.self, from: Data(course(theme: nil).utf8))
        let neu = try JSONDecoder().decode(RemoteCourse.self, from: Data(course(theme: "jungle-night").utf8))
        let neon = try JSONDecoder().decode(RemoteCourse.self, from: Data(course(theme: "neon").utf8))
        let abenteuer = try JSONDecoder().decode(RemoteCourse.self, from: Data(course(theme: "adventure").utf8))
        #expect(alt.minigolfEntry().theme == (CourseTheme.debugOverride ?? .classic))
        #expect(neu.minigolfEntry().theme == (CourseTheme.debugOverride ?? .classic))
        #expect(neon.minigolfEntry().theme == (CourseTheme.debugOverride ?? .neon))
        #expect(abenteuer.minigolfEntry().theme == (CourseTheme.debugOverride ?? .adventure))
    }
}
