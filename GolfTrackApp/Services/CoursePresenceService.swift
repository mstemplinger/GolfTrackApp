import Combine
import Foundation
import UIKit
import UserNotifications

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

// MARK: - Dienst

/// „Auf dem Platz“: Golfclubs sehen in ihrem Portal, wer gerade eine Runde auf
/// ihrem Platz spielt (Name + aktuelles Loch), und können allen Spielenden eine
/// Nachricht schicken, die als Mitteilung ankommt.
///
/// Nur mit aktiver Einwilligung je Platz – gefragt wird einmal beim Öffnen der
/// Scorekarte, nichts ist vorausgewählt. Mitspieler gehen nur als Anzahl raus.
/// Netzwerkfehler sind Beiwerk: Die Runde läuft immer normal weiter, der
/// Spieler sieht keine Fehlermeldung.
///
/// Die Kennung der Anmeldung ist zugleich ihr Geheimnis – sie wird nirgends
/// protokolliert.
@MainActor
final class CoursePresenceService: ObservableObject {

    static let shared = CoursePresenceService()

    // MARK: Gespeicherter Zustand

    /// Entscheidung des Spielers für einen Platz.
    struct Decision: Codable, Equatable {
        var allowed: Bool
        /// Für die Einstellungen – der Name, den der Club selbst angibt.
        var courseName: String
        /// Der Name, mit dem der Spieler beim Club erscheinen wollte.
        var name: String?
        var decidedAt: Date
    }

    /// Laufende Anmeldung. Es gibt höchstens eine: Gespielt wird immer nur
    /// eine Runde zur Zeit.
    struct Registration: Codable, Equatable {
        let id: String
        let slug: String
        /// Beginn der Runde in Sekunden – zusammen mit `slug` die Kennung der Runde.
        let roundStamp: Int
        let courseName: String
        var hole: Int
        var sentToken: String?
        /// Letzter Lochwechsel bzw. letztes Öffnen der Scorekarte.
        var lastActivity: Date
    }

    /// Die Frage an den Spieler, solange sie offen ist.
    struct ConsentRequest: Identifiable, Equatable {
        let slug: String
        let courseName: String
        var id: String { slug }
    }

    /// Was zum Anmelden über die gerade geöffnete Runde bekannt ist.
    private struct RoundContext: Equatable {
        let slug: String
        let roundStamp: Int
        let holes: Int
        var hole: Int
        let companions: Int
        let fallbackCourseName: String
    }

    private struct PendingDelete: Codable, Equatable {
        let slug: String
        let id: String
    }

    // MARK: Konfiguration

    private static let decisionsKey = "presence.decisions"
    private static let registrationKey = "presence.registration"
    private static let endedRoundsKey = "presence.endedRounds"
    private static let seenMessagesKey = "presence.seenMessages"
    private static let inboxKey = "presence.inbox"
    private static let pushTokenKey = "presence.pushToken"
    private static let pendingDeletesKey = "presence.pendingDeletes"

    /// So viele Nachrichten-IDs merkt sich das Gerät gegen Doppelanzeigen.
    private static let seenLimit = 100
    /// Lebenszeichen höchstens so oft – Öffnen der Scorekarte und Vordergrund
    /// fallen sonst doppelt an.
    private static let heartbeatThrottle: TimeInterval = 20
    /// Erneuter Anmeldeversuch nach einem Fehlschlag frühestens nach dieser Zeit.
    private static let retryThrottle: TimeInterval = 5 * 60
    /// Eine Anmeldung, an der so lange niemand die Scorekarte geöffnet oder das
    /// Loch gewechselt hat, gilt als liegengeblieben (Runde nie abgeschlossen).
    private static let staleAfter: TimeInterval = 6 * 60 * 60

    /// Wohin gesendet wird. In DEBUG lässt sich der Host über die
    /// Umgebungsvariable `GOLFTRACK_API_BASE` ersetzen (z. B.
    /// `http://localhost:3205` für den lokalen Server im Simulator).
    static var apiBase: URL {
        #if DEBUG
        if let raw = ProcessInfo.processInfo.environment["GOLFTRACK_API_BASE"],
           let url = URL(string: raw), url.scheme != nil, url.host != nil {
            return url
        }
        #endif
        return URL(string: "https://golftrack.app")!
    }

    static func endpoint(slug: String, id: String? = nil) -> URL {
        var url = apiBase
            .appendingPathComponent("api")
            .appendingPathComponent("v1")
            .appendingPathComponent("courses")
            .appendingPathComponent(slug)
            .appendingPathComponent("presence")
        if let id { url.appendPathComponent(id) }
        return url
    }

    static var pushEnv: String {
        #if DEBUG
        return "sandbox"
        #else
        return "production"
        #endif
    }

    /// Zweibuchstabiger Sprachcode des Geräts.
    static var languageCode: String {
        let preferred = Locale.preferredLanguages.first ?? "de"
        let code = Locale(identifier: preferred).language.languageCode?.identifier ?? "de"
        return code.count == 2 ? code.lowercased() : "en"
    }

    // MARK: Zustand

    @Published private(set) var decisions: [String: Decision] {
        didSet { Self.save(decisions, forKey: Self.decisionsKey) }
    }

    /// Offene Frage an den Spieler – die Scorekarte zeigt sie als Alert.
    @Published private(set) var consentRequest: ConsentRequest?

    /// Angekommene, noch nicht angezeigte Nachrichten des Clubs.
    @Published private(set) var inbox: [PresenceMessage] {
        didSet { Self.save(inbox, forKey: Self.inboxKey) }
    }

    private var registration: Registration? {
        didSet { Self.save(registration, forKey: Self.registrationKey) }
    }

    private var pushToken: String? {
        didSet { UserDefaults.standard.set(pushToken, forKey: Self.pushTokenKey) }
    }

    /// Die Scorekarte, die gerade offen ist.
    private var visibleRound: RoundContext?
    private var isRegistering = false
    private var lastContact: Date?
    private var lastRegisterAttempt: Date?
    /// Runden, die abgeschlossen oder gelöscht wurden, während womöglich noch
    /// eine Anmeldung unterwegs war.
    private var endedThisSession: Set<Int> = []
    private var holeTask: Task<Void, Never>?
    private var activeObserver: NSObjectProtocol?

    private let session: URLSession = {
        let config = URLSessionConfiguration.ephemeral
        config.timeoutIntervalForRequest = 8
        config.timeoutIntervalForResource = 15
        config.waitsForConnectivity = false
        config.urlCache = nil
        return URLSession(configuration: config)
    }()

    private init() {
        decisions = Self.load([String: Decision].self, forKey: Self.decisionsKey) ?? [:]
        inbox = Self.load([PresenceMessage].self, forKey: Self.inboxKey) ?? []
        registration = Self.load(Registration.self, forKey: Self.registrationKey)
        pushToken = UserDefaults.standard.string(forKey: Self.pushTokenKey)

        // App kommt in den Vordergrund → Lebenszeichen und Nachrichten holen.
        activeObserver = NotificationCenter.default.addObserver(
            forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main
        ) { _ in
            Task { @MainActor in await CoursePresenceService.shared.heartbeat() }
        }
    }

    // MARK: Start der App

    /// Beim Start: Hat der Spieler irgendwo zugestimmt, den Push-Token holen
    /// (er kann sich ändern; Apple empfiehlt das bei jedem Start).
    func registerForPushIfConsented() {
        guard decisions.values.contains(where: \.allowed) else { return }
        UIApplication.shared.registerForRemoteNotifications()
    }

    /// Aus `didRegisterForRemoteNotificationsWithDeviceToken`.
    func updatePushToken(_ hex: String) {
        let token = hex.lowercased()
        guard !token.isEmpty else { return }
        pushToken = token
        // Läuft gerade die Anmeldung, reicht `register` den Token danach nach.
        guard !isRegistering, let registration, registration.sentToken != token else { return }
        Task { await update(PresenceUpdateBody(pushToken: token, pushEnv: Self.pushEnv)) }
    }

    // MARK: Runde

    /// Kennung der Runde: ihr Beginn in Sekunden. Bleibt beim Wiederöffnen
    /// gleich, unterscheidet aber jede neue Runde.
    static func roundStamp(for round: Round) -> Int {
        Int(round.date.timeIntervalSince1970)
    }

    /// Mitspieler auf **diesem** Handy – nur die Anzahl. Lobby-Freunde spielen
    /// auf ihrem eigenen iPhone und zählen deshalb nicht mit.
    static func companionCount(for round: Round) -> Int {
        let names = round.otherPlayerNames
        let lobbyIDs = round.lobbyMemberIDs
        let local = names.indices.filter { $0 >= lobbyIDs.count || lobbyIDs[$0].isEmpty }.count
        return min(max(local, 0), PresenceRegisterBody.maxCompanions)
    }

    /// Anmeldung für eine Runde – der Name kommt vom Spieler, die Runde liefert
    /// nur Lochzahlen und die Anzahl der Mitspieler.
    static func registerBody(for round: Round, name: String, hole: Int,
                             pushToken: String?, lang: String) -> PresenceRegisterBody? {
        PresenceRegisterBody(name: name,
                             holes: holeCount(for: round),
                             hole: hole,
                             companions: companionCount(for: round),
                             pushToken: pushToken,
                             pushEnv: pushEnv,
                             lang: lang)
    }

    private static func holeCount(for round: Round) -> Int {
        let fromScores = round.holeScores.count
        return fromScores > 0 ? fromScores : (round.course?.numberOfHoles ?? 18)
    }

    /// Scorekarte einer Runde geöffnet: weiter melden, anmelden oder – einmal
    /// je Platz – fragen.
    func scorecardOpened(round: Round, hole: Int) async {
        guard !round.isComplete else { return }
        let stamp = Self.roundStamp(for: round)
        let slug = RoundStatsService.catalogSlug(for: round)
        endedThisSession.remove(stamp)

        let context = slug.map {
            RoundContext(slug: $0,
                         roundStamp: stamp,
                         holes: Self.holeCount(for: round),
                         hole: hole,
                         companions: Self.companionCount(for: round),
                         fallbackCourseName: round.course?.name ?? "")
        }
        // Schon jetzt setzen: Lochwechsel während der folgenden Anfragen zählen.
        visibleRound = context

        // Eine andere Runde ist dran → die alte Anmeldung ist überholt. (Ein
        // vorübergehend nicht auflösbarer Platz derselben Runde zählt nicht.)
        if let registration,
           registration.roundStamp != stamp || (slug != nil && registration.slug != slug) {
            await unregister()
        }
        guard let slug, let context else { return }

        if var registration {
            // Dieselbe Runde wieder geöffnet: weiter melden statt neu anmelden.
            registration.lastActivity = .now
            self.registration = registration
            var body = PresenceUpdateBody()
            if let hole = visibleRound?.hole, registration.hole != hole { body.hole = hole }
            await update(body)
            return
        }
        guard !endedRounds.contains(Self.endedKey(slug: slug, stamp: stamp)) else { return }

        switch decisions[slug]?.allowed {
        case true?:
            await register(context)
        case false?:
            return
        case nil:
            guard consentRequest == nil,
                  let status = await fetchStatus(slug: slug), status.enabled,
                  decisions[slug] == nil,
                  visibleRound?.roundStamp == stamp else { return }
            let name = status.courseName?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
            consentRequest = ConsentRequest(slug: slug,
                                            courseName: name.isEmpty ? context.fallbackCourseName : name)
        }
    }

    /// Scorekarte geschlossen (Runde pausiert). Die Anmeldung bleibt bestehen –
    /// wer zurückkommt, spielt dieselbe Runde weiter.
    func scorecardClosed(round: Round) {
        guard visibleRound?.roundStamp == Self.roundStamp(for: round) else { return }
        visibleRound = nil
        holeTask?.cancel()
        // Unbeantwortete Frage verfällt – beim nächsten Öffnen kommt sie wieder.
        consentRequest = nil
    }

    /// Lochwechsel. Kurz gesammelt, damit schnelles Durchblättern nicht für
    /// jedes Loch eine Anfrage auslöst.
    func holeChanged(round: Round, hole: Int) {
        guard var visible = visibleRound, visible.roundStamp == Self.roundStamp(for: round) else { return }
        visible.hole = hole
        visibleRound = visible
        if var registration, registration.roundStamp == visible.roundStamp {
            registration.lastActivity = .now
            self.registration = registration
        }
        holeTask?.cancel()
        holeTask = Task { [weak self] in
            try? await Task.sleep(for: .seconds(2))
            guard !Task.isCancelled else { return }
            await self?.syncVisibleRound()
        }
    }

    /// Runde abgeschlossen oder gelöscht → Anmeldung beenden.
    func roundEnded(_ round: Round) {
        let stamp = Self.roundStamp(for: round)
        endedThisSession.insert(stamp)
        if visibleRound?.roundStamp == stamp {
            visibleRound = nil
            holeTask?.cancel()
            consentRequest = nil
        }
        guard registration?.roundStamp == stamp else { return }
        Task { await unregister() }
    }

    // MARK: Einwilligung

    /// Antwort auf die Frage. Ohne Namen gibt es keine Anmeldung – dann bleibt
    /// die Frage unbeantwortet und kommt beim nächsten Öffnen wieder.
    /// `request` kommt vom Alert selbst: Je nach Ablauf hat SwiftUI die offene
    /// Frage schon zurückgesetzt, wenn der Knopf seine Aktion ausführt.
    func answerConsent(_ request: ConsentRequest, allow: Bool, name: String) {
        if consentRequest?.slug == request.slug { consentRequest = nil }
        guard decisions[request.slug] == nil else { return }
        let clean = PresenceRegisterBody.cleanName(name)
        if allow && clean == nil { return }
        decisions[request.slug] = Decision(allowed: allow,
                                           courseName: request.courseName,
                                           name: allow ? clean : nil,
                                           decidedAt: .now)
        guard allow else { return }
        Task {
            await requestPushPermission()
            if let visible = visibleRound, visible.slug == request.slug {
                await register(visible)
            }
        }
    }

    /// Frage ohne Antwort geschlossen (z. B. Scorekarte verlassen).
    func dismissConsentRequest() {
        consentRequest = nil
    }

    /// Schalter in den Einstellungen.
    func setAllowed(_ allowed: Bool, slug: String) {
        guard var decision = decisions[slug], decision.allowed != allowed else { return }
        decision.allowed = allowed
        decision.decidedAt = .now
        decisions[slug] = decision
        if allowed {
            lastRegisterAttempt = nil
            Task {
                await requestPushPermission()
                await syncVisibleRound()
            }
        } else if registration?.slug == slug {
            Task { await unregister() }
        }
    }

    struct DecisionEntry: Identifiable, Equatable {
        let slug: String
        let decision: Decision
        var id: String { slug }
    }

    /// Für die Einstellungen: alle Plätze mit gespeicherter Entscheidung.
    var sortedDecisions: [DecisionEntry] {
        decisions
            .map { DecisionEntry(slug: $0.key, decision: $0.value) }
            .sorted { $0.decision.courseName.localizedStandardCompare($1.decision.courseName) == .orderedAscending }
    }

    // MARK: Nachrichten

    /// Nachricht angezeigt und bestätigt.
    func acknowledgeMessage(_ id: String) {
        inbox.removeAll { $0.id == id }
    }

    /// Push kommt im Vordergrund an: `true`, wenn das System sie als Banner
    /// zeigen soll – also wenn sie nicht schon als Alert in der Scorekarte lief.
    /// Danach gilt sie als gesehen; ein noch wartender Alert entfällt.
    func takeOverForegroundPush(_ id: String) -> Bool {
        let shownAsAlert = seenMessageIDs.contains(id) && !inbox.contains { $0.id == id }
        markMessageSeen(id)
        return !shownAsAlert
    }

    /// Push im Vordergrund oder angetippt: Das System hat sie schon gezeigt –
    /// kein zweiter Hinweis in der Scorekarte.
    func markMessageSeen(_ id: String) {
        guard !id.isEmpty else { return }
        var seen = seenMessageIDs
        if !seen.contains(id) {
            seen.append(id)
            seenMessageIDs = seen
        }
        inbox.removeAll { $0.id == id }
    }

    private func receive(_ messages: [PresenceMessage], courseName: String) {
        guard !messages.isEmpty else { return }
        var seen = seenMessageIDs
        var fresh: [PresenceMessage] = []
        for var message in messages where !seen.contains(message.id) {
            guard !message.text.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty else { continue }
            seen.append(message.id)
            message.courseName = courseName
            fresh.append(message)
        }
        seenMessageIDs = seen
        if !fresh.isEmpty { inbox.append(contentsOf: fresh) }
    }

    private var seenMessageIDs: [String] {
        get { UserDefaults.standard.stringArray(forKey: Self.seenMessagesKey) ?? [] }
        set { UserDefaults.standard.set(Array(newValue.suffix(Self.seenLimit)), forKey: Self.seenMessagesKey) }
    }

    /// Club-Nachrichten, die als Push schon in der Mitteilungszentrale liegen
    /// (im Hintergrund angekommen), als gesehen merken.
    private func markDeliveredMessagesSeen() async {
        let delivered = await UNUserNotificationCenter.current().deliveredNotifications()
        let ids = delivered.compactMap { Self.presenceMessageID(in: $0.request.content.userInfo) }
        for id in ids { markMessageSeen(id) }
    }

    /// `presenceMessage.id` aus einer Push-Mitteilung des Servers.
    nonisolated static func presenceMessageID(in userInfo: [AnyHashable: Any]) -> String? {
        guard let payload = userInfo["presenceMessage"] as? [String: Any],
              let id = payload["id"] as? String, !id.isEmpty else { return nil }
        return id
    }


    // MARK: Ablauf

    /// App im Vordergrund (und regelmäßig, solange die Scorekarte offen ist).
    func heartbeat() async {
        await flushPendingDeletes()
        await markDeliveredMessagesSeen()
        guard let registration else {
            // Anmeldung beim ersten Versuch gescheitert (kein Netz am ersten
            // Abschlag)? Dann jetzt noch einmal.
            await syncVisibleRound()
            return
        }
        // Liegengeblieben: Runde nie abgeschlossen und seit Stunden nicht angefasst.
        let isVisible = visibleRound?.roundStamp == registration.roundStamp
        if !isVisible, Date.now.timeIntervalSince(registration.lastActivity) > Self.staleAfter {
            await unregister()
            return
        }
        if let lastContact, Date.now.timeIntervalSince(lastContact) < Self.heartbeatThrottle { return }
        var body = PresenceUpdateBody()
        if isVisible, let hole = visibleRound?.hole, hole != registration.hole { body.hole = hole }
        await update(body)
    }

    /// Bringt die Anmeldung auf den Stand der offenen Scorekarte.
    private func syncVisibleRound() async {
        guard let visible = visibleRound else { return }
        if let registration {
            guard registration.roundStamp == visible.roundStamp, registration.slug == visible.slug,
                  registration.hole != visible.hole else { return }
            await update(PresenceUpdateBody(hole: visible.hole))
            return
        }
        guard decisions[visible.slug]?.allowed == true,
              !endedRounds.contains(Self.endedKey(slug: visible.slug, stamp: visible.roundStamp)) else { return }
        if let lastRegisterAttempt, Date.now.timeIntervalSince(lastRegisterAttempt) < Self.retryThrottle { return }
        await register(visible)
    }

    private func register(_ context: RoundContext) async {
        guard !isRegistering, registration == nil else { return }
        isRegistering = true
        defer { isRegistering = false }
        lastRegisterAttempt = .now

        let decision = decisions[context.slug]
        guard decision?.allowed == true else { return }
        let storedName = UserDefaults.standard.string(forKey: "playerName") ?? ""
        guard let body = PresenceRegisterBody(name: decision?.name ?? storedName,
                                              holes: context.holes,
                                              hole: visibleRound?.roundStamp == context.roundStamp
                                                  ? (visibleRound?.hole ?? context.hole) : context.hole,
                                              companions: context.companions,
                                              pushToken: pushToken,
                                              pushEnv: Self.pushEnv,
                                              lang: Self.languageCode),
              let data = try? JSONEncoder().encode(body) else { return }

        struct Reply: Decodable { let id: String? }
        guard case .success(let replyData) = await send("POST", Self.endpoint(slug: context.slug), body: data),
              let reply = try? JSONDecoder().decode(Reply.self, from: replyData) else { return }
        // `id: null`: Der Platz hat „Auf dem Platz“ nicht (mehr) eingeschaltet.
        guard let id = reply.id, !id.isEmpty else { return }

        // Während der Anfrage widerrufen, die Runde beendet oder eine andere
        // geöffnet? Gleich wieder abmelden.
        let otherRoundOpened = visibleRound.map { $0.roundStamp != context.roundStamp } ?? false
        let stillWanted = decisions[context.slug]?.allowed == true
            && !endedThisSession.contains(context.roundStamp)
            && !otherRoundOpened
        guard stillWanted else {
            await delete(slug: context.slug, id: id)
            return
        }

        registration = Registration(id: id,
                                    slug: context.slug,
                                    roundStamp: context.roundStamp,
                                    courseName: decision?.courseName ?? context.fallbackCourseName,
                                    hole: body.hole,
                                    sentToken: body.pushToken,
                                    lastActivity: .now)
        lastContact = .now

        // Token oder Loch haben sich während der Anfrage geändert → nachreichen.
        var followUp = PresenceUpdateBody()
        if let pushToken, pushToken != body.pushToken {
            followUp.pushToken = pushToken
            followUp.pushEnv = Self.pushEnv
        }
        if let visible = visibleRound, visible.roundStamp == context.roundStamp, visible.hole != body.hole {
            followUp.hole = visible.hole
        }
        if followUp != PresenceUpdateBody() { await update(followUp) }
    }

    private func update(_ body: PresenceUpdateBody) async {
        guard let current = registration,
              let data = try? JSONEncoder().encode(body) else { return }
        let outcome = await send("PATCH", Self.endpoint(slug: current.slug, id: current.id), body: data)
        switch outcome {
        case .gone:
            // Betreiber hat abgeschaltet o. Ä. – für diese Runde nicht neu anmelden.
            guard registration?.id == current.id else { return }
            registration = nil
            inbox.removeAll()
            markEnded(slug: current.slug, stamp: current.roundStamp)
        case .success(let replyData):
            lastContact = .now
            if var latest = registration, latest.id == current.id {
                if let hole = body.hole { latest.hole = hole }
                if let token = body.pushToken { latest.sentToken = token }
                registration = latest
            }
            struct Reply: Decodable { let messages: [PresenceMessage]? }
            if let reply = try? JSONDecoder().decode(Reply.self, from: replyData),
               let messages = reply.messages, !messages.isEmpty {
                // Was schon als Push in der Mitteilungszentrale liegt, hat der
                // Spieler gesehen (oder sieht es dort) – kein zweiter Alert.
                await markDeliveredMessagesSeen()
                receive(messages, courseName: current.courseName)
            }
        case .failed:
            break
        }
    }

    /// Anmeldung beenden. Gelingt das DELETE nicht, wird es später wiederholt –
    /// vergessen wird die Anmeldung auf dem Gerät sofort. Ein erneutes Anmelden
    /// derselben Runde (Schalter wieder an, Runde wieder geöffnet) bleibt möglich.
    private func unregister() async {
        guard let current = registration else { return }
        registration = nil
        lastContact = nil
        inbox.removeAll()
        await delete(slug: current.slug, id: current.id)
    }

    private func delete(slug: String, id: String) async {
        switch await send("DELETE", Self.endpoint(slug: slug, id: id)) {
        case .success, .gone:
            break
        case .failed:
            var pending = pendingDeletes
            let entry = PendingDelete(slug: slug, id: id)
            if !pending.contains(entry) { pending.append(entry) }
            pendingDeletes = Array(pending.suffix(10))
        }
    }

    private func flushPendingDeletes() async {
        let pending = pendingDeletes
        guard !pending.isEmpty else { return }
        pendingDeletes = []
        for entry in pending { await delete(slug: entry.slug, id: entry.id) }
    }

    private var pendingDeletes: [PendingDelete] {
        get { Self.load([PendingDelete].self, forKey: Self.pendingDeletesKey) ?? [] }
        set { Self.save(newValue.isEmpty ? nil : newValue, forKey: Self.pendingDeletesKey) }
    }

    // MARK: Beendete Runden

    /// Runden, deren Anmeldung der Server verworfen hat – für sie wird nicht
    /// erneut angemeldet.
    private var endedRounds: [String] {
        get { UserDefaults.standard.stringArray(forKey: Self.endedRoundsKey) ?? [] }
        set { UserDefaults.standard.set(Array(newValue.suffix(30)), forKey: Self.endedRoundsKey) }
    }

    private static func endedKey(slug: String, stamp: Int) -> String { "\(slug)|\(stamp)" }

    private func markEnded(slug: String, stamp: Int) {
        let key = Self.endedKey(slug: slug, stamp: stamp)
        var ended = endedRounds
        if !ended.contains(key) {
            ended.append(key)
            endedRounds = ended
        }
    }

    // MARK: Server

    private struct Status: Decodable {
        let enabled: Bool
        let courseName: String?
    }

    private func fetchStatus(slug: String) async -> Status? {
        guard case .success(let data) = await send("GET", Self.endpoint(slug: slug)) else { return nil }
        return try? JSONDecoder().decode(Status.self, from: data)
    }

    private func requestPushPermission() async {
        let center = UNUserNotificationCenter.current()
        if await center.notificationSettings().authorizationStatus == .notDetermined {
            _ = try? await center.requestAuthorization(options: [.alert, .sound])
        }
        UIApplication.shared.registerForRemoteNotifications()
    }

    private enum Outcome {
        case success(Data)
        /// 404 – die Anmeldung (bzw. der Platz) existiert nicht.
        case gone
        case failed
    }

    private func send(_ method: String, _ url: URL, body: Data? = nil) async -> Outcome {
        var request = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 8)
        request.httpMethod = method
        request.setValue("application/json", forHTTPHeaderField: "Accept")
        if let body {
            request.httpBody = body
            request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        }
        do {
            let (data, response) = try await session.data(for: request)
            switch (response as? HTTPURLResponse)?.statusCode ?? 0 {
            case 200..<300: return .success(data)
            case 404: return .gone
            default: return .failed
            }
        } catch {
            return .failed
        }
    }

    // MARK: Speicher

    private static func load<T: Decodable>(_ type: T.Type, forKey key: String) -> T? {
        guard let data = UserDefaults.standard.data(forKey: key) else { return nil }
        return try? JSONDecoder().decode(type, from: data)
    }

    private static func save<T: Encodable>(_ value: T?, forKey key: String) {
        guard let value, let data = try? JSONEncoder().encode(value) else {
            UserDefaults.standard.removeObject(forKey: key)
            return
        }
        UserDefaults.standard.set(data, forKey: key)
    }
}
