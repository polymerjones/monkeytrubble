package com.paulfisher.monkeytrubble

import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Build
import com.google.firebase.FirebaseApp
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage

/**
 * Remote push (1.1.4), the Android twin of PushTokens in Reminders.swift. The page asks with {op:'push', on}: on fetches the FCM
 * token (only when notifications are allowed; never a permission pop-up), off deletes it. The token goes to
 * window.__monkeyPushToken({platform, token}) and the page registers it with the server. Without google-services.json Firebase
 * isn't set up, and this reports an error instead (the game falls back to local friend news).
 */
object Push {
    @Volatile var evaluate: ((String) -> Unit)? = null

    private fun ready(context: Context): Boolean = try { FirebaseApp.getApps(context).isNotEmpty() || FirebaseApp.initializeApp(context) != null } catch (_: Exception) { false }

    fun set(context: Context, on: Boolean, allowed: Boolean) {
        if (!ready(context)) { evaluate?.invoke("window.__monkeyPushToken?.({error:'push not configured'})"); return }
        if (!on) {
            FirebaseMessaging.getInstance().deleteToken()
            evaluate?.invoke("window.__monkeyPushToken?.({off:true})")
            return
        }
        if (!allowed) { evaluate?.invoke("window.__monkeyPushToken?.({error:'notifications not allowed'})"); return }
        channel(context)
        FirebaseMessaging.getInstance().token.addOnCompleteListener { task ->
            val token = task.result?.takeIf { task.isSuccessful }
            evaluate?.invoke(if (token != null) "window.__monkeyPushToken?.({platform:'android',token:'${token.filter { it.isLetterOrDigit() || it in "-_:" }}'})"
                             else "window.__monkeyPushToken?.({error:'token failed'})")
        }
    }

    /** The 'social' channel the server's pushes use (created before the first one can arrive). */
    fun channel(context: Context) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            context.getSystemService(NotificationManager::class.java).createNotificationChannel(
                NotificationChannel("social", context.getString(R.string.social_channel), NotificationManager.IMPORTANCE_DEFAULT).apply {
                    // The friend-news blip (res/raw/blippage.wav, Paul 2026-11-28). A channel's sound is fixed once created; this one is new in 1.1.4.
                    setSound(android.net.Uri.parse("android.resource://${context.packageName}/${R.raw.blippage}"),
                        android.media.AudioAttributes.Builder().setUsage(android.media.AudioAttributes.USAGE_NOTIFICATION)
                            .setContentType(android.media.AudioAttributes.CONTENT_TYPE_SONIFICATION).build())
                }
            )
        }
    }
}

/** FCM: a new token goes to the page (when the game is open; otherwise the next launch asks again). Notifications that arrive
 *  in the background are shown by the system; tapping one opens MainActivity with the `kind` extra (tap routing). In the
 *  foreground nothing is shown: the game is open and shows the news itself. */
class PushService : FirebaseMessagingService() {
    override fun onNewToken(token: String) {
        Push.evaluate?.invoke("window.__monkeyPushToken?.({platform:'android',token:'${token.filter { it.isLetterOrDigit() || it in "-_:" }}'})")
    }
    override fun onMessageReceived(message: RemoteMessage) {}
}
