//
//  GolfTrackAppApp.swift
//  GolfTrackApp
//
//  Created by Tobias Aufschläger on 30.04.26.
//

import SwiftUI
import SwiftData
import GameKit

@main
struct GolfTrackAppApp: App {

    @UIApplicationDelegateAdaptor(GolfTrackAppDelegate.self) private var appDelegate
    @StateObject private var subscriptionManager = SubscriptionManager()

    /// Ein Container für Oberfläche und Live-Activity-Knopf: Der Schlag, den
    /// `AddStrokeIntent` im Hintergrund zählt, landet im selben Kontext, den
    /// die offene Lochansicht beobachtet, und erscheint dort sofort.
    static let sharedContainer: ModelContainer = {
        do {
            return try ModelContainer(for: Course.self, Round.self, HoleScore.self, Shot.self, PlayerHoleScore.self, QuizResult.self, GolfClub.self, GolfBag.self, RoundTrack.self, RangeSession.self, RangeShot.self)
        } catch {
            fatalError("ModelContainer konnte nicht angelegt werden: \(error)")
        }
    }()

    init() {
        configureNavigationBarAppearance()
        KeyboardDismiss.install()
        GolfLiveActivityManager.registerStrokeHandler(container: Self.sharedContainer)
        // Sofort, nicht in einem Task: Startet ein Antippen die App, muss der
        // Delegate stehen, bevor das Starten abgeschlossen ist.
        NotificationManager.shared.becomeDelegate()
        // Ab iOS 26 rendert die schwebende Liquid-Glass-Tab-Bar mit einer
        // opaken UITabBarAppearance beim Kaltstart fehlerhaft (riesige,
        // abgeschnittene Labels) — dort die System-Tab-Bar verwenden.
        if #unavailable(iOS 26.0) {
            configureTabBarAppearance()
        }
        // Game Center Authentifizierung beim Start
        Task { @MainActor in
            // Haptik-Generatoren vorwärmen, damit der erste Impuls sitzt.
            Haptics.warmUp()
            GameCenterManager.shared.authenticate()
            // Neuinstallationen fragt das Onboarding nach dem Namen – erst
            // dort, damit die Rückfrage nicht vor der Begrüßung aufpoppt.
            if UserDefaults.standard.bool(forKey: "hasSeenOnboarding") {
                await NotificationManager.shared.requestAuthorization()
            }
            // Zonen wieder aufnehmen, falls der Nutzer die Mitteilung bei
            // Annäherung eingeschaltet hat.
            NearbyCourseService.shared.resumeMonitoringIfEnabled()
        }
    }

    var body: some Scene {
        WindowGroup {
            SplashContainerView()
                .prefetchAudioLessons()
                .environmentObject(subscriptionManager)
                .preferredColorScheme(.dark)
                .seedDemoDataIfRequested()
                .simulateTrackedRoundIfRequested()
        }
        .modelContainer(Self.sharedContainer)
    }
}

/// Nur für den Push-Token („Auf dem Platz“, `CoursePresenceService`) – alles
/// andere läuft über SwiftUI.
final class GolfTrackAppDelegate: NSObject, UIApplicationDelegate {

    func application(_ application: UIApplication,
                     didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        CoursePresenceService.shared.registerForPushIfConsented()
        return true
    }

    func application(_ application: UIApplication,
                     didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        let hex = deviceToken.map { String(format: "%02x", $0) }.joined()
        CoursePresenceService.shared.updatePushToken(hex)
    }

    /// Kein Token (Simulator ohne Push, keine Verbindung) – dann eben ohne
    /// Mitteilungen; Nachrichten kommen weiter beim Lebenszeichen an.
    func application(_ application: UIApplication,
                     didFailToRegisterForRemoteNotificationsWithError error: Error) {}
}
