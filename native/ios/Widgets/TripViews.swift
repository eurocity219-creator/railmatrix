import SwiftUI

extension Color {
    static let eu = Color(red: 0, green: 0.2, blue: 0.6)
    static let signal = Color(red: 1, green: 0.8, blue: 0)
    static let night = Color(red: 0.04, green: 0.11, blue: 0.3)
    static let late = Color(red: 0.84, green: 0.08, blue: 0.18)
}

func clock(_ date: Date?, _ zone: String?) -> String {
    guard let date else { return "–:–" }
    var style = Date.FormatStyle(date: .omitted, time: .shortened)
    if let zone, let tz = TimeZone(identifier: zone) { style.timeZone = tz }
    return date.formatted(style)
}

/// Gleisschild, gelb wie in der Web-App, rot nach einem Wechsel
struct Sign: View {
    let card: LiveCard
    var size: CGFloat = 54
    private var track: String { (card.onBoard ? card.trackTo : card.track) ?? "?" }
    private var alarm: Bool { !card.onBoard && card.trackChanged }
    var body: some View {
        VStack(spacing: 0) {
            Text("Platform", comment: "Gleis").font(.system(size: size * 0.2, weight: .bold))
            Text(track).font(.system(size: size * 0.52, weight: .heavy)).minimumScaleFactor(0.5).lineLimit(1)
        }
        .frame(width: size, height: size)
        .foregroundStyle(alarm ? .white : Color.night)
        .background(alarm ? Color.late : Color.signal, in: .rect(cornerRadius: size * 0.12))
        .accessibilityElement(children: .combine)
    }
}

struct Time: View {
    let plan: Date?, live: Date?, zone: String?
    private var late: Bool { if let plan, let live { live.timeIntervalSince(plan) >= 60 } else { false } }
    var body: some View {
        HStack(alignment: .firstTextBaseline, spacing: 6) {
            Text(clock(live ?? plan, zone)).font(.title2.weight(.heavy)).monospacedDigit()
                .padding(.horizontal, late ? 6 : 0).background(late ? Color.late : .clear, in: .rect(cornerRadius: 5))
            if late { Text(clock(plan, zone)).font(.caption).strikethrough().opacity(0.8) }
        }
    }
}

/// Balken mit Zug, nach Kilometern
struct Track: View {
    let progress: Double
    var body: some View {
        GeometryReader { box in
            let x = max(11, min(box.size.width - 11, box.size.width * progress))
            ZStack(alignment: .leading) {
                Capsule().fill(.white.opacity(0.28)).frame(height: 5)
                Capsule().fill(Color.signal).frame(width: x, height: 5)
                Image(systemName: "tram.fill").font(.system(size: 11, weight: .bold)).foregroundStyle(Color.night)
                    .frame(width: 22, height: 22).background(Color.signal, in: .circle).offset(x: x - 11)
            }
            .frame(maxHeight: .infinity)
        }
        .frame(height: 24)
        .accessibilityLabel(Text(progress, format: .percent.precision(.fractionLength(0))))
    }
}

/// Die große Karte für den Sperrbildschirm
struct TripCard: View {
    let card: LiveCard
    var stale = false
    var body: some View {
        VStack(spacing: 8) {
            HStack {
                Text(card.train).font(.subheadline.weight(.bold)).padding(.horizontal, 7).padding(.vertical, 2).background(.white, in: .rect(cornerRadius: 4)).foregroundStyle(Color.eu)
                if let title = card.title { Text(title).font(.caption).italic().opacity(0.85) }
                Spacer()
                Status(card: card, stale: stale)
            }
            HStack(alignment: .top) {
                VStack(alignment: .leading, spacing: 0) { Text(card.from).font(.caption.weight(.semibold)).lineLimit(1); Time(plan: card.depPlan, live: card.dep, zone: card.tzFrom) }
                Spacer(minLength: 12)
                VStack(alignment: .trailing, spacing: 0) { Text(card.to).font(.caption.weight(.semibold)).lineLimit(1); Time(plan: card.arrPlan, live: card.arr, zone: card.tzTo) }
            }
            Track(progress: card.progress)
            HStack(spacing: 12) {
                Sign(card: card)
                VStack(alignment: .leading, spacing: 2) {
                    headline.font(.headline)
                    if card.onBoard {
                        Text("\(card.kmDone) of \(card.km) km").font(.caption)
                        if let next = card.next { Text("Next stop \(next), \(clock(card.nextAt, card.tzTo))").font(.caption).lineLimit(1) }
                    } else if card.trackChanged, let old = card.trackPlan { Text("Platform changed, was \(old)").font(.caption.weight(.bold)) }
                }
                Spacer(minLength: 0)
            }
        }
        .foregroundStyle(.white)
    }
    /// Die Uhr läuft von selbst weiter, dafür braucht es keine neue Nachricht vom Server.
    @ViewBuilder private var headline: some View {
        switch card.phase {
        case .cancelled: Text("Your train is cancelled")
        case .done: Text("You have arrived")
        case .ride, .halt: if let end = card.arrival, end > .now { Text("\(Text(timerInterval: .now...end, countsDown: true)) to go") } else { Text("Arriving") }
        default: if let start = card.departure, start > .now { Text("Leaves in \(Text(timerInterval: .now...start, countsDown: true))") } else { Text("Leaving now") }
        }
    }
}

struct Status: View {
    let card: LiveCard
    var stale = false
    var body: some View {
        let late = card.late ?? 0
        Group {
            if stale { Text("No new data") } else if card.phase == .cancelled { Text("Cancelled") } else if late >= 1 { Text("\(late) min late") } else if card.live { Text("On time") } else { Text("Timetable only") }
        }
        .font(.caption.weight(.bold)).padding(.horizontal, 8).padding(.vertical, 3)
        .background(stale ? .gray : card.phase == .cancelled || late >= 1 ? Color.late : card.live ? Color(red: 0.07, green: 0.44, blue: 0.29) : .white.opacity(0.18), in: .capsule)
    }
}
