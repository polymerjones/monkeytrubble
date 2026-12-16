package com.paulfisher.monkeytrubble

import android.app.Activity
import com.google.android.play.core.review.ReviewManagerFactory

/**
 * Review request (1.1.9): Google Play's own in-app review sheet. The page decides when (after a finished puzzle, never mid-level,
 * its own cooldowns); Play decides whether the sheet shows (quota, and only for an app installed from Play: a sideloaded or
 * emulator build gets nothing). The result never says whether a review was left, so nothing is reported back.
 */
class Review(private val activity: Activity) {
    fun ask() {
        val manager = ReviewManagerFactory.create(activity)
        manager.requestReviewFlow().addOnCompleteListener { request ->
            if (request.isSuccessful && !activity.isFinishing) manager.launchReviewFlow(activity, request.result)
        }
    }
}
