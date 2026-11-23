import SwiftUI

/// Erscheinungsbild der Zählkarte einer Anlage, vom Betreiber im Portal
/// gewählt (Reiter „Erscheinungsbild“ auf operator.golftrack.app).
///
/// Dieselbe Wahl gilt in der App, im App Clip und im Browser unter
/// play.golftrack.app – wer den Code am Abschlag scannt, soll nicht merken,
/// auf welchem der drei Wege er gerade zählt. Die Website (Zählkarte im
/// Browser) trägt dieselben Hex-Werte – bei Änderungen beide Seiten anpassen.
///
/// Ein Theme färbt nur um: Aufbau, Texte und Knöpfe der Zählkarte bleiben
/// gleich. Freie Runden ohne Anlage zählen immer klassisch.
enum CourseTheme: String, Hashable, CaseIterable {
    /// Grün und Gold wie die übrige App.
    case classic
    /// Schwarzlicht: Neon auf fast Schwarz. Gedacht für UV-Hallen, in denen
    /// eine helle Zählkarte blendet und die Stimmung kaputtmacht.
    case neon

    /// Wert aus dem Platzverzeichnis. Ältere Server schicken keinen, spätere
    /// vielleicht einen, den diese Version noch nicht kennt („adventure“) –
    /// beides zählt klassisch, statt den ganzen Feed scheitern zu lassen.
    init(feedValue: String?) {
        self = feedValue.flatMap(CourseTheme.init(rawValue:)) ?? .classic
    }

    var style: CourseThemeStyle {
        switch self {
        case .classic: return .classic
        case .neon: return .neon
        }
    }

    #if DEBUG
    /// Screenshots ohne Server: `GOLFTRACK_THEME=neon` zeigt jede Anlage im
    /// gewählten Theme (siehe `MinigolfCourseEntry`).
    static var debugOverride: CourseTheme? {
        ProcessInfo.processInfo.environment["GOLFTRACK_THEME"].flatMap(CourseTheme.init(rawValue:))
    }
    #endif
}

// MARK: - Farben

/// Die Farben eines Themes. `classic` übernimmt die Werte aus `AppTheme`
/// unverändert – wer kein Theme gewählt hat, sieht die Zählkarte wie bisher.
struct CourseThemeStyle {
    let isNeon: Bool

    let bg: Color
    let card: Color
    let cardAlt: Color
    /// Feiner Rand um Karten. Klassisch gibt es keinen.
    let cardBorder: Color

    let primaryText: AnyShapeStyle
    let secondaryText: AnyShapeStyle

    /// Hauptknöpfe, „+“, Fortschritt.
    let accent: Color
    /// Schrift auf `accent` im Neon-Theme. Klassisch steht dort je nach
    /// Stelle Weiß oder Dunkelgrün – das gibt jede Stelle selbst vor.
    private let inkOnAccent: Color?
    /// Links und Symbolleiste.
    let tint: Color
    /// „Ergebnis“ oben rechts.
    let resultAction: Color
    /// Pokal, Asse und der Sieger.
    let ace: Color
    /// Farbe der Gesamtzahl des Siegers im Ergebnis.
    let winner: Color
    /// Wettkämpfe (Serie, Asse …).
    let highlight: Color
    /// Hinweise der Anlage.
    let hint: Color
    /// Ring bzw. Symbol des „−“-Knopfs.
    let minus: Color
    let disabled: Color

    /// Schlagzahl der laufenden Bahn.
    let scoreNumber: AnyShapeStyle
    /// Leuchten hinter der Schlagzahl – nur Neon.
    let scoreGlow: Color
    /// Titel „Loch x / y“ im Neon-Theme.
    let title: Color
    let titleGlow: Color

    /// Platz 1, 2, 3 und alle weiteren.
    let rankColors: [Color]

    func onAccent(classic: Color) -> Color { inkOnAccent ?? classic }

    func rankColor(_ rank: Int) -> Color {
        rankColors[min(max(rank, 0), rankColors.count - 1)]
    }

    static let classic = CourseThemeStyle(
        isNeon: false,
        bg: AppTheme.bg,
        card: AppTheme.card,
        cardAlt: AppTheme.cardAlt,
        cardBorder: .clear,
        primaryText: AnyShapeStyle(.primary),
        secondaryText: AnyShapeStyle(.secondary),
        accent: AppTheme.gold,
        inkOnAccent: nil,
        tint: AppTheme.gold,
        resultAction: AppTheme.gold,
        ace: AppTheme.gold,
        winner: Color(red: 0.85, green: 0.65, blue: 0.1),
        highlight: AppTheme.gold,
        hint: AppTheme.gold,
        minus: AppTheme.gold,
        disabled: Color.secondary.opacity(0.35),
        scoreNumber: AnyShapeStyle(.primary),
        scoreGlow: .clear,
        title: .white,
        titleGlow: .clear,
        rankColors: [Color(red: 0.85, green: 0.65, blue: 0.1), .gray,
                     Color(red: 0.72, green: 0.45, blue: 0.2), .secondary]
    )

    static let neon = CourseThemeStyle(
        isNeon: true,
        bg: Color(rgb: 0x07050F),
        card: Color(rgb: 0x120C22),
        cardAlt: Color(rgb: 0x1A1230),
        cardBorder: Color.white.opacity(0.09),
        primaryText: AnyShapeStyle(Color(rgb: 0xF4F1FF)),
        secondaryText: AnyShapeStyle(Color(rgb: 0xA79FC4)),
        accent: Neon.pink,
        inkOnAccent: Color(rgb: 0x14001A),
        tint: Neon.cyan,
        resultAction: Color(rgb: 0xFF7BDA),
        ace: Neon.yellow,
        winner: Neon.yellow,
        highlight: Neon.lime,
        hint: Neon.yellow,
        minus: Color(rgb: 0xFF7BDA),
        disabled: Color.white.opacity(0.2),
        scoreNumber: AnyShapeStyle(Color(rgb: 0xE0FDFF)),
        scoreGlow: Neon.cyan,
        title: Color(rgb: 0xFFE3F6),
        titleGlow: Neon.pink,
        rankColors: [Neon.yellow, Neon.cyan, Color(rgb: 0xFF7BDA), Color(rgb: 0x9B8FC9)]
    )

    /// Die Leuchtfarben, wie sie unter UV-Licht aussehen.
    enum Neon {
        static let pink = Color(rgb: 0xFF3EC8)
        static let cyan = Color(rgb: 0x2EF2FF)
        static let yellow = Color(rgb: 0xFFE14D)
        static let lime = Color(rgb: 0xC6FF3D)
    }
}

private extension Color {
    /// Farbe aus Hex wie auf der Website – damit beide Seiten nachprüfbar
    /// dieselben Werte tragen.
    init(rgb: UInt32) {
        self.init(red: Double((rgb >> 16) & 0xFF) / 255,
                  green: Double((rgb >> 8) & 0xFF) / 255,
                  blue: Double(rgb & 0xFF) / 255)
    }
}

// MARK: - Umgebung

private struct CourseThemeKey: EnvironmentKey {
    static let defaultValue: CourseTheme = .classic
}

extension EnvironmentValues {
    /// Theme der Anlage, an der gerade gezählt wird. Die Zählkarte setzt es,
    /// Karten darin (Hinweise, Wettkämpfe, Werbung) lesen es mit.
    var courseTheme: CourseTheme {
        get { self[CourseThemeKey.self] }
        set { self[CourseThemeKey.self] = newValue }
    }
}

// MARK: - Bausteine

extension View {
    /// Leuchten wie eine Neonröhre: ein enger, heller Schein und ein weiter,
    /// weicher. Klassisch (`isOn == false`) bleibt die Ansicht unverändert.
    @ViewBuilder
    func neonGlow(_ color: Color, radius: CGFloat = 8, isOn: Bool = true) -> some View {
        if isOn {
            self
                .shadow(color: color.opacity(0.9), radius: radius * 0.3)
                .shadow(color: color.opacity(0.55), radius: radius)
        } else {
            self
        }
    }

    /// Kartenhintergrund im Theme. Neon bekommt einen feinen Rand, damit die
    /// Karte auf dem fast schwarzen Grund nicht verschwindet; `glow` hebt eine
    /// Karte hervor (wer vorn liegt).
    @ViewBuilder
    func themedCard(_ style: CourseThemeStyle, cornerRadius: CGFloat = 14, glow: Color? = nil) -> some View {
        if style.isNeon {
            self
                .background(style.card, in: RoundedRectangle(cornerRadius: cornerRadius))
                .overlay(
                    RoundedRectangle(cornerRadius: cornerRadius)
                        .strokeBorder(glow?.opacity(0.45) ?? style.cardBorder, lineWidth: 1)
                )
                .shadow(color: glow?.opacity(0.22) ?? .clear, radius: 12)
        } else {
            self.background(style.card, in: RoundedRectangle(cornerRadius: cornerRadius))
        }
    }

    /// Großer Hauptknopf. Klassisch genau `goldButton()`, im Neon-Theme pink
    /// und leuchtend.
    @ViewBuilder
    func themedPrimaryButton(_ style: CourseThemeStyle) -> some View {
        if style.isNeon {
            self
                .font(.headline)
                .foregroundStyle(style.onAccent(classic: .white))
                .frame(maxWidth: .infinity)
                .padding(.vertical, 16)
                .background(style.accent, in: RoundedRectangle(cornerRadius: 14))
                .neonGlow(style.accent, radius: 12)
        } else {
            self.goldButton()
        }
    }

    /// Navigationsleiste im Neon-Theme fast schwarz statt dunkelgrün. Klassisch
    /// bleibt die app-weite Einstellung aus `configureNavigationBarAppearance()`.
    @ViewBuilder
    func themedNavigationBar(_ style: CourseThemeStyle) -> some View {
        if style.isNeon {
            self
                .toolbarBackground(style.bg, for: .navigationBar)
                .toolbarBackground(.visible, for: .navigationBar)
                .tint(style.tint)
        } else {
            self
        }
    }
}
