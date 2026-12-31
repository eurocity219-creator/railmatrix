import ActivityKit
import Foundation
import WidgetKit

/// Startet, aktualisiert und beendet die Anzeige am Sperrbildschirm.
/// Solange die App offen ist, holt sie selbst neue Daten. Danach schickt der Server Aktualisierungen an das Token (server/apns.ts).
@MainActor
final class LiveTrips {
    static let shared = LiveTrips()
    private var polling: Task<Void, Never>?

    func start(_ trip: Trip) async {
        Store.trip = trip
        WidgetCenter.shared.reloadAllTimelines()
        guard ActivityAuthorizationInfo().areActivitiesEnabled, let card = try? await API.live(trip), card.phase != .done else { return }
        for old in Activity<TripActivity>.activities { await old.end(nil, dismissalPolicy: .immediate) }
        guard let activity = try? Activity.request(attributes: TripActivity(trip: trip), content: content(card), pushType: .token) else { return }
        follow(activity)
    }

    func stop() async {
        polling?.cancel()
        Store.trip = nil
        WidgetCenter.shared.reloadAllTimelines()
        for activity in Activity<TripActivity>.activities { await activity.end(nil, dismissalPolicy: .immediate) }
    }

    /// Nach einem Neustart der App weitermachen
    func resume() async {
        if let activity = Activity<TripActivity>.activities.first { follow(activity) }
    }

    private func follow(_ activity: Activity<TripActivity>) {
        polling?.cancel()
        Task { for await token in activity.pushTokenUpdates { await register(token, for: activity.attributes.trip) } }
        polling = Task {
            while !Task.isCancelled {
                if let card = try? await API.live(activity.attributes.trip) {
                    await activity.update(content(card))
                    if card.phase == .done {
                        await activity.end(content(card), dismissalPolicy: .after(.now + 15 * 60))
                        Store.trip = nil
                        return
                    }
                }
                try? await Task.sleep(for: .seconds(30))
            }
        }
    }

    private func content(_ card: LiveCard) -> ActivityContent<TripActivity.ContentState> {
        // Kommt 10 Minuten nichts Neues, zeigt iOS die Karte als veraltet
        ActivityContent(state: .init(card: card), staleDate: .now + 10 * 60)
    }

    private func register(_ token: Data, for trip: Trip) async {
        var r = URLRequest(url: API.base.appending(path: "api/push"))
        r.httpMethod = "POST"
        r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        let hex = token.map { String(format: "%02x", $0) }.joined()
        r.httpBody = try? JSONSerialization.data(withJSONObject: [
            "op": "watch", "sub": ["activity": hex], "tripId": trip.id, "ab": trip.ab, "an": trip.an, "name": "RailMatrix", "url": "/#/live", "steady": true,
            "lang": Locale.current.language.languageCode?.identifier ?? "en",
        ] as [String: Any])
        _ = try? await URLSession.shared.data(for: r)
    }
}
