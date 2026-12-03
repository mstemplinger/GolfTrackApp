import SwiftUI

/// Die Zählkarte und das Ergebnis – der Teil, den auch der App Clip zeigt.
///
/// Was im Clip fehlt, steht hinter `#if !APPCLIP`:
/// - **Werbung**, weil Apple sie dort untersagt (Richtlinie 2.5.16(a)). An
///   ihrer Stelle stehen dort die Hinweise der Anlage (`CourseHintRotatingCard`).
/// - **Watch-Abgleich**, weil ein Clip keine Uhr-Gegenstelle hat und
///   `WatchConnectivity` dort nichts zu suchen hat.
///
/// Das Flag setzt das Clip-Ziel in `SWIFT_ACTIVE_COMPILATION_CONDITIONS`.
///
/// Aufbau und Verhalten entsprechen der Zählkarte im Browser
/// (`web/src/components/WebScorecard.tsx`, `Scoring`): große Bahnnummer,
/// Bahnleiste, Erklärung für Plus und Minus auf der ersten Bahn und die
/// Rückfrage, wenn auf einer Bahn noch jemand bei 0 steht. Wer den Code am
/// Abschlag scannt, soll nicht merken, auf welchem Weg er gerade zählt.

// MARK: - Scoring

struct MinigolfScoringView: View {
    let config: MinigolfConfig
    @State private var scores: [[Int]]
    @State private var currentHole = 0
    @State private var showResults = false
    @State private var challenges: [MinigolfChallenge]
    @State private var showChallenges = false
    /// Beginn dieser Sitzung – nur für eine frisch gestartete Runde bekannt.
    /// Nach dem Fortsetzen ist die Dauer nicht belastbar und bleibt leer.
    @State private var startedAt: Date?
    /// Bahn, auf der „Weiter“ trotz Lücke schon einmal gedrückt wurde. Der
    /// erste Druck zeigt, wo etwas fehlt, der zweite geht weiter – die Warnung
    /// gilt nur für diese eine Bahn.
    @State private var warnedHole: Int?
    /// Woher die neue Bahn hereingleitet: +1 von rechts (weiter), −1 von links.
    @State private var slideDirection: Double = 1
    /// Beginn der Runde auch über das Fortsetzen hinweg – nur für die
    /// Restspielzeit einer Anlage mit Zeitfenster.
    @State private var roundStartedAt: Date?
    /// Antwort auf die Frage vor der ersten Bahn: `nil` = noch nicht gefragt.
    @State private var consent: Bool?
    @State private var report: MinigolfReportState
    /// Dankeschön mit dem Code dieser Runde – kommt vom Server nach dem Teilen.
    @State private var prize: MinigolfPrize?
    /// Kennung der angemeldeten Live-Runde – nur nach „Ja“ an einer Anlage
    /// mit Dankeschön. Damit sieht der Betreiber die Gruppe unter „Gerade auf
    /// der Anlage“, und der Code am Ende gehört genau zu dieser Runde.
    @State private var liveID: String?
    @State private var showHouseRules = false
    /// Einstellungen der Runde hinter dem Zahnrad oben rechts.
    @State private var showSettings = false
    /// „Auf dem Platz“: Macht die Anlage mit? Erst nach der Abfrage bekannt.
    @State private var presenceOffer: MinigolfPresenceClient.Offer?
    /// Antwort auf „Für die Anlage sichtbar sein?“ – `nil` = nicht gefragt.
    @State private var presenceAllowed: Bool?
    /// Name, den die Anlage sieht.
    @State private var presenceName: String
    /// Zuletzt an die Anlage übermittelter Name – zum Erkennen von Änderungen.
    @State private var sentPresenceName: String?
    /// Kennung der Anmeldung bei der Anlage.
    @State private var presenceID: String?
    /// Nachrichten der Anlage, die noch angezeigt werden müssen.
    @State private var clubMessages: [PresenceMessage] = []
    /// Runde im Ergebnis beendet – danach nur noch Speichern & Schließen.
    @State private var roundEnded: Bool
    /// Kurzer Hinweis „Kreuz gedrückt halten“ nach einem zu kurzen Tipp.
    @State private var showLeaveHint = false
    /// Zählt jeden zu kurzen Tipp – startet die Anzeigedauer neu.
    @State private var leaveHintTap = 0
    @Environment(\.dismiss) private var dismiss
    @Environment(\.accessibilityReduceMotion) private var reduceMotion
    #if !APPCLIP
    /// Zuletzt mit der Watch abgeglichener Zustand – verhindert Echo-Schleifen
    @State private var lastSynced: MinigolfSyncState?
    @ObservedObject private var wc = WatchConnectivityManager.shared
    #endif

    init(config: MinigolfConfig) {
        self.config = config
        _scores = State(initialValue:
            config.initialScores
                ?? Array(repeating: Array(repeating: 0, count: config.numberOfHoles),
                         count: config.playerNames.count)
        )
        let isFresh = config.initialScores == nil
        // Eine frische Runde beginnt an der ersten Bahn der Reihenfolge – mit
        // freier Startbahn und gesperrten Bahnen ist das nicht unbedingt Bahn 1.
        // Eine fortgesetzte beginnt dort, wo sie stand.
        _currentHole = State(initialValue: isFresh ? (config.playOrder.first ?? 0) : config.initialHole)
        _challenges = State(initialValue: config.challenges)
        _startedAt = State(initialValue: isFresh ? Date() : nil)
        let resumed = config.resumedRoundState
        _roundStartedAt = State(initialValue: isFresh ? Date() : resumed?.startedAt)
        // Fortgesetzte Runden werden nicht mitten im Spiel gefragt: Ohne
        // Antwort gilt „Nein“ – einschalten lässt es sich über das Zahnrad.
        _consent = State(initialValue: isFresh ? nil : (resumed?.consent ?? false))
        _report = State(initialValue: resumed?.reported == true ? .done : .idle)
        _prize = State(initialValue: resumed?.prize)
        _liveID = State(initialValue: resumed?.liveID)
        _presenceAllowed = State(initialValue: isFresh ? nil : (resumed?.presenceAllowed ?? false))
        _presenceName = State(initialValue: resumed?.presenceName ?? Self.suggestedName(config.playerNames))
        _sentPresenceName = State(initialValue: resumed?.presenceID == nil ? nil : resumed?.presenceName)
        _presenceID = State(initialValue: resumed?.presenceID)
        _roundEnded = State(initialValue: resumed?.ended ?? false)
    }

    /// Vorschlag für den Namen, den die Anlage sieht: der erste Spieler –
    /// außer er heißt nur „Spieler 1“.
    static func suggestedName(_ names: [String]) -> String {
        guard let first = names.first?.trimmingCharacters(in: .whitespacesAndNewlines),
              first != String(localized: "Spieler \(1)") else { return "" }
        return first
    }

    /// Höchster Wert des Zählers – mit Hausregel Höchstschläge + 1.
    private var counterMax: Int { config.strokeCap }
    /// Gefragt wird nur an einer Anlage aus dem Verzeichnis und nur bei einer
    /// frisch gestarteten Runde.
    private var asksConsent: Bool { config.courseID != nil && consent == nil }
    /// Zweite Frage: nur, wenn die Anlage „Auf dem Platz“ eingeschaltet hat –
    /// und nur, solange auf dieser Runde noch nichts gezählt ist.
    private var asksPresence: Bool {
        config.courseID != nil && presenceOffer?.enabled == true && presenceAllowed == nil
            && !roundEnded && scores.allSatisfy { $0.allSatisfy { $0 == 0 } }
    }
    private var asksFullScreen: Bool { asksConsent || asksPresence }
    /// Name der Anlage, wie sie selbst ihn angibt.
    private var presenceCourseName: String {
        let name = presenceOffer?.courseName.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return name.isEmpty ? (config.courseName ?? "") : name
    }

    private var playerCount: Int { config.playerNames.count }
    private var holeCount: Int { config.numberOfHoles }
    /// Farben der Anlage – klassisch genau die bisherigen aus `AppTheme`.
    private var style: CourseThemeStyle { config.theme.style }

    /// Alle Bahnen der Runde in Spielreihenfolge (ab der Startbahn) – für
    /// Bahnleiste und Blättern. Gesperrte Bahnen bleiben darin stehen und
    /// zeigen nur „nicht verfügbar“, statt einfach zu verschwinden.
    private var order: [Int] { config.route }
    /// Gesperrte Bahnen (0-basiert) – ohne Zähler, ohne Warnung.
    private var closed: Set<Int> { config.closedLanes }
    private var isClosedLane: Bool { closed.contains(currentHole) }
    /// Stelle der laufenden Bahn in der Reihenfolge.
    private var position: Int { order.firstIndex(of: currentHole) ?? 0 }
    private var isLastLane: Bool { position == order.count - 1 }
    /// Erste und letzte offene Bahn. Ab der letzten offenen ist die Runde
    /// fertig – auch wenn danach noch gesperrte kommen.
    private var firstOpenPosition: Int { order.firstIndex { !closed.contains($0) } ?? 0 }
    private var lastOpenPosition: Int { order.lastIndex { !closed.contains($0) } ?? max(order.count - 1, 0) }
    /// Wie vielte offene Bahn gerade dran ist (1 = erste) – für die
    /// Live-Anzeige im Betreiber-Portal („Bahn x von y“).
    private var livePosition: Int {
        max(1, order.prefix(position + 1).filter { !closed.contains($0) }.count)
    }

    /// Wer auf dieser Bahn noch bei 0 steht, hat nichts eingetragen – jede
    /// Bahn braucht mindestens einen Schlag. Gesperrte Bahnen zählen nicht.
    private var missing: [Bool] {
        (0..<playerCount).map { !isClosedLane && scores[$0][currentHole] == 0 }
    }
    private var isWarning: Bool { warnedHole == currentHole && missing.contains(true) }

    /// Erste Bahn und sonst noch nirgends etwas gezählt. Die Erklärung bleibt
    /// die ganze Bahn über stehen – verschwände sie beim ersten Tipp, sprängen
    /// die Karten unter dem Finger nach oben.
    private var nothingCountedYet: Bool {
        !isClosedLane && position == firstOpenPosition && scores.allSatisfy { row in
            row.indices.allSatisfy { row[$0] == 0 || $0 == currentHole }
        }
    }

    /// Fertig ist eine Bahn, wenn alle Spieler etwas eingetragen haben.
    private var lanesDone: [Bool] {
        order.map { lane in
            !closed.contains(lane) && scores.allSatisfy { $0.indices.contains(lane) && $0[lane] > 0 }
        }
    }

    private func total(for player: Int) -> Int {
        scores[player].reduce(0, +)
    }

    /// Platz eines Spielers, 0 = vorn. Gleich viele Schläge, gleicher Platz:
    /// Zwei mit je 1 Schlag sind beide Erste, der Nächste ist Dritter. Wertet
    /// die Anlage Asse, liegt bei Gleichstand vorn, wer mehr Einer hat.
    private func place(of player: Int) -> Int {
        let places = MinigolfGameRules.places(scores: scores, tieBreak: config.rules.tieBreak)
        return player < places.count ? places[player] : 0
    }

    var body: some View {
        Group {
            if asksConsent {
                RoundStatsConsentAsk(rewardText: config.rules.rewardText,
                                     rewardValidity: config.rules.reward.validFor,
                                     onAnswer: answerConsent)
                .transition(.opacity)
            } else if asksPresence {
                MinigolfPresenceAsk(courseName: presenceCourseName,
                                    name: $presenceName,
                                    onAnswer: answerPresence)
                .transition(.opacity)
            } else {
                scoringContent
            }
        }
        // Die Fragen füllen den ganzen Bildschirm – ohne Leiste und Zurück-Knopf.
        // Den Zurück-Knopf gibt es nie: Hinaus geht es nur über das gehaltene
        // Kreuz (`HoldToLeaveButton`), damit niemand aus Versehen herausfällt.
        .toolbar(asksFullScreen ? .hidden : .visible, for: .navigationBar)
        .navigationBarBackButtonHidden(true)
        .environment(\.courseTheme, config.theme)
        // „Auf dem Platz“: Macht die Anlage mit? Gefragt wird erst danach.
        .task { await loadPresenceOffer() }
        // Lebenszeichen einmal je Minute, solange die Zählkarte offen ist –
        // so kommen auch Nachrichten der Anlage an.
        .task(id: presenceID) {
            guard presenceID != nil else { return }
            while !Task.isCancelled {
                try? await Task.sleep(for: MinigolfPresenceClient.heartbeatInterval)
                guard !Task.isCancelled else { return }
                await presenceHeartbeat()
            }
        }
        .alert(clubMessages.first.map { Text("Nachricht von \($0.courseName ?? presenceCourseName)") } ?? Text(verbatim: ""),
               isPresented: Binding(get: { !clubMessages.isEmpty },
                                    set: { if !$0, !clubMessages.isEmpty { clubMessages.removeFirst() } })) {
            Button("OK") {}
        } message: {
            if let message = clubMessages.first {
                // Als fertiger Text: Der Inhalt kommt vom Betreiber und wird
                // nicht übersetzt, nur die Zeile mit der Uhrzeit.
                Text(verbatim: message.sentTimeText.map { message.text + "\n\n" + String(localized: "Gesendet um \($0)") }
                     ?? message.text)
            }
        }
    }

    private var scoringContent: some View {
        VStack(spacing: 0) {
            holeHeader
            progress
            ScrollView {
                VStack(spacing: 10) {
                    laneInfo

                    if isClosedLane {
                        closedLaneCard
                    } else {
                        if nothingCountedYet {
                            Text("Bei jedem Schlag einmal auf + tippen. Vertippt? Mit − zurück.")
                                .font(.subheadline)
                                .foregroundStyle(style.primaryText)
                                .multilineTextAlignment(.center)
                                .frame(maxWidth: .infinity)
                                .padding(.horizontal, 8)
                                .padding(.bottom, 2)
                        }

                        // Beim Bahnwechsel gleiten die Spieler von der Seite herein,
                        // aus der man kommt. Ohne das sah „Weiter“ aus, als sei
                        // nichts passiert – dieselben Karten, wieder 0.
                        VStack(spacing: 10) {
                            ForEach(0..<playerCount, id: \.self) { i in
                                playerCard(for: i)
                            }
                        }
                        .keyframeAnimator(initialValue: 0.0, trigger: currentHole) { content, away in
                            content
                                .offset(x: slideDirection * 32 * away)
                                .opacity(1 - away)
                        } keyframes: { _ in
                            KeyframeTrack {
                                MoveKeyframe(reduceMotion ? 0.0 : 1.0)
                                LinearKeyframe(0.0, duration: 0.26, timingCurve: Self.slideCurve)
                            }
                        }
                    }

                    if challenges.isEmpty {
                        addChallengesButton
                    } else {
                        MinigolfChallengeLiveCard(
                            playerNames: config.playerNames,
                            scores: scores,
                            challenges: challenges,
                            onEdit: { showChallenges = true }
                        )
                    }

                    // Hinweise der Anlage stehen **immer** – in der App wie
                    // im Clip, mit Abo wie ohne. Sie sind keine Werbung,
                    // sondern das, was der Betreiber seinen Gästen sagen will.
                    CourseHintRotatingCard(hints: config.hints, rotation: currentHole)
                    if config.hints.count > 1 {
                        Text("Alle Hinweise der Anlage stehen unter „Ergebnis“ oben rechts.")
                            .font(.caption2)
                            .foregroundStyle(style.secondaryText)
                            .frame(maxWidth: .infinity, alignment: .leading)
                            .padding(.horizontal, 8)
                            .padding(.top, -4)
                    }

                    if !config.rules.houseRules.isEmpty {
                        houseRulesCard
                    }

                    #if !APPCLIP
                    // Werbung dagegen entfällt mit Abo, und im Clip ist sie
                    // ohnehin untersagt (Richtlinie 2.5.16(a)).
                    AdSlotView(placement: .minigolfScoring,
                               courseID: config.courseID,
                               rotation: currentHole)
                    PuttTrainingCard(compact: true)
                    #endif
                }
                .padding()
            }
            bottomNav
        }
        .background(style.bg.ignoresSafeArea())
        // Hinweis nach einem zu kurzen Tipp aufs Kreuz – kommt von oben,
        // bleibt gut zwei Sekunden und geht von selbst.
        .overlay(alignment: .top) {
            if showLeaveHint {
                MinigolfLeaveHint(style: style)
                    .padding(.top, 8)
                    .transition(.move(edge: .top).combined(with: .opacity))
            }
        }
        .task(id: leaveHintTap) {
            guard leaveHintTap > 0 else { return }
            try? await Task.sleep(for: .milliseconds(2500))
            guard !Task.isCancelled else { return }
            withAnimation(.easeInOut(duration: 0.25)) { showLeaveHint = false }
        }
        // Karten in der Liste (Wettkämpfe, Hinweise, Werbung) lesen das Theme mit.
        .environment(\.courseTheme, config.theme)
        // Die Frage nach der Rundenstatistik steht vor der ersten Bahn im
        // Vollbild (`body`). Die Bahnnummer steht groß über der Karte, nicht
        // in der Leiste.
        .navigationBarTitleDisplayMode(.inline)
        .themedNavigationBar(style)
        // Klassisch und im Neon-Theme dunkel – ohne Leuchten auf hellem Grund
        // gäbe es dort nichts zu sehen. Das Abenteuer-Theme ist hell.
        .themedColorScheme(style)
        .toolbar {
            ToolbarItem(placement: .topBarLeading) {
                HoldToLeaveButton(style: style, onTooShort: showLeaveHintNow, onLeave: leaveRound)
            }
            ToolbarItem(placement: .topBarTrailing) {
                Button("Ergebnis") {
                    Haptics.tap()
                    finishAtLastLane()
                }
                    .foregroundStyle(style.resultAction)
            }
            ToolbarItem(placement: .topBarTrailing) {
                Button {
                    Haptics.tap()
                    showSettings = true
                } label: {
                    GearIcon()
                        .stroke(style: StrokeStyle(lineWidth: 1.8, lineCap: .round, lineJoin: .round))
                        .frame(width: 22, height: 22)
                        .neonGlow(style.ace, radius: 5, isOn: style.isNeon)
                        .contentShape(Rectangle())
                }
                .foregroundStyle(style.isThemed ? style.ace : AppTheme.gold)
                .accessibilityLabel(Text("Einstellungen"))
            }
        }
        .sheet(isPresented: $showResults) {
            MinigolfResultsView(
                playerNames: config.playerNames,
                numberOfHoles: holeCount,
                scores: scores,
                challenges: challenges,
                onFinish: finishGame,
                courseName: config.courseName,
                date: Date(),
                tieBreak: config.rules.tieBreak,
                pars: config.pars,
                closedLanes: config.closedLanes,
                hints: config.hints,
                maxStrokes: config.maxStrokes,
                houseRules: config.rules.houseRules,
                roundEnd: MinigolfRoundEnd(
                    isEnded: roundEnded,
                    lanesMissing: lanesMissing,
                    report: report,
                    waitsForPrize: consent == true && config.rules.rewardText != nil,
                    prize: prize,
                    onEnd: endRound,
                    onRetry: sendReport
                )
            )
            // Sheets bekommen die Umgebung nicht in jedem Fall mit – lieber
            // ausdrücklich weiterreichen. Ein Sheet ist eine eigene
            // Darstellung, hell oder dunkel muss es selbst sagen.
            .environment(\.courseTheme, config.theme)
            .themedColorScheme(style)
        }
        .sheet(isPresented: $showSettings) {
            MinigolfRoundSettingsSheet(
                courseName: config.courseID == nil ? nil : presenceCourseName,
                sharesAnonymously: Binding(get: { consent == true }, set: setConsent),
                alreadyReported: report == .done,
                rewardText: config.rules.rewardText,
                presenceOffered: presenceOffer?.enabled == true || presenceID != nil,
                isVisible: Binding(get: { presenceAllowed == true }, set: setPresenceAllowed),
                name: $presenceName,
                onNameCommit: commitPresenceName,
                challenges: $challenges
            )
            .environment(\.courseTheme, config.theme)
            .themedColorScheme(style)
        }
        .sheet(isPresented: $showChallenges) {
            MinigolfChallengeSheet(selection: $challenges)
                .environment(\.courseTheme, config.theme)
                .themedColorScheme(style)
        }
        .onAppear { persist(); pushToWatch() }
        #if DEBUG
        // Screenshots ohne Tippen (siehe `HomeView.openDebugScreen`): das
        // Ergebnis, oder „Weiter“ einmal gedrückt, während jemand bei 0 steht.
        .task {
            let target = ProcessInfo.processInfo.environment["GOLFTRACK_OPEN"]
            guard target == "minigolfResults" || target == "minigolfWarning" else { return }
            try? await Task.sleep(for: .milliseconds(700))
            if target == "minigolfResults" { showResults = true } else { advance() }
        }
        #endif
        .onChange(of: scores) { persist(); pushToWatch() }
        .onChange(of: currentHole) { persist(); pushToWatch() }
        .onChange(of: consent) { persist() }
        .onChange(of: report) { persist() }
        .onChange(of: prize) { persist() }
        .onChange(of: liveID) { persist(); reportLiveLane() }
        .onChange(of: livePosition) { reportLiveLane() }
        // Nach dem Fortsetzen (oder Rückkehr in die App) gleich ein Lebenszeichen.
        .onAppear { reportLiveLane() }
        .onChange(of: challenges) { persist(); MinigolfGameStore.saveChallenges(challenges) }
        .onChange(of: presenceAllowed) { persist() }
        .onChange(of: presenceID) { persist() }
        .onChange(of: roundEnded) { persist() }
        // Bahnwechsel an die Anlage melden (echte Bahnnummer).
        .onChange(of: currentHole) { _, lane in
            guard presenceID != nil else { return }
            Task { await presenceHeartbeat(lane: lane + 1) }
        }
        #if !APPCLIP
        // Live-Update von der Watch übernehmen
        .onChange(of: wc.minigolfState) { _, newValue in applyFromWatch(newValue) }
        .task { await AdCatalogService.shared.refreshIfNeeded() }
        .onDisappear {
            // Spiel auf dem iPhone verlassen → Watch informieren
            wc.sendMinigolfState(currentState(active: false))
            // Gesammelte Werbezähler abschicken – einmal je Runde statt bei
            // jeder Bahn.
            Task { await AdCatalogService.shared.flushCounters() }
        }
        #endif
    }

    #if !APPCLIP
    private func currentState(active: Bool) -> MinigolfSyncState {
        MinigolfSyncState(active: active,
                          players: config.playerNames,
                          holes: holeCount,
                          scores: scores,
                          currentHole: currentHole)
    }

    /// Sendet den aktuellen Stand an die Watch – aber nur, wenn er sich seit
    /// dem letzten Abgleich tatsächlich geändert hat (kein Echo).
    private func pushToWatch() {
        let state = currentState(active: true)
        guard state != lastSynced else { return }
        lastSynced = state
        wc.sendMinigolfState(state)
    }

    private func applyFromWatch(_ newValue: MinigolfSyncState?) {
        guard let s = newValue, s.active,
              s.players == config.playerNames, s.holes == holeCount else {
            // Watch hat das Spiel beendet → mitziehen
            if let s = newValue, !s.active, s.players == config.playerNames {
                dismiss()
            }
            return
        }
        // Als bereits abgeglichen markieren, damit das folgende onChange nicht zurücksendet
        lastSynced = s
        if scores != s.scores { scores = s.scores }
        if currentHole != s.currentHole { go(to: s.currentHole) }
    }
    #else
    /// Ohne Uhr am anderen Ende gibt es nichts abzugleichen.
    private func pushToWatch() {}
    #endif

    private func persist() {
        MinigolfGameStore.save(SavedMinigolfGame(
            playerNames: config.playerNames,
            numberOfHoles: holeCount,
            scores: scores,
            currentHole: currentHole,
            savedAt: Date(),
            courseName: config.courseName,
            courseID: config.courseID,
            challenges: challenges,
            theme: config.theme.rawValue,
            maxStrokes: config.maxStrokes,
            pars: config.pars,
            rules: config.rules,
            startLane: config.startLane,
            roundState: .init(consent: consent,
                              reported: report == .done,
                              prize: prize,
                              startedAt: roundStartedAt,
                              liveID: liveID,
                              presenceAllowed: presenceAllowed,
                              presenceName: PresenceRegisterBody.cleanName(presenceName),
                              presenceID: presenceID,
                              ended: roundEnded ? true : nil)
        ))
    }

    /// Zu kurz aufs Kreuz getippt: Hinweis zeigen (oder seine Zeit neu starten).
    private func showLeaveHintNow() {
        Haptics.warning()
        withAnimation(.spring(response: 0.35, dampingFraction: 0.85)) { showLeaveHint = true }
        leaveHintTap += 1
    }

    /// Kreuz lange genug gehalten: Runde verlassen, nicht beenden. Der Stand
    /// ist gespeichert; die App geht zurück nach Home, wo das Banner unter der
    /// Begrüßung zurück in die Runde führt.
    private func leaveRound() {
        persist()
        Haptics.medium()
        NotificationCenter.default.post(name: .minigolfRoundLeft, object: nil)
        dismiss()
    }

    private func finishGame() {
        MinigolfGameStore.appendToHistory(MinigolfHistoryEntry(
            date: Date(),
            playerNames: config.playerNames,
            numberOfHoles: holeCount,
            scores: scores,
            courseName: config.courseName,
            challenges: challenges
        ))
        MinigolfGameStore.clear()
        endPresence()
        // Der Clip hängt hieran seinen Hinweis auf die volle App; in der App
        // hört niemand zu.
        NotificationCenter.default.post(name: .minigolfRoundFinished, object: nil)
        #if !APPCLIP
        wc.sendMinigolfState(currentState(active: false))
        #endif
        showResults = false
        dismiss()
    }

    /// Ergebnis zeigen. Mit Einwilligung geht die Statistik gleich mit – aber
    /// erst ab der letzten offenen Bahn. Wer zwischendurch aufs Ergebnis
    /// schaut und dann weiterzählt, soll keine halbe Runde melden.
    private func finishAtLastLane() {
        showResults = true
        guard position >= lastOpenPosition, !roundEnded else { return }
        // An der letzten offenen Bahn ist die Runde vorbei: Statistik senden
        // (der Code erscheint gleich im Ergebnis) und bei der Anlage abmelden.
        if consent == true {
            sendReport()
            roundEnded = true
            endPresence()
        }
    }

    /// Alle offenen Bahnen haben bei jedem Spieler einen Wert.
    private var lanesMissing: Bool {
        config.playOrder.contains { lane in scores.contains { $0.indices.contains(lane) && $0[lane] == 0 } }
    }

    /// „Runde beenden“ im Ergebnis – auch vor der letzten Bahn. Mit
    /// Einwilligung geht die Statistik jetzt raus; gibt es ein Dankeschön,
    /// bleibt das Ergebnis offen, bis der Code da ist. Sonst ist gleich
    /// gespeichert und geschlossen.
    private func endRound() {
        guard !roundEnded else { finishGame(); return }
        roundEnded = true
        endPresence()
        let waitsForCode = consent == true && config.rules.rewardText != nil && prize == nil
        if consent == true { sendReport() }
        if !waitsForCode { finishGame() }
    }

    /// Antwort auf die Frage vor der ersten Bahn. Bei „Ja“ an einer Anlage mit
    /// Dankeschön meldet sich die Runde an – wie in der Browser-Zählkarte.
    /// Der Server nimmt sie nur, wenn die Anlage das Dankeschön wirklich
    /// anbietet; ohne Kennung gibt es den Code eben erst am Ende.
    private func answerConsent(_ answer: Bool) {
        withAnimation(.easeInOut(duration: 0.25)) { setConsent(answer) }
    }

    /// Schalter im Zahnrad – und die Antwort vor der ersten Bahn.
    private func setConsent(_ answer: Bool) {
        consent = answer
        guard answer, !roundEnded, report != .done, config.rules.rewardText != nil, liveID == nil,
              let slug = config.courseID, !slug.isEmpty else { return }
        let players = playerCount
        let lanes = config.playOrder.count
        Task {
            if let id = await RoundStatsService.shared.startLiveRound(slug: slug, players: players, lanes: lanes) {
                liveID = id
            }
        }
    }

    /// Laufende Bahn an die Live-Anzeige melden – zugleich das Lebenszeichen.
    /// Nach dem Teilen ist die Runde beim Server fertig, dann nichts mehr.
    private func reportLiveLane() {
        guard consent == true, let liveID, let slug = config.courseID, report != .done else { return }
        RoundStatsService.shared.reportLiveLane(slug: slug, id: liveID, lane: livePosition)
    }

    // MARK: Auf dem Platz

    /// Macht die Anlage mit? Nur an einer Anlage aus dem Verzeichnis.
    private func loadPresenceOffer() async {
        guard let slug = config.courseID, !slug.isEmpty, presenceOffer == nil, !roundEnded else { return }
        presenceOffer = await MinigolfPresenceClient.offer(slug: slug)
        // Fortgesetzte Runde mit Zustimmung, aber ohne Anmeldung (kein Netz
        // beim Start)? Dann jetzt.
        if presenceAllowed == true, presenceID == nil { await registerPresence() }
    }

    private func answerPresence(_ allow: Bool) {
        withAnimation(.easeInOut(duration: 0.25)) { presenceAllowed = allow }
        if allow { Task { await registerPresence() } }
    }

    /// Schalter im Zahnrad.
    private func setPresenceAllowed(_ allow: Bool) {
        presenceAllowed = allow
        if allow {
            Task { await registerPresence() }
        } else {
            endPresence()
        }
    }

    private func registerPresence() async {
        guard presenceAllowed == true, presenceID == nil, !roundEnded,
              let slug = config.courseID, !slug.isEmpty,
              let name = PresenceRegisterBody.cleanName(presenceName) else { return }
        guard let id = await MinigolfPresenceClient.register(slug: slug, name: name, lanes: holeCount,
                                                             lane: currentHole + 1,
                                                             companions: playerCount - 1) else { return }
        // Während der Anfrage abgeschaltet oder Runde beendet? Gleich wieder weg.
        guard presenceAllowed == true, !roundEnded, presenceID == nil else {
            await MinigolfPresenceClient.end(slug: slug, id: id)
            return
        }
        presenceID = id
        sentPresenceName = name
        // Bahn während der Anmeldung gewechselt → nachreichen.
        await presenceHeartbeat(lane: currentHole + 1)
    }

    /// Lebenszeichen, Bahn oder Name – die Antwort bringt Nachrichten mit.
    private func presenceHeartbeat(lane: Int? = nil, name: String? = nil) async {
        guard let slug = config.courseID, let id = presenceID else { return }
        switch await MinigolfPresenceClient.update(slug: slug, id: id, lane: lane, name: name) {
        case .ok(let messages):
            if let name { sentPresenceName = name }
            let known = Set(clubMessages.map(\.id))
            let course = presenceCourseName
            clubMessages += messages.filter { !known.contains($0.id) }.map { message in
                var message = message
                message.courseName = course
                return message
            }
            if !messages.isEmpty { Haptics.warning() }
        case .gone:
            // Anlage hat abgeschaltet oder die Anmeldung ist verfallen.
            if presenceID == id { presenceID = nil }
        case .failed:
            break
        }
    }

    /// Name im Zahnrad geändert: an die Anlage melden – oder jetzt anmelden.
    private func commitPresenceName() {
        guard presenceAllowed == true, let clean = PresenceRegisterBody.cleanName(presenceName) else { return }
        if presenceID == nil {
            Task { await registerPresence() }
        } else if clean != sentPresenceName {
            Task { await presenceHeartbeat(name: clean) }
        }
    }

    /// Abmelden – Rundenende oder Schalter aus.
    private func endPresence() {
        guard let slug = config.courseID, let id = presenceID else { return }
        presenceID = nil
        clubMessages.removeAll()
        Task { await MinigolfPresenceClient.end(slug: slug, id: id) }
    }

    /// Anonyme Zusammenfassung an die Anlage – nur an einer Anlage aus dem
    /// Verzeichnis, und nur mit „Ja“ vor der ersten Bahn oder per Knopf im
    /// Ergebnis. Die Antwort kann ein Dankeschön mit dem Code der Runde tragen.
    private func sendReport() {
        guard let slug = config.courseID, !slug.isEmpty,
              report != .sending, report != .done else { return }
        #if APPCLIP
        let source = RoundStatsService.Source.clip
        #else
        let source = RoundStatsService.Source.app
        #endif
        guard let payload = RoundStatsService.payload(kind: .minigolf,
                                                      startedAt: startedAt,
                                                      endedAt: Date(),
                                                      strokes: scores,
                                                      source: source) else { return }
        report = .sending
        let round = liveID
        Task {
            switch await RoundStatsService.shared.submit(slug: slug, payload: payload, round: round) {
            case .accepted(let reward):
                report = .done
                if let reward {
                    prize = MinigolfPrize(text: reward.text, code: reward.code, expiresAt: reward.expiresAt)
                    Haptics.celebrate()
                }
            case .rejected:
                // Ein 4xx wird beim zweiten Mal nicht besser – dann gilt es als erledigt.
                report = .done
            case .retryLater:
                report = .failed
            }
        }
    }

    /// Restspielzeit einer Anlage mit Zeitfenster. Par steht unter der
    /// Bahnnummer (`infoLine`), die Hausregeln im Ergebnis.
    @ViewBuilder
    private var laneInfo: some View {
        if let minutes = config.rules.playMinutes, let roundStartedAt {
            TimelineView(.periodic(from: .now, by: 20)) { context in
                let left = max(0, Int((roundStartedAt.addingTimeInterval(Double(minutes) * 60)
                    .timeIntervalSince(context.date) / 60).rounded(.up)))
                Label {
                    if left > 0 {
                        Text("Noch \(left) Min. Spielzeit")
                    } else {
                        Text("Spielzeit vorbei")
                    }
                } icon: {
                    Image(systemName: "timer")
                }
                .font(.footnote.weight(.semibold))
                .foregroundStyle(left > 0 ? style.ace : style.danger)
            }
            .frame(maxWidth: .infinity)
            .multilineTextAlignment(.center)
        }
    }

    /// Hausregeln der Anlage – jederzeit nachzulesen, ohne Platz zu kosten.
    private var houseRulesCard: some View {
        VStack(alignment: .leading, spacing: 8) {
            Button {
                Haptics.tap()
                withAnimation(.easeInOut(duration: 0.2)) { showHouseRules.toggle() }
            } label: {
                HStack {
                    Label("Hausregeln", systemImage: "list.bullet.rectangle")
                        .font(.subheadline.bold())
                        .foregroundStyle(style.primaryText)
                    Spacer()
                    Image(systemName: showHouseRules ? "chevron.up" : "chevron.down")
                        .font(.caption.bold())
                        .foregroundStyle(style.tint)
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)
            if showHouseRules {
                Text(verbatim: config.rules.houseRules)
                    .font(.subheadline)
                    .foregroundStyle(style.secondaryText)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(12)
        .themedCard(style, cornerRadius: 14)
    }

    // MARK: Bahnwechsel

    /// Weich wie im Browser: `cubic-bezier(.2, .8, .2, 1)`.
    private static let slideCurve = UnitCurve.bezier(startControlPoint: UnitPoint(x: 0.2, y: 0.8),
                                                     endControlPoint: UnitPoint(x: 0.2, y: 1))

    /// Zu einer Bahn springen – aus der Bahnleiste, mit den Knöpfen unten
    /// oder von der Uhr. Die Richtung bestimmt, von welcher Seite Nummer und
    /// Spieler hereingleiten.
    private func go(to lane: Int) {
        guard lane != currentHole, (0..<holeCount).contains(lane) else { return }
        slideDirection = (order.firstIndex(of: lane) ?? 0) >= position ? 1 : -1
        withAnimation(.easeInOut(duration: 0.2)) { currentHole = lane }
    }

    /// „Weiter“: Steht noch jemand bei 0, zeigt der erste Druck, wer – der
    /// zweite geht trotzdem weiter. Auf der letzten Bahn geht es zum Ergebnis.
    private func advance() {
        if missing.contains(true), !isWarning {
            Haptics.warning()
            withAnimation(.easeInOut(duration: 0.2)) { warnedHole = currentHole }
            AccessibilityNotification.Announcement(String(localized: "Noch keine Schläge")).post()
            return
        }
        if isLastLane {
            Haptics.celebrate()
            finishAtLastLane()
        } else {
            // Ein Ass auf dieser Bahn wird gefeiert, sonst reicht ein Klopfer.
            scores.contains { $0[currentHole] == 1 } ? Haptics.ace() : Haptics.holeFinished()
            go(to: order[position + 1])
        }
    }

    // MARK: Kopf

    /// Große Bahnnummer oben in der Mitte: „BAHN“ in Sperrschrift darüber, die
    /// Zahl in Titelschrift und -farbe des Themes, darunter Gesamtzahl der
    /// Bahnen, Par und Hausregel.
    private var holeHeader: some View {
        VStack(spacing: 6) {
            VStack(spacing: 4) {
                Text("Bahn")
                    .font(.system(size: 11, weight: .semibold))
                    .tracking(2.6)
                    .textCase(.uppercase)
                    .foregroundStyle(style.secondaryText)
                Text(verbatim: "\(currentHole + 1)")
                    .font(.system(size: 48, weight: .bold, design: style.displayDesign))
                    .monospacedDigit()
                    .foregroundStyle(style.title)
                    .neonGlow(style.titleGlow, radius: 10, isOn: style.isNeon)
                    .contentTransition(.identity)
            }
            .keyframeAnimator(initialValue: 0.0, trigger: currentHole) { content, away in
                content
                    .offset(x: slideDirection * 18 * away)
                    .scaleEffect(1 - 0.15 * away)
                    .opacity(1 - away)
            } keyframes: { _ in
                KeyframeTrack {
                    MoveKeyframe(reduceMotion ? 0.0 : 1.0)
                    LinearKeyframe(0.0, duration: 0.26, timingCurve: Self.slideCurve)
                }
            }

            Text(infoLine)
                .font(.caption)
                .foregroundStyle(style.secondaryText)
                .multilineTextAlignment(.center)
                .padding(.horizontal)
        }
        .frame(maxWidth: .infinity)
        .padding(.top, 4)
        .padding(.bottom, 2)
        .accessibilityElement(children: .combine)
        .accessibilityAddTraits(.isHeader)
    }

    /// „von 18 · Par 3“ – Par nur, wenn die Anlage es pflegt. Die Hausregel
    /// zu den Höchstschlägen steht bei den Hinweisen im Ergebnis, nicht hier.
    private var infoLine: String {
        var parts = [String(localized: "von \(holeCount)")]
        if let par = config.par(at: currentHole) {
            parts.append(String(localized: "Par \(par)"))
        }
        return parts.joined(separator: " · ")
    }

    /// Wo man steht: ein Punkt je Bahn, antippen springt hin. Im
    /// Abenteuer-Theme als Route auf der Schatzkarte.
    @ViewBuilder
    private var progress: some View {
        switch style.progress {
        case .map:
            TreasureMapProgress(current: position, total: order.count, style: style,
                                label: { laneLabel(order[$0]) },
                                closed: order.map { closed.contains($0) },
                                onPick: { index in
                                    Haptics.selection()
                                    go(to: order[index])
                                })
                .padding(.horizontal, 8)
        case .strip:
            MinigolfHoleStrip(order: order, position: position, done: lanesDone, closed: closed,
                              style: style, label: laneLabel) { lane in
                Haptics.selection()
                go(to: lane)
            }
        }
    }

    /// Name einer Bahn zum Vorlesen – gesperrte mit „nicht verfügbar“.
    private func laneLabel(_ lane: Int) -> Text {
        closed.contains(lane)
            ? Text("Bahn \(lane + 1) – nicht verfügbar")
            : Text("Bahn \(lane + 1)")
    }

    /// Gesperrte Bahn: nichts zu zählen – nur der Hinweis. „Weiter“ führt zur
    /// nächsten, wie in der Browser-Zählkarte.
    private var closedLaneCard: some View {
        VStack(spacing: 14) {
            ClosedLaneMark(color: style.textSec, lineWidth: 2.4)
                .frame(width: 56, height: 56)
            Text("Bahn \(currentHole + 1) ist gerade nicht verfügbar.")
                .font(.headline)
                .foregroundStyle(style.primaryText)
            Text("Einfach weiter zur nächsten Bahn – diese zählt nicht.")
                .font(.subheadline)
                .foregroundStyle(style.secondaryText)
        }
        .multilineTextAlignment(.center)
        .fixedSize(horizontal: false, vertical: true)
        .frame(maxWidth: .infinity)
        .padding(.horizontal, 24)
        .padding(.vertical, 36)
        .themedCard(style, cornerRadius: 18)
        .padding(.top, 6)
    }

    // MARK: Spieler

    private func playerCard(for i: Int) -> some View {
        let rank = place(of: i)
        let value = scores[i][currentHole]
        // Nach dem ersten „Weiter“ rot markiert, solange hier noch nichts steht.
        let flagged = isWarning && value == 0
        return HStack(spacing: 12) {
            rankBadge(rank)

            VStack(alignment: .leading, spacing: 2) {
                Text(config.playerNames[i]).font(.headline)
                    .foregroundStyle(style.primaryText)
                if flagged {
                    Text("Noch keine Schläge")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(style.danger)
                } else {
                    Text("Gesamt: \(total(for: i))")
                        .font(.caption)
                        .foregroundStyle(style.secondaryText)
                        .monospacedDigit()
                }
            }

            Spacer()

            HStack(spacing: 4) {
                Button {
                    guard scores[i][currentHole] > 0 else { return }
                    Haptics.decrement()
                    scores[i][currentHole] -= 1
                } label: {
                    minusSymbol(enabled: value > 0)
                }
                .buttonStyle(.plain)

                // Unter der Zahl steht, was sie zählt – eine nackte 0 lasen
                // viele als fertigen Wert und nicht als „hier tippen“.
                VStack(spacing: 3) {
                    Text("\(value)")
                        .font(style.isThemed ? .system(.title, design: style.displayDesign).bold() : .title.bold())
                        .monospacedDigit()
                        .foregroundStyle(value == 0 ? style.secondaryText : style.scoreNumber)
                        .neonGlow(style.scoreGlow, radius: 8, isOn: style.isNeon && value > 0)
                    Text(StrokesWord.resource(for: value))
                        .font(.system(size: 10))
                        .foregroundStyle(style.secondaryText)
                        .lineLimit(1)
                        .minimumScaleFactor(0.7)
                }
                .frame(width: 48)

                Button {
                    guard scores[i][currentHole] < counterMax else { return }
                    Haptics.stroke()
                    scores[i][currentHole] += 1
                } label: {
                    // Solange in der Runde noch nichts gezählt ist, lenkt ein
                    // sanftes Pulsieren den Blick auf den Knopf.
                    plusSymbol(enabled: value < counterMax)
                        .modifier(GentlePulse(isOn: nothingCountedYet && value == 0 && !reduceMotion))
                }
                .buttonStyle(.plain)
                .disabled(value >= counterMax)
            }
        }
        .padding()
        .themedCard(style, cornerRadius: 14, glow: leads(i) ? style.ace : nil)
        .overlay {
            RoundedRectangle(cornerRadius: 14)
                .strokeBorder(style.danger, lineWidth: 2)
                .opacity(flagged ? 1 : 0)
        }
    }

    /// Wer im Neon-Theme vorn liegt, bekommt einen gelben Schein, im Abenteuer
    /// einen goldenen Rand – aber erst, wenn wirklich jemand vorn liegt, nicht
    /// bei 0 : 0 am Anfang.
    private func leads(_ player: Int) -> Bool {
        style.isThemed && total(for: player) > 0 && place(of: player) == 0
            && (0..<playerCount).contains { place(of: $0) > 0 }
    }

    /// Platzziffer: klassisch eine gefüllte Medaille, im Neon-Theme ein
    /// leuchtender Ring in der Farbe des Platzes, im Abenteuer eine Münze.
    @ViewBuilder
    private func rankBadge(_ rank: Int) -> some View {
        let color = style.rankColor(rank)
        if style.isAdventure {
            CourseCoinBadge(rank: rank, style: style, size: 28)
        } else if style.isNeon {
            Text("\(rank + 1)")
                .font(.caption.bold())
                .foregroundStyle(color)
                .frame(width: 26, height: 26)
                .overlay(Circle().strokeBorder(color, lineWidth: 2))
                .neonGlow(color, radius: 5)
        } else {
            Text("\(rank + 1)")
                .font(.caption.bold())
                .foregroundStyle(.white)
                .frame(width: 26, height: 26)
                .background(color, in: Circle())
        }
    }

    @ViewBuilder
    private func minusSymbol(enabled: Bool) -> some View {
        if style.isThemed {
            Image(systemName: "minus")
                .font(.title3.weight(.semibold))
                .foregroundStyle(enabled ? style.minus : style.disabled)
                .frame(width: 38, height: 38)
                .overlay(Circle().strokeBorder(enabled ? style.minus : style.disabled, lineWidth: 2))
                .neonGlow(style.accent, radius: 5, isOn: enabled && style.isNeon)
                .contentShape(Circle())
        } else {
            Image(systemName: "minus.circle.fill")
                .font(.title)
                .foregroundStyle(enabled ? AppTheme.gold : Color.secondary.opacity(0.35))
        }
    }

    /// Am Höchstwert (mit Hausregel Höchstschläge + 1) ist Schluss.
    @ViewBuilder
    private func plusSymbol(enabled: Bool) -> some View {
        if style.isThemed {
            Image(systemName: "plus")
                .font(.title3.weight(.bold))
                .foregroundStyle(enabled ? style.onAccent(classic: .white) : style.disabled)
                .frame(width: 38, height: 38)
                .background(enabled ? style.accent : style.disabled.opacity(0.4), in: Circle())
                .neonGlow(style.accent, radius: 7, isOn: enabled && style.isNeon)
                .stamped(style, cornerRadius: 19)
        } else {
            Image(systemName: "plus.circle.fill")
                .font(.title)
                .foregroundStyle(enabled ? AppTheme.gold : Color.secondary.opacity(0.35))
        }
    }

    /// Hinweis, solange keine Nebenwertung läuft – man kann sie mitten in der
    /// Runde noch dazunehmen, gewertet wird dann trotzdem ab Bahn 1.
    private var addChallengesButton: some View {
        Button {
            Haptics.tap()
            showChallenges = true
        } label: {
            HStack(spacing: 10) {
                Image(systemName: "trophy.fill")
                    .foregroundStyle(style.isThemed ? style.highlight : AppTheme.gold)
                    .neonGlow(style.highlight, radius: 5, isOn: style.isNeon)
                VStack(alignment: .leading, spacing: 2) {
                    Text("Wettkampf dazunehmen")
                        .font(.subheadline.bold())
                        .foregroundStyle(style.primaryText)
                    Text("Serie, Asse, Bahnenduell – zählt rückwirkend ab Bahn 1.")
                        .font(.caption)
                        .foregroundStyle(style.secondaryText)
                }
                Spacer(minLength: 0)
                Image(systemName: "chevron.right")
                    .font(.caption.bold())
                    .foregroundStyle(style.secondaryText)
            }
            .padding(12)
            .themedCard(style, cornerRadius: 14)
            .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }

    // MARK: Knöpfe unten

    /// Die Knöpfe nennen ihr Ziel: „‹ Bahn 1“ und „Weiter zu Bahn 3 ›“, auf
    /// der letzten Bahn „Ergebnis“ – im Verhältnis 1 : 1,6 wie im Browser.
    private var bottomNav: some View {
        WeightedButtonPair(spacing: 12) {
            backButton
            nextButton
        }
        .padding()
        .background(style.bg)
    }

    private var backButton: some View {
        Button {
            guard position > 0 else { return }
            Haptics.selection()
            go(to: order[position - 1])
        } label: {
            HStack(spacing: 6) {
                Image(systemName: "chevron.left")
                if position > 0 {
                    Text("Bahn \(order[position - 1] + 1)")
                } else {
                    Text("Zurück")
                }
            }
            .font(.subheadline.bold())
            .lineLimit(1)
            .minimumScaleFactor(0.75)
            .foregroundStyle(style.primaryText)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 14)
            .padding(.horizontal, 6)
            .themedCard(style, cornerRadius: 12)
        }
        .disabled(position == 0)
        .opacity(position == 0 ? 0.3 : 1)
        .buttonStyle(.plain)
    }

    private var nextButton: some View {
        Button(action: advance) {
            HStack(spacing: 6) {
                if isWarning {
                    Text("Trotzdem weiter")
                } else if isLastLane {
                    Text("Ergebnis")
                } else {
                    Text("Weiter zu \(Text("Bahn \(order[position + 1] + 1)"))")
                }
                if isWarning || !isLastLane {
                    Image(systemName: "chevron.right")
                }
            }
            .font(.subheadline.bold())
            .lineLimit(1)
            .minimumScaleFactor(0.75)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 14)
            .padding(.horizontal, 6)
            .modifier(NextButtonLook(style: style, isWarning: isWarning))
        }
        .buttonStyle(.plain)
    }
}

// MARK: - Bausteine der Zählkarte

/// Das Wort unter der Schlagzahl, ohne die Zahl selbst: „Schlag“ bei 1, sonst
/// „Schläge“ – mit der Mehrzahl der jeweiligen Sprache wie `strokesWord` in
/// `web/src/i18n/play.ts`.
///
/// Der Textkatalog lässt keine Mehrzahlform zu, in der die Zahl fehlt (Xcode
/// bricht den Build dann ab). Deshalb wählt der Code die Form, und der Katalog
/// liefert drei fertige Wörter. Nur Polnisch und Tschechisch unterscheiden
/// „wenige“ (2 bis 4) von „vielen“.
enum StrokesWord {
    enum Form: Equatable { case one, few, many }

    static func form(for count: Int, language: String) -> Form {
        switch language {
        case "fr":
            // Im Französischen ist auch die 0 noch Einzahl: 0 coup.
            return count < 2 ? .one : .many
        case "pl":
            if count == 1 { return .one }
            let ones = count % 10, tens = count % 100
            return (2...4).contains(ones) && !(12...14).contains(tens) ? .few : .many
        case "cs":
            if count == 1 { return .one }
            return (2...4).contains(count) ? .few : .many
        default:
            return count == 1 ? .one : .many
        }
    }

    static func resource(for count: Int, language: String = currentLanguage) -> LocalizedStringResource {
        switch form(for: count, language: language) {
        case .one: "Schlag (Wort unter der Zahl)"
        case .few: "Schläge (Wort unter der Zahl, 2 bis 4)"
        case .many: "Schläge (Wort unter der Zahl)"
        }
    }

    /// Sprache, in der die App gerade ihre Texte zeigt – „pl“, „cs“ usw.
    static var currentLanguage: String {
        guard let code = Bundle.main.preferredLocalizations.first else { return "de" }
        return Locale.Language(identifier: code).languageCode?.identifier ?? code
    }
}

/// Alle Bahnen als Punktleiste in Spielreihenfolge: die aktuelle groß in der
/// Hauptfarbe, fertige (alle Spieler eingetragen) gefüllt, offene als Ring.
/// Jeder Punkt springt zu seiner Bahn – so lässt sich auch eine frühere Bahn
/// nachtragen. Die Trefferfläche ist die ganze Spalte, nicht nur der Punkt.
private struct MinigolfHoleStrip: View {
    let order: [Int]
    let position: Int
    let done: [Bool]
    /// Gesperrte Bahnen – als durchgestrichener Kreis statt Punkt.
    let closed: Set<Int>
    let style: CourseThemeStyle
    let label: (Int) -> Text
    let onPick: (Int) -> Void

    var body: some View {
        HStack(spacing: 0) {
            ForEach(Array(order.enumerated()), id: \.element) { index, lane in
                let current = index == position
                let finished = done.indices.contains(index) && done[index]
                Button {
                    onPick(lane)
                } label: {
                    Group {
                        if closed.contains(lane) {
                            ClosedLaneMark(color: current ? style.accent : style.textSec,
                                           lineWidth: 2.4)
                                .frame(width: current ? 16 : 11, height: current ? 16 : 11)
                        } else {
                            dot(current: current, finished: finished)
                        }
                    }
                    .frame(maxWidth: .infinity, minHeight: 32)
                    .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(label(lane))
                .accessibilityAddTraits(current ? .isSelected : [])
            }
        }
        .padding(.horizontal, 12)
        .animation(.easeInOut(duration: 0.2), value: position)
    }

    /// Ein Kreis für alle drei Zustände, damit der Wechsel weich animiert.
    private func dot(current: Bool, finished: Bool) -> some View {
        let size: CGFloat = current ? 14 : 9
        let glow = current && style.isNeon ? style.accent : Color.clear
        return Circle()
            .fill(current ? style.accent : (finished ? style.tint.opacity(0.7) : Color.clear))
            .overlay(Circle().strokeBorder(style.secondaryText, lineWidth: 1.5)
                .opacity(current || finished ? 0 : 1))
            .frame(width: size, height: size)
            .shadow(color: glow.opacity(0.9), radius: 1.8)
            .shadow(color: glow.opacity(0.55), radius: 6)
    }
}

/// Durchgestrichener Kreis (⊘) für gesperrte Bahnen – in der Bahnleiste, vor
/// dem Start und auf der Bahn selbst. Gezeichnet wie `ClosedMark` in der
/// Browser-Zählkarte: Kreis mit Radius 9,5 und Schrägstrich im 24er-Raster.
/// Eigene Form statt Systemsymbol, damit es überall gleich aussieht.
struct ClosedLaneMark: View {
    let color: Color
    /// Strichstärke bezogen auf das 24er-Raster – skaliert mit der Größe.
    var lineWidth: CGFloat = 2.4

    var body: some View {
        Canvas { context, size in
            let scale = min(size.width, size.height) / 24
            let origin = CGPoint(x: (size.width - 24 * scale) / 2, y: (size.height - 24 * scale) / 2)
            func at(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
                CGPoint(x: origin.x + x * scale, y: origin.y + y * scale)
            }
            var path = Path(ellipseIn: CGRect(origin: at(2.5, 2.5),
                                              size: CGSize(width: 19 * scale, height: 19 * scale)))
            path.move(to: at(5.3, 18.7))
            path.addLine(to: at(18.7, 5.3))
            context.stroke(path, with: .color(color),
                           style: StrokeStyle(lineWidth: lineWidth * scale, lineCap: .round))
        }
        .accessibilityHidden(true)
    }
}

/// „Weiter“ in der Hauptfarbe – oder, wenn noch jemand bei 0 steht und schon
/// einmal gedrückt wurde, als rot umrandete Warnung „Trotzdem weiter“.
private struct NextButtonLook: ViewModifier {
    let style: CourseThemeStyle
    let isWarning: Bool

    func body(content: Content) -> some View {
        if isWarning {
            content
                .foregroundStyle(style.danger)
                .background(style.card, in: RoundedRectangle(cornerRadius: 12))
                .overlay(RoundedRectangle(cornerRadius: 12).strokeBorder(style.danger, lineWidth: 2))
        } else {
            content
                .background(style.accent, in: RoundedRectangle(cornerRadius: 12))
                .foregroundStyle(style.onAccent(classic: .white))
                .neonGlow(style.accent, radius: 10, isOn: style.isNeon)
                .stamped(style, cornerRadius: 12)
        }
    }
}

/// Sanftes Pulsieren (1 → 1,14 → 1 in 1,1 s), um den Blick auf den Plus-Knopf
/// zu lenken. Wer „Bewegung reduzieren“ eingeschaltet hat, bekommt es gar nicht
/// erst – das prüft die Zählkarte, bevor sie `isOn` setzt.
private struct GentlePulse: ViewModifier {
    let isOn: Bool

    func body(content: Content) -> some View {
        if isOn {
            content.phaseAnimator([1.0, 1.14]) { view, scale in
                view.scaleEffect(scale)
            } animation: { _ in
                .easeInOut(duration: 0.55)
            }
        } else {
            content
        }
    }
}

/// Zwei Knöpfe nebeneinander im festen Verhältnis (Zurück 1 : Weiter 1,6),
/// gleich hoch. Ein `HStack` teilt nach Inhalt, und dann stünde „Weiter zu
/// Bahn 12“ mal breiter, mal schmaler da.
private struct WeightedButtonPair: Layout {
    var weights: [CGFloat] = [1, 1.6]
    var spacing: CGFloat = 12

    func sizeThatFits(proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) -> CGSize {
        let width = proposal.width ?? 360
        let widths = columnWidths(total: width, count: subviews.count)
        let height = zip(subviews, widths)
            .map { $0.sizeThatFits(ProposedViewSize(width: $1, height: nil)).height }
            .max() ?? 0
        return CGSize(width: width, height: height)
    }

    func placeSubviews(in bounds: CGRect, proposal: ProposedViewSize, subviews: Subviews, cache: inout ()) {
        let widths = columnWidths(total: bounds.width, count: subviews.count)
        var x = bounds.minX
        for (subview, width) in zip(subviews, widths) {
            subview.place(at: CGPoint(x: x, y: bounds.minY), anchor: .topLeading,
                          proposal: ProposedViewSize(width: width, height: bounds.height))
            x += width + spacing
        }
    }

    private func columnWidths(total: CGFloat, count: Int) -> [CGFloat] {
        let used = Array(weights.prefix(count)) + Array(repeating: 1, count: max(count - weights.count, 0))
        let sum = used.reduce(0, +)
        let available = max(total - spacing * CGFloat(max(count - 1, 0)), 0)
        return used.map { available * $0 / sum }
    }
}

// MARK: - Results

/// Was das Ergebnis über das Ende einer laufenden Runde wissen muss.
struct MinigolfRoundEnd {
    /// Schon beendet – es bleibt nur Speichern & Schließen.
    let isEnded: Bool
    /// Auf einer offenen Bahn fehlt noch jemand – vor dem Beenden nachfragen.
    let lanesMissing: Bool
    let report: MinigolfReportState
    /// Mit „Ja“ an einer Anlage mit Dankeschön: Nach dem Beenden kommt ein Code.
    let waitsForPrize: Bool
    let prize: MinigolfPrize?
    let onEnd: () -> Void
    let onRetry: () -> Void
}


struct MinigolfResultsView: View {
    let playerNames: [String]
    let numberOfHoles: Int
    let scores: [[Int]]
    var challenges: [MinigolfChallenge] = []
    var onFinish: (() -> Void)? = nil
    /// Für den Teil-Text; fehlt beides, bleibt es dort einfach weg.
    var courseName: String? = nil
    var date: Date? = nil
    /// Gleichstand nach Regel der Anlage – aus dem Verlauf heraus „teilen“.
    var tieBreak: MinigolfGameRules.TieBreak = .shared
    /// Par je Bahn; leer ohne vollständige Werte.
    var pars: [Int] = []
    /// Gesperrte Bahnen (0-basiert) – in der Tabelle als ⊘.
    var closedLanes: Set<Int> = []
    /// Hinweise der Anlage und ihre Regeln – im Ergebnis vollständig.
    var hints: [CourseHint] = []
    var maxStrokes: Int? = nil
    var houseRules: String = ""
    /// Laufende Runde: Beenden, Dankeschön-Code. `nil` aus dem Verlauf.
    var roundEnd: MinigolfRoundEnd? = nil
    @State private var confirmsEnd = false
    @Environment(\.dismiss) private var dismiss
    /// Theme der Anlage; aus dem Verlauf heraus geöffnet immer klassisch.
    @Environment(\.courseTheme) private var courseTheme
    private var style: CourseThemeStyle { courseTheme.style }

    private func total(for player: Int) -> Int {
        scores[player].reduce(0, +)
    }

    /// `place` zählt wie im Sport: Bei Gleichstand teilen sich alle den
    /// Platz – zweimal Gold, dann Bronze, kein Silber.
    /// Wertet die Anlage Asse, entscheiden bei Gleichstand die Einer.
    private var ranked: [(index: Int, name: String, total: Int, place: Int)] {
        let totals = (0..<playerNames.count).map { total(for: $0) }
        let places = MinigolfGameRules.places(scores: scores, tieBreak: tieBreak)
        return (0..<playerNames.count)
            .map { i in (i, playerNames[i], totals[i], places[i]) }
            .sorted { ($0.place, $0.total) < ($1.place, $1.total) }
    }

    /// Par der Runde – nur über die gespielten Bahnen, damit gesperrte nicht mitzählen.
    private var parTotal: Int? {
        guard pars.count == numberOfHoles, !pars.isEmpty else { return nil }
        let played = (0..<numberOfHoles).filter { h in scores.contains { $0[h] > 0 } }
        guard !played.isEmpty else { return nil }
        return played.reduce(0) { $0 + pars[$1] }
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 20) {
                    // Das Dankeschön ganz oben – den Code hält man an der Kasse hin.
                    if let roundEnd {
                        prizeArea(roundEnd)
                    }

                    rankingList

                    scoreTable

                    rulesAndHints

                    RoundShareButton(summary: .minigolf(playerNames: playerNames,
                                                        scores: scores,
                                                        numberOfHoles: numberOfHoles,
                                                        courseName: courseName,
                                                        date: date))

                    if !challenges.isEmpty {
                        MinigolfAwardsCard(playerNames: playerNames,
                                           scores: scores,
                                           challenges: challenges)
                    }

                    // Aus dem Verlauf o. Ä. ohne laufende Runde: wie bisher.
                    if roundEnd == nil, let onFinish {
                        primaryButton(Text("Spiel beenden & speichern")) {
                            Haptics.celebrate()
                            onFinish()
                        }
                    }
                }
                .padding()
            }
            .background(style.bg.ignoresSafeArea())
            // „Runde beenden“ steht immer sichtbar unten – auch mitten in der
            // Runde, ohne bis ans Ende der Tabelle zu scrollen.
            .safeAreaInset(edge: .bottom) {
                if let roundEnd {
                    endBar(roundEnd)
                }
            }
            .navigationTitle("Ergebnis")
            .navigationBarTitleDisplayMode(.inline)
            .themedNavigationBar(style)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button {
                        Haptics.tap()
                        dismiss()
                    } label: {
                        if let roundEnd, !roundEnd.isEnded {
                            Text("Weiterspielen")
                        } else {
                            Text("Fertig")
                        }
                    }
                    // Klassisch dasselbe Gold wie die Leiste; `.tint` allein
                    // erreicht den Knopf in der Leiste nicht.
                    .foregroundStyle(style.tint)
                }
            }
        }
    }

    // MARK: Runde beenden

    /// Code der Runde – oder solange er geholt wird, ein Hinweis darauf.
    @ViewBuilder
    private func prizeArea(_ end: MinigolfRoundEnd) -> some View {
        if let prize = end.prize {
            MinigolfPrizeCard(prize: prize)
        } else if end.report == .failed && end.isEnded {
            VStack(spacing: 8) {
                Text("Senden fehlgeschlagen – wird später nachgeholt.")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(style.primaryText)
                    .multilineTextAlignment(.center)
                Button {
                    Haptics.tap()
                    end.onRetry()
                } label: {
                    Text("Nochmal versuchen").underline()
                }
                .font(.subheadline)
                .foregroundStyle(style.tint)
            }
            .padding(16)
            .frame(maxWidth: .infinity)
            .themedCard(style, cornerRadius: 16)
        } else if end.isEnded && end.waitsForPrize {
            HStack(spacing: 10) {
                ProgressView().tint(style.accent)
                Text("Dein Dankeschön-Code wird geholt …")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(style.primaryText)
            }
            .padding(16)
            .frame(maxWidth: .infinity)
            .themedCard(style, cornerRadius: 16)
        }
    }

    private func endBar(_ end: MinigolfRoundEnd) -> some View {
        Group {
            if end.isEnded {
                primaryButton(Text("Speichern & schließen")) {
                    Haptics.celebrate()
                    onFinish?()
                }
            } else {
                primaryButton(Text("Runde beenden")) {
                    Haptics.tap()
                    if end.lanesMissing { confirmsEnd = true } else { end.onEnd() }
                }
                // Am Knopf selbst – sonst zeigt iOS die Rückfrage als Blase
                // am oberen Rand des Blatts, weit weg vom Finger.
                .confirmationDialog(Text("Runde jetzt beenden?"), isPresented: $confirmsEnd, titleVisibility: .visible) {
                    Button("Runde beenden", role: .destructive) { end.onEnd() }
                    Button("Weiterspielen", role: .cancel) {}
                } message: {
                    Text("Noch nicht alle Bahnen sind gespielt.")
                }
            }
        }
        .padding(.horizontal)
        .padding(.top, 10)
        .padding(.bottom, 6)
        .background {
            style.bg
                .overlay(alignment: .top) {
                    Rectangle().fill(style.cardBorder.opacity(0.3)).frame(height: 0.5)
                }
                .ignoresSafeArea(edges: .bottom)
        }
    }

    private func primaryButton(_ label: Text, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            label
                .font(.headline)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 16)
                .background(style.accent, in: RoundedRectangle(cornerRadius: 14))
                .foregroundStyle(style.onAccent(classic: .white))
                .neonGlow(style.accent, radius: 12, isOn: style.isNeon)
                .stamped(style, cornerRadius: 14)
        }
        .buttonStyle(.plain)
    }

    // MARK: Hinweise und Regeln

    /// Regeln der Anlage als Zeilen: Höchstschläge, Hausregeln.
    private var ruleLines: [String] {
        var lines: [String] = []
        if let maxStrokes, maxStrokes > 0 {
            lines.append(String(localized: "Max. \(maxStrokes) Schläge, dann \(maxStrokes + 1)"))
        }
        let rules = houseRules.trimmingCharacters(in: .whitespacesAndNewlines)
        if !rules.isEmpty { lines.append(rules) }
        return lines
    }

    @ViewBuilder
    private var rulesAndHints: some View {
        let rules = ruleLines
        if !rules.isEmpty {
            VStack(alignment: .leading, spacing: 10) {
                Text("Hausregeln")
                    .font(.subheadline.bold())
                    .foregroundStyle(style.hint)
                ForEach(rules, id: \.self) { line in
                    Text(verbatim: line)
                        .font(.subheadline)
                        .foregroundStyle(style.secondaryText)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }
            .padding()
            .frame(maxWidth: .infinity, alignment: .leading)
            .themedCard(style, cornerRadius: 16)
        }
        CourseHintsCard(hints: hints)
    }

    private var rankingList: some View {
        VStack(spacing: 0) {
            ForEach(Array(ranked.enumerated()), id: \.offset) { row, entry in
                let place = entry.place
                HStack(spacing: 12) {
                    placeMark(place)
                        .frame(width: 36)
                    Text(entry.name).font(.headline)
                        .foregroundStyle(style.primaryText)
                    Spacer()
                    if let parTotal {
                        Text(verbatim: Self.toPar(entry.total - parTotal))
                            .font(.caption.monospacedDigit())
                            .foregroundStyle(style.secondaryText)
                    }
                    Text("\(entry.total)")
                        .font(style.isThemed ? .system(.title3, design: style.displayDesign).bold() : .headline.bold())
                        .monospacedDigit()
                        .foregroundStyle(place == 0 ? AnyShapeStyle(style.winner) : style.primaryText)
                        .neonGlow(style.winner, radius: 6, isOn: style.isNeon && place == 0)
                    Text("Schl.").font(.caption).foregroundStyle(style.secondaryText)
                }
                .padding(.vertical, 10)
                .padding(.horizontal, 12)
                if row < ranked.count - 1 {
                    Divider()
                        .overlay(style.isNeon ? style.cardBorder
                                 : (style.isAdventure ? style.cardBorder.opacity(0.3) : nil))
                        .padding(.leading, 60)
                }
            }
        }
        .themedCard(style, cornerRadius: 14)
    }

    /// Klassisch Medaillen, im Neon-Theme leuchtende Ringe wie auf der
    /// Zählkarte – Emojis leuchten nicht –, im Abenteuer Münzen.
    @ViewBuilder
    private func placeMark(_ place: Int) -> some View {
        if style.isAdventure {
            CourseCoinBadge(rank: place, style: style, size: 30)
        } else if style.isNeon {
            let color = style.rankColor(place)
            Text("\(place + 1)")
                .font(.subheadline.bold())
                .foregroundStyle(color)
                .frame(width: 30, height: 30)
                .overlay(Circle().strokeBorder(color, lineWidth: 2))
                .neonGlow(color, radius: 6)
        } else {
            Text(medal(for: place))
                .font(place < 3 ? .title2 : .body)
        }
    }

    /// Golfnotation: ±0 heißt „Par“, sonst mit Vorzeichen.
    static func toPar(_ delta: Int) -> String {
        delta == 0 ? "Par" : (delta > 0 ? "+\(delta)" : "\(delta)")
    }

    private func medal(for place: Int) -> String {
        switch place {
        case 0: return "🥇"
        case 1: return "🥈"
        case 2: return "🥉"
        default: return "\(place + 1)."
        }
    }

    // MARK: Tabelle

    /// Wie eine Minigolf-Scorekarte aus Papier: je Bahn eine Zeile, je Spieler
    /// eine Spalte, unten die Summe. Bis vier Spieler über die ganze Breite,
    /// mehr seitlich wischbar.
    private var scoreTable: some View {
        let playerCount = playerNames.count
        let hasPar = pars.count == numberOfHoles && !pars.isEmpty
        let fills = playerCount <= 4
        let winners = Set(ranked.filter { $0.place == 0 && $0.total > 0 }.map(\.index))

        func playerColumn<Content: View>(@ViewBuilder _ content: () -> Content) -> some View {
            content().frame(minWidth: fills ? 0 : 74, maxWidth: fills ? .infinity : 74)
        }

        let table = Grid(horizontalSpacing: 0, verticalSpacing: 0) {
            GridRow {
                Text("Bahn").frame(width: 64)
                if hasPar { Text("Par").frame(width: 46) }
                ForEach(0..<playerCount, id: \.self) { player in
                    playerColumn {
                        Text(verbatim: playerNames[player])
                            .lineLimit(1)
                            .minimumScaleFactor(0.6)
                            .padding(.horizontal, 4)
                    }
                }
            }
            .font(.subheadline.bold())
            .foregroundStyle(style.primaryText)
            .frame(height: 44)

            Divider().gridCellUnsizedAxes(.horizontal)

            ForEach(0..<numberOfHoles, id: \.self) { lane in
                let isClosed = closedLanes.contains(lane)
                if lane > 0 {
                    // Feine Linie zwischen den Bahnen wie auf der Papierkarte.
                    Rectangle()
                        .fill(style.cardBorder.opacity(style.isThemed ? 0.25 : 0.15))
                        .frame(height: 0.5)
                        .gridCellUnsizedAxes(.horizontal)
                }
                GridRow {
                    Group {
                        if isClosed {
                            HStack(spacing: 4) {
                                Text("\(lane + 1)")
                                ClosedLaneMark(color: style.textSec, lineWidth: 2.4)
                                    .frame(width: 12, height: 12)
                            }
                        } else {
                            Text("\(lane + 1)")
                        }
                    }
                    .font(.headline.monospacedDigit())
                    .foregroundStyle(style.secondaryText)
                    .frame(width: 64)
                    if hasPar {
                        Text("\(pars[lane])")
                            .font(.body.monospacedDigit())
                            .foregroundStyle(style.secondaryText)
                            .frame(width: 46)
                    }
                    ForEach(0..<playerCount, id: \.self) { player in
                        let value = scores[player].indices.contains(lane) ? scores[player][lane] : 0
                        playerColumn {
                            Text(value == 0 ? "–" : "\(value)")
                                .font(value == 1
                                      ? .system(.title2, design: style.displayDesign).bold()
                                      : .system(.title2, design: style.displayDesign))
                                .monospacedDigit()
                                .foregroundStyle(value == 1 ? AnyShapeStyle(style.ace)
                                                 : (value == 0 ? style.secondaryText : style.primaryText))
                                .neonGlow(style.ace, radius: 4, isOn: style.isNeon && value == 1)
                        }
                    }
                }
                .frame(height: 44)
                .opacity(isClosed ? 0.5 : 1)
            }

            Divider().gridCellUnsizedAxes(.horizontal)

            GridRow {
                Text("Gesamt")
                    .font(.subheadline.bold())
                    .minimumScaleFactor(0.7)
                    .lineLimit(1)
                    .foregroundStyle(style.primaryText)
                    .frame(width: 64)
                if hasPar {
                    Text(parTotal.map { "\($0)" } ?? "–")
                        .font(.body.bold().monospacedDigit())
                        .foregroundStyle(style.secondaryText)
                        .frame(width: 46)
                }
                ForEach(0..<playerCount, id: \.self) { player in
                    playerColumn {
                        Text("\(total(for: player))")
                            .font(.system(.title2, design: style.displayDesign).bold())
                            .monospacedDigit()
                            .foregroundStyle(winners.contains(player) ? AnyShapeStyle(style.winner) : style.primaryText)
                            .neonGlow(style.winner, radius: 6, isOn: style.isNeon && winners.contains(player))
                    }
                }
            }
            .frame(height: 52)
        }
        .padding(.vertical, 4)

        return VStack(alignment: .leading, spacing: 8) {
            Text("Scorecard").font(.headline)
                .foregroundStyle(style.primaryText)
            Group {
                if fills {
                    table
                } else {
                    ScrollView(.horizontal, showsIndicators: false) { table }
                }
            }
            .themedCard(style, cornerRadius: 14)
        }
    }
}

