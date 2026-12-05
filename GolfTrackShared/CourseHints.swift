import SwiftUI

/// Hinweise, die der Betreiber zu seiner Anlage hinterlegt hat – Toiletten,
/// Unterstellhaus bei Gewitter, Ausleihe.
///
/// Sie kommen aus dem Platzverzeichnis (`facilityHints` im Feed) und stehen im
/// App Clip an genau der Stelle, an der die volle App Werbung zeigt: Werbung
/// ist im Clip untersagt (Richtlinie 2.5.16(a)), eine Information zur Anlage
/// ist es nicht. Für den Gast ist sie außerdem nützlicher.

// MARK: - Modell

/// Art des Hinweises. Die Bezeichner stehen genauso in `hintKind` (zod) auf der
/// Website – wer hier etwas ergänzt, muss es dort ebenfalls tun. Das Icon je
/// Art zeichnet `CourseHintIcon`.
enum CourseHintKind: String, Codable, CaseIterable, Hashable {
    case toilet
    case shelter
    case drinks
    case food
    case rental
    case parking
    case water
    case firstAid
    case info
}

struct CourseHint: Identifiable, Hashable, Codable {
    let kind: CourseHintKind
    let text: String
    /// Standort des Hinweises (WGS84), z. B. wo die Toilette steht. Im Feed
    /// `lat`/`lon`, beide oder keiner. Damit zeigt `CourseHintsMapView` ihn
    /// auf der Karte und bietet den Weg dorthin an.
    let latitude: Double?
    let longitude: Double?

    var id: String { "\(kind.rawValue)|\(text)" }

    init(kind: CourseHintKind, text: String, latitude: Double? = nil, longitude: Double? = nil) {
        self.kind = kind
        self.text = text
        (self.latitude, self.longitude) = Self.validated(latitude, longitude)
    }

    private enum CodingKeys: String, CodingKey {
        case kind, text
        case latitude = "lat"
        case longitude = "lon"
    }

    /// Eine unbekannte Art fällt auf `info` zurück, statt den ganzen Platz
    /// scheitern zu lassen: die Website kann jederzeit eine neue Art bekommen,
    /// während im App Store noch die alte Fassung liegt. Ein kaputter Standort
    /// fällt weg, der Hinweis bleibt.
    init(from decoder: Decoder) throws {
        let container = try decoder.container(keyedBy: CodingKeys.self)
        let raw = try container.decode(String.self, forKey: .kind)
        kind = CourseHintKind(rawValue: raw) ?? .info
        text = try container.decode(String.self, forKey: .text)
        (latitude, longitude) = Self.validated(
            try? container.decodeIfPresent(Double.self, forKey: .latitude),
            try? container.decodeIfPresent(Double.self, forKey: .longitude)
        )
    }

    /// Hat der Hinweis einen Standort?
    var hasLocation: Bool { latitude != nil && longitude != nil }

    private static func validated(_ lat: Double?, _ lon: Double?) -> (Double?, Double?) {
        guard let lat, let lon, abs(lat) <= 90, abs(lon) <= 180, !(lat == 0 && lon == 0) else { return (nil, nil) }
        return (lat, lon)
    }
}

extension Array where Element == CourseHint {
    /// Der Hinweis, der bei Loch `rotation` an der Reihe ist.
    ///
    /// Rechnet negative Werte mit, damit ein unerwarteter Zähler nicht
    /// abstürzt – bei einer Zählkarte ist eine falsche Zeile hinnehmbar, ein
    /// Absturz mitten in der Runde nicht.
    func hint(forRotation rotation: Int) -> CourseHint? {
        guard !isEmpty else { return nil }
        return self[((rotation % count) + count) % count]
    }
}

// MARK: - Links und Standorte im Hinweistext

/// Macht Links und Koordinaten in einem Hinweis antippbar.
///
/// Betreiber schreiben z. B. „Parkplatz am Waldrand: 48.6512, 13.4213" oder
/// fügen einen Teilen-Link aus Google Maps bzw. Apple Karten ein. Koordinaten
/// öffnen Apple Karten, Links öffnen ihr Ziel – ein Google-Maps-Link landet per
/// Universal Link in Google Maps, falls installiert. Dieselbe Erkennung steht
/// in `CourseHintList.tsx` (Website) und `CourseHintLinks.kt` (Android).
enum CourseHintLinks {
    /// Links (`https://…`, `www.…`) oder Koordinaten „Breite, Länge" in
    /// Dezimalgrad mit Punkt und mindestens drei Nachkommastellen – so bleiben
    /// „Bahn 5, 6" oder „2,50 €" unberührt.
    private static let pattern = try! NSRegularExpression(
        pattern: #"(?:https?://|www\.)[^\s]+|(-?\d{1,2}\.\d{3,})\s*,\s*(-?\d{1,3}\.\d{3,})"#,
        options: [.caseInsensitive]
    )

    static func attributed(_ text: String) -> AttributedString {
        let ns = text as NSString
        var result = AttributedString()
        var cursor = 0

        for match in pattern.matches(in: text, range: NSRange(location: 0, length: ns.length)) {
            var range = match.range
            var url: URL?
            var label: String

            if match.range(at: 1).location != NSNotFound {
                let lat = Double(ns.substring(with: match.range(at: 1))) ?? 999
                let lng = Double(ns.substring(with: match.range(at: 2))) ?? 999
                guard abs(lat) <= 90, abs(lng) <= 180 else { continue }
                label = ns.substring(with: range)
                url = URL(string: "https://maps.apple.com/?ll=\(lat),\(lng)&q=\(lat),\(lng)")
            } else {
                // Satzzeichen am Ende gehören zum Satz, nicht zum Link.
                var raw = ns.substring(with: range)
                while let last = raw.last, ".,;:!?)\"'»“".contains(last) {
                    raw.removeLast()
                }
                range.length = (raw as NSString).length
                let full = raw.lowercased().hasPrefix("www.") ? "https://" + raw : raw
                url = URL(string: full)
                label = displayLabel(for: url) ?? raw
            }

            guard let url else { continue }
            if range.location > cursor {
                result += AttributedString(ns.substring(with: NSRange(location: cursor, length: range.location - cursor)))
            }
            var link = AttributedString(label)
            link.link = url
            link.foregroundColor = AppTheme.gold
            link.underlineStyle = .single
            result += link
            cursor = range.location + range.length
        }

        if cursor < ns.length {
            result += AttributedString(ns.substring(from: cursor))
        }
        return result
    }

    /// Lange Links zeigen nur ihre Domain – der Hinweis soll lesbar bleiben.
    private static func displayLabel(for url: URL?) -> String? {
        guard var host = url?.host() else { return nil }
        if host.hasPrefix("www.") { host.removeFirst(4) }
        return host
    }
}

// MARK: - Alle Hinweise am Stück (Startbildschirm)

/// Karte mit allen Hinweisen – auf dem Willkommensbildschirm, wo Zeit ist,
/// alles zu lesen.
struct CourseHintsCard: View {
    let hints: [CourseHint]
    /// Aus, wenn das Umfeld „Gut zu wissen“ schon als Titel zeigt.
    var showsTitle = true
    @Environment(\.courseTheme) private var courseTheme
    @State private var mapRequest: CourseHintsMapRequest?

    var body: some View {
        if !hints.isEmpty {
            let style = courseTheme.style
            VStack(alignment: .leading, spacing: 12) {
                if showsTitle {
                    Text("Gut zu wissen")
                        .font(.subheadline.bold())
                        .foregroundStyle(style.hint)
                }

                ForEach(hints) { hint in
                    HStack(alignment: .top, spacing: 10) {
                        CourseHintIcon(kind: hint.kind, size: 19, relativeTo: .subheadline)
                            .foregroundStyle(style.hint)
                            .neonGlow(style.hint, radius: 4, isOn: style.isNeon)
                            .frame(minWidth: 22)
                        Text(CourseHintLinks.attributed(hint.text))
                            .font(.subheadline)
                            .foregroundStyle(style.secondaryText)
                            .fixedSize(horizontal: false, vertical: true)
                        Spacer(minLength: 0)
                        if hint.hasLocation {
                            // Oben bündig mit der ersten Zeile; die 44-pt-Tippfläche
                            // soll die Zeile nicht strecken.
                            CourseHintMapButton(style: style) {
                                mapRequest = CourseHintsMapRequest(focus: hint.id)
                            }
                            .padding(.vertical, -12)
                        }
                    }
                }

                if hints.contains(where: \.hasLocation) {
                    Button {
                        Haptics.tap()
                        mapRequest = CourseHintsMapRequest(focus: nil)
                    } label: {
                        HStack(spacing: 6) {
                            CourseHintActionIcon(.pin, size: 16, relativeTo: .subheadline)
                            Text("Auf der Karte zeigen")
                        }
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(style.hint)
                        .padding(.horizontal, 14)
                        .frame(minHeight: 40)
                        .overlay(Capsule().stroke(style.hint.opacity(0.5), lineWidth: 1))
                    }
                    .buttonStyle(.plain)
                    .padding(.top, 2)
                }
            }
            .padding()
            .frame(maxWidth: .infinity, alignment: .leading)
            .themedCard(style, cornerRadius: 16)
            .sheet(item: $mapRequest) { request in
                CourseHintsMapView(hints: hints, focus: request.focus)
            }
        }
    }
}

/// Alle Hinweise als eigenes Blatt – z. B. von der Entfernung zum Loch aus,
/// wo während der Runde sonst nur einer pro Loch steht.
struct CourseHintsSheet: View {
    let hints: [CourseHint]
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                CourseHintsCard(hints: hints, showsTitle: false)
                    .padding(16)
            }
            .background(AppTheme.bg.ignoresSafeArea())
            .navigationTitle("Gut zu wissen")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .confirmationAction) {
                    Button("Fertig") {
                        Haptics.tap()
                        dismiss()
                    }
                    .foregroundStyle(AppTheme.gold)
                }
            }
        }
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
    }
}

/// Runder Knopf mit Navi-Pfeil neben einem Hinweis, der einen Standort hat.
struct CourseHintMapButton: View {
    let style: CourseThemeStyle
    let action: () -> Void

    var body: some View {
        Button {
            Haptics.tap()
            action()
        } label: {
            CourseHintActionIcon(.route, size: 17, relativeTo: .subheadline)
                .foregroundStyle(style.hint)
                .frame(width: 44, height: 44)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
        .accessibilityLabel(Text("Auf der Karte zeigen"))
    }
}

// MARK: - Ein Hinweis je Loch (während der Runde)

/// Ein einzelner Hinweis, der mit dem Loch wechselt.
///
/// Bewusst dieselbe Umlauflogik wie bei der Werbung in der vollen App: sonst
/// steht auf Bahn 1 immer derselbe Hinweis und die übrigen sieht nie jemand.
struct CourseHintRotatingCard: View {
    let hints: [CourseHint]
    /// Laufende Nummer des Lochs – der Hinweis wechselt mit ihr.
    let rotation: Int
    @Environment(\.courseTheme) private var courseTheme
    @State private var mapRequest: CourseHintsMapRequest?

    private var hint: CourseHint? { hints.hint(forRotation: rotation) }

    var body: some View {
        if let hint {
            let style = courseTheme.style
            HStack(spacing: 12) {
                CourseHintIcon(kind: hint.kind, size: 24, relativeTo: .title3)
                    .foregroundStyle(style.hint)
                    .neonGlow(style.hint, radius: 5, isOn: style.isNeon)
                    .frame(minWidth: 28)

                VStack(alignment: .leading, spacing: 2) {
                    Text("Gut zu wissen")
                        .font(.caption2.weight(.semibold))
                        .foregroundStyle(style.hint.opacity(0.8))
                    Text(CourseHintLinks.attributed(hint.text))
                        .font(.subheadline)
                        .foregroundStyle(style.secondaryText)
                        .fixedSize(horizontal: false, vertical: true)
                }
                Spacer(minLength: 0)
                if hint.hasLocation {
                    CourseHintMapButton(style: style) {
                        mapRequest = CourseHintsMapRequest(focus: hint.id)
                    }
                    .padding(.vertical, -10)
                }
            }
            .padding()
            .frame(maxWidth: .infinity, alignment: .leading)
            // Im Neon-Theme mit gelbem Rand – die Hinweise des Betreibers
            // sollen im Dunkeln nicht untergehen.
            .themedCard(style, cornerRadius: 16, glow: style.isNeon ? style.hint : nil)
            .animation(.easeInOut(duration: 0.2), value: hint)
            .sheet(item: $mapRequest) { request in
                CourseHintsMapView(hints: hints, focus: request.focus)
            }
        }
    }
}
