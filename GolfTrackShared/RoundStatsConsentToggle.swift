import SwiftUI

// MARK: - Frage beim Rundenstart

/// Einmalige Frage beim Start einer schlanken Golfrunde an einem Platz aus dem
/// Verzeichnis (App und App Clip): „Ergebnis anonym an die Anlage melden?“
/// Minigolf fragt stattdessen vor jeder Runde im Vollbild
/// (`RoundStatsConsentAsk` weiter unten) – wie die Browser-Zählkarte.
///
/// Bewusst **keine** Voreinstellung: Ein vorab eingeschalteter Schalter wäre
/// keine wirksame Einwilligung (EuGH Planet49, § 25 TDDDG) und ein Risiko im
/// App Review (5.1.1/5.1.2). Gleich große Knöpfe, der Spieler tippt aktiv.
/// Nach der Antwort wird nie wieder gefragt; ändern lässt es sich über den
/// Schalter im Ergebnis.
struct RoundStatsStartPrompt: ViewModifier {
    /// Nur an einer Anlage aus dem Verzeichnis und bei einer frisch
    /// gestarteten (nicht fortgesetzten) Runde.
    let isEligible: Bool
    @State private var isShown = false

    func body(content: Content) -> some View {
        content
            .overlay {
                if isShown {
                    Color.black.opacity(0.4)
                        .ignoresSafeArea()
                        .transition(.opacity)
                }
            }
            .overlay(alignment: .bottom) {
                if isShown {
                    card
                        .padding()
                        .transition(.move(edge: .bottom).combined(with: .opacity))
                }
            }
            .task {
                guard isEligible, !RoundStatsService.wasAsked else { return }
                // Erst die Zählkarte ankommen lassen, dann die Frage einblenden.
                try? await Task.sleep(for: .milliseconds(500))
                withAnimation(.spring(duration: 0.4)) { isShown = true }
            }
    }

    private var card: some View {
        VStack(alignment: .leading, spacing: 12) {
            HStack(spacing: 10) {
                Image(systemName: "chart.bar.xaxis")
                    .font(.title3)
                    .foregroundStyle(AppTheme.gold)
                Text("Ergebnis anonym an die Anlage melden?")
                    .font(.headline)
                    .foregroundStyle(AppTheme.text)
                    .fixedSize(horizontal: false, vertical: true)
            }
            Text("Hilft dem Betreiber, die Bahnen zu verbessern. Gesendet werden nur Tag, Dauer und Schläge je Bahn – keine Namen, kein Standort. Ändern kannst du das jederzeit im Ergebnis.")
                .font(.subheadline)
                .foregroundStyle(AppTheme.textSec)
                .fixedSize(horizontal: false, vertical: true)

            HStack(spacing: 10) {
                answerButton(Text("Nein"), consent: false, filled: false)
                answerButton(Text("Ja, gern"), consent: true, filled: true)
            }
        }
        .padding(18)
        .background(AppTheme.card, in: RoundedRectangle(cornerRadius: 20))
        .overlay(RoundedRectangle(cornerRadius: 20).stroke(AppTheme.gold.opacity(0.35), lineWidth: 1))
    }

    private func answerButton(_ label: Text, consent: Bool, filled: Bool) -> some View {
        Button {
            Haptics.tap()
            RoundStatsService.hasConsent = consent
            withAnimation(.easeInOut(duration: 0.25)) { isShown = false }
        } label: {
            label
                .font(.headline)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 14)
                .background(filled ? AppTheme.gold : AppTheme.cardAlt,
                            in: RoundedRectangle(cornerRadius: 14))
                .foregroundStyle(filled ? Color.black.opacity(0.8) : AppTheme.text)
        }
        .buttonStyle(.plain)
    }
}

extension View {
    func roundStatsStartPrompt(isEligible: Bool) -> some View {
        modifier(RoundStatsStartPrompt(isEligible: isEligible))
    }
}

// MARK: - Schalter im Ergebnis

/// Kleiner Schalter im Ergebnis – zum Ändern der beim Start gegebenen Antwort.
struct RoundStatsConsentToggle: View {
    @AppStorage(RoundStatsService.consentKey) private var consent = false
    @AppStorage(RoundStatsService.askedKey) private var asked = false
    @State private var showDetails = false

    var body: some View {
        VStack(alignment: .leading, spacing: 4) {
            Toggle(isOn: $consent) {
                Text("Ergebnis anonym an die Anlage melden")
                    .font(.footnote.weight(.semibold))
                    .foregroundStyle(AppTheme.text)
            }
            .tint(AppTheme.gold)
            .onChange(of: consent) { _, _ in
                Haptics.selection()
                asked = true
            }

            // Zwei getrennte `Text`, kein Ternär aus Literalen – der würde zum
            // `String` und damit nicht übersetzt.
            Button {
                Haptics.tap()
                withAnimation(.easeInOut(duration: 0.2)) { showDetails.toggle() }
            } label: {
                showDetails ? Text("Weniger") : Text("Was wird gesendet?")
            }
            .font(.caption.bold())
            .foregroundStyle(AppTheme.gold)

            if showDetails {
                Text("Tag, Tageszeit (grob), Dauer, Gruppengröße und Schläge je Bahn – keine Namen, keine Uhrzeit, kein Standort, keine Geräte-ID. Die Anlage sieht nur Summen ab zehn Runden. Weil nichts auf dich verweist, lässt sich eine gesendete Runde nicht mehr löschen. Mehr unter [golftrack.app/datenschutz](https://golftrack.app/datenschutz).")
                    .font(.caption)
                    .foregroundStyle(AppTheme.textSec)
                    .tint(AppTheme.gold)   // Farbe des Links
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 10)
        .background(AppTheme.card, in: RoundedRectangle(cornerRadius: 14))
    }
}

// MARK: - Minigolf: Frage vor der ersten Bahn

/// Vollbild-Frage zwischen Aufstellung und erster Bahn – wie `ConsentAsk` in
/// der Browser-Zählkarte (`web/src/components/WebScorecard.tsx`).
///
/// Gefragt wird **für jede Runde neu**, an einer Anlage aus dem Verzeichnis.
/// „Ja“ und „Nein“ gleich groß, nichts vorausgewählt: Eine Einwilligung darf
/// nicht leichter sein als die Ablehnung (§ 25 TDDDG, EuGH Planet49). Ein
/// Dankeschön der Anlage steht offen dabei, nicht im Kleingedruckten – und es
/// hängt an keiner Bedingung außer dem Teilen selbst.
struct RoundStatsConsentAsk: View {
    /// Angekündigtes Dankeschön der Anlage, sonst `nil`.
    let rewardText: String?
    /// Wie lange der Code nach der Runde gilt – steht offen dabei, damit
    /// niemand erst an der Kasse merkt, dass er abgelaufen ist.
    var rewardValidity: MinigolfGameRules.RewardValidity? = nil
    let onAnswer: (Bool) -> Void
    @Environment(\.courseTheme) private var courseTheme
    private var style: CourseThemeStyle { courseTheme.style }

    var body: some View {
        ScrollView {
            VStack(spacing: 0) {
                VStack(spacing: 14) {
                    Image(systemName: rewardText == nil ? "chart.bar.xaxis" : "gift.fill")
                        .font(.system(size: 42))
                        .foregroundStyle(style.accent)
                        .neonGlow(style.accent, radius: 10, isOn: style.isNeon)
                        .accessibilityHidden(true)
                    Text("Runde anonym an die Anlage senden?")
                        .font(.title2.bold())
                        .foregroundStyle(style.primaryText)
                        .multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true)
                    Text("Nur Schläge, Dauer und Spielerzahl. Keine Namen.")
                        .font(.subheadline)
                        .foregroundStyle(style.secondaryText)
                        .multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true)
                    if let rewardText {
                        RoundStatsRewardOffer(text: rewardText)
                            .multilineTextAlignment(.center)
                            .padding(.top, 4)
                        if let rewardValidity {
                            Self.validityText(rewardValidity)
                                .font(.footnote)
                                .foregroundStyle(style.secondaryText)
                                .multilineTextAlignment(.center)
                                .fixedSize(horizontal: false, vertical: true)
                        }
                    }
                }

                HStack(spacing: 12) {
                    answerButton(Text("Nein"), consent: false)
                    answerButton(Text("Ja"), consent: true)
                }
                .padding(.top, 30)

                Link(destination: RoundStatsService.privacyURL) {
                    Text("Datenschutz").underline()
                }
                .font(.footnote)
                .foregroundStyle(style.secondaryText)
                .padding(.top, 22)
            }
            .padding(.horizontal, 24)
            .frame(maxWidth: 460)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 40)
        }
        .defaultScrollAnchor(.center)
        .scrollBounceBehavior(.basedOnSize)
        .background(style.bg.ignoresSafeArea())
    }

    /// „Der Code gilt 30 Minuten nach der Runde.“ – wie `rewardValid` in
    /// `web/src/i18n/play.ts`.
    static func validityText(_ validity: MinigolfGameRules.RewardValidity) -> Text {
        switch validity {
        case .endOfDay:
            return Text("Der Code gilt bis zum Ende des Tages.")
        case .minutes(let minutes) where minutes < 60 || minutes % 60 != 0:
            return Text("Der Code gilt \(minutes) Minuten nach der Runde.")
        case .minutes(60):
            return Text("Der Code gilt eine Stunde nach der Runde.")
        case .minutes(let minutes):
            return Text("Der Code gilt \(minutes / 60) Stunden nach der Runde.")
        }
    }

    /// Beide Knöpfe gleich groß; nur die Farbe unterscheidet sie – wie im Browser.
    private func answerButton(_ label: Text, consent: Bool) -> some View {
        Button {
            Haptics.tap()
            onAnswer(consent)
        } label: {
            label
                .font(.headline)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 15)
                .background(consent ? style.accent : style.cardAlt,
                            in: RoundedRectangle(cornerRadius: 14))
                .foregroundStyle(consent ? style.onAccent(classic: Color.black.opacity(0.8))
                                         : Color.white)
                .neonGlow(style.accent, radius: 8, isOn: consent && style.isNeon)
        }
        .buttonStyle(.plain)
    }
}

/// „🎁 Als Dankeschön: …“ – in der Frage und neben dem Knopf im Ergebnis.
struct RoundStatsRewardOffer: View {
    let text: String
    @Environment(\.courseTheme) private var courseTheme

    var body: some View {
        let style = courseTheme.style
        Label {
            Text("Als Dankeschön: \(text)")
                .fixedSize(horizontal: false, vertical: true)
        } icon: {
            Image(systemName: "gift.fill")
        }
        .font(.subheadline.weight(.semibold))
        .foregroundStyle(style.ace)
        .neonGlow(style.ace, radius: 5, isOn: style.isNeon)
    }
}

// MARK: - Minigolf: Melden im Ergebnis

/// Teil des Ergebnisses: Stand bzw. Knopf der anonymen Meldung. Wer vor der
/// ersten Bahn „Nein“ gesagt hat, kann es hier noch tun – wie im Browser. Das
/// Dankeschön selbst (`MinigolfPrizeCard`) steht ganz oben im Ergebnis.
struct MinigolfRoundReportSection: View {
    let report: MinigolfReportState
    /// Antwort vor der ersten Bahn; `nil` bei Runden von vor der Frage.
    let consent: Bool?
    let prize: MinigolfPrize?
    /// Angekündigtes Dankeschön der Anlage, damit der Knopf es nennen kann.
    let rewardText: String?
    let onReport: () -> Void
    @Environment(\.courseTheme) private var courseTheme
    private var style: CourseThemeStyle { courseTheme.style }

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            if let rewardText, report != .done, consent != true {
                RoundStatsRewardOffer(text: rewardText)
            }
            if report == .done || (consent == true && report == .sending) {
                Label {
                    Text("An die Anlage gemeldet – danke!")
                } icon: {
                    Image(systemName: "checkmark.circle.fill")
                }
                .font(.subheadline.weight(.semibold))
                .foregroundStyle(style.ace)
            } else {
                Button {
                    Haptics.tap()
                    onReport()
                } label: {
                    Group {
                        if report == .sending {
                            ProgressView().tint(style.onAccent(classic: .black))
                        } else if report == .failed {
                            Text("Senden fehlgeschlagen – nochmal versuchen")
                        } else {
                            Text("Anonym an die Anlage melden")
                        }
                    }
                    .font(.subheadline.bold())
                    .multilineTextAlignment(.center)
                    .frame(maxWidth: .infinity)
                    .padding(.vertical, 13)
                    .background(style.accent, in: RoundedRectangle(cornerRadius: 12))
                    .foregroundStyle(style.onAccent(classic: Color.black.opacity(0.8)))
                    .neonGlow(style.accent, radius: 8, isOn: style.isNeon)
                }
                .buttonStyle(.plain)
                .disabled(report == .sending)
            }
            // Wer schon zugestimmt hat, braucht die Erklärung nicht noch einmal.
            if !(consent == true && report != .failed) {
                Text("Hilft dem Betreiber zu sehen, welche Bahnen schwer sind und wann viel los ist. Gesendet werden nur Tag, Tageszeit (grob), Dauer, Spielerzahl und Schläge je Bahn – keine Namen, kein Standort. Die Anlage sieht nur Summen ab zehn Runden.")
                    .font(.caption)
                    .foregroundStyle(style.secondaryText)
                    .fixedSize(horizontal: false, vertical: true)
            }
        }
        .padding(14)
        .frame(maxWidth: .infinity, alignment: .leading)
        .themedCard(style, cornerRadius: 14)
    }
}

/// Das Dankeschön: der Code dieser Runde groß, damit man das Handy an der
/// Kasse einfach hinhält. Mit Frist steht darunter, bis wann er gilt; danach
/// wird die Karte grau und sagt, dass er abgelaufen ist – wie `PrizeCard` in
/// der Browser-Zählkarte.
struct MinigolfPrizeCard: View {
    let prize: MinigolfPrize
    @Environment(\.courseTheme) private var courseTheme

    var body: some View {
        if let expiresAt = prize.expiresAt {
            // Minütlich prüfen, ob die Frist um ist.
            TimelineView(.periodic(from: .now, by: 30)) { context in
                card(now: context.date, expiresAt: expiresAt)
            }
        } else {
            card(now: .now, expiresAt: nil)
        }
    }

    private func card(now: Date, expiresAt: Date?) -> some View {
        let style = courseTheme.style
        let expired = prize.isExpired(at: now)
        let ink = expired ? style.textSec : style.onAccent(classic: Color.black.opacity(0.85))
        return VStack(spacing: 8) {
            Text("Dein Dankeschön")
                .font(.caption.weight(.semibold))
                .textCase(.uppercase)
                .tracking(1.6)
            Text(verbatim: prize.code)
                .font(.system(size: 52, weight: .bold, design: .monospaced))
                .tracking(10)
                .minimumScaleFactor(0.5)
                .lineLimit(1)
                .accessibilityLabel(Text(verbatim: prize.code.map(String.init).joined(separator: " ")))
            Text(verbatim: prize.text)
                .font(.subheadline.weight(.semibold))
                .multilineTextAlignment(.center)
            if expired {
                Text("Dieser Code ist abgelaufen.")
                    .font(.subheadline.weight(.semibold))
                    .foregroundStyle(style.accent)
            } else {
                Text("Zeig diesen Code an der Kasse.")
                    .font(.caption)
            }
            if let expiresAt {
                Text("Gültig bis \(Self.untilText(expiresAt, now: now))")
                    .font(.caption.weight(.semibold))
            }
        }
        .foregroundStyle(ink)
        .padding(.vertical, 20)
        .padding(.horizontal, 16)
        .frame(maxWidth: .infinity)
        .background {
            if expired {
                RoundedRectangle(cornerRadius: 18).fill(style.card)
            } else {
                RoundedRectangle(cornerRadius: 18).fill(style.accent)
            }
        }
        .neonGlow(style.accent, radius: 12, isOn: style.isNeon && !expired)
        .accessibilityElement(children: .combine)
    }

    /// Heute nur die Uhrzeit, an einem anderen Tag mit Wochentag („Di., 15:30“).
    static func untilText(_ date: Date, now: Date, calendar: Calendar = .current) -> String {
        calendar.isDate(date, inSameDayAs: now)
            ? date.formatted(date: .omitted, time: .shortened)
            : date.formatted(.dateTime.weekday(.abbreviated).hour().minute())
    }
}
