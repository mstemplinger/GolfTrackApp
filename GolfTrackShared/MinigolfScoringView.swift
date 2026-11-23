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
    @Environment(\.dismiss) private var dismiss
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
        _currentHole = State(initialValue: config.initialHole)
        _challenges = State(initialValue: config.challenges)
        _startedAt = State(initialValue: config.initialScores == nil ? Date() : nil)
    }

    private var playerCount: Int { config.playerNames.count }
    private var holeCount: Int { config.numberOfHoles }
    /// Farben der Anlage – klassisch genau die bisherigen aus `AppTheme`.
    private var style: CourseThemeStyle { config.theme.style }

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
            progressBar
            ScrollView {
                VStack(spacing: 10) {
                    ForEach(0..<playerCount, id: \.self) { i in
                        playerCard(for: i)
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
        .navigationTitle("Loch \(currentHole + 1) / \(holeCount)")
        .navigationBarTitleDisplayMode(.inline)
        .themedNavigationBar(style)
        // Klassisch und im Neon-Theme dunkel – ohne Leuchten auf hellem Grund
        // gäbe es dort nichts zu sehen. Das Abenteuer-Theme ist hell.
        .themedColorScheme(style)
        .toolbar {
            // Mit Theme trägt der Titel dessen Schrift: im Neon-Theme leuchtet
            // er wie ein Röhrenschild, im Abenteuer steht er mit Serifen.
            // Derselbe Text wie in `navigationTitle` – der bleibt für den
            // Zurück-Knopf und VoiceOver stehen.
            if style.isThemed {
                ToolbarItem(placement: .principal) {
                    Text("Loch \(currentHole + 1) / \(holeCount)")
                        .font(.system(.headline, design: style.displayDesign).weight(style.isAdventure ? .bold : .semibold))
                        .foregroundStyle(style.title)
                        .neonGlow(style.titleGlow, radius: 8, isOn: style.isNeon)
                        .monospacedDigit()
                }
            }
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
        // Screenshot des Ergebnisses ohne Tippen (siehe `HomeView.openDebugScreen`).
        .task {
            guard ProcessInfo.processInfo.environment["GOLFTRACK_OPEN"] == "minigolfResults" else { return }
            try? await Task.sleep(for: .milliseconds(700))
            showResults = true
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
        if currentHole != s.currentHole { currentHole = s.currentHole }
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

    @ViewBuilder
    private var progressBar: some View {
        switch style.progress {
        case .segments:
            neonProgressBar
        case .map:
            TreasureMapProgress(current: currentHole, total: holeCount, style: style)
                .padding(.horizontal, 8)
                .padding(.top, 4)
        case .bar:
            GeometryReader { geo in
                ZStack(alignment: .leading) {
                    Rectangle().fill(.secondary.opacity(0.15))
                    Rectangle()
                        .fill(AppTheme.gold)
                        .frame(width: geo.size.width * CGFloat(currentHole + 1) / CGFloat(holeCount))
                        .animation(.easeInOut(duration: 0.25), value: currentHole)
                }
            }
            .frame(height: 3)
        }
    }

    /// Neon: eine Röhre je Bahn. Gespielte leuchten pink, die laufende hell,
    /// der Rest ist dunkel – im Halbdunkel sieht man so auf einen Blick, wie
    /// weit die Runde ist.
    private var neonProgressBar: some View {
        HStack(spacing: holeCount > 24 ? 2 : 3) {
            ForEach(0..<holeCount, id: \.self) { hole in
                Capsule()
                    .fill(hole < currentHole ? style.accent
                          : hole == currentHole ? style.title : Color.white.opacity(0.12))
                    .neonGlow(style.accent, radius: hole == currentHole ? 6 : 3, isOn: hole <= currentHole)
            }
        }
        .frame(height: 4)
        .padding(.horizontal)
        .padding(.top, 6)
        .padding(.bottom, 2)
        .animation(.easeInOut(duration: 0.25), value: currentHole)
        .accessibilityHidden(true)
    }

    private func playerCard(for i: Int) -> some View {
        let rank = place(of: i)
        let value = scores[i][currentHole]
        return HStack(spacing: 12) {
            rankBadge(rank)

            VStack(alignment: .leading, spacing: 2) {
                Text(config.playerNames[i]).font(.headline)
                    .foregroundStyle(style.primaryText)
                Text("Gesamt: \(total(for: i))")
                    .font(.caption)
                    .foregroundStyle(style.secondaryText)
                    .monospacedDigit()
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

                Text("\(value)")
                    .font(style.isThemed ? .system(.title, design: style.displayDesign).bold() : .title.bold())
                    .monospacedDigit()
                    .foregroundStyle(style.isThemed && value == 0 ? AnyShapeStyle(style.disabled) : style.scoreNumber)
                    .neonGlow(style.scoreGlow, radius: 8, isOn: style.isNeon && value > 0)
                    .frame(width: 40, alignment: .center)

                Button {
                    guard scores[i][currentHole] < 20 else { return }
                    Haptics.stroke()
                    scores[i][currentHole] += 1
                } label: {
                    plusSymbol
                }
                .buttonStyle(.plain)
            }
        }
        .padding()
        .themedCard(style, cornerRadius: 14, glow: leads(i) ? style.ace : nil)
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

    private var bottomNav: some View {
        HStack(spacing: 12) {
            Button {
                Haptics.selection()
                withAnimation(.easeInOut(duration: 0.2)) { currentHole -= 1 }
            } label: {
                Label("Zurück", systemImage: "chevron.left")
                    .font(.subheadline.bold())
                    .foregroundStyle(style.primaryText)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 14)
                    .themedCard(style, cornerRadius: 12)
            }
            .disabled(currentHole == 0)
            .opacity(currentHole == 0 ? 0.3 : 1)
            .buttonStyle(.plain)

            if currentHole < holeCount - 1 {
                Button {
                    // Ein Ass auf dieser Bahn wird gefeiert, sonst reicht ein Klopfer.
                    scores.contains { $0[currentHole] == 1 } ? Haptics.ace() : Haptics.holeFinished()
                    withAnimation(.easeInOut(duration: 0.2)) { currentHole += 1 }
                } label: {
                    HStack(spacing: 6) {
                        Text("Weiter")
                        Image(systemName: "chevron.right")
                    }
                    .font(.subheadline.bold())
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 14)
                    .background(style.accent, in: RoundedRectangle(cornerRadius: 12))
                    .foregroundStyle(style.onAccent(classic: .white))
                    .neonGlow(style.accent, radius: 10, isOn: style.isNeon)
                    .stamped(style, cornerRadius: 12)
                }
                .buttonStyle(.plain)
            } else {
                Button {
                    Haptics.celebrate()
                    showResults = true
                } label: {
                    Text("Ergebnis")
                        .font(.subheadline.bold())
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 14)
                        .background(style.accent, in: RoundedRectangle(cornerRadius: 12))
                        .foregroundStyle(style.onAccent(classic: .white))
                        .neonGlow(style.accent, radius: 10, isOn: style.isNeon)
                        .stamped(style, cornerRadius: 12)
                }
                .buttonStyle(.plain)
            }
        }
        .padding()
        .background(style.bg)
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

