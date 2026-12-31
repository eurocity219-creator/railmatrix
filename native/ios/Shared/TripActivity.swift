import ActivityKit
import Foundation

/// Die laufende Anzeige am Sperrbildschirm und in der Dynamic Island
struct TripActivity: ActivityAttributes {
    /// Ändert sich unterwegs. Muss klein bleiben, Apple erlaubt höchstens 4 KB je Aktualisierung.
    struct ContentState: Codable, Hashable {
        var card: LiveCard
    }
    let trip: Trip
}
