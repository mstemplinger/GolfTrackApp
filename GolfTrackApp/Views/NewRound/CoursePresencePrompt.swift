import SwiftUI

/// „Auf dem Platz“ in der Scorekarte (`CoursePresenceService`): die einmalige
/// Frage je Platz, Nachrichten des Clubs und ein Lebenszeichen, solange die
/// Karte offen ist.
///
/// Die Frage hat bewusst zwei gleichwertige Knöpfe ohne Rolle – keiner ist
/// hervorgehoben oder vorausgewählt (aktive Einwilligung, DSGVO).
struct CoursePresencePrompt: ViewModifier {
    let round: Round
    let hole: Int

    @ObservedObject private var presence = CoursePresenceService.shared
    @AppStorage("playerName") private var playerName = "Golfer"
    @State private var name = ""
    @State private var shownMessage: PresenceMessage?

    /// Lebenszeichen und Nachrichten holen, solange die Scorekarte offen ist –
    /// für alle, die Mitteilungen nicht erlaubt haben.
    private static let heartbeatInterval: Duration = .seconds(5 * 60)
    private static let defaultPlayerName = "Golfer"

    func body(content: Content) -> some View {
        content
            .alert(Text("Für den Golfclub sichtbar sein?"),
                   isPresented: consentBinding,
                   presenting: presence.consentRequest) { request in
                TextField("Dein Name", text: $name)
                    .textContentType(.name)
                    .textInputAutocapitalization(.words)
                    .autocorrectionDisabled()
                Button("Nicht teilen") {
                    Haptics.tap()
                    presence.answerConsent(request, allow: false, name: "")
                }
                Button("Sichtbar sein") {
                    Haptics.tap()
                    answerVisible(request)
                }
                .disabled(PresenceRegisterBody.cleanName(name) == nil)
            } message: { request in
                Text("\(request.courseName) möchte sehen, wer gerade auf dem Platz ist. Der Club sieht deinen Namen und dein aktuelles Loch, solange die Runde läuft, und kann dir Nachrichten zum Spielbetrieb schicken (z. B. Gewitterwarnung, Platzsperrung). Mitspieler erscheinen nur als Anzahl. Ändern kannst du das jederzeit in den Einstellungen.")
            }
            .alert(Text("Nachricht von \(shownMessage?.courseName ?? "")"),
                   isPresented: messageBinding,
                   presenting: shownMessage) { message in
                Button("OK") {
                    Haptics.tap()
                    presence.acknowledgeMessage(message.id)
                }
            } message: { message in
                Text(verbatim: messageBody(message))
            }
            .onChange(of: presence.consentRequest) { _, request in
                if request != nil { prefillName() }
            }
            .onChange(of: presence.inbox) { _, _ in
                showNextMessage()
            }
            .task {
                prefillName()
                await presence.scorecardOpened(round: round, hole: hole)
                showNextMessage()
                while !Task.isCancelled {
                    try? await Task.sleep(for: Self.heartbeatInterval)
                    guard !Task.isCancelled else { break }
                    await presence.heartbeat()
                }
            }
            .onDisappear {
                presence.scorecardClosed(round: round)
            }
    }

    // MARK: Frage

    private var consentBinding: Binding<Bool> {
        Binding(get: { presence.consentRequest != nil },
                set: { if !$0 { presence.dismissConsentRequest() } })
    }

    /// Vorbelegt mit dem Spielernamen – außer dem Platzhalter „Golfer“, den
    /// soll niemand versehentlich an den Club schicken.
    private func prefillName() {
        let stored = playerName.trimmingCharacters(in: .whitespacesAndNewlines)
        name = stored == Self.defaultPlayerName ? "" : stored
    }

    private func answerVisible(_ request: CoursePresenceService.ConsentRequest) {
        guard let clean = PresenceRegisterBody.cleanName(name) else { return }
        let stored = playerName.trimmingCharacters(in: .whitespacesAndNewlines)
        if stored.isEmpty || stored == Self.defaultPlayerName {
            playerName = clean
        }
        presence.answerConsent(request, allow: true, name: clean)
    }

    // MARK: Nachrichten

    private var messageBinding: Binding<Bool> {
        Binding(get: { shownMessage != nil },
                set: { isShown in
                    guard !isShown else { return }
                    shownMessage = nil
                    // Die nächste erst, wenn dieser Alert ganz weg ist.
                    Task {
                        try? await Task.sleep(for: .milliseconds(450))
                        showNextMessage()
                    }
                })
    }

    private func showNextMessage() {
        guard shownMessage == nil, presence.consentRequest == nil,
              let next = presence.inbox.first else { return }
        shownMessage = next
    }

    /// Text des Clubs unverändert, darunter die Uhrzeit – eine Gewitterwarnung
    /// von vor einer Stunde liest sich anders als eine von eben.
    private func messageBody(_ message: PresenceMessage) -> String {
        guard let date = message.sentDate else { return message.text }
        let time = date.formatted(date: Calendar.current.isDateInToday(date) ? .omitted : .abbreviated,
                                  time: .shortened)
        return message.text + "\n\n" + String(localized: "Gesendet um \(time)")
    }
}

extension View {
    /// „Auf dem Platz“ für eine Golfrunde der vollen App.
    func coursePresence(round: Round, hole: Int) -> some View {
        modifier(CoursePresencePrompt(round: round, hole: hole))
    }
}
