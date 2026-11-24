import SwiftUI

/// Einstieg nach dem Scannen des QR-Codes an einer Minigolfanlage:
/// kurze Begrüßung → Frage nach dem Tutorial → Spieler → Runde läuft.
///
/// Wird sowohl von der Anlagen-Liste in `MinigolfView` als auch vom
/// Deep-Link-Handler in `ContentView` präsentiert (und später vom App Clip).
struct MinigolfCourseStartView: View {

    let course: MinigolfCourseEntry

    private enum Step { case welcome, tutorialQuestion, tutorial, players }

    @Environment(\.dismiss) private var dismiss
    @State private var step: Step = .welcome
    @State private var rawNames: [String] = ["", ""]
    @State private var challenges: [MinigolfChallenge] = []
    @State private var tutorialPage = 0
    @State private var config: MinigolfConfig?
    /// Wurde die Runde schon gestartet? Dann schließt der Flow sich mit ihr.
    @State private var didStart = false
    /// Startbahn (0-basiert) – nur wählbar, wenn die Anlage freien Start erlaubt.
    @State private var startLane = 0

    private var rules: MinigolfGameRules { course.rules }
    private var openLanes: [Int] { rules.openLanes(holes: course.holes) }

    /// Schon die Begrüßung trägt das Theme der Anlage – wer im Schwarzlicht
    /// scannt, soll nicht erst von einem grünen Bildschirm geblendet werden.
    private var style: CourseThemeStyle { course.theme.style }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 18) {
                    switch step {
                    case .welcome:          welcomeStep
                    case .tutorialQuestion: tutorialQuestionStep
                    case .tutorial:         tutorialStep
                    case .players:          playersStep
                    }
                }
                .padding()
                .animation(.easeInOut(duration: 0.25), value: step)
            }
            .background(style.bg.ignoresSafeArea())
            .navigationTitle(course.name)
            .navigationBarTitleDisplayMode(.inline)
            .themedNavigationBar(style)
            .toolbar {
                // Im App Clip gibt es nichts, wohin man abbrechen könnte: Die
                // Begrüßung ist dort der erste Bildschirm, `dismiss()` läuft
                // ins Leere. In der App liegt der Ablauf über der Anlagenliste,
                // dort führt der Knopf zurück.
                #if !APPCLIP
                ToolbarItem(placement: .topBarLeading) {
                    Button("Abbrechen") {
                        Haptics.tap()
                        dismiss()
                    }
                        .foregroundStyle(style.tint)
                }
                #endif
            }
            .navigationDestination(item: $config) { config in
                MinigolfScoringView(config: config)
            }
        }
        // Hinweise und Wettkampf-Karte lesen das Theme mit.
        .environment(\.courseTheme, course.theme)
        // Das Abenteuer-Theme ist hell – schon ab der Begrüßung.
        .themedColorScheme(style)
        .onAppear {
            rawNames = MinigolfGameStore.initialNames(fallback: rawNames)
            // Mehr Namen, als die Anlage pro Gruppe zulässt, gar nicht erst vorbelegen.
            if rawNames.count > rules.playerLimit {
                rawNames = Array(rawNames.prefix(rules.playerLimit))
            }
            if !openLanes.contains(startLane) { startLane = openLanes.first ?? 0 }
            if challenges.isEmpty {
                challenges = MinigolfGameStore.loadChallenges()
            }
        }
        // Runde beendet oder verlassen → gesamten Flow schließen
        .onChange(of: config) { _, newValue in
            if newValue == nil && didStart { dismiss() }
        }
    }

    // MARK: - Schritt 1: Begrüßung

    private var welcomeStep: some View {
        VStack(spacing: 18) {
            if style.isNeon {
                neonSign
            } else if style.isAdventure {
                // Abenteuer: der Name auf einem Holzschild wie im Browser.
                WoodenSign(text: course.name)
            } else {
                Image(systemName: "flag.2.crossed.fill")
                    .font(.system(size: 46))
                    .foregroundStyle(AppTheme.gold)
                    .padding(.top, 12)
            }

            VStack(spacing: 6) {
                Text("Willkommen!")
                    .font(.title.bold())
                    .foregroundStyle(style.primaryText)
                Text(course.welcome)
                    .font(.subheadline)
                    .foregroundStyle(style.secondaryText)
                    .multilineTextAlignment(.center)
            }

            VStack(spacing: 10) {
                infoRow(icon: "mappin.and.ellipse", Text(course.location))
                infoRow(icon: "flag.fill", Text("\(course.holes) Bahnen"))
                if let max = course.maxStrokes {
                    infoRow(icon: "number.circle", Text("Max. \(max) Schläge, dann \(max + 1)"))
                }
                if !course.notes.isEmpty {
                    infoRow(icon: "info.circle", Text(course.notes))
                }
            }
            .padding()
            .frame(maxWidth: .infinity)
            .themedCard(style, cornerRadius: 16)

            CourseHintsCard(hints: course.hints)

            Button {
                Haptics.medium()
                step = .tutorialQuestion
            } label: {
                Text("Los geht's").themedPrimaryButton(style)
            }
            .buttonStyle(.plain)
        }
    }

    /// Neon: der Name der Anlage als leuchtendes Röhrenschild statt des
    /// Fahnen-Symbols – so wie auf der Startseite im Browser.
    private var neonSign: some View {
        Text(verbatim: course.name)
            .font(.system(size: 34, weight: .medium, design: .rounded))
            .multilineTextAlignment(.center)
            .foregroundStyle(style.title)
            .neonGlow(style.titleGlow, radius: 14)
            .minimumScaleFactor(0.6)
            .lineLimit(3)
            .padding(.horizontal, 18)
            .padding(.vertical, 20)
            .frame(maxWidth: .infinity)
            .overlay(
                RoundedRectangle(cornerRadius: 24)
                    .strokeBorder(Color(red: 0.78, green: 0.66, blue: 1.0), lineWidth: 2)
                    .neonGlow(Color(red: 0.61, green: 0.42, blue: 1.0), radius: 10)
            )
            .padding(.top, 12)
    }

    private func infoRow(icon: String, _ label: Text) -> some View {
        HStack(spacing: 10) {
            Image(systemName: icon)
                .font(.subheadline)
                .foregroundStyle(style.tint)
                .frame(width: 22)
            label
                .font(.subheadline)
                .foregroundStyle(style.secondaryText)
            Spacer(minLength: 0)
        }
    }

    // MARK: - Schritt 2: Tutorial ja/nein

    private var tutorialQuestionStep: some View {
        VStack(spacing: 18) {
            Image(systemName: "questionmark.circle.fill")
                .font(.system(size: 46))
                .foregroundStyle(style.accent)
                .neonGlow(style.accent, radius: 10, isOn: style.isNeon)
                .padding(.top, 12)

            VStack(spacing: 6) {
                Text("Kurz erklärt?")
                    .font(.title2.bold())
                    .foregroundStyle(style.primaryText)
                Text("Drei Sätze, wie das Zählen in der App funktioniert – oder direkt loslegen.")
                    .font(.subheadline)
                    .foregroundStyle(style.secondaryText)
                    .multilineTextAlignment(.center)
            }

            VStack(spacing: 10) {
                Button {
                    Haptics.tap()
                    tutorialPage = 0
                    step = .tutorial
                } label: {
                    Label("Ja, kurz zeigen", systemImage: "sparkles")
                        .themedPrimaryButton(style)
                }
                .buttonStyle(.plain)

                Button {
                    Haptics.tap()
                    step = .players
                } label: {
                    Label("Nein, direkt starten", systemImage: "figure.golf")
                        .font(.headline)
                        // Klassisch und Neon weiß (`style.text`), im Abenteuer Tinte.
                        .foregroundStyle(style.text)
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 16)
                        .themedCard(style, cornerRadius: 14)
                }
                .buttonStyle(.plain)
            }
        }
    }

    // MARK: - Schritt 3: Mini-Tutorial

    private struct TutorialSlide: Identifiable {
        let id = UUID()
        let icon: String
        let title: LocalizedStringKey
        let text: LocalizedStringKey
    }

    private static let tutorialSlides: [TutorialSlide] = [
        .init(icon: "plus.circle.fill",
              title: "Schläge zählen",
              text: "Jeder Spieler hat eine eigene Zeile. Nach jedem Schlag auf + tippen – verzählt? Das Minus korrigiert."),
        .init(icon: "chevron.right.circle.fill",
              title: "Bahn für Bahn",
              text: "Unten auf „Weiter“ geht es zur nächsten Bahn. Der Stand wird automatisch gesichert, auch wenn du das Handy weglegst."),
        .init(icon: "trophy.fill",
              title: "Ergebnis",
              text: "Oben rechts siehst du jederzeit die Tabelle. Nach der letzten Bahn steht der Sieger fest.")
    ]

    private var tutorialStep: some View {
        let slides = Self.tutorialSlides
        return VStack(spacing: 18) {
            TabView(selection: $tutorialPage) {
                ForEach(Array(slides.enumerated()), id: \.element.id) { index, slide in
                    VStack(spacing: 14) {
                        Image(systemName: slide.icon)
                            .font(.system(size: 46))
                            .foregroundStyle(style.accent)
                            .neonGlow(style.accent, radius: 10, isOn: style.isNeon)
                        Text(slide.title)
                            .font(.title3.bold())
                            .foregroundStyle(style.primaryText)
                        Text(slide.text)
                            .font(.subheadline)
                            .foregroundStyle(style.secondaryText)
                            .multilineTextAlignment(.center)
                            .padding(.horizontal)
                        Spacer(minLength: 0)
                    }
                    .padding(.top, 20)
                    .tag(index)
                }
            }
            .tabViewStyle(.page(indexDisplayMode: .always))
            .frame(height: 280)

            Button {
                Haptics.selection()
                if tutorialPage < slides.count - 1 {
                    withAnimation(.easeInOut(duration: 0.2)) { tutorialPage += 1 }
                } else {
                    step = .players
                }
            } label: {
                Group {
                    if tutorialPage < slides.count - 1 {
                        Text("Weiter")
                    } else {
                        Text("Verstanden")
                    }
                }
                .themedPrimaryButton(style)
            }
            .buttonStyle(.plain)

            Button("Überspringen") {
                Haptics.tap()
                step = .players
            }
                .font(.subheadline)
                .foregroundStyle(style.secondaryText)
        }
    }

    // MARK: - Schritt 4: Spieler

    private var playersStep: some View {
        VStack(spacing: 18) {
            VStack(spacing: 6) {
                Text("Wer spielt mit?")
                    .font(.title2.bold())
                    .foregroundStyle(style.primaryText)
                Text("Namen sind optional – leer lassen geht auch.")
                    .font(.subheadline)
                    .foregroundStyle(style.secondaryText)
            }
            .padding(.top, 8)

            playersCard

            MinigolfChallengeSetupCard(selection: $challenges, initiallyExpanded: false)

            if rules.startAnyLane, openLanes.count > 1 {
                startLanePicker
            }

            if !rules.houseRules.isEmpty {
                houseRulesCard
            }

            Button {
                Haptics.medium()
                startRound()
            } label: {
                // Gesperrte Bahnen zählen nicht mit.
                Text("Runde starten · \(openLanes.count) Bahnen").themedPrimaryButton(style)
            }
            .buttonStyle(.plain)

            // Welche Bahnen heute fehlen – damit sich niemand an Bahn 3
            // wundert. Auf der Zählkarte stehen sie als ⊘ in der Bahnleiste.
            let closedNumbers = rules.closedLaneNumbers(holes: course.holes)
            if !closedNumbers.isEmpty {
                HStack(alignment: .firstTextBaseline, spacing: 8) {
                    ClosedLaneMark(color: style.textSec)
                        .frame(width: 15, height: 15)
                        .alignmentGuide(.firstTextBaseline) { $0[.bottom] - 2 }
                    Self.closedLanesText(closedNumbers)
                        .fixedSize(horizontal: false, vertical: true)
                }
                .font(.footnote)
                .foregroundStyle(style.secondaryText)
                .frame(maxWidth: .infinity)
            }
        }
    }

    private var playersCard: some View {
        VStack(spacing: 8) {
            ForEach(Array(rawNames.indices), id: \.self) { i in
                playerRow(i)
            }
            playerCountButtons
        }
        .padding()
        .themedCard(style, cornerRadius: 16)
    }

    private func playerRow(_ index: Int) -> some View {
        HStack(spacing: 10) {
            Text("\(index + 1)")
                .font(.caption.bold())
                .foregroundStyle(.white)
                .frame(width: 24, height: 24)
                .background(style.accent.opacity(0.75), in: Circle())
            TextField("Spieler \(index + 1)", text: $rawNames[index])
                .font(.body)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 10)
        .background(style.cardAlt, in: RoundedRectangle(cornerRadius: 10))
    }

    private var playerCountButtons: some View {
        HStack(spacing: 10) {
            if rawNames.count < rules.playerLimit {
                Button {
                    Haptics.tap()
                    withAnimation(.spring(response: 0.3)) { rawNames.append("") }
                } label: {
                    Label("Hinzufügen", systemImage: "plus")
                        .font(.subheadline.bold())
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 10)
                        .background(style.tint.opacity(0.12), in: RoundedRectangle(cornerRadius: 10))
                        .foregroundStyle(style.tint)
                }
                .buttonStyle(.plain)
            }
            if rawNames.count > 1 {
                Button {
                    Haptics.decrement()
                    withAnimation(.spring(response: 0.3)) {
                        if !rawNames.isEmpty { rawNames.removeLast() }
                    }
                } label: {
                    Label("Entfernen", systemImage: "minus")
                        .font(.subheadline.bold())
                        .frame(maxWidth: .infinity)
                        .padding(.vertical, 10)
                        .background(Color.red.opacity(0.1), in: RoundedRectangle(cornerRadius: 10))
                        .foregroundStyle(.red)
                }
                .buttonStyle(.plain)
            }
        }
    }

    /// „Bahn 3 ist gerade nicht verfügbar.“ bzw. „Die Bahnen 3 und 5 …“ –
    /// wie `closedLanes` in `web/src/i18n/play.ts`.
    static func closedLanesText(_ lanes: [Int]) -> Text {
        if lanes.count == 1, let lane = lanes.first {
            return Text("Bahn \(lane) ist gerade nicht verfügbar.")
        }
        let list = lanes.map(String.init).formatted(.list(type: .and))
        return Text("Die Bahnen \(list) sind gerade nicht verfügbar.")
    }

    /// Startbahn wählen – die Runde läuft von dort im Kreis.
    private var startLanePicker: some View {
        HStack {
            Label("Startbahn", systemImage: "arrow.triangle.turn.up.right.circle")
                .font(.subheadline.bold())
                .foregroundStyle(style.primaryText)
            Spacer()
            Picker(selection: $startLane) {
                ForEach(openLanes, id: \.self) { lane in
                    Text("Bahn \(lane + 1)").tag(lane)
                }
            } label: {
                Text("Startbahn")
            }
            .pickerStyle(.menu)
            .tint(style.tint)
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 8)
        .themedCard(style, cornerRadius: 14)
    }

    /// Hausregeln der Anlage, vom Betreiber geschrieben – vor dem Start zu lesen.
    private var houseRulesCard: some View {
        VStack(alignment: .leading, spacing: 6) {
            Text("Hausregeln")
                .font(.caption.weight(.semibold))
                .textCase(.uppercase)
                .tracking(1.2)
                .foregroundStyle(style.tint)
            Text(verbatim: rules.houseRules)
                .font(.subheadline)
                .foregroundStyle(style.secondaryText)
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .themedCard(style, cornerRadius: 14)
    }

    // MARK: - Start

    private func startRound() {
        let names = rawNames.prefix(rules.playerLimit).enumerated().map { i, name in
            // Der Platzhalter im Feld war schon übersetzt, der daraus
            // entstehende Name bisher nicht – auf der Zählkarte stand dann
            // „Spieler 1“ mitten in einer französischen Runde.
            name.trimmingCharacters(in: .whitespaces).isEmpty
                ? String(localized: "Spieler \(i + 1)")
                : name
        }
        MinigolfGameStore.saveNames(rawNames)
        MinigolfGameStore.saveChallenges(challenges)
        MinigolfGameStore.clear()
        didStart = true
        config = MinigolfConfig(playerNames: names,
                                numberOfHoles: course.holes,
                                courseName: course.name,
                                courseID: course.id,
                                challenges: challenges,
                                hints: course.hints,
                                theme: course.theme,
                                maxStrokes: course.maxStrokes,
                                pars: course.pars,
                                rules: course.rules,
                                startLane: rules.startAnyLane ? startLane : 0)
    }
}

#Preview {
    MinigolfCourseStartView(course: MinigolfCourses.all[0])
        .preferredColorScheme(.dark)
}
