package dev.varun.thirai.download

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import dev.varun.thirai.download.DownloadsActivity

/**
 * PendingIntent that opens the Downloads screen from a download notification.
 */
internal fun DownloadsActivityIntent(context: Context): PendingIntent {
    val intent = Intent(context, DownloadsActivity::class.java).apply {
        addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    }
    return PendingIntent.getActivity(
        context,
        4801,
        intent,
        PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
    )
}
