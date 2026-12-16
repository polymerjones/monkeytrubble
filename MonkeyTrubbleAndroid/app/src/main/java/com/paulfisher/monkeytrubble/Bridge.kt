package com.paulfisher.monkeytrubble

import android.os.Handler
import android.os.Looper
import android.webkit.JavascriptInterface
import org.json.JSONObject

/**
 * What the page posts to native code. The page talks to window.webkit.messageHandlers like it does on iPhone; the shim in
 * MainActivity forwards each handler here. JavaScript calls arrive on a background thread, so the work moves to the main thread.
 */
class Bridge(
    private val store: GameStore,
    private val haptics: Haptics,
    private val playGames: PlayGames,
    private val ads: Ads,
    private val perf: Perf,
    private val share: Share,
    private val reminders: Reminders,
    private val review: Review,
    private val motion: (Boolean) -> Unit,
    private val awake: (Boolean) -> Unit,
) {
    private val main = Handler(Looper.getMainLooper())

    @JavascriptInterface
    fun haptic(event: String) {
        main.post { haptics.play(event) }
    }

    @JavascriptInterface
    fun storage(json: String) {
        store.store(json)
    }

    @JavascriptInterface
    fun gameCenter(json: String) {
        val message = try { JSONObject(json) } catch (_: Exception) { return }
        main.post { playGames.handle(message) }
    }

    @JavascriptInterface
    fun ads(json: String) {
        val message = try { JSONObject(json) } catch (_: Exception) { return }
        main.post { ads.handle(message) }
    }

    /** The page says when tilt shows on screen (the board, Settings, the lightbox), so the sensor only runs then. */
    @JavascriptInterface
    fun motion(on: Boolean) {
        main.post { motion(on) }
    }

    /** The page keeps the screen awake only while a level is being played (syncAwake in index.html). */
    @JavascriptInterface
    fun screen(on: Boolean) {
        main.post { awake(on) }
    }

    /** Signposts, game states and the exit reports for dev tools (Perf.kt). Stays on this thread: tracing is thread-safe, and the
     * exit reports are read off the main thread. */
    @JavascriptInterface
    fun perf(json: String) {
        val message = try { JSONObject(json) } catch (_: Exception) { return }
        perf.handle(message)
    }

    /** A finished puzzle's picture: saved to the Gallery, then the share sheet (Share.kt). Stays on this background thread. */
    @JavascriptInterface
    fun share(json: String) {
        val message = try { JSONObject(json) } catch (_: Exception) { return }
        share.handle(message)
    }

    /** The next week of streak reminders, or none (Reminders.kt). */
    @JavascriptInterface
    fun reminders(json: String) {
        val message = try { JSONObject(json) } catch (_: Exception) { return }
        main.post { reminders.handle(message) }
    }

    /** Asks Play for its in-app review sheet (Review.kt). */
    @JavascriptInterface
    fun review(@Suppress("UNUSED_PARAMETER") json: String) {
        main.post { review.ask() }
    }

    companion object {
        const val NAME = "MonkeyAndroid"

        /** Gives the page the same handlers the iPhone app registers on its WKWebView. */
        const val SHIM = "window.webkit={messageHandlers:{" +
            "haptics:{postMessage:m=>$NAME.haptic(String(m))}," +
            "storage:{postMessage:m=>$NAME.storage(String(m))}," +
            "gameCenter:{postMessage:m=>$NAME.gameCenter(JSON.stringify(m))}," +
            "ads:{postMessage:m=>$NAME.ads(JSON.stringify(m))}," +
            "motion:{postMessage:m=>$NAME.motion(!!m)}," +
            "screen:{postMessage:m=>$NAME.screen(!!m)}," +
            "perf:{postMessage:m=>$NAME.perf(JSON.stringify(m))}," +
            "share:{postMessage:m=>$NAME.share(JSON.stringify(m))}," +
            "reminders:{postMessage:m=>$NAME.reminders(JSON.stringify(m))}," +
            "review:{postMessage:m=>$NAME.review(JSON.stringify(m))}}};"
    }
}
