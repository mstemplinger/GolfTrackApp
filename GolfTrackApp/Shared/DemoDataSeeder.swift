//
//  DemoDataSeeder.swift
//  GolfTrackApp
//
//  NUR FÜR DEBUG-BUILDS. Befüllt die App mit einem realistischen Spielerprofil
//  (Plätze, Runden, Schläger-Messungen), damit Screenshots für Marketing und
//  Website nicht auf leere Zustände zeigen.
//
//  Auslösen:
//      xcrun simctl launch <udid> <bundle-id> -seedDemoData YES
//
//  Der Seeder löscht vorher alle Plätze, Runden und Bags — er ist bewusst
//  destruktiv und gehört deshalb niemals in einen Release-Build.
//

#if DEBUG

import SwiftUI
import SwiftData
import CoreLocation

// MARK: - Deterministischer Zufall

/// Kleiner LCG, damit jeder Seed-Lauf exakt dieselben Daten erzeugt.
private struct SeededRandom {
    private var state: UInt64

    init(seed: UInt64) { self.state = seed }

    mutating func next(_ upperBound: Int) -> Int {
        state = state &* 6_364_136_223_846_793_005 &+ 1_442_695_040_888_963_407
        return Int((state >> 33) % UInt64(max(1, upperBound)))
    }

    /// Ganzzahl in `range`, beide Grenzen inklusive.
    mutating func int(in range: ClosedRange<Int>) -> Int {
        range.lowerBound + next(range.count)
    }

    /// True mit der Wahrscheinlichkeit `percent`.
    mutating func chance(_ percent: Int) -> Bool {
        next(100) < percent
    }

    mutating func double(in range: ClosedRange<Double>) -> Double {
        let t = Double(next(10_000)) / 10_000.0
        return range.lowerBound + t * (range.upperBound - range.lowerBound)
    }
}

// MARK: - Seeder

enum DemoDataSeeder {

    static var isRequested: Bool {
        ProcessInfo.processInfo.arguments.contains("-seedDemoData")
            || UserDefaults.standard.bool(forKey: "seedDemoData")
    }

    // MARK: Platz-Vorlagen

    private struct CourseTemplate {
        let name: String
        let location: String
        let courseRating: Double
        let slopeRating: Int
        let latitude: Double
        let longitude: Double
        let pars: [Int]
        /// Echte Bahnen aus dem Platzverzeichnis (golftrack.app). Wenn gesetzt,
        /// stimmen Par, Längen, Stroke Index und die Schlagkarte mit dem
        /// wirklichen Platz überein, statt gewürfelt zu werden.
        var realHoles: [RealHole]? = nil
    }

    private struct RealHole {
        let par: Int
        let length: Int
        let hcp: Int
        let tee: CLLocationCoordinate2D
        let flag: CLLocationCoordinate2D
    }

    /// Golf- und Landclub Bayerwald, Jandelsbrunn, Stand Verzeichnis 13.12.2026.
    /// (Raßbach hatte bei Loch 15/16 falsche Abschläge im Verzeichnis.)
    private static let bayerwaldHoles: [RealHole] = [
            RealHole(par: 4, length: 340, hcp: 10, tee: .init(latitude: 48.745363, longitude: 13.666359), flag: .init(latitude: 48.743284, longitude: 13.670077)),
            RealHole(par: 4, length: 232, hcp: 14, tee: .init(latitude: 48.744486, longitude: 13.670769), flag: .init(latitude: 48.746355, longitude: 13.672378)),
            RealHole(par: 3, length: 135, hcp: 17, tee: .init(latitude: 48.74641, longitude: 13.673011), flag: .init(latitude: 48.745198, longitude: 13.67322)),
            RealHole(par: 4, length: 338, hcp: 12, tee: .init(latitude: 48.745009, longitude: 13.671927), flag: .init(latitude: 48.743337, longitude: 13.67646)),
            RealHole(par: 4, length: 315, hcp: 7, tee: .init(latitude: 48.743021, longitude: 13.676294), flag: .init(latitude: 48.744342, longitude: 13.671788)),
            RealHole(par: 5, length: 441, hcp: 4, tee: .init(latitude: 48.743715, longitude: 13.67182), flag: .init(latitude: 48.740097, longitude: 13.674417)),
            RealHole(par: 5, length: 443, hcp: 8, tee: .init(latitude: 48.740347, longitude: 13.673472), flag: .init(latitude: 48.740398, longitude: 13.667223)),
            RealHole(par: 3, length: 162, hcp: 16, tee: .init(latitude: 48.740828, longitude: 13.667164), flag: .init(latitude: 48.741144, longitude: 13.669433)),
            RealHole(par: 4, length: 359, hcp: 3, tee: .init(latitude: 48.741833, longitude: 13.669492), flag: .init(latitude: 48.741032, longitude: 13.664081)),
            RealHole(par: 4, length: 327, hcp: 11, tee: .init(latitude: 48.740644, longitude: 13.664095), flag: .init(latitude: 48.739598, longitude: 13.668505)),
            RealHole(par: 3, length: 137, hcp: 18, tee: .init(latitude: 48.739321, longitude: 13.667872), flag: .init(latitude: 48.73807, longitude: 13.6685)),
            RealHole(par: 5, length: 448, hcp: 2, tee: .init(latitude: 48.737587, longitude: 13.669835), flag: .init(latitude: 48.739623, longitude: 13.664154)),
            RealHole(par: 3, length: 174, hcp: 13, tee: .init(latitude: 48.739427, longitude: 13.662647), flag: .init(latitude: 48.738211, longitude: 13.664267)),
            RealHole(par: 5, length: 440, hcp: 1, tee: .init(latitude: 48.737814, longitude: 13.664052), flag: .init(latitude: 48.736709, longitude: 13.657964)),
            RealHole(par: 4, length: 303, hcp: 9, tee: .init(latitude: 48.736823, longitude: 13.656811), flag: .init(latitude: 48.739486, longitude: 13.655163)),
            RealHole(par: 4, length: 334, hcp: 6, tee: .init(latitude: 48.739568, longitude: 13.655759), flag: .init(latitude: 48.73851, longitude: 13.660378)),
            RealHole(par: 4, length: 263, hcp: 15, tee: .init(latitude: 48.738606, longitude: 13.661274), flag: .init(latitude: 48.740915, longitude: 13.662749)),
            RealHole(par: 4, length: 342, hcp: 5, tee: .init(latitude: 48.741281, longitude: 13.662025), flag: .init(latitude: 48.74346, longitude: 13.665437))
    ]

    private static let templates: [CourseTemplate] = [
        CourseTemplate(
            name: "Golf- und Landclub Bayerwald",
            location: "Bayern",
            // Gelb, wie die Demo-Runden gespielt werden
            courseRating: 70.6,
            slopeRating: 130,
            latitude: 48.745363,
            longitude: 13.666359,
            pars: bayerwaldHoles.map(\.par),
            realHoles: bayerwaldHoles
        ),
        CourseTemplate(
            name: "GC München Eichenried",
            location: "Bayern",
            courseRating: 73.5,
            slopeRating: 136,
            latitude: 48.2842,
            longitude: 11.8060,
            pars: [4, 4, 5, 3, 4, 4, 3, 5, 4,  4, 4, 3, 5, 4, 4, 3, 4, 5]
        ),
        CourseTemplate(
            name: "GC Schloss Egmating",
            location: "Bayern",
            courseRating: 70.8,
            slopeRating: 126,
            latitude: 48.0128,
            longitude: 11.7736,
            pars: [4, 3, 5, 4, 4, 4, 3, 4, 5,  4, 4, 3, 4, 5, 4, 3, 4, 4]
        )
    ]

    /// Brutto-Scores der letzten Runden, neueste zuerst.
    /// Ergibt mit den CR/Slope-Werten oben einen Index um 12.
    private static let grossScores: [Int] = [84, 88, 82, 91, 86, 89, 85, 93, 87, 90, 86, 92]

    // MARK: Hauptfunktion

    @MainActor
    static func seed(into context: ModelContext) {
        wipe(context)

        var rng = SeededRandom(seed: 20_260_808)

        // 1) Plätze
        let courses = templates.map { template -> Course in
            let holes = template.pars.count
            let course = Course(
                name: template.name,
                location: template.location,
                numberOfHoles: holes,
                parValues: template.pars,
                courseRating: template.courseRating,
                slopeRating: template.slopeRating,
                hcpValues: template.realHoles?.map(\.hcp) ?? strokeIndexes(count: holes),
                holeLengths: template.realHoles?.map(\.length)
                    ?? template.pars.map { holeLength(par: $0, rng: &rng) },
                latitude: template.latitude,
                longitude: template.longitude
            )
            if let real = template.realHoles {
                for (index, hole) in real.enumerated() {
                    // Schutz gegen Ausreißer im Verzeichnis (bei Raßbach lagen Abschläge
                    // 700–900 m von der Fahne): in derselben Richtung auf die Länge kürzen.
                    let teeLoc = CLLocation(latitude: hole.tee.latitude, longitude: hole.tee.longitude)
                    let flagLoc = CLLocation(latitude: hole.flag.latitude, longitude: hole.flag.longitude)
                    let measured = teeLoc.distance(from: flagLoc)
                    var tee = hole.tee
                    if measured > Double(hole.length) * 1.4 {
                        let f = Double(hole.length) / measured
                        tee = .init(latitude: hole.flag.latitude + (hole.tee.latitude - hole.flag.latitude) * f,
                                    longitude: hole.flag.longitude + (hole.tee.longitude - hole.flag.longitude) * f)
                    }
                    course.setTeeCoordinate(tee, forHole: index + 1)
                    course.setFlagCoordinate(hole.flag, forHole: index + 1)
                }
            } else {
                applyHoleCoordinates(to: course, base: template, rng: &rng)
            }
            context.insert(course)
            return course
        }

        // 2) Schlägertasche mit echten Messwerten
        let bag = makeBag(context: context, rng: &rng)

        // 3) Runden – neueste zuerst, ca. alle 9–16 Tage eine
        var date = Calendar.current.date(byAdding: .day, value: -3, to: .now) ?? .now

        for (index, gross) in grossScores.enumerated() {
            let course = courses[index % courses.count]
            let round = Round(date: date, course: course, gameMode: .strokePlay)
            round.isComplete = true
            round.bag = bag
            context.insert(round)

            let scores = makeHoleScores(course: course, gross: gross, rng: &rng)
            for score in scores {
                score.round = round
                context.insert(score)
                round.holeScores.append(score)
            }

            // Nur die jüngste Runde bekommt GPS-Schläge – das reicht für die
            // Schlagkarte und hält die Datenbank klein.
            if index == 0 {
                addShots(to: scores, course: course, rng: &rng)
                for score in scores {
                    for shot in score.shots { context.insert(shot) }
                }
            }

            date = Calendar.current.date(byAdding: .day, value: -rng.int(in: 9...16), to: date) ?? date
        }

        // 4) Platzreife: gut zwei Drittel gelernt, ein paar Fehler offen,
        //    drei Probeprüfungen – so sieht die Lernübersicht nach einigen Tagen aus.
        seedPlatzreife(into: context, rng: &rng)

        try? context.save()

        // 5) Profil-Einstellungen
        let defaults = UserDefaults.standard
        defaults.set("Alex", forKey: "playerName")
        defaults.set(true, forKey: "hasSeenOnboarding")
    }

    // MARK: Platzreife

    @MainActor
    private static func seedPlatzreife(into context: ModelContext, rng: inout SeededRandom) {
        let store = PlatzreifeProgressStore.shared
        store.reset()
        let start = Date.now.addingTimeInterval(-6 * 86_400)
        for (index, question) in PlatzreifeQuestions.all.enumerated() {
            let when = start.addingTimeInterval(Double(index) * 1_800)
            switch rng.next(100) {
            case 0..<68:
                store.record(question, correct: true, at: when)
            case 68..<76:
                store.record(question, correct: false, at: when)
            case 76..<84:
                store.record(question, correct: false, at: when)
                store.record(question, correct: true, at: when.addingTimeInterval(600))
            default:
                break
            }
        }

        for (daysAgo, score, minutes) in [(5, 19, 24), (3, 22, 21), (1, 26, 18)] {
            let date = Calendar.current.date(byAdding: .day, value: -daysAgo, to: .now) ?? .now
            context.insert(QuizResult(date: date, mode: "exam", score: score, total: 30, durationSeconds: minutes * 60))
        }
        for daysAgo in [6, 4, 2] {
            let date = Calendar.current.date(byAdding: .hour, value: -daysAgo * 24 - 3, to: .now) ?? .now
            context.insert(QuizResult(date: date, mode: "smart", score: 15 + rng.next(5), total: 20, durationSeconds: 300 + rng.next(240)))
        }
    }

    // MARK: Aufräumen

    @MainActor
    private static func wipe(_ context: ModelContext) {
        // Bewusst kein `delete(model:)`: der Batch-Delete lässt Runden zurück,
        // deren Platz per `.nullify` entkoppelt wurde — sie tauchen danach als
        // "Unbekannter Platz" im Verlauf auf. Einzeln löschen, Runden zuerst,
        // damit die Cascade-Regeln Löcher, Schläge und Laufspuren mitnehmen.
        deleteAll(Round.self, in: context)
        deleteAll(Course.self, in: context)
        deleteAll(HoleScore.self, in: context)
        deleteAll(Shot.self, in: context)
        deleteAll(PlayerHoleScore.self, in: context)
        deleteAll(RoundTrack.self, in: context)
        deleteAll(GolfBag.self, in: context)
        deleteAll(GolfClub.self, in: context)
        deleteAll(QuizResult.self, in: context)
        try? context.save()
    }

    @MainActor
    private static func deleteAll<T: PersistentModel>(_ type: T.Type, in context: ModelContext) {
        guard let objects = try? context.fetch(FetchDescriptor<T>()) else { return }
        for object in objects { context.delete(object) }
    }

    // MARK: Löcher

    /// Stroke Index 1…n, gleichmäßig über die beiden Neuner verteilt.
    private static func strokeIndexes(count: Int) -> [Int] {
        var indexes = Array(1...count)
        // Ungerade Indizes auf die erste Hälfte, gerade auf die zweite —
        // so wie es auf echten Scorekarten üblich ist.
        let odd = indexes.filter { $0 % 2 == 1 }
        let even = indexes.filter { $0 % 2 == 0 }
        indexes = odd + even
        return indexes
    }

    private static func holeLength(par: Int, rng: inout SeededRandom) -> Int {
        switch par {
        case 3:  return rng.int(in: 125...185)
        case 5:  return rng.int(in: 445...510)
        default: return rng.int(in: 295...395)
        }
    }

    /// Verteilt `gross` auf die Löcher: erst alle auf Par, dann die
    /// Überschläge streuen — maximal +3 pro Loch, damit es echt wirkt.
    private static func makeHoleScores(course: Course,
                                       gross: Int,
                                       rng: inout SeededRandom) -> [HoleScore] {
        let pars = course.parValues
        var strokes = pars
        var remaining = gross - course.totalPar

        // Ein bis zwei Birdies pro Runde – sonst sieht der Verlauf leblos aus.
        let birdieCount = rng.int(in: 1...2)
        var birdieHoles = Set<Int>()
        while birdieHoles.count < birdieCount {
            let hole = rng.next(pars.count)
            if pars[hole] >= 4 { birdieHoles.insert(hole) }
        }
        for hole in birdieHoles {
            strokes[hole] -= 1
            remaining += 1
        }

        var guard_ = 0
        while remaining > 0 && guard_ < 500 {
            guard_ += 1
            let hole = rng.next(pars.count)
            if birdieHoles.contains(hole) { continue }
            if strokes[hole] - pars[hole] >= 3 { continue }
            strokes[hole] += 1
            remaining -= 1
        }

        return pars.indices.map { i in
            let par = pars[i]
            let shots = strokes[i]
            let overPar = shots - par

            // Erst die Putts würfeln, dann GIR daraus ableiten: Grün in
            // Regulation heißt höchstens par − 2 Schläge bis aufs Grün.
            // Vorher wurde GIR vorab gesetzt, sodass z. B. ein Par mit einem
            // Putt als GIR zählte und die Rundenübersicht „12/18 GIR“ zeigte,
            // obwohl die Scorekarte das nicht hergibt.
            let likelyGreen = overPar <= 0 || (overPar == 1 && rng.chance(35))
            let putts: Int
            if likelyGreen {
                putts = rng.chance(22) ? 1 : 2
            } else {
                putts = overPar >= 2 && rng.chance(30) ? 3 : 2
            }
            let gir = shots - putts <= par - 2

            let score = HoleScore(
                holeNumber: i + 1,
                strokes: shots,
                putts: putts,
                fairwayHit: par > 3 && rng.chance(56),
                greenInRegulation: gir
            )
            return score
        }
    }

    // MARK: GPS

    /// Legt Abschlag und Fahne pro Loch an. Die Löcher folgen einem Routing:
    /// Loch 1 startet am Clubhaus, jedes weitere Loch schließt in der Nähe des
    /// vorigen Grüns an, mit wechselnden Richtungen. Ein exakter Kreis würde
    /// auf der Schlagkarte sofort künstlich aussehen.
    private static func applyHoleCoordinates(to course: Course,
                                             base: CourseTemplate,
                                             rng: inout SeededRandom) {
        let latPerMeter = 1.0 / 111_320.0
        let lonPerMeter = 1.0 / (111_320.0 * cos(base.latitude * .pi / 180))

        var current = CLLocationCoordinate2D(latitude: base.latitude, longitude: base.longitude)
        // Startrichtung, danach dreht das Routing sich langsam einmal herum.
        var heading = rng.double(in: 0...(2 * .pi))

        for hole in 1...course.numberOfHoles {
            let lengthMeters = Double(course.holeLengths[hole - 1])

            // Dogleg: das Grün liegt nicht exakt in Abschlagrichtung.
            let dogleg = rng.double(in: -0.42...0.42)
            let flagHeading = heading + dogleg

            let flag = CLLocationCoordinate2D(
                latitude: current.latitude + cos(flagHeading) * lengthMeters * latPerMeter,
                longitude: current.longitude + sin(flagHeading) * lengthMeters * lonPerMeter
            )

            course.setTeeCoordinate(current, forHole: hole)
            course.setFlagCoordinate(flag, forHole: hole)

            // Nächster Abschlag: kurzer Weg vom Grün, Richtung dreht weiter.
            heading = flagHeading + rng.double(in: 0.35...1.25)
            let walk = rng.double(in: 40...110)
            current = CLLocationCoordinate2D(
                latitude: flag.latitude + cos(heading) * walk * latPerMeter,
                longitude: flag.longitude + sin(heading) * walk * lonPerMeter
            )
        }
    }

    /// Baut je Loch eine Schlagkette vom Abschlag Richtung Fahne.
    private static func addShots(to scores: [HoleScore],
                                 course: Course,
                                 rng: inout SeededRandom) {
        for score in scores {
            guard let tee = course.teeCoordinate(forHole: score.holeNumber),
                  let flag = course.flagCoordinate(forHole: score.holeNumber) else { continue }

            let approachShots = max(1, score.strokes - score.putts)
            var current = tee

            // Der erste Schlag deckt den Großteil der Bahn ab, danach wird es
            // kürzer — gleich lange Segmente sähen auf der Karte falsch aus.
            var weights: [Double] = []
            var weight = 1.0
            for _ in 0..<approachShots {
                weights.append(weight)
                weight *= 0.45
            }
            let weightSum = weights.reduce(0, +)

            var covered = 0.0
            for shotNumber in 1...approachShots {
                covered += weights[shotNumber - 1] / weightSum
                let progress = min(1.0, covered)
                // Streuung quer zur Spielrichtung, damit die Karte nicht wie
                // eine gezogene Linie aussieht.
                let drift = rng.double(in: -0.00025...0.00025)
                let target = CLLocationCoordinate2D(
                    latitude: tee.latitude + (flag.latitude - tee.latitude) * progress + drift,
                    longitude: tee.longitude + (flag.longitude - tee.longitude) * progress + drift
                )
                let shot = Shot(shotNumber: shotNumber, from: current, to: target)
                shot.club = clubName(forDistance: shot.distanceMeters, isTeeShot: shotNumber == 1)
                shot.holeScore = score
                score.shots.append(shot)
                current = target
            }
        }
    }

    /// Ordnet einem gemessenen Schlag den plausibelsten Schläger zu, damit die
    /// Distanz-Statistik pro Schläger stimmig bleibt.
    private static func clubName(forDistance meters: Double, isTeeShot: Bool) -> String {
        switch meters {
        case 200...:   return isTeeShot ? "Driver" : "3 Wood"
        case 178..<200: return "3 Eisen"
        case 160..<178: return "5 Eisen"
        case 148..<160: return "6 Eisen"
        case 136..<148: return "7 Eisen"
        case 124..<136: return "8 Eisen"
        case 112..<124: return "9 Eisen"
        case 100..<112: return "PW"
        case 70..<100:  return "GW"
        default:        return "SW"
        }
    }

    // MARK: Schlägertasche

    private static func makeBag(context: ModelContext, rng: inout SeededRandom) -> GolfBag {
        let bag = GolfBag(name: "Standard")
        context.insert(bag)

        let defaults: [(String, Int, Bool)] = [
            ("Driver", 220, false), ("3 Wood", 195, false), ("5 Wood", 180, false),
            ("3 Eisen", 185, false), ("4 Eisen", 175, false), ("5 Eisen", 165, false),
            ("6 Eisen", 155, false), ("7 Eisen", 145, false), ("8 Eisen", 130, false),
            ("9 Eisen", 120, false), ("PW", 110, false), ("GW", 95, false),
            ("SW", 80, false), ("LW", 60, false), ("Putter", 10, true)
        ]

        for (i, (name, dist, isPutter)) in defaults.enumerated() {
            let club = GolfClub(name: name, averageDistance: dist, order: i, isPutter: isPutter)
            if !isPutter {
                // Zwischen 6 und 18 Messungen pro Schläger, leicht unter der
                // Katalog-Weite — so schlägt ein realer Spieler.
                let measurements = rng.int(in: 6...18)
                let center = Double(dist) * rng.double(in: 0.93...0.99)
                for _ in 0..<measurements {
                    club.addMeasurement(center + rng.double(in: -9...9))
                }
            }
            club.bag = bag
            context.insert(club)
            bag.clubs.append(club)
        }
        return bag
    }
}

// MARK: - View-Hook

private struct DemoDataSeedModifier: ViewModifier {
    @Environment(\.modelContext) private var context
    @State private var didRun = false

    func body(content: Content) -> some View {
        content.task {
            guard !didRun, DemoDataSeeder.isRequested else { return }
            didRun = true
            DemoDataSeeder.seed(into: context)
        }
    }
}

extension View {
    /// Befüllt die App mit Demodaten, wenn sie mit `-seedDemoData` startet.
    /// In Release-Builds existiert diese Methode als No-op.
    func seedDemoDataIfRequested() -> some View {
        modifier(DemoDataSeedModifier())
    }
}

#else

import SwiftUI

extension View {
    func seedDemoDataIfRequested() -> some View { self }
}

#endif
