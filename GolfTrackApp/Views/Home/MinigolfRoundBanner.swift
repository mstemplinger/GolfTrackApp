import SwiftUI

/// Banner unter „Willkommen zurück“, solange eine Minigolfrunde gespeichert
/// ist – egal ob Golf oder Minigolf der Schwerpunkt ist. Wer die Zählkarte
/// über das gehaltene Kreuz verlassen hat, kommt hier mit einem Tipp zurück.
///
/// Es trägt den Look der Anlage (`CourseTheme`): Neon leuchtend auf fast
/// Schwarz, Abenteuer auf Pergament mit Schatzkarten-Route, klassisch als
/// Karte mit goldenem Rand. Ersetzt die frühere Karte „Angefangenes Spiel“
/// im Minigolf-Schwerpunkt.
struct MinigolfRoundBanner: View {
    let game: SavedMinigolfGame
    let onResume: () -> Void
    let onDiscard: () -> Void

    @State private var confirmDiscard = false

    private var style: CourseThemeStyle { game.courseTheme.style }

    private var courseName: String {
        let name = game.courseName?.trimmingCharacters(in: .whitespacesAndNewlines) ?? ""
        return name.isEmpty ? String(localized: "Minigolf") : name
    }

    /// Bahnen, auf denen alle Spieler etwas eingetragen haben.
    private var lanesDone: [Bool] {
        (0..<max(game.numberOfHoles, 0)).map { lane in
            !game.scores.isEmpty && game.scores.allSatisfy { $0.indices.contains(lane) && $0[lane] > 0 }
        }
    }

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .firstTextBaseline) {
                Text("Laufende Runde")
                    .font(.caption.weight(.semibold))
                    .textCase(.uppercase)
                    .tracking(1.6)
                    .foregroundStyle(style.secondaryText)
                Spacer()
                Button("Verwerfen") { confirmDiscard = true }
                    .font(.caption.weight(.semibold))
                    .foregroundStyle(style.secondaryText)
                    .buttonStyle(.plain)
            }

            Text(verbatim: courseName)
                .font(.system(.title2, design: style.displayDesign, weight: .bold))
                .foregroundStyle(style.title)
                .neonGlow(style.titleGlow, radius: 8, isOn: style.isNeon)
                .lineLimit(2)

            Text("Bahn \(game.currentHole + 1) von \(game.numberOfHoles) · \(game.playerNames.joined(separator: ", "))")
                .font(.subheadline)
                .foregroundStyle(style.secondaryText)
                .lineLimit(2)

            progress

            Button(action: onResume) {
                HStack(spacing: 6) {
                    Text("Zurück zur Runde")
                    Text(verbatim: "›")
                }
                .themedPrimaryButton(style)
            }
            .buttonStyle(.plain)
            .padding(.top, 2)
        }
        .padding(18)
        .themedCard(style, cornerRadius: 18, glow: style.isNeon ? style.accent : nil)
        .overlay {
            // Klassisch hebt ein goldener Rand das Banner von den Karten darunter ab.
            if !style.isThemed {
                RoundedRectangle(cornerRadius: 18).strokeBorder(AppTheme.gold.opacity(0.55), lineWidth: 1)
            }
        }
        // Abenteuer ist hell: Systemfarben im Banner dunkel auf Pergament, auch
        // wenn Home selbst dunkel bleibt.
        .environment(\.colorScheme, style.colorScheme)
        .confirmationDialog("Runde verwerfen?", isPresented: $confirmDiscard, titleVisibility: .visible) {
            Button("Verwerfen", role: .destructive, action: onDiscard)
        } message: {
            Text("Der Spielstand dieser Runde wird gelöscht.")
        }
    }

    /// Wie weit die Runde ist: Abenteuer als Route auf der Schatzkarte, sonst
    /// ein Strich je Bahn – leuchtend im Neon-Theme.
    @ViewBuilder
    private var progress: some View {
        let done = lanesDone
        if style.isAdventure {
            TreasureMapProgress(current: done.filter { $0 }.count, total: max(game.numberOfHoles, 1), style: style)
        } else {
            HStack(spacing: game.numberOfHoles > 24 ? 2 : 3) {
                ForEach(done.indices, id: \.self) { lane in
                    let lit = done[lane]
                    let here = lane == game.currentHole
                    Capsule()
                        .fill(lit || here ? style.accent.opacity(here && !lit ? 0.55 : 1) : style.disabled.opacity(0.35))
                        .neonGlow(style.accent, radius: 3, isOn: style.isNeon && lit)
                }
            }
            .frame(height: 4)
        }
    }
}
