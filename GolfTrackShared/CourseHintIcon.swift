import SwiftUI

/// Eigene Strich-Icons für die Hinweisarten – dieselben wie auf der Website
/// (`HintIcon.tsx`) und in der Android-App (`HintIcons.kt`), bewusst keine
/// SF Symbols und keine Emojis: die Hinweise sollen überall gleich aussehen.
///
/// Gezeichnet auf einem 24er-Raster mit 1,75 Strichstärke und runden Enden.
/// Die Farbe kommt aus `foregroundStyle`, die Größe wächst mit der
/// Schriftgröße (Dynamic Type) wie ein SF Symbol.
struct CourseHintIcon: View {
    let kind: CourseHintKind
    @ScaledMetric private var size: CGFloat

    init(kind: CourseHintKind, size: CGFloat = 20, relativeTo textStyle: Font.TextStyle = .body) {
        self.kind = kind
        _size = ScaledMetric(wrappedValue: size, relativeTo: textStyle)
    }

    var body: some View {
        CourseHintGlyph(kind: kind)
            .stroke(style: StrokeStyle(lineWidth: size * 1.75 / 24, lineCap: .round, lineJoin: .round))
            .frame(width: size, height: size)
            .accessibilityHidden(true)
    }
}

/// Die Umrisse eines Hinweis-Icons, auf die Größe des Rahmens skaliert.
struct CourseHintGlyph: Shape {
    let kind: CourseHintKind

    func path(in rect: CGRect) -> Path {
        let scale = min(rect.width, rect.height) / 24
        let transform = CGAffineTransform(translationX: rect.midX - 12 * scale, y: rect.midY - 12 * scale)
            .scaledBy(x: scale, y: scale)
        return SVGPathData.path(Self.pathData(kind)).applying(transform)
    }

    /// SVG-Pfaddaten je Art. Kreise und abgerundete Rechtecke stehen als
    /// Bögen da, damit alles durch denselben kleinen Parser geht. Wer hier
    /// etwas ändert, ändert es auch in `HintIcon.tsx` und `HintIcons.kt`.
    static func pathData(_ kind: CourseHintKind) -> [String] {
        switch kind {
        case .toilet: // WC von der Seite: Spülkasten, Brille mit Schüssel, Fuß
            [
                "M6 3.5h4.5v7.5H6z",
                "M4 11h16c0 3.6-2.9 6.5-6.5 6.5h-3A5.5 5.5 0 0 1 5.2 14",
                "M10 17.5 9.5 21h5l-.5-3.5",
            ]
        case .shelter: // offener Pavillon mit Bank
            [
                "M2.5 10.5 12 4l9.5 6.5z",
                "M5.5 10.5v10M18.5 10.5v10",
                "M9 16.5h6M10 16.5v4M14 16.5v4",
            ]
        case .drinks: // Becher mit Deckel und Strohhalm
            [
                "M6 8.5h12",
                "m7 8.5 1.3 11.6a1 1 0 0 0 1 .9h5.4a1 1 0 0 0 1-.9L17 8.5",
                "M8 8.5a4 4 0 0 1 8 0",
                "m13 6 1.6-3.5H17",
            ]
        case .food: // Gabel und Messer
            [
                "M6.5 3v4.5a2.5 2.5 0 0 0 5 0V3M9 3v18",
                "M17.5 21V3c-2.2 1.6-3 5-3 10h3",
            ]
        case .rental: // Eisen mit Ball – Schlägerverleih
            [
                "M5.5 2.8 13 15.4",
                "M12.2 15.6 18.2 14a1.6 1.6 0 0 1 2 1.3l.3 2a1.6 1.6 0 0 1-1.4 1.8l-5.3.7a1.6 1.6 0 0 1-1.8-1.3z",
                "M3.7 19.2a1.9 1.9 0 1 0 3.8 0a1.9 1.9 0 1 0-3.8 0",
            ]
        case .parking: // Parkschild
            [
                "M7.5 3h9a3.5 3.5 0 0 1 3.5 3.5v11a3.5 3.5 0 0 1-3.5 3.5h-9A3.5 3.5 0 0 1 4 17.5v-11A3.5 3.5 0 0 1 7.5 3z",
                "M10 17V7.5h3a2.75 2.75 0 0 1 0 5.5h-3",
            ]
        case .water: // Tropfen mit Glanzlicht – Trinkwasser
            [
                "M12 3.2c3.2 4 6 7.4 6 10.8a6 6 0 0 1-12 0c0-3.4 2.8-6.8 6-10.8z",
                "M9.4 14.6a2.7 2.7 0 0 0 2.2 2.6",
            ]
        case .firstAid: // Verbandskasten
            [
                "M5.5 7h13A2.5 2.5 0 0 1 21 9.5v8.5a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 18v-8.5A2.5 2.5 0 0 1 5.5 7z",
                "M9 7V5.3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1V7",
                "M12 10.5v6.5M8.75 13.75h6.5",
            ]
        case .info: // Kreis mit i (der Punkt ist ein winziger Kreis, den der Strich füllt)
            [
                "M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0",
                "M12 11v5.5",
                "M11.4 7.8a.6 .6 0 1 0 1.2 0a.6 .6 0 1 0-1.2 0",
            ]
        }
    }
}

/// Zwei Icons rund um den Standort eines Hinweises: Stecknadel (Karte) und
/// Navi-Pfeil (Route). Dieselben Pfade stehen in `HintRoute.tsx` und
/// `HintIcons.kt`.
enum CourseHintAction: CaseIterable {
    case pin
    case route

    var pathData: [String] {
        switch self {
        case .pin:
            [
                "M12 21.5c0 0-6.8-6.2-6.8-11.3a6.8 6.8 0 0 1 13.6 0c0 5.1-6.8 11.3-6.8 11.3z",
                "M9.6 10.2a2.4 2.4 0 1 0 4.8 0a2.4 2.4 0 1 0-4.8 0",
            ]
        case .route:
            ["M3.5 11.2 20.5 3.5l-7.7 17-2-7.3z"]
        }
    }
}

struct CourseHintActionIcon: View {
    let action: CourseHintAction
    @ScaledMetric private var size: CGFloat

    init(_ action: CourseHintAction, size: CGFloat = 18, relativeTo textStyle: Font.TextStyle = .body) {
        self.action = action
        _size = ScaledMetric(wrappedValue: size, relativeTo: textStyle)
    }

    var body: some View {
        CourseHintActionGlyph(action: action)
            .stroke(style: StrokeStyle(lineWidth: size * 1.75 / 24, lineCap: .round, lineJoin: .round))
            .frame(width: size, height: size)
            .accessibilityHidden(true)
    }
}

struct CourseHintActionGlyph: Shape {
    let action: CourseHintAction

    func path(in rect: CGRect) -> Path {
        let scale = min(rect.width, rect.height) / 24
        let transform = CGAffineTransform(translationX: rect.midX - 12 * scale, y: rect.midY - 12 * scale)
            .scaledBy(x: scale, y: scale)
        return SVGPathData.path(action.pathData).applying(transform)
    }
}

/// Kleiner Parser für SVG-Pfaddaten – genau so viel, wie die Hinweis-Icons
/// brauchen: M, L, H, V, C, A und Z, jeweils absolut und relativ.
enum SVGPathData {
    static func path(_ strings: [String]) -> Path {
        var path = Path()
        for data in strings { append(data, to: &path) }
        return path
    }

    private static func append(_ data: String, to path: inout Path) {
        var tokens = Tokens(data)
        var command: Character = "M"
        var current = CGPoint.zero
        var start = CGPoint.zero

        while !tokens.atEnd {
            if let next = tokens.command() {
                command = next
            } else if command == "Z" || command == "z" {
                return // Zahlen nach Z: kaputte Daten, lieber aufhören
            }

            let relative = command.isLowercase
            func point(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
                relative ? CGPoint(x: current.x + x, y: current.y + y) : CGPoint(x: x, y: y)
            }

            switch Character(command.uppercased()) {
            case "M":
                guard let x = tokens.number(), let y = tokens.number() else { return }
                current = point(x, y)
                start = current
                path.move(to: current)
                command = relative ? "l" : "L" // weitere Zahlenpaare sind Linien
            case "L":
                guard let x = tokens.number(), let y = tokens.number() else { return }
                current = point(x, y)
                path.addLine(to: current)
            case "H":
                guard let x = tokens.number() else { return }
                current.x = relative ? current.x + x : x
                path.addLine(to: current)
            case "V":
                guard let y = tokens.number() else { return }
                current.y = relative ? current.y + y : y
                path.addLine(to: current)
            case "C":
                guard let x1 = tokens.number(), let y1 = tokens.number(),
                      let x2 = tokens.number(), let y2 = tokens.number(),
                      let x = tokens.number(), let y = tokens.number() else { return }
                let control1 = point(x1, y1)
                let control2 = point(x2, y2)
                current = point(x, y)
                path.addCurve(to: current, control1: control1, control2: control2)
            case "A":
                guard let rx = tokens.number(), let ry = tokens.number(), let rotation = tokens.number(),
                      let largeArc = tokens.number(), let sweep = tokens.number(),
                      let x = tokens.number(), let y = tokens.number() else { return }
                let end = point(x, y)
                addArc(to: &path, from: current, to: end, rx: rx, ry: ry, rotation: rotation,
                       largeArc: largeArc != 0, sweep: sweep != 0)
                current = end
            case "Z":
                path.closeSubpath()
                current = start
            default:
                return
            }
        }
    }

    /// Elliptischer Bogen nach SVG-Spezifikation (Anhang F.6.5), zerlegt in
    /// Bézierkurven von höchstens 90°.
    private static func addArc(
        to path: inout Path, from p0: CGPoint, to p1: CGPoint,
        rx: CGFloat, ry: CGFloat, rotation: CGFloat, largeArc: Bool, sweep: Bool
    ) {
        guard p0 != p1 else { return }
        var rx = abs(rx), ry = abs(ry)
        guard rx > 0, ry > 0 else {
            path.addLine(to: p1)
            return
        }

        let phi = rotation * .pi / 180
        let cosPhi = cos(phi), sinPhi = sin(phi)
        let dx = (p0.x - p1.x) / 2, dy = (p0.y - p1.y) / 2
        let x1 = cosPhi * dx + sinPhi * dy
        let y1 = -sinPhi * dx + cosPhi * dy

        // Zu kleine Radien hochskalieren, bis der Bogen passt.
        let lambda = (x1 * x1) / (rx * rx) + (y1 * y1) / (ry * ry)
        if lambda > 1 {
            rx *= lambda.squareRoot()
            ry *= lambda.squareRoot()
        }

        let numerator = rx * rx * ry * ry - rx * rx * y1 * y1 - ry * ry * x1 * x1
        let denominator = rx * rx * y1 * y1 + ry * ry * x1 * x1
        var factor = (max(0, numerator / denominator)).squareRoot()
        if largeArc == sweep { factor = -factor }
        let cx1 = factor * rx * y1 / ry
        let cy1 = -factor * ry * x1 / rx
        let cx = cosPhi * cx1 - sinPhi * cy1 + (p0.x + p1.x) / 2
        let cy = sinPhi * cx1 + cosPhi * cy1 + (p0.y + p1.y) / 2

        func angle(_ ux: CGFloat, _ uy: CGFloat, _ vx: CGFloat, _ vy: CGFloat) -> CGFloat {
            atan2(ux * vy - uy * vx, ux * vx + uy * vy)
        }
        let ux = (x1 - cx1) / rx, uy = (y1 - cy1) / ry
        let vx = (-x1 - cx1) / rx, vy = (-y1 - cy1) / ry
        let theta = angle(1, 0, ux, uy)
        var delta = angle(ux, uy, vx, vy)
        if !sweep, delta > 0 { delta -= 2 * .pi }
        if sweep, delta < 0 { delta += 2 * .pi }

        func onEllipse(_ x: CGFloat, _ y: CGFloat) -> CGPoint {
            let ex = x * rx, ey = y * ry
            return CGPoint(x: cosPhi * ex - sinPhi * ey + cx, y: sinPhi * ex + cosPhi * ey + cy)
        }

        let segments = max(1, Int((abs(delta) / (.pi / 2)).rounded(.up)))
        let step = delta / CGFloat(segments)
        let k = 4 / 3 * tan(step / 4)
        var t = theta
        for index in 0..<segments {
            let t2 = t + step
            let (c1, s1, c2, s2) = (cos(t), sin(t), cos(t2), sin(t2))
            let end = index == segments - 1 ? p1 : onEllipse(c2, s2)
            path.addCurve(
                to: end,
                control1: onEllipse(c1 - k * s1, s1 + k * c1),
                control2: onEllipse(c2 + k * s2, s2 - k * c2)
            )
            t = t2
        }
    }

    /// Zerlegt Pfaddaten in Befehle und Zahlen – auch die knappe Schreibweise
    /// wie `1.6-1.3` oder `.5.5`.
    private struct Tokens {
        private let chars: [Character]
        private var index = 0

        init(_ string: String) { chars = Array(string) }

        var atEnd: Bool {
            mutating get {
                skipSeparators()
                return index >= chars.count
            }
        }

        mutating func command() -> Character? {
            skipSeparators()
            guard index < chars.count, chars[index].isLetter else { return nil }
            defer { index += 1 }
            return chars[index]
        }

        mutating func number() -> CGFloat? {
            skipSeparators()
            var end = index
            if end < chars.count, chars[end] == "-" || chars[end] == "+" { end += 1 }
            var sawDot = false, sawDigit = false
            while end < chars.count {
                let char = chars[end]
                if char.isASCII, char.isNumber {
                    sawDigit = true
                } else if char == ".", !sawDot {
                    sawDot = true
                } else {
                    break
                }
                end += 1
            }
            guard sawDigit, let value = Double(String(chars[index..<end])) else { return nil }
            index = end
            return CGFloat(value)
        }

        private mutating func skipSeparators() {
            while index < chars.count, chars[index] == " " || chars[index] == "," || chars[index].isNewline {
                index += 1
            }
        }
    }
}

#Preview("Hinweis-Icons") {
    VStack(alignment: .leading, spacing: 14) {
        ForEach(CourseHintKind.allCases, id: \.self) { kind in
            HStack(spacing: 12) {
                CourseHintIcon(kind: kind, size: 24)
                Text(kind.rawValue)
            }
        }
    }
    .foregroundStyle(AppTheme.gold)
    .padding()
    .background(AppTheme.bg)
}
