import SwiftUI

// MARK: - Frage „Für die Anlage sichtbar sein?“

/// Zweite Frage vor der ersten Bahn – nur an einer Anlage, die „Auf dem Platz“
/// eingeschaltet hat. Wie `PresenceAsk` in der Browser-Zählkarte: Name
/// vorbelegt mit Spieler 1, „Nicht teilen“ und „Sichtbar sein“ gleich groß,
/// nichts vorausgewählt. Ohne Namen keine Anmeldung.
struct MinigolfPresenceAsk: View {
    let courseName: String
    @Binding var name: String
    let onAnswer: (Bool) -> Void
    @Environment(\.courseTheme) private var courseTheme
    private var style: CourseThemeStyle { courseTheme.style }
    private var nameIsValid: Bool { PresenceRegisterBody.cleanName(name) != nil }

    var body: some View {
        ScrollView {
            VStack(spacing: 0) {
                VStack(spacing: 14) {
                    PresencePinIcon()
                        .stroke(style.accent, style: StrokeStyle(lineWidth: 2.6, lineCap: .round, lineJoin: .round))
                        .frame(width: 46, height: 46)
                        .neonGlow(style.accent, radius: 10, isOn: style.isNeon)
                        .accessibilityHidden(true)
                    Text("Für \(courseName) sichtbar sein?")
                        .font(.title2.bold())
                        .foregroundStyle(style.primaryText)
                        .multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true)
                    Text("\(courseName) möchte sehen, wer gerade auf der Anlage ist. Der Betreiber sieht deinen Namen und deine aktuelle Bahn, solange die Runde läuft, und kann dir Nachrichten zum Spielbetrieb schicken (z. B. Gewitterwarnung, Sperrung). Mitspieler erscheinen nur als Anzahl.")
                        .font(.subheadline)
                        .foregroundStyle(style.secondaryText)
                        .multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true)
                    PresenceNameField(name: $name)
                        .padding(.top, 4)
                }

                HStack(spacing: 12) {
                    answerButton(Text("Nicht teilen"), allow: false)
                    answerButton(Text("Sichtbar sein"), allow: true)
                        .disabled(!nameIsValid)
                        .opacity(nameIsValid ? 1 : 0.45)
                }
                .padding(.top, 26)

                Text("Nachrichten erscheinen hier, solange die Zählkarte offen ist. Ändern kannst du das jederzeit über das Zahnrad oben rechts.")
                    .font(.footnote)
                    .foregroundStyle(style.secondaryText)
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)
                    .padding(.top, 18)
            }
            .padding(.horizontal, 24)
            .frame(maxWidth: 460)
            .frame(maxWidth: .infinity)
            .padding(.vertical, 40)
        }
        .defaultScrollAnchor(.center)
        .scrollBounceBehavior(.basedOnSize)
        .scrollDismissesKeyboard(.interactively)
        .background(style.bg.ignoresSafeArea())
    }

    private func answerButton(_ label: Text, allow: Bool) -> some View {
        Button {
            Haptics.tap()
            onAnswer(allow)
        } label: {
            label
                .font(.headline)
                .lineLimit(1)
                .minimumScaleFactor(0.8)
                .frame(maxWidth: .infinity)
                .padding(.vertical, 15)
                .background(allow ? style.accent : style.cardAlt, in: RoundedRectangle(cornerRadius: 14))
                // Auf hellem Grund (Abenteuer) wäre Weiß unlesbar.
                .foregroundStyle(allow ? AnyShapeStyle(style.onAccent(classic: Color.black.opacity(0.8)))
                                 : style.primaryText)
                .neonGlow(style.accent, radius: 8, isOn: allow && style.isNeon)
        }
        .buttonStyle(.plain)
    }
}

/// Eingabefeld für den Namen, den die Anlage sieht.
private struct PresenceNameField: View {
    @Binding var name: String
    @Environment(\.courseTheme) private var courseTheme

    var body: some View {
        let style = courseTheme.style
        VStack(alignment: .leading, spacing: 6) {
            Text("Dein Name")
                .font(.caption.weight(.semibold))
                .foregroundStyle(style.secondaryText)
            TextField("Dein Name", text: $name)
                .textContentType(.givenName)
                .textInputAutocapitalization(.words)
                .autocorrectionDisabled()
                .submitLabel(.done)
                .font(.body)
                .foregroundStyle(style.primaryText)
                .padding(.horizontal, 14)
                .padding(.vertical, 12)
                .background(style.cardAlt, in: RoundedRectangle(cornerRadius: 12))
                .onChange(of: name) { _, value in
                    // Der Server nimmt höchstens 40 Zeichen – gar nicht erst mehr zulassen.
                    if value.utf16.count > PresenceRegisterBody.maxNameLength + 10 {
                        name = String(value.prefix(PresenceRegisterBody.maxNameLength))
                    }
                }
        }
    }
}

// MARK: - Einstellungen der Runde (Zahnrad)

/// Hinter dem Zahnrad oben rechts: was mit der Anlage geteilt wird, unter
/// welchem Namen, und die Wettkämpfe. Die Antworten vor der ersten Bahn lassen
/// sich hier jederzeit ändern.
struct MinigolfRoundSettingsSheet: View {
    /// Anlage aus dem Verzeichnis – nur dann gibt es etwas zu teilen.
    let courseName: String?
    @Binding var sharesAnonymously: Bool
    /// Schon gesendet – lässt sich nicht zurücknehmen.
    let alreadyReported: Bool
    let rewardText: String?
    /// Die Anlage hat „Auf dem Platz“ eingeschaltet.
    let presenceOffered: Bool
    @Binding var isVisible: Bool
    @Binding var name: String
    /// Name übernehmen (beim Bestätigen und beim Schließen).
    let onNameCommit: () -> Void
    @Binding var challenges: [MinigolfChallenge]
    @Environment(\.dismiss) private var dismiss
    @Environment(\.courseTheme) private var courseTheme
    private var style: CourseThemeStyle { courseTheme.style }

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(spacing: 16) {
                    if let courseName {
                        sharingCard(courseName: courseName)
                    }
                    MinigolfChallengeSetupCard(selection: $challenges, initiallyExpanded: false)
                }
                .padding()
            }
            .scrollDismissesKeyboard(.interactively)
            .background(style.bg.ignoresSafeArea())
            .navigationTitle("Einstellungen")
            .navigationBarTitleDisplayMode(.inline)
            .themedNavigationBar(style)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Fertig") {
                        Haptics.tap()
                        onNameCommit()
                        dismiss()
                    }
                    .foregroundStyle(style.tint)
                }
            }
        }
        .onDisappear(perform: onNameCommit)
    }

    private func sharingCard(courseName: String) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            Text(verbatim: courseName)
                .font(.headline)
                .foregroundStyle(style.primaryText)

            VStack(alignment: .leading, spacing: 6) {
                Toggle(isOn: $sharesAnonymously) {
                    Text("Runde anonym an die Anlage senden")
                        .font(.subheadline.weight(.semibold))
                        .foregroundStyle(style.primaryText)
                }
                .tint(style.accent)
                .disabled(alreadyReported)
                Group {
                    if alreadyReported {
                        Text("Schon gesendet – das lässt sich nicht zurücknehmen, weil nichts auf dich verweist.")
                    } else {
                        Text("Nur Schläge, Dauer und Spielerzahl. Keine Namen.")
                    }
                }
                .font(.caption)
                .foregroundStyle(style.secondaryText)
                .fixedSize(horizontal: false, vertical: true)
                if let rewardText, !alreadyReported {
                    RoundStatsRewardOffer(text: rewardText)
                        .font(.caption)
                }
            }

            if presenceOffered {
                Divider().overlay(style.isThemed ? style.cardBorder : nil)
                VStack(alignment: .leading, spacing: 10) {
                    Toggle(isOn: $isVisible) {
                        Text("Sichtbar für \(courseName)")
                            .font(.subheadline.weight(.semibold))
                            .foregroundStyle(style.primaryText)
                    }
                    .tint(style.accent)
                    PresenceNameField(name: $name)
                        .onSubmit(onNameCommit)
                    Text("Die Anlage sieht diesen Namen und deine aktuelle Bahn, solange die Runde läuft. Mitspieler erscheinen nur als Anzahl.")
                        .font(.caption)
                        .foregroundStyle(style.secondaryText)
                        .fixedSize(horizontal: false, vertical: true)
                }
            }

            Link(destination: RoundStatsService.privacyURL) {
                Text("Datenschutz").underline()
            }
            .font(.caption)
            .foregroundStyle(style.secondaryText)
        }
        .padding(16)
        .frame(maxWidth: .infinity, alignment: .leading)
        .themedCard(style, cornerRadius: 16)
    }
}

// MARK: - Nachricht der Anlage

/// Was als Alert angezeigt wird: Text und Uhrzeit einer Nachricht der Anlage.
extension PresenceMessage {
    var sentTimeText: String? {
        sentDate?.formatted(date: .omitted, time: .shortened)
    }
}

// MARK: - Eigene Icons

/// Zahnrad (24er-Raster, acht Zähne, Loch in der Mitte) – selbst gezeichnet
/// statt Systemsymbol, wie die Hinweis-Icons. Als Kontur zeichnen.
struct GearIcon: Shape {
    func path(in rect: CGRect) -> Path {
        let scale = min(rect.width, rect.height) / 24
        let center = CGPoint(x: rect.midX, y: rect.midY)
        func point(_ radius: CGFloat, _ degrees: Double) -> CGPoint {
            let angle = (degrees - 90) * .pi / 180
            return CGPoint(x: center.x + radius * scale * CGFloat(cos(angle)),
                           y: center.y + radius * scale * CGFloat(sin(angle)))
        }
        var path = Path()
        let teeth = 8
        for i in 0..<teeth {
            let mid = Double(i) * 360 / Double(teeth)
            let outline = [point(7.6, mid - 15), point(9.9, mid - 9), point(9.9, mid + 9), point(7.6, mid + 15)]
            if i == 0 { path.move(to: outline[0]) } else { path.addLine(to: outline[0]) }
            outline.dropFirst().forEach { path.addLine(to: $0) }
        }
        path.closeSubpath()
        path.addEllipse(in: CGRect(x: center.x - 3.1 * scale, y: center.y - 3.1 * scale,
                                   width: 6.2 * scale, height: 6.2 * scale))
        return path
    }
}

/// Standort-Nadel mit Punkt – für „Für die Anlage sichtbar sein?“.
struct PresencePinIcon: Shape {
    func path(in rect: CGRect) -> Path {
        let s = min(rect.width, rect.height) / 24
        let o = CGPoint(x: rect.midX - 12 * s, y: rect.midY - 12 * s)
        func p(_ x: CGFloat, _ y: CGFloat) -> CGPoint { CGPoint(x: o.x + x * s, y: o.y + y * s) }
        var path = Path()
        path.move(to: p(12, 21.5))
        path.addCurve(to: p(4.5, 9.5), control1: p(9, 18.5), control2: p(4.5, 14))
        // Oberer Halbkreis (Radius 7,5) als zwei Bézierkurven.
        path.addCurve(to: p(12, 2), control1: p(4.5, 5.36), control2: p(7.86, 2))
        path.addCurve(to: p(19.5, 9.5), control1: p(16.14, 2), control2: p(19.5, 5.36))
        path.addCurve(to: p(12, 21.5), control1: p(19.5, 14), control2: p(15, 18.5))
        path.closeSubpath()
        path.addEllipse(in: CGRect(origin: p(9.3, 6.8), size: CGSize(width: 5.4 * s, height: 5.4 * s)))
        return path
    }
}
