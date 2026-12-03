import SwiftUI

/// Das Kreuz oben links in der Zählkarte. Ein Tipp allein verlässt die Runde
/// nicht – zu oft landete jemand aus Versehen draußen, während die Gruppe noch
/// spielte. Erst nach 350 ms Halten geht es hinaus; ein Ring um das Kreuz
/// füllt sich dabei. Wer nur tippt, bekommt kurz gesagt, wie es geht.
///
/// Mit VoiceOver genügt das normale Doppeltippen: Das Halten soll nur
/// versehentliche Berührungen abfangen, und ein Doppeltippen ist gewollt.
struct HoldToLeaveButton: View {
    let style: CourseThemeStyle
    /// Zu kurz gedrückt – Hinweis zeigen.
    let onTooShort: () -> Void
    /// Lange genug gehalten – Runde verlassen.
    let onLeave: () -> Void

    static let holdDuration: Double = 0.35

    @State private var progress: CGFloat = 0
    @State private var pressStart: Date?
    @State private var left = false

    private var color: Color { style.isThemed ? style.tint : AppTheme.gold }

    var body: some View {
        ZStack {
            Circle()
                .stroke(color.opacity(0.22), lineWidth: 2)
            Circle()
                .trim(from: 0, to: progress)
                .stroke(color, style: StrokeStyle(lineWidth: 2.5, lineCap: .round))
                .rotationEffect(.degrees(-90))
            CloseCrossIcon()
                .stroke(style: StrokeStyle(lineWidth: 2, lineCap: .round))
                .foregroundStyle(color)
                .frame(width: 12, height: 12)
        }
        .frame(width: 30, height: 30)
        .neonGlow(color, radius: 5, isOn: style.isNeon)
        .frame(width: 44, height: 44)
        .contentShape(Rectangle())
        .onLongPressGesture(minimumDuration: Self.holdDuration, maximumDistance: 30) {
            guard !left else { return }
            left = true
            onLeave()
        } onPressingChanged: { pressing in
            if pressing {
                left = false
                pressStart = Date()
                Haptics.tap()
                withAnimation(.linear(duration: Self.holdDuration)) { progress = 1 }
            } else {
                // Ob der Druck kurz war, entscheidet die Zeit – die Reihenfolge
                // von „losgelassen“ und „lange genug“ legt SwiftUI nicht fest.
                let held = pressStart.map { Date().timeIntervalSince($0) } ?? 0
                pressStart = nil
                withAnimation(.easeOut(duration: 0.15)) { progress = 0 }
                if held < Self.holdDuration - 0.05, !left { onTooShort() }
            }
        }
        .accessibilityElement()
        .accessibilityLabel(Text("Runde verlassen"))
        .accessibilityHint(Text("Zum Verlassen das Kreuz gedrückt halten"))
        .accessibilityAddTraits(.isButton)
        .accessibilityAction { onLeave() }
    }
}

/// Kurzer Hinweis unter der Leiste – verschwindet von selbst, nichts zum
/// Wegklicken.
struct MinigolfLeaveHint: View {
    let style: CourseThemeStyle

    var body: some View {
        HStack(spacing: 8) {
            CloseCrossIcon()
                .stroke(style: StrokeStyle(lineWidth: 1.8, lineCap: .round))
                .frame(width: 9, height: 9)
            Text("Zum Verlassen das Kreuz gedrückt halten")
                .font(.subheadline.weight(.semibold))
                .multilineTextAlignment(.center)
        }
        .foregroundStyle(style.isAdventure ? style.text : .white)
        .padding(.horizontal, 16)
        .padding(.vertical, 10)
        .background(hintBackground, in: Capsule())
        .overlay(Capsule().strokeBorder(style.isThemed ? style.tint.opacity(0.6) : AppTheme.gold.opacity(0.5),
                                        lineWidth: 1))
        .neonGlow(style.tint, radius: 8, isOn: style.isNeon)
        .shadow(color: .black.opacity(style.isAdventure ? 0.15 : 0.35), radius: 10, y: 4)
        .padding(.horizontal, 16)
        .accessibilityAddTraits(.isStaticText)
    }

    private var hintBackground: Color {
        style.isThemed ? style.cardAlt : AppTheme.cardAlt
    }
}

/// Eigenes Kreuz statt eines System-Symbols: zwei Striche auf einem Quadrat.
struct CloseCrossIcon: Shape {
    func path(in rect: CGRect) -> Path {
        var path = Path()
        path.move(to: CGPoint(x: rect.minX, y: rect.minY))
        path.addLine(to: CGPoint(x: rect.maxX, y: rect.maxY))
        path.move(to: CGPoint(x: rect.maxX, y: rect.minY))
        path.addLine(to: CGPoint(x: rect.minX, y: rect.maxY))
        return path
    }
}
