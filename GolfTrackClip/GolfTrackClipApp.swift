import SwiftUI
import StoreKit

/// Der App Clip: eine Minigolfrunde, ohne dass jemand etwas installieren muss.
///
/// Der Gast scannt den QR-Code an der Anlage. Ist GolfTrack installiert, fängt
/// iOS den Universal Link ab und die volle App öffnet sich. Ist sie es nicht,
/// erscheint die App-Clip-Karte und dieser Clip startet – dieselbe Begrüßung,
/// dieselbe Zählkarte.
///
/// Bewusst nicht dabei: Werbung (untersagt, Richtlinie 2.5.16(a)), der
/// Watch-Abgleich, Abos, Golfrunden, SwiftData. Der Clip muss klein
/// bleiben – Apple begrenzt ihn auf 15 MB entpackt.
/// Warum ein Start nicht geklappt hat.
///
/// Ein eigener Grund statt eines fertigen Satzes: so steht die Meldung im
/// Sprachkatalog und nicht als deutscher Text mitten im Ablauf. Der Clip wird
/// am Abschlag von Gästen gescannt, die kein Deutsch sprechen müssen.
enum ClipFailure: Equatable {
    case unbekannterCode
    case unbekannterPlatz
    case unbekannteAnlage
    case platzNichtGeladen

    var text: LocalizedStringResource {
        switch self {
        case .unbekannterCode:
            "Dieser Code gehört zu keinem Platz von GolfTrack."
        case .unbekannterPlatz:
            "Diesen Platz kennen wir noch nicht. Prüf die Verbindung und scanne noch einmal."
        case .unbekannteAnlage:
            "Diese Anlage kennen wir noch nicht. Bitte sag an der Kasse Bescheid."
        case .platzNichtGeladen:
            "Der Platz ließ sich nicht laden. Prüf die Verbindung und scanne noch einmal."
        }
    }
}

@main
struct GolfTrackClipApp: App {

    @State private var minigolfCourse: MinigolfCourseEntry?
    @State private var golfCourse: GolfLiteCourse?
    @State private var status: Status = .waiting

    enum Status: Equatable {
        case waiting
        case loading
        case failed(ClipFailure)
        case ready
    }

    init() {
        configureNavigationBarAppearance()
        KeyboardDismiss.install()
    }

    var body: some Scene {
        WindowGroup {
            Group {
                if let minigolfCourse {
                    MinigolfCourseStartView(course: minigolfCourse)
                } else if let golfCourse {
                    GolfLiteStartView(course: golfCourse)
                } else if status == .loading {
                    ClipLoadingView()
                } else {
                    ClipHomeView(
                        failure: { if case .failed(let grund) = status { return grund.text } else { return nil } }(),
                        onScan: { url in open(url) },
                        onPick: pick
                    )
                }
            }
            // Dunkel wie die App – außer an einer Anlage mit hellem Theme
            // (Abenteuer): Sonst stünde die Statusleiste weiß auf Pergament.
            .preferredColorScheme(minigolfCourse?.theme.style.colorScheme ?? .dark)
            // Gold statt System-Blau für „Zurück“, „Fertig“ & Co. – wie die
            // App es auf ihren Tabs setzt (ContentView).
            .tint(AppTheme.gold)
            // Der Clip wird über den Universal Link gestartet; beide Wege
            // abdecken, weil iOS je nach Startart das eine oder andere liefert.
            .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                if let url = activity.webpageURL { open(url) }
            }
            .onOpenURL { url in open(url) }
            // Am Ende der Runde die volle App vorschlagen – Apples eigener
            // Weg dafür. Bewusst erst dann und nicht beim Start: Wer gerade
            // erst gescannt hat, will spielen, nicht installieren.
            .onReceive(NotificationCenter.default.publisher(for: .minigolfRoundFinished)) { _ in
                recommendFullApp()
            }
            .task {
                // Rundenstatistik, die nach einer Runde ohne Netz liegen blieb.
                Task { await RoundStatsService.shared.flushPending() }
                #if DEBUG
                // Ohne echten Scan gibt es keinen Universal Link. Xcode und der
                // Simulator reichen die Testadresse als `_XCAppClipURL` durch –
                // nur so lässt sich der Ablauf hier überhaupt durchspielen.
                if minigolfCourse == nil, golfCourse == nil,
                   let raw = ProcessInfo.processInfo.environment["_XCAppClipURL"],
                   let url = URL(string: raw) {
                    open(url)
                }
                #endif
            }
        }
    }

    /// Blendet die App-Store-Karte für die volle App ein.
    ///
    /// `SKOverlay` ist im App Clip der vorgesehene Weg; ein selbstgebauter
    /// Knopf mit App-Store-Link wäre gegen die Richtlinien und würde den
    /// Zustand des Clips nicht mitnehmen. Der gespielte Stand liegt bereits
    /// in der gemeinsamen App-Gruppe und steht nach dem Installieren da.
    private func recommendFullApp() {
        guard let scene = UIApplication.shared.connectedScenes
            .compactMap({ $0 as? UIWindowScene })
            .first(where: { $0.activationState == .foregroundActive }) else { return }
        let config = SKOverlay.AppClipConfiguration(position: .bottom)
        SKOverlay(configuration: config).present(in: scene)
    }

    /// Ein Platz von der Startseite – aus der Umgebung oder die letzte
    /// Golfrunde.
    private func pick(_ course: ClipCourse) {
        switch course {
        case .minigolf(let entry): minigolfCourse = entry
        case .golf(let entry):     golfCourse = entry
        }
        status = .ready
    }

    private func open(_ url: URL) {
        guard let link = CourseDeepLink.link(from: url) else {
            status = .failed(.unbekannterCode)
            return
        }

        switch link.kind {
        case nil:
            // Kurzform `…/p/<kennung>`: Die Art steht nicht im Link. Eingebaute
            // Minigolfanlagen zuerst – die gehen ohne Empfang.
            if let known = MinigolfCourses.course(id: link.slug) {
                minigolfCourse = known
                status = .ready
                return
            }
            status = .loading
            Task {
                switch await ClipCourseDirectory.course(id: link.slug) {
                case .minigolf(let entry):
                    minigolfCourse = entry
                    status = .ready
                case .golf(let entry):
                    golfCourse = entry
                    status = .ready
                case nil:
                    status = .failed(.unbekannterPlatz)
                }
            }

        case .minigolf:
            // Eingebaute Anlagen kennt der Clip sofort – das ist der Normalfall
            // und funktioniert auch ohne Empfang.
            if let known = MinigolfCourses.course(id: link.slug) {
                minigolfCourse = known
                status = .ready
                return
            }
            status = .loading
            Task {
                if let fetched = await ClipCourseDirectory.minigolfCourse(id: link.slug) {
                    minigolfCourse = fetched
                    status = .ready
                } else {
                    status = .failed(.unbekannteAnlage)
                }
            }

        case .golf:
            // Golfplätze stecken nie im Programm, dafür sind es zu viele.
            // Ohne Empfang geht hier nichts – das sagt die Meldung auch.
            status = .loading
            Task {
                if let fetched = await ClipCourseDirectory.golfCourse(id: link.slug) {
                    golfCourse = fetched
                    status = .ready
                } else {
                    status = .failed(.platzNichtGeladen)
                }
            }
        }
    }
}

/// Was zu sehen ist, während eine Anlage nachgeschlagen wird. Ohne Link
/// oder wenn er nicht aufging, zeigt der Clip `ClipHomeView`.
private struct ClipLoadingView: View {
    var body: some View {
        VStack(spacing: 18) {
            Image(systemName: "flag.2.crossed.fill")
                .font(.system(size: 46))
                .foregroundStyle(AppTheme.gold)
            ProgressView()
                .tint(AppTheme.gold)
            Text("Anlage wird gesucht …")
                .font(.subheadline)
                .foregroundStyle(.secondary)
        }
        .padding(28)
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .appBackground()
    }
}
