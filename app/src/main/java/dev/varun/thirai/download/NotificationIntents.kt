package dev.varun.thirai.download

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import dev.varun.thirai.MainActivity

/**
 * PendingIntent that lands on the Downloads tab from a download notification.
 * Thirai is single-activity, so this is a deeplink into MainActivity.
 */
internal fun DownloadsActivityIntent(context: Context): PendingIntent {
    val intent = Intent(context, MainActivity::class.java).apply {
        action = MainActivity.ACTION_OPEN_DOWNLOADS
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    }
    return PendingIntent.getActivity(
        context,
        4801,
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
}
