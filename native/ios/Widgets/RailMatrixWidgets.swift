import ActivityKit
import SwiftUI
import WidgetKit

@main
struct RailMatrixWidgets: WidgetBundle {
    var body: some Widget {
        TripLiveActivity()
        NextTripWidget()
    }
}

struct TripLiveActivity: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: TripActivity.self) { context in
            TripCard(card: context.state.card, stale: context.isStale)
                .padding(16)
                .activityBackgroundTint(Color.eu)
                .activitySystemActionForegroundColor(.white)
                .widgetURL(URL(string: "railmatrix://live"))
        } dynamicIsland: { context in
            let card = context.state.card
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { VStack(alignment: .leading) { Text(card.from).font(.caption).lineLimit(1); Time(plan: card.depPlan, live: card.dep, zone: card.tzFrom) } }
                DynamicIslandExpandedRegion(.trailing) { VStack(alignment: .trailing) { Text(card.to).font(.caption).lineLimit(1); Time(plan: card.arrPlan, live: card.arr, zone: card.tzTo) } }
                DynamicIslandExpandedRegion(.bottom) { VStack(spacing: 6) { Track(progress: card.progress); HStack { Text(card.train).bold(); Spacer(); Status(card: card, stale: context.isStale) }.font(.caption) } }
            } compactLeading: {
                Text((card.onBoard ? card.trackTo : card.track) ?? "?").font(.caption.weight(.heavy)).foregroundStyle(Color.night).padding(.horizontal, 6).background(Color.signal, in: .rect(cornerRadius: 4))
            } compactTrailing: {
                if let end = card.onBoard ? card.arrival : card.departure, end > .now { Text(timerInterval: .now...end, countsDown: true).monospacedDigit().frame(maxWidth: 48).foregroundStyle((card.late ?? 0) >= 1 ? Color.late : .white) } else { Image(systemName: "tram.fill") }
            } minimal: {
                Image(systemName: "tram.fill").foregroundStyle(Color.signal)
            }
            .widgetURL(URL(string: "railmatrix://live"))
        }
    }
}

/// Widget für Home-Bildschirm und Sperrbildschirm: die nächste gemerkte Fahrt
struct TripEntry: TimelineEntry { let date: Date; let card: LiveCard? }
struct TripProvider: TimelineProvider {
    func placeholder(in context: Context) -> TripEntry { .init(date: .now, card: nil) }
    func getSnapshot(in context: Context, completion: @escaping (TripEntry) -> Void) { Task { completion(.init(date: .now, card: await load())) } }
    func getTimeline(in context: Context, completion: @escaping (Timeline<TripEntry>) -> Void) {
        Task {
            let card = await load()
            // iOS erlaubt Widgets nur alle paar Minuten neue Daten. Für die Minute genau gibt es die Live Activity.
            let near = card.flatMap { $0.departure }.map { abs($0.timeIntervalSinceNow) < 3600 } ?? false
            completion(Timeline(entries: [.init(date: .now, card: card)], policy: .after(.now + (near || card?.onBoard == true ? 5 : 30) * 60)))
        }
    }
    private func load() async -> LiveCard? { guard let trip = Store.trip else { return nil }; return try? await API.live(trip) }
}
struct NextTripWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "next", provider: TripProvider()) { entry in
            NextTripView(card: entry.card).containerBackground(Color.eu, for: .widget).widgetURL(URL(string: "railmatrix://live"))
        }
        .configurationDisplayName("Next trip")
        .description("Time, platform and progress of the train you follow.")
        .supportedFamilies([.systemSmall, .systemMedium, .accessoryRectangular, .accessoryInline])
    }
}
struct NextTripView: View {
    @Environment(\.widgetFamily) private var family
    let card: LiveCard?
    var body: some View {
        if let card {
            switch family {
            case .accessoryInline: Text("\(card.train) \(clock(card.departure, card.tzFrom)), platform \(card.track ?? "?")")
            case .accessoryRectangular:
                VStack(alignment: .leading, spacing: 2) {
                    Text("\(card.train) \(card.to)").font(.headline).lineLimit(1)
                    Text(card.onBoard ? "Arrives \(clock(card.arrival, card.tzTo))" : "\(clock(card.departure, card.tzFrom)), platform \(card.track ?? "?")")
                    ProgressView(value: card.progress)
                }
            case .systemMedium: TripCard(card: card)
            default:
                VStack(alignment: .leading, spacing: 6) {
                    HStack { Text(card.train).font(.caption.weight(.bold)); Spacer(); if let late = card.late, late >= 1 { Text("+\(late)").font(.caption.weight(.heavy)).foregroundStyle(Color.signal) } }
                    HStack(alignment: .center) { Time(plan: card.depPlan, live: card.dep, zone: card.tzFrom); Spacer(); Sign(card: card, size: 42) }
                    Text(card.to).font(.caption).lineLimit(1)
                    Track(progress: card.progress)
                }.foregroundStyle(.white)
            }
        } else {
            VStack(spacing: 6) { Image(systemName: "tram.fill").font(.title2); Text("Follow a train in RailMatrix").font(.caption).multilineTextAlignment(.center) }.foregroundStyle(.white)
        }
    }
}
