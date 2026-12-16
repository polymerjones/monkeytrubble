import SwiftUI
import UIKit
import WebKit
import CoreMotion
import AVFoundation
import Photos
import StoreKit

/// Same near-black green as the launch screen and the page's loading screen, so launch → web view → loader shows no black flash.
let launchBackground = UIColor(named: "LaunchBackground") ?? .black

struct GameWebView: UIViewRepresentable {
    func makeCoordinator() -> Coordinator {
        Coordinator()
    }

    func makeUIView(context: Context) -> WKWebView {
        let controller = WKUserContentController()
        controller.add(context.coordinator, name: "haptics")
        controller.add(context.coordinator, name: "storage")
        controller.add(context.coordinator, name: "gameCenter")
        controller.add(context.coordinator, name: "motion")
        controller.add(context.coordinator, name: "ads")
        controller.add(context.coordinator, name: "share")
        controller.add(context.coordinator, name: "screen")
        controller.add(context.coordinator, name: "perf")
        controller.add(context.coordinator, name: "reminders")
        controller.add(context.coordinator, name: "review")
        // Debug builds (Xcode / ship) keep the page's dev mode on; Release builds (TestFlight, App Store) turn it off.
        #if DEBUG
        let debugBuild = true
        #else
        let debugBuild = false
        #endif
        let appVersion = (Bundle.main.infoDictionary?["CFBundleShortVersionString"] as? String ?? "").filter { $0.isNumber || $0 == "." }
        // __monkeyAds turns on the page's real rewarded ads (Ads.swift).
        // The hidden dev mode (three taps on the home logo) works in Debug builds only. Not in TestFlight either: App Review installs
        // builds the same way TestFlight does, and guideline 2.3.1 forbids hidden features.
        controller.addUserScript(WKUserScript(
            // __monkeyAppVersion (1.1.3): the installed version, so What's New always names the version you actually have.
            source: "window.__monkeyDebugBuild = \(debugBuild); window.__monkeyDevTaps = \(debugBuild); window.__monkeyAds = true; window.__monkeyAppVersion = '\(appVersion)';" + Reminders.startScript,
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        ))
        #if DEBUG
        // On-device benchmark (Paul 2026-12-15): launched with MT_BENCH='{"name":"base",...}' (devicectl --environment-variables), the
        // page runs runBench() and never saves or calls the server (BENCH in index.html). Results land in Documents/bench/<name>.json.
        if let bench = ProcessInfo.processInfo.environment["MT_BENCH"], !bench.isEmpty {
            controller.addUserScript(WKUserScript(source: "window.__mtBench = \(bench);", injectionTime: .atDocumentStart, forMainFrameOnly: true))
        }
        #endif
        // Level progress lives in UserDefaults and iCloud (the web view's own storage is non-persistent); both copies are handed to
        // the page before it runs, and the page merges them.
        let services = context.coordinator.services
        for (name, save) in [("__monkeySave", services.localSave), ("__monkeyCloudSave", services.cloudSave)] {
            guard let save else { continue }
            controller.addUserScript(WKUserScript(
                source: "window.\(name) = \(save);",
                injectionTime: .atDocumentStart,
                forMainFrameOnly: true
            ))
        }

        let configuration = WKWebViewConfiguration()
        configuration.userContentController = controller
        configuration.websiteDataStore = .nonPersistent()
        configuration.allowsInlineMediaPlayback = true
        configuration.mediaTypesRequiringUserActionForPlayback = []
        // Lets the page XHR its bundled sound files so they can be decoded into Web Audio buffers.
        configuration.preferences.setValue(true, forKey: "allowFileAccessFromFileURLs")
        // No text selection anywhere in the game: this is what stops the long-press magnifier (the CSS user-select alone doesn't).
        configuration.preferences.isTextInteractionEnabled = false

        URLCache.shared.removeAllCachedResponses()

        let webView = WKWebView(frame: .zero, configuration: configuration)
        webView.navigationDelegate = context.coordinator
        webView.isOpaque = false
        webView.backgroundColor = launchBackground
        webView.scrollView.backgroundColor = launchBackground
        webView.scrollView.bounces = false
        webView.scrollView.alwaysBounceVertical = false
        webView.scrollView.alwaysBounceHorizontal = false
        webView.scrollView.contentInsetAdjustmentBehavior = .never
        webView.allowsBackForwardNavigationGestures = false
        webView.allowsLinkPreview = false
        #if DEBUG
        // Debug only, so the iOS 16.0 minimum (1.0.4) didn't catch it in the Release archive.
        if #available(iOS 16.4, *) { webView.isInspectable = true }
        #endif
        context.coordinator.attach(webView)

        guard let indexURL = bundledIndexURL() else {
            webView.loadHTMLString(Self.missingGameHTML, baseURL: nil)
            return webView
        }

        webView.loadFileURL(indexURL, allowingReadAccessTo: indexURL.deletingLastPathComponent())
        return webView
    }

    func updateUIView(_ webView: WKWebView, context: Context) {}

    static func dismantleUIView(_ webView: WKWebView, coordinator: Coordinator) {
        webView.configuration.userContentController.removeScriptMessageHandler(forName: "haptics")
        webView.configuration.userContentController.removeScriptMessageHandler(forName: "storage")
        webView.configuration.userContentController.removeScriptMessageHandler(forName: "gameCenter")
        webView.configuration.userContentController.removeScriptMessageHandler(forName: "motion")
        webView.configuration.userContentController.removeScriptMessageHandler(forName: "ads")
        webView.configuration.userContentController.removeScriptMessageHandler(forName: "share")
        webView.configuration.userContentController.removeScriptMessageHandler(forName: "screen")
        webView.configuration.userContentController.removeScriptMessageHandler(forName: "perf")
        webView.configuration.userContentController.removeScriptMessageHandler(forName: "review")
        coordinator.detach()
    }

    private func bundledIndexURL() -> URL? {
        if let direct = Bundle.main.url(
            forResource: "index",
            withExtension: "html",
            subdirectory: "web"
        ) {
            return direct
        }

        guard let resources = Bundle.main.resourceURL,
              let enumerator = FileManager.default.enumerator(
                at: resources,
                includingPropertiesForKeys: nil
              ) else { return nil }

        return enumerator.compactMap { $0 as? URL }.first {
            $0.lastPathComponent == "index.html" &&
            $0.deletingLastPathComponent().lastPathComponent == "web"
        }
    }

    private static let missingGameHTML = """
    <!doctype html><meta name="viewport" content="width=device-width">
    <body style="margin:0;background:#010402;color:#57ff86;font:16px monospace;display:grid;place-items:center;height:100vh;text-align:center">
      <p>MONKEY//TRUBBLE<br><br>Game resources could not be loaded.</p>
    </body>
    """

    @MainActor
    final class Coordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate {
        let services = GameServices()
        let ads = Ads()
        let reminders = Reminders()
        private var consentAsked = false
        private weak var webView: WKWebView?
        private let lightImpact = UIImpactFeedbackGenerator(style: .light)
        private let mediumImpact = UIImpactFeedbackGenerator(style: .medium)
        private let rigidImpact = UIImpactFeedbackGenerator(style: .rigid)
        private let heavyImpact = UIImpactFeedbackGenerator(style: .heavy)
        private let notification = UINotificationFeedbackGenerator()
        private let motionManager = CMMotionManager()
        private var activeObserver: NSObjectProtocol?
        private var inactiveObserver: NSObjectProtocol?
        private var interruptionObserver: NSObjectProtocol?
        private var backgroundObserver: NSObjectProtocol?
        private var neutral: (turn: Double, lean: Double)?
        private var lastSent: (turn: Double, lean: Double)?
        /// The page says when tilt shows on screen (the board, Settings, the lightbox); nil until it first says, so older pages keep motion on.
        private var pageWantsMotion: Bool?

        func attach(_ webView: WKWebView) {
            self.webView = webView
            services.attach(webView)
            ads.attach(webView)
            reminders.attach(webView)
            lightImpact.prepare()
            mediumImpact.prepare()
            notification.prepare()
            startMotionUpdates()
            activeObserver = NotificationCenter.default.addObserver(
                forName: UIApplication.didBecomeActiveNotification,
                object: nil,
                queue: .main
            ) { [weak self] _ in
                MainActor.assumeIsolated {
                    self?.noteAudio("active", MonkeyTrubbleApp.activateAudio())
                    // Undo the background suspend below, then let the page fade its sound back in. (true): also arm the page's
                    // stalled-engine check, so the next tap restarts an engine that came back "running" but silent (no sound after
                    // switching to Notes from a puzzle, Paul 2026-10-30).
                    self?.webView?.setAllMediaPlaybackSuspended(false) { [weak self] in
                        self?.webView?.evaluateJavaScript("window.__resumeMonkeyAudio?.(true)")
                    }
                    if self?.pageWantsMotion != false { self?.startMotionUpdates() }
                }
            }
            // A call, Siri or another app's audio interrupted the game: when it ends, take the session back and restart the engine.
            interruptionObserver = NotificationCenter.default.addObserver(
                forName: AVAudioSession.interruptionNotification,
                object: nil,
                queue: .main
            ) { [weak self] note in
                let raw = note.userInfo?[AVAudioSessionInterruptionTypeKey] as? UInt
                guard raw == AVAudioSession.InterruptionType.ended.rawValue else { return }
                MainActor.assumeIsolated {
                    self?.noteAudio("interruptionEnded", MonkeyTrubbleApp.activateAudio())
                    self?.webView?.evaluateJavaScript("window.__resumeMonkeyAudio?.(true)")
                }
            }
            // In the background nothing of the game should run (2026-10-24 audit): media suspended, the audio session let go, no tilt.
            backgroundObserver = NotificationCenter.default.addObserver(
                forName: UIApplication.didEnterBackgroundNotification,
                object: nil,
                queue: .main
            ) { [weak self] _ in
                MainActor.assumeIsolated {
                    self?.motionManager.stopDeviceMotionUpdates()
                    self?.webView?.setAllMediaPlaybackSuspended(true, completionHandler: nil)
                    try? AVAudioSession.sharedInstance().setActive(false, options: .notifyOthersOnDeactivation)
                }
            }
            inactiveObserver = NotificationCenter.default.addObserver(
                forName: UIApplication.willResignActiveNotification,
                object: nil,
                queue: .main
            ) { [weak self] _ in
                MainActor.assumeIsolated {
                    self?.motionManager.stopDeviceMotionUpdates()
                    // Fade the game's sound out now, while the page still runs; cutting it off mid-sound buzzes.
                    self?.webView?.evaluateJavaScript("window.__quietMonkeyAudio?.()")
                }
            }
        }

        // Audio diary entry on the page (COPY PERF LOG): which native step ran, and the session error code if activation failed.
        private func noteAudio(_ event: String, _ errorCode: Int?) {
            // hw: the audio hardware's sample rate now (1.1.8: a tester heard the music change pitch with many apps open; the
            // diary compares it with the page's AudioContext rate to see whether a rate switch underneath the engine is the cause).
            let hw = Int(AVAudioSession.sharedInstance().sampleRate)
            let extra = errorCode.map { "{err:\($0),hw:\(hw)}" } ?? "{hw:\(hw)}"
            webView?.evaluateJavaScript("window.__audioNote?.('\(event)',\(extra))")
        }

        // Tilt comes from the gravity vector (stable upright, flat or anywhere between) and is sent relative to a neutral pose
        // that slowly follows the player's grip, so the shine reacts to movement however the phone is held and never sticks.
        private func startMotionUpdates() {
            guard motionManager.isDeviceMotionAvailable,
                  !motionManager.isDeviceMotionActive else { return }
            neutral = nil
            lastSent = nil
            let interval = 1.0 / 24.0
            let follow = 1 - exp(-interval / 3.0)
            motionManager.deviceMotionUpdateInterval = interval
            motionManager.startDeviceMotionUpdates(to: .main) { [weak self] motion, _ in
                guard let self, let gravity = motion?.gravity else { return }
                let turn = atan2(gravity.x, hypot(gravity.y, gravity.z))
                let lean = atan2(-gravity.y, -gravity.z)
                guard var base = self.neutral else {
                    self.neutral = (turn, lean)
                    return
                }
                let wrap = { (angle: Double) in atan2(sin(angle), cos(angle)) }
                let dTurn = wrap(turn - base.turn)
                let dLean = wrap(lean - base.lean)
                base.turn = wrap(base.turn + dTurn * follow)
                base.lean = wrap(base.lean + dLean * follow)
                self.neutral = base
                // Skip hand tremor (under ~0.35°) so a phone held still stops waking the web view; deliberate tilts still come through.
                if let last = self.lastSent, abs(dTurn - last.turn) + abs(dLean - last.lean) < 0.006 { return }
                self.lastSent = (dTurn, dLean)
                let script = String(
                    format: "window.__setMonkeyTilt?.(%.4f,%.4f)",
                    dTurn,
                    dLean
                )
                self.webView?.evaluateJavaScript(script)
            }
        }

        func detach() {
            if let activeObserver {
                NotificationCenter.default.removeObserver(activeObserver)
            }
            if let inactiveObserver {
                NotificationCenter.default.removeObserver(inactiveObserver)
            }
            if let interruptionObserver {
                NotificationCenter.default.removeObserver(interruptionObserver)
            }
            if let backgroundObserver {
                NotificationCenter.default.removeObserver(backgroundObserver)
            }
            motionManager.stopDeviceMotionUpdates()
            services.detach()
            ads.detach()
            activeObserver = nil
            inactiveObserver = nil
            interruptionObserver = nil
            backgroundObserver = nil
            webView = nil
        }

        /// Adds the picture to the photo library (asking once for add-only access); `done` runs on the main thread.
        private func saveToPhotos(_ image: UIImage, done: @escaping (Bool) -> Void) {
            let finish = { ok in DispatchQueue.main.async { done(ok) } }
            PHPhotoLibrary.requestAuthorization(for: .addOnly) { status in
                guard status == .authorized || status == .limited else { return finish(false) }
                PHPhotoLibrary.shared().performChanges({ PHAssetChangeRequest.creationRequestForAsset(from: image) }) { ok, _ in finish(ok) }
            }
        }

        /// The picture plus the page's words (Paul 2026-10-31), which Messages and most apps put with it. No picture: just the words
        /// (a friend code, 2026-11-17).
        private func presentShare(_ image: UIImage?, text: String?, url: URL? = nil) {
            var top = UIApplication.shared.connectedScenes
                .compactMap { ($0 as? UIWindowScene)?.keyWindow?.rootViewController }
                .first
            while let presented = top?.presentedViewController { top = presented }
            guard let top else { return }
            // A friend link goes in as a URL (2026-11-17): Messages shows it as a tappable preview, which opens the game (Universal Links).
            let items: [Any] = (image.map { [$0] } ?? []) + (text.map { [$0] } ?? []) + (url.map { [$0] } ?? [])
            guard !items.isEmpty else { return }
            let sheet = UIActivityViewController(activityItems: items, applicationActivities: nil)
            // iPad shows the sheet as a popover; anchor it mid-screen.
            sheet.popoverPresentationController?.sourceView = top.view
            sheet.popoverPresentationController?.sourceRect = CGRect(x: top.view.bounds.midX, y: top.view.bounds.midY, width: 1, height: 1)
            sheet.popoverPresentationController?.permittedArrowDirections = []
            top.present(sheet, animated: true)
        }

        func userContentController(
            _ userContentController: WKUserContentController,
            didReceive message: WKScriptMessage
        ) {
            if message.name == "storage", let json = message.body as? String {
                services.store(json)
                return
            }
            if message.name == "gameCenter", let body = message.body as? [String: Any] {
                services.handle(body)
                return
            }
            // Streak reminders (Reminders.swift): the page sends the next week's list whenever it changes.
            if message.name == "reminders", let body = message.body as? [String: Any] {
                reminders.handle(body)
                return
            }
            // Review request (1.1.9): the page decides when (after a finished puzzle, never mid-level, its own cooldowns); Apple decides
            // whether the sheet shows (at most 3 times a year, never in TestFlight; a Debug build always shows it, unsubmittable).
            if message.name == "review" {
                if let scene = UIApplication.shared.connectedScenes.first(where: { $0.activationState == .foregroundActive }) as? UIWindowScene {
                    AppStore.requestReview(in: scene)
                }
                return
            }
            if message.name == "ads", let body = message.body as? [String: Any] {
                ads.handle(body)
                return
            }
            // A finished jigsaw (Paul, 2026-10-24): the page sends {image: PNG data URL, text}. It's saved to Photos first (add-only access,
            // Paul 2026-10-30), the page is told (__puzzleSaved), then the share sheet offers Messages and the rest.
            if message.name == "share", let body = message.body as? [String: Any],
               let url = body["image"] as? String, let comma = url.firstIndex(of: ","),
               let data = Data(base64Encoded: String(url[url.index(after: comma)...])), let image = UIImage(data: data) {
                let text = (body["text"] as? String).flatMap { $0.isEmpty ? nil : $0 }
                // A friend card (save: false, 2026-11-17) goes straight to the share sheet; a puzzle is saved to Photos first.
                if body["save"] as? Bool == false {
                    presentShare(image, text: text, url: (body["url"] as? String).flatMap(URL.init(string:)))
                    return
                }
                saveToPhotos(image) { [weak self] ok in
                    self?.webView?.evaluateJavaScript("window.__puzzleSaved?.(\(ok),'photos')")
                    self?.presentShare(image, text: text)
                }
                return
            }
            // Words only (a friend code, 2026-11-17): straight to the share sheet, nothing saved.
            if message.name == "share", let body = message.body as? [String: Any], body["image"] == nil,
               let text = body["text"] as? String, !text.isEmpty {
                presentShare(nil, text: text)
                return
            }
            // Signposts, game states and the MetricKit reports for dev tools (Perf.swift).
            if message.name == "perf", let body = message.body as? [String: Any] {
                #if DEBUG
                if body["op"] as? String == "bench", let json = body["json"] as? String {
                    let name = (body["name"] as? String ?? "bench").filter { $0.isLetter || $0.isNumber || $0 == "-" || $0 == "_" }
                    let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("bench", isDirectory: true)
                    try? FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
                    try? json.data(using: .utf8)?.write(to: dir.appendingPathComponent("\(name).json"))
                    return
                }
                #endif
                if body["op"] as? String == "metrics" {
                    webView?.evaluateJavaScript("window.perfMetrics?.(\(MetricsStore.shared.latestJSON()))")
                } else {
                    PerfBridge.shared.handle(body)
                }
                return
            }
            // The page keeps the screen awake only during play (see syncAwake in index.html).
            if message.name == "screen", let on = message.body as? Bool {
                UIApplication.shared.isIdleTimerDisabled = on
                return
            }
            if message.name == "motion", let on = message.body as? Bool {
                pageWantsMotion = on
                if on {
                    if UIApplication.shared.applicationState == .active { startMotionUpdates() }
                } else {
                    motionManager.stopDeviceMotionUpdates()
                }
                return
            }
            guard message.name == "haptics", let event = message.body as? String else { return }
            DispatchQueue.main.async { [weak self] in
                guard let self else { return }
                switch event {
                case "cardFlip":
                    self.lightImpact.impactOccurred(intensity: 0.55)
                    self.lightImpact.prepare()
                case "cardSettle":
                    self.lightImpact.impactOccurred(intensity: 0.3)
                    self.lightImpact.prepare()
                case "cardCaged":
                    self.mediumImpact.impactOccurred(intensity: 0.72)
                    self.mediumImpact.prepare()
                case "pairCleared":
                    self.notification.notificationOccurred(.success)
                    self.notification.prepare()
                case "cardBlocked":
                    self.rigidImpact.impactOccurred(intensity: 0.45)
                    self.rigidImpact.prepare()
                case "cageRattle", "cageRattleSoft":
                    // A quick triple knock, like bars rattling: three rigid taps 60ms apart, fading slightly.
                    let base: CGFloat = event == "cageRattle" ? 0.8 : 0.45
                    for (i, scale) in [1.0, 0.85, 0.7].enumerated() {
                        DispatchQueue.main.asyncAfter(deadline: .now() + .milliseconds(i * 60)) {
                            self.rigidImpact.impactOccurred(intensity: base * scale)
                            self.rigidImpact.prepare()
                        }
                    }
                case "cageOverflow":
                    self.notification.notificationOccurred(.error)
                    self.notification.prepare()
                case "rankPass":
                    // Leaderboard climb: a tick each time the player's row moves past another player.
                    self.mediumImpact.impactOccurred(intensity: 0.6)
                    self.mediumImpact.prepare()
                case "jokerSlam":
                    // The joker slams down on his pair: one heavy thud, then a softer rebound.
                    self.heavyImpact.impactOccurred(intensity: 1.0)
                    self.heavyImpact.prepare()
                    DispatchQueue.main.asyncAfter(deadline: .now() + .milliseconds(90)) {
                        self.rigidImpact.impactOccurred(intensity: 0.5)
                        self.rigidImpact.prepare()
                    }
                case "rankClimb":
                    self.notification.notificationOccurred(.success)
                    self.notification.prepare()
                default:
                    break
                }
            }
        }

        func webView(
            _ webView: WKWebView,
            decidePolicyFor navigationAction: WKNavigationAction,
            decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
        ) {
            if let url = navigationAction.request.url, !url.isFileURL, url.scheme != "about" {
                // Settings › RATE MONKEY TRUBBLE (1.1.3): the App Store's review page opens in the App Store; nothing else leaves the game.
                if url.host == "apps.apple.com", url.path.contains("id6822473244") { UIApplication.shared.open(url) }
                decisionHandler(.cancel)
                return
            }
            decisionHandler(.allow)
        }

        // Consent is asked once the game is on screen (the form needs a window to present from); every page load hears whether
        // Settings needs the "Ad privacy choices" row.
        func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
            FriendLinks.shared.attach(webView)
            if consentAsked {
                ads.announcePrivacyOptions()
            } else {
                consentAsked = true
                ads.gatherConsent()
            }
            #if DEBUG
            // Debug builds only: MT_EVAL (`SIMCTL_CHILD_MT_EVAL=… xcrun simctl launch …`) runs that JavaScript once the page has
            // loaded, so a screen can be set up for simulator screenshots without taps (Paul 2026-10-30, iPhone Duo check).
            if let js = ProcessInfo.processInfo.environment["MT_EVAL"] {
                DispatchQueue.main.asyncAfter(deadline: .now() + 2.5) { webView.evaluateJavaScript(js) }
            }
            #endif
        }
    }
}

/// Friend links (2026-11-17): https://monkeytrubble.app/f/CODE opens the app (Universal Links, applinks:monkeytrubble.app) and the code
/// goes to the page's __friendLink, which opens that player's card with ADD FRIEND. A link that arrives before the page has loaded waits.
final class FriendLinks {
    static let shared = FriendLinks()
    private weak var webView: WKWebView?
    private var pending: String?
    private var opts = "{}"

    func open(_ url: URL) {
        let parts = url.pathComponents
        guard parts.count >= 3, parts[1] == "f" else { return }
        let code = parts[2].uppercased().filter { $0.isLetter || $0.isNumber }
        guard code.count == 6, code.allSatisfy(\.isASCII) else { return }
        // 1.1.3 invite links: /f/CODE?duo=1 (shared puzzle) or ?tourney=1 (tournament).
        let query = URLComponents(url: url, resolvingAgainstBaseURL: false)?.queryItems?.map(\.name) ?? []
        opts = query.contains("duo") ? "{duo:true}" : query.contains("tourney") ? "{tourney:true}" : "{}"
        pending = code
        deliver()
    }

    func attach(_ webView: WKWebView) {
        self.webView = webView
        deliver()
    }

    private func deliver() {
        guard let webView, let code = pending else { return }
        pending = nil
        // The page sets __friendLink while it starts; a beat later it's there and can wait for the player's name itself.
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) {
            webView.evaluateJavaScript("window.__friendLink?.('\(code)',\(self.opts))")
        }
    }
}
