import Combine
import CoreLocation
import MapKit
import SwiftUI

/// Die Hinweise der Anlage mit Standort auf einer Karte – Toilette,
/// Unterstellhaus, Parkplatz. Ein Tipp auf eine Nadel zeigt den Hinweis, die
/// Entfernung und zwei Wege dorthin: den Fußweg gleich hier in der Karte
/// (MapKit) oder die Navigation in Apple Karten.
///
/// Gibt es in App und App Clip; die Website zeigt dieselben Punkte über
/// `HintMap.tsx`, Android über `CourseHintsMapDialog`.

/// Wunsch, die Karte zu öffnen – optional gleich mit einem Hinweis im Blick.
struct CourseHintsMapRequest: Identifiable {
    let id = UUID()
    let focus: CourseHint.ID?
}

struct CourseHintsMapView: View {
    let hints: [CourseHint]
    var focus: CourseHint.ID?

    @Environment(\.dismiss) private var dismiss
    @StateObject private var locator = HintLocator()
    @State private var selection: CourseHint.ID?
    @State private var camera: MapCameraPosition = .automatic
    @State private var satellite = true
    @State private var route: MKRoute?
    /// Eigener Standort, von dem aus der Weg berechnet wurde.
    @State private var routeStart: CLLocationCoordinate2D?
    /// Kennt Apple Karten auf der Anlage keinen sinnvollen Fußweg, führt eine
    /// gerade Linie vom eigenen Standort zum Ziel – gesetzt ist dann ihr Start.
    @State private var directFrom: CLLocationCoordinate2D?
    @State private var routing = false
    @State private var routeFailed = false
    /// „Weg anzeigen" getippt, bevor der Standort erlaubt war – nach der
    /// Freigabe geht es von selbst weiter.
    @State private var pendingRoute: CourseHint.ID?

    private var located: [CourseHint] { hints.filter(\.hasLocation) }
    private var selected: CourseHint? { located.first { $0.id == selection } }

    var body: some View {
        NavigationStack {
            Map(position: $camera, selection: $selection) {
                // Eigener Standort blau wie in Apple Karten – nicht gold wie
                // die Nadeln der Anlage.
                UserAnnotation {
                    Circle()
                        .fill(Color(red: 0.18, green: 0.49, blue: 0.88))
                        .frame(width: 16, height: 16)
                        .overlay(Circle().stroke(.white, lineWidth: 3))
                        .shadow(color: .black.opacity(0.35), radius: 3, y: 1)
                }
                ForEach(located) { hint in
                    Annotation(hint.text, coordinate: hint.coordinate, anchor: .center) {
                        pin(for: hint)
                    }
                    .annotationTitles(.hidden)
                    .tag(hint.id)
                }
                if let route, let start = routeStart, let hint = selected {
                    // Apple Karten beginnt und endet am nächsten begehbaren
                    // Weg. Liegt der eigene Standort (oder das Ziel) daneben –
                    // mitten auf der Wiese –, schließen gestrichelte Stücke die
                    // Lücke, damit der Weg sichtbar beim blauen Punkt anfängt.
                    let ends = Self.ends(of: route.polyline)
                    MapPolyline(coordinates: [start, ends.first])
                        .stroke(AppTheme.gold, style: StrokeStyle(lineWidth: 4, lineCap: .round, dash: [2, 8]))
                    MapPolyline(coordinates: [ends.last, hint.coordinate])
                        .stroke(AppTheme.gold, style: StrokeStyle(lineWidth: 4, lineCap: .round, dash: [2, 8]))
                }
                if let start = directFrom, let hint = selected {
                    MapPolyline(coordinates: [start, hint.coordinate])
                        .stroke(AppTheme.gold, style: StrokeStyle(lineWidth: 5, lineCap: .round, dash: [3, 9]))
                }
                if let route {
                    MapPolyline(route.polyline)
                        .stroke(AppTheme.gold, style: StrokeStyle(lineWidth: 6, lineCap: .round, lineJoin: .round))
                }
            }
            .mapStyle(satellite ? .hybrid(elevation: .flat) : .standard(pointsOfInterest: .excludingAll))
            .mapControls {
                MapUserLocationButton()
                MapCompass()
                MapScaleView()
            }
            .safeAreaInset(edge: .bottom) {
                if let selected {
                    detail(for: selected)
                        .padding(.horizontal)
                        .padding(.bottom, 8)
                        .transition(.move(edge: .bottom).combined(with: .opacity))
                }
            }
            .animation(.easeInOut(duration: 0.2), value: selection)
            .navigationTitle("Gut zu wissen")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarLeading) {
                    Button(satellite ? "Karte" : "Luftbild") { satellite.toggle() }
                }
                ToolbarItem(placement: .confirmationAction) {
                    Button("Fertig") { dismiss() }
                }
            }
            .tint(AppTheme.gold)
            .onAppear {
                selection = focus ?? (located.count == 1 ? located.first?.id : nil)
                camera = startCamera
                locator.resume()
            }
            .onDisappear { locator.stop() }
            .onChange(of: selection) {
                route = nil
                routeStart = nil
                directFrom = nil
                routeFailed = false
                pendingRoute = nil
            }
            .onChange(of: locator.status) {
                guard locator.isAuthorized, let pending = pendingRoute,
                      let hint = located.first(where: { $0.id == pending }) else { return }
                pendingRoute = nil
                Task { await showRoute(to: hint) }
            }
        }
    }

    // MARK: - Nadel

    private func pin(for hint: CourseHint) -> some View {
        let active = hint.id == selection
        return CourseHintIcon(kind: hint.kind, size: active ? 22 : 18)
            .foregroundStyle(active ? AppTheme.bg : AppTheme.gold)
            .frame(width: active ? 44 : 36, height: active ? 44 : 36)
            .background(Circle().fill(active ? AppTheme.gold : AppTheme.bg))
            .overlay(Circle().stroke(AppTheme.gold, lineWidth: 2))
            .shadow(color: .black.opacity(0.45), radius: 4, y: 2)
            .animation(.spring(duration: 0.25), value: active)
            .accessibilityLabel(Text(hint.text))
    }

    // MARK: - Hinweis unten

    private func detail(for hint: CourseHint) -> some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(alignment: .top, spacing: 10) {
                CourseHintIcon(kind: hint.kind, size: 22, relativeTo: .headline)
                    .foregroundStyle(AppTheme.gold)
                VStack(alignment: .leading, spacing: 3) {
                    Text(hint.text)
                        .font(.subheadline.weight(.semibold))
                        .fixedSize(horizontal: false, vertical: true)
                    if let summary = summary(for: hint) {
                        Text(summary)
                            .font(.caption)
                            .foregroundStyle(.secondary)
                    }
                }
                Spacer(minLength: 0)
            }

            if routeFailed {
                Text("Kein Fußweg gefunden – Apple Karten kann weiterhelfen.")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            } else if locator.isDenied {
                Text("Standort ist aus – den Weg zeigt dann Apple Karten.")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }

            HStack(spacing: 10) {
                if route == nil && directFrom == nil && !locator.isDenied && !routeFailed {
                    Button {
                        Haptics.tap()
                        Task { await showRoute(to: hint) }
                    } label: {
                        HStack(spacing: 6) {
                            if routing {
                                ProgressView().controlSize(.small)
                            } else {
                                CourseHintActionIcon(.route, size: 16, relativeTo: .subheadline)
                            }
                            Text("Weg anzeigen")
                        }
                        .font(.subheadline.weight(.semibold))
                        .frame(maxWidth: .infinity, minHeight: 44)
                        .foregroundStyle(AppTheme.bg)
                        .background(AppTheme.gold, in: Capsule())
                    }
                    .disabled(routing)
                }

                Button {
                    Haptics.tap()
                    openInMaps(hint)
                } label: {
                    Text("In Karten öffnen")
                        .font(.subheadline.weight(.semibold))
                        .frame(maxWidth: .infinity, minHeight: 44)
                        .foregroundStyle(AppTheme.gold)
                        .overlay(Capsule().stroke(AppTheme.gold.opacity(0.7), lineWidth: 1.5))
                }
            }
            .buttonStyle(.plain)
        }
        .padding(16)
        .background(.regularMaterial, in: RoundedRectangle(cornerRadius: 18, style: .continuous))
    }

    /// „4 Min. zu Fuß · 250 m" mit Route, sonst die Luftlinie, sobald der
    /// eigene Standort bekannt ist.
    private func summary(for hint: CourseHint) -> String? {
        if let start = directFrom {
            let metres = CLLocation(latitude: start.latitude, longitude: start.longitude)
                .distance(from: CLLocation(latitude: hint.coordinate.latitude, longitude: hint.coordinate.longitude))
            return String(localized: "\(Self.format(metres)) Luftlinie – auf der Anlage ist kein Weg eingezeichnet")
        }
        if let route {
            let minutes = max(1, Int((route.expectedTravelTime / 60).rounded()))
            return String(localized: "\(minutes) Min. zu Fuß · \(Self.format(route.distance))")
        }
        guard let here = locator.location else { return nil }
        let metres = here.distance(from: CLLocation(latitude: hint.coordinate.latitude, longitude: hint.coordinate.longitude))
        return String(localized: "\(Self.format(metres)) entfernt")
    }

    static func format(_ metres: CLLocationDistance) -> String {
        Measurement(value: metres, unit: UnitLength.meters)
            .formatted(.measurement(width: .abbreviated, usage: .road, numberFormatStyle: .number.precision(.fractionLength(0))))
    }

    // MARK: - Wege

    private var startCamera: MapCameraPosition {
        if let focused = located.first(where: { $0.id == focus }) {
            return .camera(MapCamera(centerCoordinate: focused.coordinate, distance: 450))
        }
        guard located.count > 1 else {
            return located.first.map { .camera(MapCamera(centerCoordinate: $0.coordinate, distance: 450)) } ?? .automatic
        }
        return .rect(Self.rect(around: located.map(\.coordinate)))
    }

    private static func rect(around coordinates: [CLLocationCoordinate2D]) -> MKMapRect {
        let rect = coordinates.reduce(MKMapRect.null) { result, coordinate in
            result.union(MKMapRect(origin: MKMapPoint(coordinate), size: MKMapSize(width: 0, height: 0)))
        }
        // Rand, damit keine Nadel am Kartenrand klebt; mindestens ~200 m.
        let padding = max(rect.size.width, rect.size.height, 1500) * 0.35
        return rect.insetBy(dx: -padding, dy: -padding)
    }

    private func showRoute(to hint: CourseHint) async {
        guard locator.isAuthorized else {
            pendingRoute = hint.id
            locator.requestPermission()
            return
        }
        routing = true
        defer { routing = false }
        // Ausdrücklich vom eigenen Standort aus – mit der frischesten Position,
        // die die Karte kennt.
        let here = locator.location?.coordinate
        let request = MKDirections.Request()
        if let here {
            request.source = Self.mapItem(at: here, name: nil)
        } else {
            request.source = .forCurrentLocation()
        }
        request.destination = Self.mapItem(for: hint)
        request.transportType = .walking
        do {
            let response = try await MKDirections(request: request).calculate()
            guard selection == hint.id, let first = response.routes.first else { return }
            // Auf Minigolf- und Golfanlagen sind die inneren Wege selten in
            // Apple Karten eingetragen: dann führt der „Fußweg" über die
            // nächste Straße einmal ums Gelände. Ist er viel länger als die
            // Luftlinie, zeigen wir lieber die direkte Linie.
            if let here, Self.isDetour(first, from: here, to: hint.coordinate) {
                showDirect(from: here, to: hint)
                return
            }
            route = first
            routeStart = here ?? locator.location?.coordinate ?? Self.ends(of: first.polyline).first
            var rect = first.polyline.boundingMapRect
            for point in [routeStart, hint.coordinate].compactMap({ $0 }) {
                rect = rect.union(MKMapRect(origin: MKMapPoint(point), size: MKMapSize(width: 0, height: 0)))
            }
            withAnimation {
                camera = .rect(rect.insetBy(dx: -max(rect.width * 0.3, 300), dy: -max(rect.height * 0.3, 300)))
            }
        } catch {
            guard selection == hint.id else { return }
            if let here { showDirect(from: here, to: hint) } else { routeFailed = true }
        }
    }

    private func showDirect(from start: CLLocationCoordinate2D, to hint: CourseHint) {
        directFrom = start
        var rect = MKMapRect(origin: MKMapPoint(start), size: MKMapSize(width: 0, height: 0))
        rect = rect.union(MKMapRect(origin: MKMapPoint(hint.coordinate), size: MKMapSize(width: 0, height: 0)))
        withAnimation {
            camera = .rect(rect.insetBy(dx: -max(rect.width * 0.4, 120), dy: -max(rect.height * 0.4, 120)))
        }
    }

    /// Umweg: mehr als das 2,5-Fache der Luftlinie und mindestens 150 m mehr.
    static func isDetour(_ route: MKRoute, from start: CLLocationCoordinate2D, to target: CLLocationCoordinate2D) -> Bool {
        let straight = CLLocation(latitude: start.latitude, longitude: start.longitude)
            .distance(from: CLLocation(latitude: target.latitude, longitude: target.longitude))
        return route.distance > straight * 2.5 && route.distance - straight > 150
    }

    private func openInMaps(_ hint: CourseHint) {
        Self.mapItem(for: hint).openInMaps(launchOptions: [
            MKLaunchOptionsDirectionsModeKey: MKLaunchOptionsDirectionsModeWalking,
        ])
    }

    static func mapItem(for hint: CourseHint) -> MKMapItem {
        mapItem(at: hint.coordinate, name: hint.text)
    }

    static func mapItem(at coordinate: CLLocationCoordinate2D, name: String?) -> MKMapItem {
        let item: MKMapItem
        if #available(iOS 26.0, *) {
            item = MKMapItem(
                location: CLLocation(latitude: coordinate.latitude, longitude: coordinate.longitude),
                address: nil
            )
        } else {
            item = MKMapItem(placemark: MKPlacemark(coordinate: coordinate))
        }
        item.name = name
        return item
    }

    /// Erster und letzter Punkt einer Route.
    static func ends(of polyline: MKPolyline) -> (first: CLLocationCoordinate2D, last: CLLocationCoordinate2D) {
        let points = polyline.points()
        let count = polyline.pointCount
        guard count > 0 else { return (kCLLocationCoordinate2DInvalid, kCLLocationCoordinate2DInvalid) }
        return (points[0].coordinate, points[count - 1].coordinate)
    }
}

extension CourseHint {
    /// Nur sinnvoll bei `hasLocation` – sonst Nullinsel.
    var coordinate: CLLocationCoordinate2D {
        CLLocationCoordinate2D(latitude: latitude ?? 0, longitude: longitude ?? 0)
    }
}

// MARK: - Eigener Standort

/// Kennt den eigenen Standort nur, solange die Karte offen ist, und fragt
/// erst, wenn jemand „Weg anzeigen" tippt – nicht schon beim Öffnen.
@MainActor
final class HintLocator: NSObject, ObservableObject, CLLocationManagerDelegate {
    @Published private(set) var location: CLLocation?
    @Published private(set) var status: CLAuthorizationStatus

    private let manager = CLLocationManager()

    override init() {
        status = manager.authorizationStatus
        super.init()
        manager.delegate = self
        manager.desiredAccuracy = kCLLocationAccuracyBest
    }

    var isAuthorized: Bool { status == .authorizedWhenInUse || status == .authorizedAlways }
    var isDenied: Bool { status == .denied || status == .restricted }

    /// Beim Öffnen: nur weiterlaufen lassen, was schon erlaubt ist.
    func resume() {
        if isAuthorized { manager.startUpdatingLocation() }
    }

    func requestPermission() {
        if status == .notDetermined { manager.requestWhenInUseAuthorization() }
    }

    func stop() {
        manager.stopUpdatingLocation()
    }

    nonisolated func locationManagerDidChangeAuthorization(_ manager: CLLocationManager) {
        let status = manager.authorizationStatus
        Task { @MainActor in
            self.status = status
            self.resume()
        }
    }

    nonisolated func locationManager(_ manager: CLLocationManager, didUpdateLocations locations: [CLLocation]) {
        guard let last = locations.last else { return }
        Task { @MainActor in self.location = last }
    }

    nonisolated func locationManager(_ manager: CLLocationManager, didFailWithError error: Error) {}
}
