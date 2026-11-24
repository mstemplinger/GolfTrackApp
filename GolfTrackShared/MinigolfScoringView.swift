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
        // Eine neue Runde beginnt an der ersten Bahn der Spielreihenfolge
        // (Startbahn), eine fortgesetzte dort, wo sie stand.
        _currentHole = State(initialValue: config.initialScores == nil
                             ? (config.playOrder.first ?? 0) : config.initialHole)
        _challenges = State(initialValue: config.challenges)
        _startedAt = State(initialValue: config.initialScores == nil ? Date() : nil)
    }

    private var playerCount: Int { config.playerNames.count }
    private var holeCount: Int { config.numberOfHoles }
    /// Farben der Anlage – klassisch genau die bisherigen aus `AppTheme`.
    private var style: CourseThemeStyle { config.theme.style }

    /// Bahnen in Spielreihenfolge – Startbahn und gesperrte Bahnen eingerechnet.
    private var order: [Int] { config.playOrder }
    /// Stelle der laufenden Bahn in der Reihenfolge. Eine inzwischen gesperrte
    /// Bahn zählt als Anfang.
    private var position: Int { order.firstIndex(of: currentHole) ?? 0 }
    private var isLastLane: Bool { position == order.count - 1 }

    /// Wer auf dieser Bahn noch bei 0 steht, hat nichts eingetragen – jede
    /// Bahn braucht mindestens einen Schlag.
    private var missing: [Bool] { (0..<playerCount).map { scores[$0][currentHole] == 0 } }
    private var isWarning: Bool { warnedHole == currentHole && missing.contains(true) }

    /// Erste Bahn und sonst noch nirgends etwas gezählt. Die Erklärung bleibt
    /// die ganze Bahn über stehen – verschwände sie beim ersten Tipp, sprängen
    /// die Karten unter dem Finger nach oben.
    private var nothingCountedYet: Bool {
        position == 0 && scores.allSatisfy { row in
            row.indices.allSatisfy { row[$0] == 0 || $0 == currentHole }
        }
    }

    /// Fertig ist eine Bahn, wenn alle Spieler etwas eingetragen haben.
    private var lanesDone: [Bool] {
        order.map { lane in scores.allSatisfy { $0.indices.contains(lane) && $0[lane] > 0 } }
    }

    private func total(for player: Int) -> Int {
        scores[player].reduce(0, +)
    }

    /// Platz eines Spielers, 0 = vorn. Gleich viele Schläge, gleicher Platz:
    /// Zwei mit je 1 Schlag sind beide Erste, der Nächste ist Dritter.
    private func place(of player: Int) -> Int {
        let own = total(for: player)
        return (0..<playerCount).filter { total(for: $0) < own }.count
    }

    var body: some View {
        VStack(spacing: 0) {
            holeHeader
            progress
            ScrollView {
                VStack(spacing: 10) {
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
        // Karten in der Liste (Wettkämpfe, Hinweise, Werbung) lesen das Theme mit.
        .environment(\.courseTheme, config.theme)
        // Einmalige Frage nach der anonymen Rundenstatistik – nur bei einer
        // frisch gestarteten Runde an einer Anlage aus dem Verzeichnis.
        .roundStatsStartPrompt(isEligible: config.courseID != nil && startedAt != nil)
        // Die Bahnnummer steht groß über der Karte, nicht in der Leiste.
        .navigationBarTitleDisplayMode(.inline)
        .themedNavigationBar(style)
        // Klassisch und im Neon-Theme dunkel – ohne Leuchten auf hellem Grund
        // gäbe es dort nichts zu sehen. Das Abenteuer-Theme ist hell.
        .themedColorScheme(style)
        .toolbar {
            ToolbarItem(placement: .topBarTrailing) {
                Button("Ergebnis") {
                    Haptics.tap()
                    showResults = true
                }
                    .foregroundStyle(style.resultAction)
            }
            ToolbarItem(placement: .topBarTrailing) {
                Button {
                    Haptics.tap()
                    showChallenges = true
                } label: {
                    Image(systemName: challenges.isEmpty ? "trophy" : "trophy.fill")
                        .neonGlow(style.ace, radius: 5, isOn: style.isNeon)
                }
                .foregroundStyle(style.isThemed ? style.ace : AppTheme.gold)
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
                offersRoundStats: config.courseID != nil
            )
            // Sheets bekommen die Umgebung nicht in jedem Fall mit – lieber
            // ausdrücklich weiterreichen. Ein Sheet ist eine eigene
            // Darstellung, hell oder dunkel muss es selbst sagen.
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
        .onChange(of: challenges) { persist(); MinigolfGameStore.saveChallenges(challenges) }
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
            theme: config.theme.rawValue
        ))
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
        reportRoundStats()
        // Der Clip hängt hieran seinen Hinweis auf die volle App; in der App
        // hört niemand zu.
        NotificationCenter.default.post(name: .minigolfRoundFinished, object: nil)
        #if !APPCLIP
        wc.sendMinigolfState(currentState(active: false))
        #endif
        showResults = false
        dismiss()
    }

    /// Anonyme Zusammenfassung an die Anlage – nur an einer Anlage aus dem
    /// Verzeichnis und nur mit Einwilligung (`contribute` prüft sie).
    private func reportRoundStats() {
        guard let slug = config.courseID, !slug.isEmpty else { return }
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
        RoundStatsService.shared.contribute(slug: slug, payload: payload)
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
            showResults = true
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

    /// „von 18 · Par 3 · Max. 6 Schläge, dann 7“ – Par und Hausregel nur,
    /// wenn die Anlage sie pflegt.
    private var infoLine: String {
        var parts = [String(localized: "von \(holeCount)")]
        if let par = config.par(at: currentHole) {
            parts.append(String(localized: "Par \(par)"))
        }
        if let max = config.maxStrokes, max > 0 {
            parts.append(String(localized: "Max. \(max) Schläge, dann \(max + 1)"))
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
                                label: { Text("Bahn \(order[$0] + 1)") },
                                onPick: { index in
                                    Haptics.selection()
                                    go(to: order[index])
                                })
                .padding(.horizontal, 8)
        case .strip:
            MinigolfHoleStrip(order: order, position: position, done: lanesDone, style: style) { lane in
                Haptics.selection()
                go(to: lane)
            }
        }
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
                    guard scores[i][currentHole] < config.strokeCap else { return }
                    Haptics.stroke()
                    scores[i][currentHole] += 1
                } label: {
                    // Solange in der Runde noch nichts gezählt ist, lenkt ein
                    // sanftes Pulsieren den Blick auf den Knopf.
                    plusSymbol
                        .modifier(GentlePulse(isOn: nothingCountedYet && value == 0 && !reduceMotion))
                }
                .buttonStyle(.plain)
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

    @ViewBuilder
    private var plusSymbol: some View {
        if style.isThemed {
            Image(systemName: "plus")
                .font(.title3.weight(.bold))
                .foregroundStyle(style.onAccent(classic: .white))
                .frame(width: 38, height: 38)
                .background(style.accent, in: Circle())
                .neonGlow(style.accent, radius: 7, isOn: style.isNeon)
                .stamped(style, cornerRadius: 19)
        } else {
            Image(systemName: "plus.circle.fill")
                .font(.title)
                .foregroundStyle(AppTheme.gold)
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
    let style: CourseThemeStyle
    let onPick: (Int) -> Void

    var body: some View {
        HStack(spacing: 0) {
            ForEach(Array(order.enumerated()), id: \.element) { index, lane in
                let current = index == position
                let finished = done.indices.contains(index) && done[index]
                Button {
                    onPick(lane)
                } label: {
                    dot(current: current, finished: finished)
                        .frame(maxWidth: .infinity, minHeight: 32)
                        .contentShape(Rectangle())
                }
                .buttonStyle(.plain)
                .accessibilityLabel(Text("Bahn \(lane + 1)"))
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

struct MinigolfResultsView: View {
    let playerNames: [String]
    let numberOfHoles: Int
    let scores: [[Int]]
    var challenges: [MinigolfChallenge] = []
    var onFinish: (() -> Void)? = nil
    /// Für den Teil-Text; fehlt beides, bleibt es dort einfach weg.
    var courseName: String? = nil
    var date: Date? = nil
    /// Haken „Ergebnis anonym an die Anlage melden“ zeigen – nur, wenn an
    /// einer Anlage aus dem Verzeichnis gespielt wird.
    var offersRoundStats = false
    @Environment(\.dismiss) private var dismiss
    /// Theme der Anlage; aus dem Verlauf heraus geöffnet immer klassisch.
    @Environment(\.courseTheme) private var courseTheme
    private var style: CourseThemeStyle { courseTheme.style }

    private func total(for player: Int) -> Int {
        scores[player].reduce(0, +)
    }

    /// `place` zählt wie im Sport: Bei Gleichstand teilen sich alle den
    /// Platz – zweimal Gold, dann Bronze, kein Silber.
    private var ranked: [(index: Int, name: String, total: Int, place: Int)] {
        let totals = (0..<playerNames.count).map { total(for: $0) }
        return (0..<playerNames.count)
            .map { i in (i, playerNames[i], totals[i], totals.filter { $0 < totals[i] }.count) }
            .sorted { $0.total < $1.total }
    }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 20) {
                    rankingList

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

                    scorecardTable

                    if onFinish != nil, offersRoundStats {
                        RoundStatsConsentToggle()
                    }

                    if let onFinish {
                        Button {
                            Haptics.celebrate()
                            onFinish()
                        } label: {
                            Label("Spiel beenden & speichern", systemImage: "checkmark.circle.fill")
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
                }
                .padding()
            }
            .background(style.bg.ignoresSafeArea())
            .navigationTitle("Ergebnis")
            .navigationBarTitleDisplayMode(.inline)
            .themedNavigationBar(style)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Fertig") {
                        Haptics.tap()
                        dismiss()
                    }
                    // Klassisch dasselbe Gold wie die Leiste; `.tint` allein
                    // erreicht den Knopf in der Leiste nicht.
                    .foregroundStyle(style.tint)
                }
            }
        }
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

    private func medal(for place: Int) -> String {
        switch place {
        case 0: return "🥇"
        case 1: return "🥈"
        case 2: return "🥉"
        default: return "\(place + 1)."
        }
    }

    private var scorecardTable: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Scorecard").font(.headline)
                .foregroundStyle(style.primaryText)
            ScrollView(.horizontal, showsIndicators: false) {
                VStack(alignment: .leading, spacing: 0) {
                    HStack(spacing: 0) {
                        Text("Spieler")
                            .frame(width: 80, alignment: .leading)
                            .font(.caption.bold())
                        ForEach(0..<numberOfHoles, id: \.self) { h in
                            Text("\(h + 1)")
                                .frame(width: 28)
                                .font(.caption)
                                .foregroundStyle(.secondary)
                        }
                        Text("∑")
                            .frame(width: 36, alignment: .trailing)
                            .font(.caption.bold())
                    }
                    .frame(height: 26)

                    Divider()

                    ForEach(Array(ranked.enumerated()), id: \.offset) { _, entry in
                        HStack(spacing: 0) {
                            Text(entry.name)
                                .frame(width: 80, alignment: .leading)
                                .font(.caption)
                                .lineLimit(1)
                            ForEach(0..<numberOfHoles, id: \.self) { h in
                                let s = scores[entry.index][h]
                                Text(s == 0 ? "–" : "\(s)")
                                    .frame(width: 28)
                                    .font(s == 1 && style.isThemed ? .caption.bold() : .caption)
                                    .foregroundStyle(s == 1 ? AnyShapeStyle(style.ace)
                                                     : (s == 0 ? style.secondaryText : style.primaryText))
                                    .neonGlow(style.ace, radius: 4, isOn: style.isNeon && s == 1)
                            }
                            Text("\(entry.total)")
                                .frame(width: 36, alignment: .trailing)
                                .font(.caption.bold())
                        }
                        .frame(height: 28)
                    }
                }
                .padding(12)
            }
            .themedCard(style, cornerRadius: 14)
        }
    }
}

