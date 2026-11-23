import CoreLocation
import SwiftUI

/// Die Werbefläche in der Zählkarte – bei Minigolf wie bei Golf.
///
/// Drei Fälle, in dieser Reihenfolge:
/// 1. Wer ein Abo hat, sieht hier nichts – die Fläche verschwindet ganz.
///    Die **Hinweise der Anlage** bleiben davon unberührt; die stehen
///    außerhalb dieser Ansicht und sind keine Werbung.
/// 2. Gibt es eine gebuchte Anzeige für diesen Platz, für seinen Umkreis, den
///    nächstgelegenen Umkreis oder allgemein, steht sie hier – sichtbar als
///    „Anzeige" gekennzeichnet. Ein Tipp öffnet erst `golftrack.app/werbung/<id>`:
///    dort steht der Weg zur Website und warum genau diese Anzeige hier steht.
/// 3. Sonst bewirbt sich die App selbst: GolfTrack Pro oder der Hinweis für
///    Betreiber, dass dieser Platz buchbar ist.
///
/// Die Anzeige wechselt mit dem Loch – so bekommt jeder Werbepartner im Lauf
/// einer Runde seine Einblendungen, statt dass die erste Anzeige 18 Löcher
/// lang klebt.
struct AdSlotView: View {

    /// Wo in der App die Fläche steht – Minigolf- oder Golf-Zählkarte.
    let placement: AdPlacement
    /// Kennung des Platzes – `nil` bei einer Runde ohne hinterlegten Platz.
    let courseID: String?
    /// Wo der Platz liegt, für Umkreis-Werbung. Wird nichts übergeben,
    /// schlägt die Ansicht selbst im Katalog nach – die geteilten Zählkarten
    /// können das nicht, weil `CourseCatalogService` nicht im App Clip steckt.
    var coordinate: CLLocationCoordinate2D? = nil
    /// Schaltet die Anzeige weiter; in der Zählkarte die Lochnummer.
    let rotation: Int
    /// Theme der Anlage – auf der Neon-Zählkarte wäre eine grüne Karte ein
    /// Fremdkörper, auf dem Pergament des Abenteuers weiße Schrift unlesbar.
    /// Außerhalb der Zählkarte immer klassisch (dort die Werte aus `AppTheme`).
    @Environment(\.courseTheme) private var courseTheme

    @EnvironmentObject private var subscriptionManager: SubscriptionManager
    @Environment(\.openURL) private var openURL

    private let catalog = AdCatalogService.shared

    @State private var promoSheet: HousePromo?
    @State private var showsAdFree = false

    /// Übergebene Koordinate, sonst die aus dem Katalog.
    private var effectiveCoordinate: CLLocationCoordinate2D? {
        if let coordinate { return coordinate }
        guard let courseID else { return nil }
        let courses = CourseCatalogService.shared
        if let entry = courses.minigolfCourse(id: courseID) { return entry.coordinate }
        if let entry = courses.allGolfCourses.first(where: { $0.slug == courseID }) {
            return CLLocationCoordinate2D(latitude: entry.lat, longitude: entry.lon)
        }
        return nil
    }

    private var bookedAd: RemoteAd? {
        catalog.ad(placement: placement,
                   courseID: courseID,
                   coordinate: effectiveCoordinate,
                   rotation: rotation)
    }

    private var housePromo: HousePromo? {
        let available = HousePromo.allCases
        return available[abs(rotation) % available.count]
    }

    var body: some View {
        if !AppClipEnvironment.isRunningAsAppClip && subscriptionManager.showsAds {
            content
                // Der Slot holt seine Anzeigen selbst. Vorher tat das nur die
                // Minigolf-Seite – wer ausschließlich Golf spielt, bekam nie
                // einen Feed und sah dauerhaft nur die Eigenwerbung.
                .task { await catalog.refreshIfNeeded() }
        }
    }

    @ViewBuilder
    private var content: some View {
        if let ad = bookedAd {
            let banner = slot(
                badge: "Anzeige",
                title: Text(verbatim: ad.title),
                // Ohne zweite Zeile rückt der Auftraggeber nach – ganz ohne
                // Absender soll keine Anzeige dastehen.
                subtitle: Text(verbatim: ad.subtitle.isEmpty ? ad.advertiser : ad.subtitle),
                imageURL: ad.image,
                symbol: "megaphone.fill",
                tappable: true,
                footnote: "Tippe für Infos zu dieser Anzeige"
            )
            VStack(spacing: 6) {
                // Immer antippbar, auch ohne Website des Werbenden: die
                // Zwischenseite erklärt, warum die Anzeige hier steht.
                Button {
                    Haptics.tap()
                    catalog.countClick(ad)
                    openURL(ad.landingURL)
                } label: {
                    banner
                }
                .buttonStyle(.plain)
                .contextMenu {
                    Button {
                        showsAdFree = true
                    } label: {
                        Label("Werbung entfernen", systemImage: "rectangle.slash")
                    }
                    Button {
                        openURL(ad.landingURL)
                    } label: {
                        Label("Warum sehe ich das?", systemImage: "questionmark.circle")
                    }
                }

                removeAdsLink
            }
            .sheet(isPresented: $showsAdFree) { ProPaywallView() }
            .task(id: "\(ad.id)-\(rotation)") { catalog.countImpression(ad) }
        } else if let promo = housePromo {
            VStack(spacing: 6) {
                Button {
                    Haptics.tap()
                    switch promo.destination {
                    case .sheet:               promoSheet = promo
                    case .link(let url):       openURL(url)
                    }
                } label: {
                    slot(
                        badge: "GolfTrack",
                        title: Text(promo.title),
                        subtitle: Text(promo.subtitle),
                        imageURL: nil,
                        symbol: promo.symbol,
                        tappable: true
                    )
                }
                .buttonStyle(.plain)

                // Die Eigenwerbung für Werbefrei ist selbst schon der Weg dorthin.
                if promo != .adFree {
                    removeAdsLink
                }
            }
            .sheet(item: $promoSheet) { promo in
                switch promo {
                case .training, .adFree: ProPaywallView()
                case .advertise:         EmptyView()
                }
            }
            .sheet(isPresented: $showsAdFree) { ProPaywallView() }
        }
    }

    /// Schlichter Textlink unter der Fläche – bewusst keine zweite Karte.
    private var removeAdsLink: some View {
        Button {
            Haptics.tap()
            showsAdFree = true
        } label: {
            Text("Werbung entfernen")
                .font(.caption)
                .underline()
                .foregroundStyle(courseTheme.style.textSec)
                .padding(.vertical, 4)
                .contentShape(Rectangle())
        }
        .buttonStyle(.plain)
    }

    // MARK: – Aufbau

    private func slot(badge: LocalizedStringKey,
                      title: Text,
                      subtitle: Text,
                      imageURL: URL?,
                      symbol: String,
                      tappable: Bool,
                      footnote: LocalizedStringKey? = nil) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            HStack(spacing: 12) {
                thumbnail(imageURL: imageURL, symbol: symbol)

                VStack(alignment: .leading, spacing: 2) {
                    title
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(courseTheme.style.text)
                        .lineLimit(1)
                    subtitle
                        .font(.caption)
                        .foregroundStyle(courseTheme.style.textSec)
                        .lineLimit(1)
                }

                Spacer(minLength: 0)

                if tappable {
                    Image(systemName: "chevron.right")
                        .font(.caption.weight(.semibold))
                        .foregroundStyle(courseTheme.style.textTer)
                }
            }

            if let footnote {
                Text(footnote)
                    .font(.system(size: 10))
                    .foregroundStyle(courseTheme.style.textTer)
                    .lineLimit(1)
                    .minimumScaleFactor(0.8)
            }
        }
        .padding(.horizontal, 12)
        .padding(.vertical, footnote == nil ? 12 : 14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .themedCard(courseTheme.style, cornerRadius: 14)
        .overlay(alignment: .topTrailing) {
            Text(badge)
                .font(.system(size: 8, weight: .semibold))
                .textCase(.uppercase)
                .tracking(0.6)
                .foregroundStyle(courseTheme.style.textTer)
                .padding(.horizontal, 8)
                .padding(.vertical, 4)
        }
        .contentShape(Rectangle())
    }

    private func thumbnail(imageURL: URL?, symbol: String) -> some View {
        Group {
            if let imageURL {
                AsyncImage(url: imageURL) { image in
                    image.resizable().scaledToFill()
                } placeholder: {
                    symbolTile(symbol)
                }
            } else {
                symbolTile(symbol)
            }
        }
        .frame(width: 44, height: 44)
        .clipShape(RoundedRectangle(cornerRadius: 10))
    }

    private func symbolTile(_ symbol: String) -> some View {
        ZStack {
            courseTheme.style.cardAlt
            Image(systemName: symbol)
                .font(.system(size: 18))
                .foregroundStyle(courseTheme.style.brand)
        }
    }
}

// MARK: – Eigenwerbung

/// Was die App zeigt, solange der Platz nicht verkauft ist. Die Reihenfolge
/// ist die Rangfolge: erst das, was Geld bringt, dann der Hinweis für
/// Anlagenbetreiber – der wiederum sorgt dafür, dass der Platz verkauft wird.
enum HousePromo: String, Identifiable, CaseIterable {
    case training
    case adFree
    case advertise

    var id: String { rawValue }

    enum Destination {
        case sheet
        case link(URL)
    }

    var title: LocalizedStringKey {
        switch self {
        case .training:  return "Besser putten lernen"
        case .adFree:    return "Ohne Werbung spielen"
        case .advertise: return "Hier könnte Ihre Anlage stehen"
        }
    }

    var subtitle: LocalizedStringKey {
        switch self {
        case .training:  return "Audio-Trainings für Technik und Kopf"
        case .adFree:    return "Mit GolfTrack Pro ohne Anzeigen"
        case .advertise: return "Werbeplatz für Betreiber – golftrack.app"
        }
    }

    var symbol: String {
        switch self {
        case .training:  return "headphones"
        case .adFree:    return "rectangle.slash"
        case .advertise: return "megaphone.fill"
        }
    }

    var destination: Destination {
        switch self {
        case .training, .adFree:
            return .sheet
        case .advertise:
            return .link(URL(string: "https://golftrack.app/werbung")!)
        }
    }
}

#Preview {
    VStack(spacing: 16) {
        AdSlotView(placement: .minigolfScoring, courseID: "sankt-englmar", rotation: 0)
        AdSlotView(placement: .golfScoring, courseID: nil, rotation: 1)
    }
    .padding()
    .frame(maxWidth: .infinity, maxHeight: .infinity)
    .appBackground()
    .environmentObject(SubscriptionManager())
    .preferredColorScheme(.dark)
}
