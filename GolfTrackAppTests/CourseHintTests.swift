import CoreGraphics
import Foundation
import SwiftUI
import Testing
@testable import GolfTrackApp

/// Die Hinweise der Anlage – im App Clip stehen sie dort, wo die volle App
/// Werbung zeigt.
struct CourseHintTests {

    private let hints: [CourseHint] = [
        .init(kind: .toilet, text: "Toiletten beim Clubhaus"),
        .init(kind: .shelter, text: "Unterstellhaus an Bahn 5"),
        .init(kind: .drinks, text: "Getränke beim Start")
    ]

    @Test("Jede Bahn zeigt den nächsten Hinweis")
    func rotatesPerHole() {
        #expect(hints.hint(forRotation: 0)?.kind == .toilet)
        #expect(hints.hint(forRotation: 1)?.kind == .shelter)
        #expect(hints.hint(forRotation: 2)?.kind == .drinks)
        // Nach dem letzten geht es von vorne los – sonst sähe niemand die
        // hinteren Hinweise auf einer 18-Bahnen-Runde.
        #expect(hints.hint(forRotation: 3)?.kind == .toilet)
        #expect(hints.hint(forRotation: 17)?.kind == .drinks)
    }

    @Test("Ohne Hinweise gibt es nichts zu zeigen")
    func emptyStaysEmpty() {
        #expect([CourseHint]().hint(forRotation: 4) == nil)
    }

    @Test("Ein negativer Zähler stürzt nicht ab")
    func negativeRotation() {
        #expect(hints.hint(forRotation: -1)?.kind == .drinks)
    }

    @Test("Eine unbekannte Art fällt auf „Sonstiges“ zurück")
    func unknownKindDecodes() throws {
        // Die Website kann jederzeit eine neue Art bekommen, während im App
        // Store noch die alte Fassung liegt.
        let json = #"[{"kind":"sauna","text":"Sauna am Parkplatz"}]"#
        let decoded = try JSONDecoder().decode([CourseHint].self, from: Data(json.utf8))
        #expect(decoded.first?.kind == .info)
        #expect(decoded.first?.text == "Sauna am Parkplatz")
    }

    @Test("Standort kommt als lat/lon mit, ältere Hinweise bleiben ohne")
    func locationDecodes() throws {
        let json = #"""
        [{"kind":"toilet","text":"WC am Kiosk","lat":48.99071,"lon":12.81152},
         {"kind":"drinks","text":"Getränke an der Kasse"},
         {"kind":"shelter","text":"Nur Breite","lat":48.9},
         {"kind":"parking","text":"Unsinn","lat":123,"lon":12.8}]
        """#
        let decoded = try JSONDecoder().decode([CourseHint].self, from: Data(json.utf8))
        #expect(decoded[0].hasLocation)
        #expect(decoded[0].latitude == 48.99071 && decoded[0].longitude == 12.81152)
        #expect(!decoded[1].hasLocation)
        // Halbe oder unmögliche Standorte fallen weg, der Hinweis bleibt.
        #expect(!decoded[2].hasLocation && decoded[2].text == "Nur Breite")
        #expect(!decoded[3].hasLocation)
    }

    @Test("Standort übersteht Speichern und Laden")
    func locationRoundTrips() throws {
        let hint = CourseHint(kind: .toilet, text: "WC", latitude: 48.5, longitude: 13.25)
        let data = try JSONEncoder().encode(hint)
        let back = try JSONDecoder().decode(CourseHint.self, from: data)
        #expect(back == hint)
        #expect(String(decoding: data, as: UTF8.self).contains("\"lat\""))
    }

    @Test("Stecknadel und Navi-Pfeil liegen mit Rand im 24er-Raster")
    @MainActor
    func actionIconsStayInsideTheirGrid() {
        for action in CourseHintAction.allCases {
            let bounds = SVGPathData.path(action.pathData).boundingRect
            #expect(bounds.width > 5 && bounds.height > 5, "\(action) ist leer: \(bounds)")
            #expect(bounds.minX >= 2 && bounds.maxX <= 22 && bounds.minY >= 2 && bounds.maxY <= 22,
                    "\(action) ragt hinaus: \(bounds)")
        }
    }

    // MARK: - Icons (CourseHintIcon.swift)

    @Test("Jedes Hinweis-Icon liegt mit Rand im 24er-Raster")
    @MainActor
    func iconsStayInsideTheirGrid() {
        for kind in CourseHintKind.allCases {
            let bounds = SVGPathData.path(CourseHintGlyph.pathData(kind)).boundingRect
            #expect(bounds.width > 5 && bounds.height > 5, "\(kind) ist leer: \(bounds)")
            // 2 Punkte Rand, damit der 1,75er-Strich nicht abgeschnitten wird.
            #expect(bounds.minX >= 2 && bounds.maxX <= 22 && bounds.minY >= 2 && bounds.maxY <= 22,
                    "\(kind) ragt hinaus: \(bounds)")
        }
    }

    @Test("SVG-Bögen ergeben einen vollen Kreis")
    @MainActor
    func arcsDrawAFullCircle() {
        let bounds = SVGPathData.path(["M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0"]).boundingRect
        #expect(abs(bounds.minX - 3) < 0.01 && abs(bounds.maxX - 21) < 0.01)
        #expect(abs(bounds.minY - 3) < 0.01 && abs(bounds.maxY - 21) < 0.01)
    }
}
