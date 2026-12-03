import SwiftUI
import SwiftData

extension Notification.Name {
    static let openShotTracker = Notification.Name("openShotTracker")
    static let openPlatzreife = Notification.Name("openPlatzreife")
}

/// Ziel eines Deep Links, das beim Kaltstart eintreffen kann, bevor der Home-Tab
/// steht – die Benachrichtigung allein ginge dann ins Leere.
enum PendingNavigation {
    static var platzreife = false
}

struct ContentView: View {

    @Environment(\.modelContext) private var modelContext
    @AppStorage("hasSeenOnboarding") private var hasSeenOnboarding = false
    @AppStorage(AppFocus.chosenKey)  private var hasChosenAppFocus = false
    @AppStorage(AppFocus.storageKey) private var appFocus: AppFocus = .golf
    @State private var selectedTab = 0
    /// Über QR-Code / Universal Link gestartete Anlage – zeigt sofort den
    /// Begrüßungs- und Startbildschirm der Minigolfrunde.
    @State private var scannedMinigolfCourse: MinigolfCourseEntry?
    /// Über QR-Code gestarteter Golfplatz – öffnet den gewohnten Rundenstart
    /// mit vorgewähltem Platz, damit Bag, Spielform und Mitspieler noch
    /// gewählt werden können.
    @State private var scannedGolfCourse: Course?
    /// Lobby-QR-Code mit der Kamera gescannt – öffnet den Rundenstart und tritt bei.
    @State private var scannedLobby: LobbyJoinLink?
    @State private var referralMessage: LocalizedStringKey?
    /// Läuft, während der Platzkatalog wegen eines unbekannten Codes nachgeladen wird.
    @State private var deepLinkLoading = false
    /// Text der Meldung, wenn ein gescannter Code zu keiner Anlage führt.
    @State private var deepLinkFehler: String?
    /// Wie viele im App Clip gezählte Runden gerade übernommen wurden.
    @State private var importedClipRounds = 0

    private var isMinigolfFocus: Bool { appFocus == .minigolf }

    var body: some View {
        ZStack {
            tabs
                .tint(AppTheme.gold)
                .onChange(of: selectedTab) { _, _ in Haptics.selection() }
                // „Tutorial neu starten“ im Profil: danach auf der Startseite landen.
                .onChange(of: hasSeenOnboarding) { _, seen in
                    if !seen { selectedTab = 0 }
                }

            // Tutorial erst nach getroffener Schwerpunkt-Auswahl
            if hasChosenAppFocus && !hasSeenOnboarding {
                GolfOnboardingView()
                    .transition(.opacity)
            }

            // Allererster Start: Golf oder Minigolf?
            if !hasChosenAppFocus {
                AppFocusSelectionView()
                    .transition(.opacity)
            }
        }
        .onAppear(perform: migrateExistingInstall)
        // Runden aus dem App Clip einsammeln. Muss nach dem Start laufen, weil
        // erst dann ein Datenkontext bereitsteht; der Katalog wird abgewartet,
        // damit der Platz vollständig angelegt wird statt als Notnagel.
        .task {
            await CourseCatalogService.shared.checkForUpdates()
            // Crowd-Positionen, die nach einer Runde ohne Netz liegen blieben.
            Task { await CrowdGeometryService.shared.flushPending() }
            Task { await RoundStatsService.shared.flushPending() }
            let count = ClipRoundImporter.importPendingRounds(into: modelContext)
            if count > 0 { importedClipRounds = count }
        }
        .alert("Runde übernommen", isPresented: Binding(
            get: { importedClipRounds > 0 },
            set: { if !$0 { importedClipRounds = 0 } }
        )) {
            Button("Gut") {
                Haptics.tap()
                importedClipRounds = 0
            }
        } message: {
            Text(importedClipRounds == 1
                 ? "Deine Runde aus dem App Clip steht jetzt in der App."
                 : "\(importedClipRounds) Runden aus dem App Clip stehen jetzt in der App.")
        }
        .onOpenURL { url in
            Task { await handleDeepLink(url) }
        }
        #if DEBUG
        // Zum Durchspielen ohne echten Scan. `simctl openurl` legt vor jedem
        // eigenen Schema eine Rückfrage vor, die nur von Hand zu beantworten
        // ist – im Simulator ist der Weg damit sonst nicht prüfbar. Der Clip
        // hat aus demselben Grund `_XCAppClipURL`.
        .task {
            guard let raw = ProcessInfo.processInfo.environment["GOLFTRACK_DEEPLINK"],
                  let url = URL(string: raw) else { return }
            await handleDeepLink(url)
        }
        #endif
        // Universal Link bzw. App-Clip-Aufruf (…/minigolf/<anlage>)
        .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
            guard let url = activity.webpageURL else { return }
            Task { await handleDeepLink(url) }
        }
        .fullScreenCover(item: $scannedMinigolfCourse) { course in
            MinigolfCourseStartView(course: course)
                // Hell nur im Abenteuer-Theme der Anlage, sonst dunkel wie bisher.
                .preferredColorScheme(course.theme.style.colorScheme)
        }
        .alert(
            "Einladung",
            isPresented: Binding(get: { referralMessage != nil }, set: { if !$0 { referralMessage = nil } })
        ) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(referralMessage ?? "")
        }
        .fullScreenCover(item: $scannedLobby) { link in
            NewRoundView(lobbyJoinCode: link.code)
                .preferredColorScheme(.dark)
        }
        .fullScreenCover(item: $scannedGolfCourse) { course in
            NewRoundView(preselectedCourse: course)
                .preferredColorScheme(.dark)
        }
        .overlay {
            if deepLinkLoading {
                ZStack {
                    Color.black.opacity(0.55).ignoresSafeArea()
                    ProgressView("Anlage wird gesucht …")
                        .padding(24)
                        .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 16))
                }
                .transition(.opacity)
            }
        }
        .alert(
            "Anlage nicht gefunden",
            isPresented: Binding(
                get: { deepLinkFehler != nil },
                set: { if !$0 { deepLinkFehler = nil } }
            )
        ) {
            Button("OK", role: .cancel) {
                Haptics.tap()
                deepLinkFehler = nil
            }
        } message: {
            Text(deepLinkFehler ?? "")
        }
        // Mitteilung „Du stehst am Platz" angetippt
        .onReceive(NotificationCenter.default.publisher(for: .openCourseFromNotification)) { note in
            guard let url = note.object as? URL else { return }
            Task { await handleDeepLink(url) }
        }
        // Empfehlung aus den Tipps → zum Training-Tab wechseln
        .onReceive(NotificationCenter.default.publisher(for: .openTraining)) { _ in
            selectedTab = 1
        }
        // Minigolfrunde über das gehaltene Kreuz verlassen → Home. Dort steht
        // das Banner, das zurück in die Runde führt.
        .onReceive(NotificationCenter.default.publisher(for: .minigolfRoundLeft)) { _ in
            scannedMinigolfCourse = nil
            selectedTab = 0
        }
    }

    /// Ab iOS 18 mit der `Tab`-API – nur damit greift unter iOS 26 das
    /// Einklappen der Leiste beim Scrollen. Darunter die bisherige Form.
    @ViewBuilder
    private var tabs: some View {
        if #available(iOS 18.0, *) {
            TabView(selection: $selectedTab) {
                Tab("Home", systemImage: "house.fill", value: 0) { HomeView() }
                Tab("Training", systemImage: "figure.golf", value: 1) { TrainingView() }
                // Bei Minigolf-Schwerpunkt belegt Minigolf diesen Tab (siehe unten).
                Tab(isMinigolfFocus ? LocalizedStringKey("Minigolf") : "Regeln",
                    systemImage: isMinigolfFocus ? "flag.2.crossed.fill" : "book.fill",
                    value: 2) { thirdTab }
                Tab("Tipps", systemImage: "lightbulb.fill", value: 3) { TipsView() }
                Tab("Profil", systemImage: "person.fill", value: 4) { ProfileView() }
            }
            .minimizesTabBarOnScroll()
        } else {
            TabView(selection: $selectedTab) {
                HomeView()
                    .tabItem { Label("Home", systemImage: "house.fill") }
                    .tag(0)
                TrainingView()
                    .tabItem { Label("Training", systemImage: "figure.golf") }
                    .tag(1)
                // Bei Minigolf-Schwerpunkt belegt Minigolf diesen Tab. Die
                // Golfregeln bleiben über die Scorekarte einer laufenden Runde
                // erreichbar; das Training bleibt auf Tab 1 (Tipps verlinken
                // dorthin).
                thirdTab
                    .tabItem {
                        isMinigolfFocus
                            ? Label("Minigolf", systemImage: "flag.2.crossed.fill")
                            : Label("Regeln", systemImage: "book.fill")
                    }
                    .tag(2)
                TipsView()
                    .tabItem { Label("Tipps", systemImage: "lightbulb.fill") }
                    .tag(3)
                ProfileView()
                    .tabItem { Label("Profil", systemImage: "person.fill") }
                    .tag(4)
            }
        }
    }

    @ViewBuilder
    private var thirdTab: some View {
        if isMinigolfFocus {
            MinigolfView()
        } else {
            NavigationStack { GolfRulesView() }
        }
    }

    /// QR-Code an der Anlage gescannt: direkt in die Begrüßung. Wer die App
    /// dafür frisch installiert hat, hat den Schwerpunkt noch nicht gewählt –
    /// dann ist Minigolf die passende Antwort und das Golf-Tutorial entfällt.
    /// QR-Code oder Universal Link auswerten.
    ///
    /// Der Katalog gleicht sich von allein nur alle sechs Stunden ab. Eine
    /// Anlage, die die Website vor zehn Minuten freigegeben hat, steht deshalb
    /// oft noch nicht im Zwischenspeicher. Früher endete das stumm: der
    /// Universal Link tat nichts, das eigene Schema landete wortlos auf dem
    /// Home-Tab. Jetzt wird bei einem unbekannten Code einmal erzwungen
    /// nachgeladen, und wenn die Anlage dann immer noch fehlt, sagt die App es.
    @MainActor
    private func handleDeepLink(_ url: URL) async {
        // Golf und Minigolf über dieselbe Auswertung wie im App Clip. Vorher
        // kannte diese Stelle nur Minigolf – ein Golfplatz-Code öffnete die
        // App und tat dann nichts.
        // golftrack.app/einladen/<code> – Einladung eines Freundes einlösen
        if let code = ReferralLink.code(from: url) {
            let result = await ReferralService.shared.claim(code)
            if result == .counted { Haptics.success() }
            referralMessage = ReferralCard.message(for: result)
            return
        }

        // golftrack.app/lobby/<code> bzw. golftrack://lobby/<code>
        if let code = LobbyJoinLink.code(from: url) {
            Haptics.success()
            if !hasChosenAppFocus {
                appFocus = .golf
                hasChosenAppFocus = true
                hasSeenOnboarding = true
            }
            scannedLobby = LobbyJoinLink(code: code)
            return
        }

        guard let link = CourseDeepLink.link(from: url) else {
            // golftrack://home  → Home-Tab öffnen
            // golftrack://shottracker → Home-Tab + Runde fortsetzen
            // golftrack://platzreife → Home-Tab + Platzreife lernen (z. B. aus
            // der eigenen Produktseite im App Store)
            if url.scheme == CourseDeepLink.scheme {
                selectedTab = 0
                if url.host == "shottracker" {
                    NotificationCenter.default.post(name: .openShotTracker, object: nil)
                } else if url.host == "platzreife" {
                    PendingNavigation.platzreife = true
                    NotificationCenter.default.post(name: .openPlatzreife, object: nil)
                }
            }
            return
        }

        if open(link) { return }

        deepLinkLoading = true
        await CourseCatalogService.shared.refresh()
        deepLinkLoading = false

        if open(link) { return }

        Haptics.error()
        deepLinkFehler = CourseCatalogService.shared.lastError != nil
            ? "Das Platzverzeichnis ließ sich nicht laden. Prüf die Internetverbindung und scanne den Code noch einmal."
            : "Diese Anlage steht noch nicht im Verzeichnis. Wurde sie gerade erst freigegeben, versuch es in ein paar Minuten noch einmal."
    }

    /// Öffnet den Platz hinter dem Link. `false`, wenn er im Katalog fehlt –
    /// dann lädt der Aufrufer einmal nach und fragt erneut.
    @MainActor
    private func open(_ link: CourseLink) -> Bool {
        switch link.kind {
        case .minigolf:
            guard let entry = CourseCatalogService.shared.minigolfCourse(id: link.slug) else { return false }
            openScanned(entry)
        case .golf:
            guard let entry = CourseCatalogService.shared.golfCourse(slug: link.slug) else { return false }
            openScanned(golf: entry)
        case nil:
            // Kurzform `play.golftrack.app/p/<kennung>` – die Art steht nicht
            // im Link. Die Kennungen sind über beide Arten hinweg eindeutig,
            // also genügt es, der Reihe nach zu suchen.
            if let entry = CourseCatalogService.shared.minigolfCourse(id: link.slug) {
                openScanned(entry)
            } else if let entry = CourseCatalogService.shared.golfCourse(slug: link.slug) {
                openScanned(golf: entry)
            } else {
                return false
            }
        }
        return true
    }

    private func openScanned(_ course: MinigolfCourseEntry) {
        Haptics.success()
        if !hasChosenAppFocus {
            appFocus = .minigolf
            hasChosenAppFocus = true
            hasSeenOnboarding = true
        }
        scannedMinigolfCourse = course
    }

    private func openScanned(golf entry: BundledCourseEntry) {
        Haptics.success()
        if !hasChosenAppFocus {
            appFocus = .golf
            hasChosenAppFocus = true
            hasSeenOnboarding = true
        }
        scannedGolfCourse = storedCourse(for: entry)
    }

    /// Der Platz aus dem Verzeichnis als Eintrag in der eigenen Datenbank.
    ///
    /// Wiedererkannt wird über den Namen – sonst entstünde bei jedem Scan ein
    /// zweiter Eintrag, und die Runden desselben Platzes lägen verstreut.
    @MainActor
    private func storedCourse(for entry: BundledCourseEntry) -> Course {
        Course.stored(for: entry, in: modelContext)
    }

    /// Bestandsinstallationen haben das Tutorial bereits gesehen – die
    /// Schwerpunkt-Auswahl darf ihnen nicht nachträglich vorgesetzt werden.
    private func migrateExistingInstall() {
        if hasSeenOnboarding && !hasChosenAppFocus {
            hasChosenAppFocus = true
        }
    }
}

#Preview {
    ContentView()
        .modelContainer(for: [Course.self, Round.self, HoleScore.self, Shot.self, PlayerHoleScore.self, QuizResult.self, RoundTrack.self, RangeSession.self, RangeShot.self], inMemory: true)
}

private extension View {
    /// Ab iOS 26 schrumpft die Tab-Leiste beim Runterscrollen auf das aktive
    /// Symbol unten links und kommt beim Hochscrollen zurück. Davor gibt es
    /// das Verhalten nicht; die Leiste bleibt wie bisher stehen.
    @ViewBuilder
    func minimizesTabBarOnScroll() -> some View {
        if #available(iOS 26.0, *) {
            self.tabBarMinimizeBehavior(.onScrollDown)
        } else {
            self
        }
    }
}

/// Beitritt zu einer Lobby über QR-Code oder Link.
struct LobbyJoinLink: Identifiable {
    let code: String
    var id: String { code }

    static func code(from url: URL) -> String? {
        let parts = url.pathComponents.filter { $0 != "/" }
        let candidate: String?
        if url.scheme == CourseDeepLink.scheme, url.host == "lobby" {
            candidate = parts.first
        } else if parts.count == 2, parts[0] == "lobby" {
            candidate = parts[1]
        } else {
            candidate = nil
        }
        guard let candidate, candidate.count == 5, candidate.allSatisfy(\.isNumber) else { return nil }
        return candidate
    }
}
