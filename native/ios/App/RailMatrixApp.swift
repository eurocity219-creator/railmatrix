import SwiftUI
import WebKit

/// Hülle um die Web-App. Alles, was der Browser nicht kann, kommt hier dazu: Live Activity, Widgets, Aufruf über Links.
@main
struct RailMatrixApp: App {
    @State private var target = API.base

    var body: some Scene {
        WindowGroup {
            WebView(url: target)
                .ignoresSafeArea()
                .onOpenURL { url in
                    // railmatrix://live öffnet die laufende Fahrt
                    if url.host() == "live" { target = URL(string: "/#/live", relativeTo: API.base)!.absoluteURL }
                }
                .task { await LiveTrips.shared.resume() }
        }
    }
}

struct WebView: UIViewRepresentable {
    let url: URL

    func makeCoordinator() -> Bridge { Bridge() }
    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()
        // Die Web-App ruft window.webkit.messageHandlers.railmatrix.postMessage({ op, id, ab, an }) auf
        config.userContentController.add(context.coordinator, name: "railmatrix")
        let view = WKWebView(frame: .zero, configuration: config)
        view.navigationDelegate = context.coordinator
        view.allowsBackForwardNavigationGestures = true
        view.load(URLRequest(url: url))
        return view
    }
    func updateUIView(_ view: WKWebView, context: Context) {
        if view.url?.absoluteString != url.absoluteString, context.coordinator.last != url {
            context.coordinator.last = url
            view.load(URLRequest(url: url))
        }
    }
}

final class Bridge: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
    var last: URL?

    func userContentController(_ c: WKUserContentController, didReceive message: WKScriptMessage) {
        // Nur die eigene Seite darf die Anzeige steuern
        guard message.frameInfo.isMainFrame, message.frameInfo.securityOrigin.host == API.base.host(),
              let body = message.body as? [String: String], let op = body["op"] else { return }
        Task { @MainActor in
            switch op {
            case "start":
                guard let id = body["id"], let ab = body["ab"], let an = body["an"] else { return }
                await LiveTrips.shared.start(Trip(id: id, ab: ab, an: an))
            case "stop": await LiveTrips.shared.stop()
            default: break
            }
        }
    }

    /// Fremde Seiten öffnen sich im Browser, nicht in der App
    func webView(_ webView: WKWebView, decidePolicyFor action: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let url = action.request.url, action.targetFrame?.isMainFrame ?? true else { return .allow }
        if url.host() == API.base.host() || url.scheme == "about" { return .allow }
        await UIApplication.shared.open(url)
        return .cancel
    }
}
