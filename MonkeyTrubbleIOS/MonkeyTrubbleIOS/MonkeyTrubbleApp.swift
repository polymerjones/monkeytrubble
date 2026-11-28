import SwiftUI
import AVFoundation
import UIKit

/// Remote push (1.1.4): iOS hands the device token (or the failure) to the app delegate; PushTokens passes it to the page.
final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
        PushTokens.shared.got(deviceToken)
    }
    func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
        PushTokens.shared.failed(error)
    }
}

@main
struct MonkeyTrubbleApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate

    init() {
        // The screen stays awake only while a level is being played (the page sends 'screen'; GameWebView sets this).
        UIApplication.shared.isIdleTimerDisabled = false
        Self.activateAudio()
        // MetricKit reports, saved on this device for dev tools (Perf.swift).
        MetricsStore.shared.start()
        // Friends news in the daily reminder: the background refresh handler (Reminders.swift).
        NewsRefresh.register()
        // Notification taps open the right screen, including a tap that launches the app (Reminders.swift).
        NotificationTaps.shared.start()
        // Custom notification sounds into Library/Sounds, where iOS looks for them (Reminders.swift).
        NotificationSounds.install()
    }

    // The game's audio session: ambient, mixing with other apps. Re-applied after an ad, an interruption or a return to the app,
    // because the ad's video player changes it and the game's sound stayed silent after an ad was left open for a few minutes.
    // Returns the NSError code when the session couldn't be set up, nil when it worked, for the page's audio diary (__audioNote).
    @discardableResult
    static func activateAudio() -> Int? {
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.ambient, mode: .default, options: [.mixWithOthers])
            try session.setActive(true)
            return nil
        } catch {
            return (error as NSError).code
        }
    }

    var body: some Scene {
        WindowGroup {
            // Full height (the page handles the top and bottom insets itself) but inside the side safe areas: the unfolded iPhone Duo
            // keeps its status pill in an 84pt strip on the right, which covered the Settings gear and clipped the boosters
            // (Paul 2026-10-30). Upright iPhones have no side insets, so nothing changes there. The strip shows the launch colour.
            ZStack {
                Color(launchBackground).ignoresSafeArea()
                GameWebView()
                    .ignoresSafeArea(edges: .vertical)
                    // Friend links (monkeytrubble.app/f/CODE) open the player's card (FriendLinks in GameWebView.swift).
                    .onOpenURL { FriendLinks.shared.open($0) }
                    .onContinueUserActivity(NSUserActivityTypeBrowsingWeb) { activity in
                        if let url = activity.webpageURL { FriendLinks.shared.open(url) }
                    }
            }
        }
    }
}
