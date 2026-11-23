import SwiftUI

// MARK: - Auswahl

/// Liste zum An- und Abwählen der Wettkämpfe. Wird beim Einrichten der Runde
/// und im Sheet während der Runde verwendet.
struct MinigolfChallengeSelectionList: View {
    @Binding var selection: [MinigolfChallenge]
    @Environment(\.courseTheme) private var courseTheme
    private var style: CourseThemeStyle { courseTheme.style }

    var body: some View {
        VStack(spacing: 8) {
            ForEach(MinigolfChallenge.allCases) { challenge in
                Button {
                    Haptics.selection()
                    withAnimation(.spring(response: 0.3, dampingFraction: 0.8)) {
                        toggle(challenge)
                    }
                } label: {
                    row(challenge)
                }
                .buttonStyle(.plain)
            }
        }
    }

    private func toggle(_ challenge: MinigolfChallenge) {
        if let index = selection.firstIndex(of: challenge) {
            selection.remove(at: index)
        } else {
            selection.append(challenge)
        }
    }

    private func row(_ challenge: MinigolfChallenge) -> some View {
        let isOn = selection.contains(challenge)
        return HStack(alignment: .top, spacing: 12) {
            Image(systemName: challenge.sfSymbol)
                .font(.subheadline)
                .foregroundStyle(isOn ? style.onAccent(classic: .white) : style.highlight)
                .frame(width: 30, height: 30)
                .background(isOn ? style.highlight : style.highlight.opacity(0.15), in: Circle())

            VStack(alignment: .leading, spacing: 3) {
                Text(challenge.displayName)
                    .font(.subheadline.bold())
                    .foregroundStyle(style.primaryText)
                Text(challenge.rule)
                    .font(.caption)
                    .foregroundStyle(style.secondaryText)
                    .fixedSize(horizontal: false, vertical: true)
            }

            Spacer(minLength: 0)

            Image(systemName: isOn ? "checkmark.circle.fill" : "circle")
                .font(.title3)
                .foregroundStyle(isOn ? style.highlight : (style.isThemed ? style.disabled : Color.secondary.opacity(0.4)))
                .neonGlow(style.highlight, radius: 5, isOn: style.isNeon && isOn)
        }
        .padding(.horizontal, 12)
        .padding(.vertical, 10)
        .background(
            isOn ? style.highlight.opacity(0.12) : style.cardAlt,
            in: RoundedRectangle(cornerRadius: 10)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 10)
                .strokeBorder(isOn ? style.highlight.opacity(0.5) : .clear, lineWidth: 1)
        )
        .contentShape(Rectangle())
    }
}

/// Karte für den Einrichten-Bildschirm.
struct MinigolfChallengeSetupCard: View {
    @Binding var selection: [MinigolfChallenge]
    /// Eingeklappt starten (im QR-Ablauf soll die Karte nicht dominieren).
    @State private var isExpanded: Bool
    @Environment(\.courseTheme) private var courseTheme
    private var style: CourseThemeStyle { courseTheme.style }

    init(selection: Binding<[MinigolfChallenge]>, initiallyExpanded: Bool = true) {
        self._selection = selection
        self._isExpanded = State(initialValue: initiallyExpanded)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Button {
                Haptics.tap()
                withAnimation(.easeInOut(duration: 0.22)) { isExpanded.toggle() }
            } label: {
                HStack {
                    Label("Wettkämpfe", systemImage: "trophy.fill")
                        .font(.headline)
                        .foregroundStyle(style.primaryText)
                    Spacer()
                    if !selection.isEmpty {
                        Text("\(selection.count)")
                            .font(.subheadline.bold())
                            .foregroundStyle(style.onAccent(classic: .white))
                            .frame(width: 26, height: 26)
                            .background(style.highlight, in: Circle())
                    }
                    Image(systemName: isExpanded ? "chevron.up" : "chevron.down")
                        .font(.caption.bold())
                        .foregroundStyle(style.secondaryText)
                }
                .contentShape(Rectangle())
            }
            .buttonStyle(.plain)

            if isExpanded {
                Text("Nebenwertungen zusätzlich zur Schlagzahl – jede hat ihren eigenen Sieger. Lässt sich auch während der Runde noch ändern.")
                    .font(.caption)
                    .foregroundStyle(style.secondaryText)

                MinigolfChallengeSelectionList(selection: $selection)
            } else if !selection.isEmpty {
                Text(selection.map(\.displayName).joined(separator: " · "))
                    .font(.caption)
                    .foregroundStyle(style.secondaryText)
                    .lineLimit(2)
            }
        }
        .padding()
        .themedCard(style, cornerRadius: 16)
    }
}

/// Wettkämpfe mitten in der Runde ändern.
struct MinigolfChallengeSheet: View {
    @Binding var selection: [MinigolfChallenge]
    @Environment(\.dismiss) private var dismiss
    @Environment(\.courseTheme) private var courseTheme
    private var style: CourseThemeStyle { courseTheme.style }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 14) {
                    Text("Wettkämpfe zählen immer über die ganze Runde – auch wenn du sie erst jetzt einschaltest.")
                        .font(.caption)
                        .foregroundStyle(style.secondaryText)

                    MinigolfChallengeSelectionList(selection: $selection)
                }
                .padding()
            }
            .background(style.bg.ignoresSafeArea())
            .navigationTitle("Wettkämpfe")
            .navigationBarTitleDisplayMode(.inline)
            .themedNavigationBar(style)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Fertig") {
                        Haptics.tap()
                        dismiss()
                    }
                    .foregroundStyle(style.tint)
                }
            }
        }
    }
}

// MARK: - Live-Stand während der Runde

struct MinigolfChallengeLiveCard: View {
    let playerNames: [String]
    let scores: [[Int]]
    let challenges: [MinigolfChallenge]
    var onEdit: (() -> Void)? = nil
    @Environment(\.courseTheme) private var courseTheme
    private var style: CourseThemeStyle { courseTheme.style }

    private var results: [MinigolfChallengeResult] {
        MinigolfChallengeEngine.results(for: challenges, scores: scores, names: playerNames)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack {
                Label("Wettkämpfe", systemImage: "trophy.fill")
                    .font(.subheadline.bold())
                    .foregroundStyle(style.primaryText)
                Spacer()
                if let onEdit {
                    Button("Ändern") {
                        Haptics.tap()
                        onEdit()
                    }
                        .font(.caption.bold())
                        .foregroundStyle(style.tint)
                        .buttonStyle(.plain)
                }
            }

            VStack(spacing: 6) {
                ForEach(results) { result in
                    HStack(spacing: 8) {
                        Text(result.challenge.trophy)
                            .font(.caption)
                        Text(result.challenge.displayName)
                            .font(.caption.bold())
                            .foregroundStyle(style.secondaryText)
                        Spacer(minLength: 4)
                        if let value = result.leaderValueText {
                            Text(result.leaderNames)
                                .font(.caption.bold())
                                .foregroundStyle(style.primaryText)
                                .lineLimit(1)
                            Text(value)
                                .font(.caption.monospacedDigit())
                                .foregroundStyle(style.highlight)
                        } else {
                            Text("noch offen")
                                .font(.caption)
                                .foregroundStyle(style.secondaryText)
                        }
                    }
                }
            }
        }
        .padding(12)
        .themedCard(style, cornerRadius: 14)
    }
}

// MARK: - Pokale im Ergebnis

struct MinigolfAwardsCard: View {
    let playerNames: [String]
    let scores: [[Int]]
    let challenges: [MinigolfChallenge]
    @Environment(\.courseTheme) private var courseTheme
    private var style: CourseThemeStyle { courseTheme.style }

    private var results: [MinigolfChallengeResult] {
        MinigolfChallengeEngine.results(for: challenges, scores: scores, names: playerNames)
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text("Pokale").font(.headline)
                .foregroundStyle(style.primaryText)

            VStack(spacing: 10) {
                ForEach(results) { result in
                    awardRow(result)
                }
            }
        }
    }

    private func awardRow(_ result: MinigolfChallengeResult) -> some View {
        VStack(alignment: .leading, spacing: 8) {
            HStack(spacing: 10) {
                Text(result.challenge.trophy)
                    .font(.title3)
                VStack(alignment: .leading, spacing: 2) {
                    Text(result.challenge.displayName)
                        .font(.subheadline.bold())
                        .foregroundStyle(style.primaryText)
                    if result.leaders.isEmpty {
                        Text("Kein Sieger – niemand hat es geschafft.")
                            .font(.caption)
                            .foregroundStyle(style.secondaryText)
                    } else {
                        Text(result.leaders.count > 1
                             ? "Geteilt: \(result.leaderNames)"
                             : result.leaderNames)
                            .font(.caption.bold())
                            .foregroundStyle(style.highlight)
                    }
                }
                Spacer(minLength: 0)
                if let value = result.leaderValueText {
                    Text(value)
                        .font(.subheadline.bold().monospacedDigit())
                        .foregroundStyle(style.highlight)
                }
            }

            // Vollständige Wertung, damit man den Abstand sieht
            VStack(spacing: 3) {
                ForEach(result.standings) { standing in
                    HStack(spacing: 8) {
                        Text(standing.name)
                            .font(.caption)
                            .foregroundStyle(style.secondaryText)
                            .lineLimit(1)
                        Spacer(minLength: 4)
                        Text(result.valueText(for: standing))
                            .font(.caption.monospacedDigit())
                            .foregroundStyle(style.secondaryText)
                    }
                }
            }
            .padding(.leading, 2)
        }
        .padding(12)
        .themedCard(style, cornerRadius: 14)
    }
}

#Preview {
    ScrollView {
        VStack(spacing: 16) {
            MinigolfChallengeLiveCard(
                playerNames: ["Tobi", "Lisa", "Max"],
                scores: [[2, 1, 2, 3], [3, 2, 2, 2], [4, 3, 1, 1]],
                challenges: [.streak, .aces, .holeWins],
                onEdit: {}
            )
            MinigolfAwardsCard(
                playerNames: ["Tobi", "Lisa", "Max"],
                scores: [[2, 1, 2, 3], [3, 2, 2, 2], [4, 3, 1, 1]],
                challenges: [.streak, .aces, .holeWins, .steady]
            )
        }
        .padding()
    }
    .appBackground()
    .preferredColorScheme(.dark)
}
