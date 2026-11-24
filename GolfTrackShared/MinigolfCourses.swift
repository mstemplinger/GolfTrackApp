import CoreLocation
import Foundation

/// Eine Minigolfanlage, die per QR-Code direkt eine Runde starten kann.
///
/// Die Einträge sind fest eingebaut (wie `BundledCourses`), damit der Start
/// nach dem Scannen ohne Netzwerk funktioniert – auch im App Clip.
struct MinigolfCourseEntry: Identifiable, Hashable {
    /// Stabile Kennung – steckt im QR-Code bzw. App-Clip-Link.
    /// Einmal gedruckt, darf sie sich nie mehr ändern.
    let id: String
    let name: String
    /// Ort für die Zeile unter dem Namen, z. B. „Sankt Englmar, Bayerischer Wald".
    let location: String
    /// Anzahl der Bahnen – wird beim Start direkt übernommen.
    let holes: Int
    let lat: Double
    let lon: Double
    /// Begrüßung auf dem Willkommensbildschirm nach dem Scan.
    let welcome: String
    /// Zusatzinfos (Ausleihe, Öffnungszeiten …). Leer = wird ausgeblendet.
    let notes: String
    /// Einzelne Hinweise mit Symbol – Toiletten, Unterstellhaus bei Gewitter.
    /// Anders als `notes` erscheinen sie auch während der Runde.
    let hints: [CourseHint]
    /// Standort der ersten Bahn. Getrennt von `lat`/`lon`, weil das die
    /// Adresse der Anlage ist – der Parkplatz nebenan soll die Runde nicht
    /// vorschlagen.
    let firstTeeLat: Double?
    let firstTeeLon: Double?
    /// Erscheinungsbild der Zählkarte, vom Betreiber im Portal gewählt.
    /// Eingebaute Anlagen und ältere Server-Stände zählen klassisch.
    let theme: CourseTheme
    /// Hausregel: höchstens so viele Schläge je Bahn, danach zählt es einen
    /// mehr (6 → 7). `nil` = keine.
    let maxStrokes: Int?
    /// Par je Bahn – leer, wenn der Betreiber es nicht für alle Bahnen pflegt.
    let pars: [Int]
    /// Spielregeln aus dem Betreiber-Portal (gesperrte Bahnen, Startbahn,
    /// Gleichstand, Hausregeln, Spielzeit, Dankeschön).
    let rules: MinigolfGameRules

    init(id: String, name: String, location: String, holes: Int,
         lat: Double, lon: Double, welcome: String, notes: String = "",
         hints: [CourseHint] = [],
         firstTeeLat: Double? = nil, firstTeeLon: Double? = nil,
         theme: CourseTheme = .classic,
         maxStrokes: Int? = nil, pars: [Int] = [],
         rules: MinigolfGameRules = .none) {
        self.id = id
        self.name = name
        self.location = location
        self.holes = holes
        self.lat = lat
        self.lon = lon
        self.welcome = welcome
        self.notes = notes
        self.hints = hints
        self.firstTeeLat = firstTeeLat
        self.firstTeeLon = firstTeeLon
        self.maxStrokes = maxStrokes.flatMap { $0 > 0 ? $0 : nil }
        // Nur eine vollständige Reihe taugt – eine halbe wäre schlimmer als keine.
        self.pars = pars.count == holes && pars.allSatisfy({ $0 > 0 }) ? pars : []
        #if DEBUG
        self.rules = MinigolfGameRules.debugOverride ?? rules
        #else
        self.rules = rules
        #endif
        #if DEBUG
        self.theme = CourseTheme.debugOverride ?? theme
        #else
        self.theme = theme
        #endif
    }

    var coordinate: CLLocationCoordinate2D { .init(latitude: lat, longitude: lon) }

    /// Der Punkt, an dem jemand wirklich vor der Anlage steht: die erste Bahn,
    /// ersatzweise die Adresse. `nil`, wenn gar nichts hinterlegt ist.
    var startCoordinate: CLLocationCoordinate2D? {
        if let firstTeeLat, let firstTeeLon {
            return .init(latitude: firstTeeLat, longitude: firstTeeLon)
        }
        guard lat != 0 || lon != 0 else { return nil }
        return coordinate
    }
    var clLocation: CLLocation { CLLocation(latitude: lat, longitude: lon) }

    /// Link für den QR-Code an der Anlage (öffnet die installierte App).
    var startURL: URL { MinigolfDeepLink.url(for: id) }
    /// Universal Link – Ziel für den späteren App Clip.
    var webURL: URL { MinigolfDeepLink.webURL(for: id) }

    func distance(from userLocation: CLLocation) -> CLLocationDistance {
        clLocation.distance(from: userLocation)
    }

    /// Entfernung als Text – gleiche Staffelung wie bei den Golfplätzen
    /// (`BundledCourseEntry.formattedDistance`), damit beide Listen gleich
    /// aussehen.
    func formattedDistance(from userLocation: CLLocation) -> String {
        let km = distance(from: userLocation) / 1000
        if km < 1 { return "< 1 km" }
        if km < 10 { return String(format: "%.1f km", km) }
        return String(format: "%.0f km", km)
    }
}

enum MinigolfCourses {

    static let all: [MinigolfCourseEntry] = [
        // Bahnenzahl und Koordinaten sind die Anlage im Ortskern; falls sich
        // etwas ändert, reicht eine Anpassung hier – der QR-Code bleibt gültig,
        // solange die `id` gleich bleibt.
        .init(id: "sankt-englmar",
              name: "Minigolf Sankt Englmar",
              location: "Sankt Englmar, Bayerischer Wald",
              holes: 18,
              lat: 48.9906, lon: 12.8114,
              welcome: "Servus in Sankt Englmar! Ab jetzt zählen wir für dich mit – Bahn für Bahn, Schlag für Schlag.",
              notes: "Schläger und Bälle gibt es vor Ort")
    ]

    static func course(id: String) -> MinigolfCourseEntry? {
        all.first { $0.id == id }
    }

    /// Reihenfolge für die Anlagenliste: mit Standort nach Entfernung, sonst
    /// alphabetisch.
    ///
    /// **Es wird bewusst nichts weggefiltert.** Bei den Golfplätzen begrenzt
    /// die Auswahl auf 30 km, weil die Liste sonst hundert Einträge lang wäre;
    /// hier ist das Verzeichnis kurz, und wer keine Anlage in der Nähe hat,
    /// soll trotzdem sehen, welche es überhaupt gibt.
    static func sorted(_ courses: [MinigolfCourseEntry],
                       near location: CLLocation?) -> [MinigolfCourseEntry] {
        guard let location else {
            return courses.sorted { $0.name.localizedStandardCompare($1.name) == .orderedAscending }
        }
        return courses.sorted { a, b in
            let da = a.distance(from: location)
            let db = b.distance(from: location)
            // Gleich weit entfernt (oder beide ohne Koordinaten): nach Namen,
            // damit die Reihenfolge nicht bei jedem Neuzeichnen springt.
            if da == db {
                return a.name.localizedStandardCompare(b.name) == .orderedAscending
            }
            return da < db
        }
    }

    /// Nächstgelegene Anlage – für „Du stehst gerade hier"-Hinweise.
    static func nearest(to location: CLLocation, within meters: CLLocationDistance = 2_000) -> MinigolfCourseEntry? {
        all
            .map { ($0, $0.distance(from: location)) }
            .filter { $0.1 <= meters }
            .min { $0.1 < $1.1 }?
            .0
    }
}
