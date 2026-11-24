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
    /// Abenteuer: Pergament, Holzschild und Münzen – für Abenteuer-, Piraten-
    /// und Dschungelanlagen. Als einziges Theme hell.
    case adventure

    /// Wert aus dem Platzverzeichnis. Ältere Server schicken keinen, spätere
    /// vielleicht einen, den diese Version noch nicht kennt – beides zählt
    /// klassisch, statt den ganzen Feed scheitern zu lassen.
    init(feedValue: String?) {
        self = feedValue.flatMap(CourseTheme.init(rawValue:)) ?? .classic
    }

    var style: CourseThemeStyle {
        switch self {
        case .classic: return .classic
        case .neon: return .neon
        case .adventure: return .adventure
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
    let theme: CourseTheme

    var isNeon: Bool { theme == .neon }
    var isAdventure: Bool { theme == .adventure }
    /// Irgendein Theme außer dem klassischen – dann zeichnen Ränge, Knöpfe
    /// und Titel ihre eigene Form statt der App-Symbole.
    var isThemed: Bool { theme != .classic }

    /// Die Zählkarte ist klassisch und im Neon-Theme dunkel, im Abenteuer hell.
    let colorScheme: ColorScheme
    /// Schriftschnitt für Titel und Schlagzahlen: Neon rund wie eine Röhre,
    /// Abenteuer mit Serifen wie ein Holzschild.
    let displayDesign: Font.Design
    /// Fortschritt der Runde: Punktleiste je Bahn oder Schatzkarte.
    let progress: ProgressStyle
    /// Stärke des Kartenrands (klassisch keiner).
    let cardBorderWidth: CGFloat
    /// Rand der Karte, die vorn liegt – im Abenteuer gold statt eines Scheins.
    let leaderBorder: Color?
    /// Harter Schatten unter Knöpfen wie ein Stempel – nur Abenteuer.
    let stamp: Color?
    /// Markierung der laufenden Bahn auf der Schatzkarte.
    let marker: Color
    /// Ränge als Münzen (Füllung, Rand, Schrift) – nur Abenteuer.
    let coins: [Coin]?

    /// Schrift als einfache Farbe für Karten, die nicht zur Zählkarte gehören
    /// (Werbung, Putt-Training). Klassisch und Neon die Werte aus `AppTheme`.
    let text: Color
    let textSec: Color
    let textTer: Color
    /// Gold der Symbole in diesen Karten.
    let brand: Color

    /// `strip`: ein Punkt je Bahn (`MinigolfHoleStrip`), `map`: Route auf der
    /// Schatzkarte (`TreasureMapProgress`). Beide springen per Tipp zur Bahn.
    enum ProgressStyle { case strip, map }

    struct Coin {
        let fill: Color
        let edge: Color
        let text: Color
    }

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
    /// Warnung: Spieler ohne Schläge, „Trotzdem weiter“.
    let danger: Color

    /// Schlagzahl der laufenden Bahn.
    let scoreNumber: AnyShapeStyle
    /// Leuchten hinter der Schlagzahl – nur Neon.
    let scoreGlow: Color
    /// Große Bahnnummer über der Zählkarte.
    let title: Color
    let titleGlow: Color

    /// Platz 1, 2, 3 und alle weiteren.
    let rankColors: [Color]

    func onAccent(classic: Color) -> Color { inkOnAccent ?? classic }

    func rankColor(_ rank: Int) -> Color {
        rankColors[min(max(rank, 0), rankColors.count - 1)]
    }

    func coin(_ rank: Int) -> Coin? {
        guard let coins, !coins.isEmpty else { return nil }
        return coins[min(max(rank, 0), coins.count - 1)]
    }

    static let classic = CourseThemeStyle(
        theme: .classic,
        colorScheme: .dark,
        displayDesign: .default,
        progress: .strip,
        cardBorderWidth: 0,
        leaderBorder: nil,
        stamp: nil,
        marker: AppTheme.gold,
        coins: nil,
        text: AppTheme.text,
        textSec: AppTheme.textSec,
        textTer: AppTheme.textTer,
        brand: AppTheme.gold,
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
        danger: Color(rgb: 0xF87171),
        scoreNumber: AnyShapeStyle(.primary),
        scoreGlow: .clear,
        title: .white,
        titleGlow: .clear,
        rankColors: [Color(red: 0.85, green: 0.65, blue: 0.1), .gray,
                     Color(red: 0.72, green: 0.45, blue: 0.2), .secondary]
    )

    static let neon = CourseThemeStyle(
        theme: .neon,
        colorScheme: .dark,
        displayDesign: .rounded,
        progress: .strip,
        cardBorderWidth: 1,
        leaderBorder: nil,
        stamp: nil,
        marker: Neon.pink,
        coins: nil,
        text: AppTheme.text,
        textSec: AppTheme.textSec,
        textTer: AppTheme.textTer,
        brand: AppTheme.gold,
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
        danger: Color(rgb: 0xF87171),
        scoreNumber: AnyShapeStyle(Color(rgb: 0xE0FDFF)),
        scoreGlow: Neon.cyan,
        title: Color(rgb: 0xFFE3F6),
        titleGlow: Neon.pink,
        rankColors: [Neon.yellow, Neon.cyan, Color(rgb: 0xFF7BDA), Color(rgb: 0x9B8FC9)]
    )

    /// Abenteuer: Pergament mit Tinte, Dschungelgrün für Knöpfe, Siegelrot für
    /// die Markierung. Alle Schriftfarben halten auf den Karten mindestens
    /// 4,5 : 1 Kontrast.
    static let adventure = CourseThemeStyle(
        theme: .adventure,
        colorScheme: .light,
        displayDesign: .serif,
        progress: .map,
        cardBorderWidth: 1.5,
        leaderBorder: Color(rgb: 0xB8862F),
        stamp: Color(rgb: 0x1E3F27),
        marker: Color(rgb: 0xA8321E),
        coins: [
            Coin(fill: Color(rgb: 0xD4A537), edge: Color(rgb: 0x8A6417), text: Color(rgb: 0x2E2114)),
            Coin(fill: Color(rgb: 0xB9B9B2), edge: Color(rgb: 0x6E6E68), text: Color(rgb: 0x2E2114)),
            Coin(fill: Color(rgb: 0x8C5424), edge: Color(rgb: 0x5A3214), text: Color(rgb: 0xF6EEDA)),
            Coin(fill: Color(rgb: 0xF6EEDA), edge: Color(rgb: 0x5A3E22), text: Color(rgb: 0x2E2114)),
        ],
        text: Color(rgb: 0x2E2114),
        textSec: Color(rgb: 0x6B5535),
        textTer: Color(rgb: 0x7A6443),
        brand: Color(rgb: 0x8A6417),
        bg: Color(rgb: 0xE6D6AF),
        card: Color(rgb: 0xF6EEDA),
        cardAlt: Color(rgb: 0xEADCB9),
        cardBorder: Color(rgb: 0x5A3E22),
        primaryText: AnyShapeStyle(Color(rgb: 0x2E2114)),
        secondaryText: AnyShapeStyle(Color(rgb: 0x6B5535)),
        accent: Color(rgb: 0x2F5D3A),
        inkOnAccent: Color(rgb: 0xF6EEDA),
        tint: Color(rgb: 0x2F5D3A),
        resultAction: Color(rgb: 0x2F5D3A),
        ace: Color(rgb: 0xA8321E),
        winner: Color(rgb: 0x8A6417),
        highlight: Color(rgb: 0x2F5D3A),
        hint: Color(rgb: 0xA8321E),
        minus: Color(rgb: 0x2E2114),
        disabled: Color(rgb: 0x5A3E22).opacity(0.35),
        danger: Color(rgb: 0xA8321E),
        scoreNumber: AnyShapeStyle(Color(rgb: 0x2E2114)),
        scoreGlow: .clear,
        title: Color(rgb: 0x2E2114),
        titleGlow: .clear,
        rankColors: [Color(rgb: 0xD4A537), Color(rgb: 0xB9B9B2), Color(rgb: 0x8C5424), Color(rgb: 0xF6EEDA)]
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
        if style.isAdventure {
            // Abenteuer: Karte wie ein Stück Landkarte mit Tintenrand. Wer vorn
            // liegt (`glow`), bekommt einen breiteren goldenen Rand.
            self
                .background(style.card, in: RoundedRectangle(cornerRadius: cornerRadius))
                .overlay(
                    RoundedRectangle(cornerRadius: cornerRadius)
                        .strokeBorder(glow == nil ? style.cardBorder : (style.leaderBorder ?? style.cardBorder),
                                      lineWidth: glow == nil ? style.cardBorderWidth : 2.5)
                )
        } else if style.isNeon {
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
        if style.isAdventure {
            self
                .font(.headline)
                .foregroundStyle(style.onAccent(classic: .white))
                .frame(maxWidth: .infinity)
                .padding(.vertical, 16)
                .background(style.accent, in: RoundedRectangle(cornerRadius: 14))
                .stamped(style, cornerRadius: 14)
        } else if style.isNeon {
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
        if style.isAdventure {
            // Helle Leiste auf Pergament – mit dunkler Schrift und Statusleiste.
            self
                .toolbarBackground(style.bg, for: .navigationBar)
                .toolbarBackground(.visible, for: .navigationBar)
                .toolbarColorScheme(.light, for: .navigationBar)
                .tint(style.tint)
        } else if style.isNeon {
            self
                .toolbarBackground(style.bg, for: .navigationBar)
                .toolbarBackground(.visible, for: .navigationBar)
                .tint(style.tint)
        } else {
            self
        }
    }

    /// Hell oder dunkel je nach Theme. Klassisch und Neon wie bisher dunkel;
    /// im Abenteuer hell – zusätzlich über die Umgebung, damit Systemfarben
    /// wie `.secondary` auch dann dunkel auf Pergament stehen, wenn die
    /// Darstellung darüber dunkel bleibt.
    @ViewBuilder
    func themedColorScheme(_ style: CourseThemeStyle) -> some View {
        if style.colorScheme == .light {
            self
                .environment(\.colorScheme, .light)
                .preferredColorScheme(.light)
        } else {
            self.preferredColorScheme(.dark)
        }
    }

    /// Abenteuer: Knopf wie ein Stempelabdruck – dunkler Rand und ein harter
    /// Schatten nach unten. Andere Themes bleiben unverändert.
    @ViewBuilder
    func stamped(_ style: CourseThemeStyle, cornerRadius: CGFloat) -> some View {
        if let stamp = style.stamp {
            // Der Schatten ist eine versetzte Fläche hinter dem Knopf – ein
            // `.shadow` träfe auch die Schrift und ließe sie doppelt aussehen.
            self
                .overlay(RoundedRectangle(cornerRadius: cornerRadius).strokeBorder(stamp, lineWidth: 2))
                .background(RoundedRectangle(cornerRadius: cornerRadius).fill(stamp).offset(y: 3))
        } else {
            self
        }
    }
}

// MARK: - Abenteuer-Bausteine

/// Rang als Münze: Gold, Silber, Bronze, danach Pergament mit Tintenrand.
struct CourseCoinBadge: View {
    let rank: Int
    let style: CourseThemeStyle
    var size: CGFloat = 28

    var body: some View {
        let coin = style.coin(rank)
        Text("\(rank + 1)")
            .font(.system(size: size * 0.46, weight: .heavy, design: .serif))
            .foregroundStyle(coin?.text ?? style.text)
            .frame(width: size, height: size)
            .background(coin?.fill ?? style.card, in: Circle())
            .overlay(Circle().strokeBorder(coin?.edge ?? style.cardBorder, lineWidth: 2))
            // Prägung: ein heller Innenring wie bei einer Münze.
            .overlay(Circle().inset(by: 3.5).strokeBorder(Color.white.opacity(0.28), lineWidth: 1))
    }
}

/// Fortschritt als Schatzkarte: eine geschwungene Route mit einem Punkt je
/// Bahn. Gespielt = gefüllte Tintenpunkte auf durchgezogener Linie, noch offen
/// = hohle Punkte auf gestrichelter Linie, die laufende Bahn rot markiert, am
/// Ende das X.
///
/// `current` und `total` zählen in Spielreihenfolge, nicht nach Bahnnummer.
/// Mit `onPick` ist jeder Punkt antippbar und springt zu seiner Bahn – die
/// Trefferfläche ist größer als der Punkt.
struct TreasureMapProgress: View {
    let current: Int
    let total: Int
    let style: CourseThemeStyle
    /// Name des Punkts für VoiceOver, etwa „Bahn 4“.
    var label: ((Int) -> Text)? = nil
    /// Gesperrte Bahnen je Punkt – gezeichnet als durchgestrichener Kreis.
    var closed: [Bool] = []
    var onPick: ((Int) -> Void)? = nil

    /// Lage der Punkte – Zeichnung und Trefferflächen teilen sie.
    private static func points(in size: CGSize, total: Int) -> [CGPoint] {
        guard total > 1 else { return [CGPoint(x: size.width / 2, y: size.height / 2)] }
        let padding: CGFloat = 14
        let step = (size.width - padding * 2) / CGFloat(total - 1)
        let mid = size.height / 2
        return (0..<total).map { i in
            CGPoint(x: padding + CGFloat(i) * step, y: mid + 7 * sin(CGFloat(i) * 0.95))
        }
    }

    var body: some View {
        map
            .frame(height: 34)
            .accessibilityHidden(true)
            .overlay {
                if let onPick {
                    GeometryReader { geo in
                        let points = Self.points(in: geo.size, total: total)
                        ForEach(points.indices, id: \.self) { i in
                            Button {
                                onPick(i)
                            } label: {
                                Color.clear
                                    .frame(width: 30, height: 34)
                                    .contentShape(Rectangle())
                            }
                            .buttonStyle(.plain)
                            .position(points[i])
                            .accessibilityLabel(label?(i) ?? Text(verbatim: "\(i + 1)"))
                            .accessibilityAddTraits(i == current ? .isSelected : [])
                        }
                    }
                }
            }
            .padding(.horizontal, 4)
            .animation(.easeInOut(duration: 0.25), value: current)
    }

    private var map: some View {
        Canvas { context, size in
            guard total > 1 else { return }
            let ink = style.text
            let points = Self.points(in: size, total: total)

            func route(_ slice: ArraySlice<CGPoint>) -> Path {
                var path = Path()
                guard let first = slice.first else { return path }
                path.move(to: first)
                for point in slice.dropFirst() { path.addLine(to: point) }
                return path
            }

            context.stroke(route(points[...]), with: .color(style.cardBorder.opacity(0.5)),
                           style: StrokeStyle(lineWidth: 2, lineCap: .round, dash: [2, 5]))
            let here = min(max(current, 0), total - 1)
            context.stroke(route(points[...here]), with: .color(ink),
                           style: StrokeStyle(lineWidth: 2.5, lineCap: .round, lineJoin: .round))

            for (i, point) in points.enumerated() {
                if closed.indices.contains(i), closed[i] {
                    // Gesperrte Bahn: ⊘ – auch an der laufenden Stelle, dort größer und rot.
                    let r: CGFloat = i == here ? 8 : 5.5
                    let color = i == here ? style.marker : style.cardBorder.opacity(0.8)
                    let ring = CGRect(x: point.x - r, y: point.y - r, width: r * 2, height: r * 2)
                    context.fill(Path(ellipseIn: ring), with: .color(style.bg))
                    context.stroke(Path(ellipseIn: ring), with: .color(color), lineWidth: 1.8)
                    var bar = Path()
                    let d = r * 0.7
                    bar.move(to: CGPoint(x: point.x - d, y: point.y + d))
                    bar.addLine(to: CGPoint(x: point.x + d, y: point.y - d))
                    context.stroke(bar, with: .color(color), style: StrokeStyle(lineWidth: 1.8, lineCap: .round))
                } else if i == here {
                    let outer = CGRect(x: point.x - 9, y: point.y - 9, width: 18, height: 18)
                    context.fill(Path(ellipseIn: outer), with: .color(style.marker))
                    context.stroke(Path(ellipseIn: outer.insetBy(dx: 2.5, dy: 2.5)),
                                   with: .color(style.card), lineWidth: 2.5)
                } else if i == total - 1 {
                    // Das X am Ziel.
                    var cross = Path()
                    cross.move(to: CGPoint(x: point.x - 5, y: point.y - 5))
                    cross.addLine(to: CGPoint(x: point.x + 5, y: point.y + 5))
                    cross.move(to: CGPoint(x: point.x + 5, y: point.y - 5))
                    cross.addLine(to: CGPoint(x: point.x - 5, y: point.y + 5))
                    context.stroke(cross, with: .color(style.marker),
                                   style: StrokeStyle(lineWidth: 3, lineCap: .round))
                } else if i < here {
                    let dot = CGRect(x: point.x - 4, y: point.y - 4, width: 8, height: 8)
                    context.fill(Path(ellipseIn: dot), with: .color(ink))
                } else {
                    let dot = CGRect(x: point.x - 3.5, y: point.y - 3.5, width: 7, height: 7)
                    context.fill(Path(ellipseIn: dot), with: .color(style.bg))
                    context.stroke(Path(ellipseIn: dot), with: .color(style.cardBorder.opacity(0.7)), lineWidth: 1.5)
                }
            }
        }
    }
}

/// Der Name der Anlage auf einem Holzschild – wie auf der Startseite im
/// Browser. Holzmaserung, Rand und vier Nägel, leicht schief aufgehängt.
struct WoodenSign: View {
    let text: String

    private static let wood = Color(red: 0x6B / 255, green: 0x44 / 255, blue: 0x23 / 255)
    private static let dark = Color(red: 0x3E / 255, green: 0x26 / 255, blue: 0x12 / 255)
    private static let grain = Color(red: 0x5A / 255, green: 0x38 / 255, blue: 0x1B / 255)
    private static let carved = Color(red: 0xF6 / 255, green: 0xE7 / 255, blue: 0xC1 / 255)
    private static let nail = Color(red: 0xC9 / 255, green: 0xB4 / 255, blue: 0x8A / 255)

    var body: some View {
        Text(verbatim: text)
            .font(.system(size: 30, weight: .black, design: .serif))
            .multilineTextAlignment(.center)
            .foregroundStyle(Self.carved)
            .shadow(color: Self.dark, radius: 0, x: 0, y: 2)
            .minimumScaleFactor(0.6)
            .lineLimit(3)
            .padding(.horizontal, 26)
            .padding(.vertical, 22)
            .frame(maxWidth: .infinity)
            .background {
                ZStack {
                    RoundedRectangle(cornerRadius: 10).fill(Self.wood)
                    // Maserung: feine waagerechte Linien.
                    Canvas { context, size in
                        var y: CGFloat = 6
                        var odd = false
                        while y < size.height {
                            let line = Path(CGRect(x: 0, y: y, width: size.width, height: 1))
                            context.fill(line, with: .color(odd ? Self.grain.opacity(0.7) : Self.dark.opacity(0.35)))
                            y += odd ? 9 : 6
                            odd.toggle()
                        }
                    }
                    .clipShape(RoundedRectangle(cornerRadius: 10))
                }
            }
            .overlay(RoundedRectangle(cornerRadius: 10).strokeBorder(Self.dark, lineWidth: 3))
            .overlay {
                GeometryReader { geo in
                    let inset: CGFloat = 12
                    ForEach(0..<4, id: \.self) { corner in
                        Circle()
                            .fill(Self.nail)
                            .overlay(Circle().strokeBorder(Self.dark.opacity(0.6), lineWidth: 1))
                            .frame(width: 8, height: 8)
                            .position(x: corner % 2 == 0 ? inset : geo.size.width - inset,
                                      y: corner < 2 ? inset : geo.size.height - inset)
                    }
                }
            }
            .shadow(color: Self.dark.opacity(0.45), radius: 10, x: 0, y: 8)
            .rotationEffect(.degrees(-1.2))
            .padding(.top, 14)
    }
}
