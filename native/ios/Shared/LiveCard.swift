import Foundation

/// Dieselbe Karte, die `/api/live` liefert und die auch Web und Android zeigen (shared/live.ts).
struct LiveCard: Codable, Hashable {
    let id: String
    let train: String
    let title: String?
    let phase: Phase
    let from: String
    let to: String
    let tzFrom: String?
    let tzTo: String?
    let depPlan: Date?
    let dep: Date?
    let arrPlan: Date?
    let arr: Date?
    let track: String?
    let trackPlan: String?
    let trackTo: String?
    let progress: Double
    let km: Int
    let kmDone: Int
    let next: String?
    let nextAt: Date?
    let live: Bool
    let updatedAt: Date

    enum Phase: String, Codable { case cancelled, later, soon, board, ride, halt, done }

    var departure: Date? { dep ?? depPlan }
    var arrival: Date? { arr ?? arrPlan }
    var onBoard: Bool { phase == .ride || phase == .halt }
    /// Minuten Verspätung, die gerade zählt: vor der Abfahrt die Abfahrt, danach die Ankunft
    var late: Int? {
        let (live, plan) = onBoard ? (arr, arrPlan) : (dep, depPlan)
        guard let live, let plan else { return nil }
        return Int((live.timeIntervalSince(plan) / 60).rounded())
    }
    var trackChanged: Bool { track != nil && trackPlan != nil && track != trackPlan }
}

struct Trip: Codable, Hashable, Identifiable {
    /// Kennung der Fahrt, Einstieg und Ausstieg
    let id: String
    let ab: String
    let an: String
}

enum API {
    static let base = URL(string: "https://railmatrix.vercel.app")!
    static let decoder: JSONDecoder = {
        let d = JSONDecoder()
        let precise = ISO8601DateFormatter()
        precise.formatOptions = [.withInternetDateTime, .withFractionalSeconds]
        let plain = ISO8601DateFormatter()
        d.dateDecodingStrategy = .custom { decoder in
            let text = try decoder.singleValueContainer().decode(String.self)
            if let date = precise.date(from: text) ?? plain.date(from: text) { return date }
            throw DecodingError.dataCorrupted(.init(codingPath: decoder.codingPath, debugDescription: text))
        }
        return d
    }()

    static func live(_ trip: Trip) async throws -> LiveCard {
        var c = URLComponents(url: base.appending(path: "api/live"), resolvingAgainstBaseURL: false)!
        c.queryItems = [.init(name: "id", value: trip.id), .init(name: "ab", value: trip.ab), .init(name: "an", value: trip.an), .init(name: "lang", value: Locale.current.language.languageCode?.identifier ?? "en")]
        let (data, response) = try await URLSession.shared.data(from: c.url!)
        guard (response as? HTTPURLResponse)?.statusCode == 200 else { throw URLError(.badServerResponse) }
        return try decoder.decode(LiveCard.self, from: data)
    }
}

/// Die verfolgte Fahrt liegt in der gemeinsamen Ablage von App und Widget.
enum Store {
    static let group = "group.app.railmatrix"
    private static var box: UserDefaults? { UserDefaults(suiteName: group) }
    static var trip: Trip? {
        get { box?.data(forKey: "trip").flatMap { try? JSONDecoder().decode(Trip.self, from: $0) } }
        set { box?.set(newValue.flatMap { try? JSONEncoder().encode($0) }, forKey: "trip") }
    }
}
