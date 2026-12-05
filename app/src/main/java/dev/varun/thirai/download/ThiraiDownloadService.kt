package dev.varun.thirai.download

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.os.Build
import androidx.core.app.NotificationManagerCompat
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.offline.Download
import androidx.media3.exoplayer.offline.DownloadManager
import androidx.media3.exoplayer.offline.DownloadService
import androidx.media3.exoplayer.scheduler.Scheduler
import dev.varun.thirai.R
import dev.varun.thirai.media.MediaStore
import java.util.concurrent.atomic.AtomicInteger

/**
 * Foreground service that keeps offline downloads running while Thirai is in
 * the background or has been swiped away.
 *
 * Media3 owns the hard parts — parallelism, ranged resume, retry, requirement
 * watching, the foreground notification — so this class is deliberately small:
 * hand the service the shared [DownloadManager], build the progress
 * notification, and announce terminal states as one-shot notifications.
 */
@UnstableApi
class ThiraiDownloadService : DownloadService(
    FOREGROUND_NOTIFICATION_ID,
    DEFAULT_FOREGROUND_NOTIFICATION_UPDATE_INTERVAL,
    CHANNEL_ID,
    R.string.download_notifications,
    /* channelDescriptionResourceId= */ 0,
) {

    override fun getDownloadManager(): DownloadManager = MediaStore.downloadManager()

    override fun getScheduler(): Scheduler? = MediaStore.scheduler()

    override fun getForegroundNotification(
        downloads: List<Download>,
        notMetRequirements: Int,
    ): Notification = MediaStore.notificationHelper().buildProgressNotification(
        this,
        R.drawable.ic_download,
        DownloadsActivityIntent(applicationContext),
        /* message= */ null,
        downloads,
        notMetRequirements,
    )

    companion object {
        const val CHANNEL_ID = "thirai_downloads"
        const val JOB_ID = 9101
        private const val FOREGROUND_NOTIFICATION_ID = 9102
        private val nextTerminalNotificationId = AtomicInteger(9200)

        /**
         * Listener that turns completed and failed downloads into one-shot
         * notifications. Registered once, from [MediaStore.downloadManager].
         */
        fun terminalStateListener(context: Context): DownloadManager.Listener {
            val appContext = context.applicationContext
            return object : DownloadManager.Listener {
                override fun onDownloadChanged(
                    downloadManager: DownloadManager,
                    download: Download,
                    finalException: Exception?,
                ) {
                    val title = DownloadTitles.get(appContext, download.request.id) ?: "Movie"
                    val helper = MediaStore.notificationHelper()
                    val intent = DownloadsActivityIntent(appContext)
                    val notification = when (download.state) {
                        Download.STATE_COMPLETED -> helper.buildDownloadCompletedNotification(
                            appContext,
                            R.drawable.ic_download_done,
                            intent,
                            "Ready for offline viewing: $title",
                        )
                        Download.STATE_FAILED -> helper.buildDownloadFailedNotification(
                            appContext,
                            R.drawable.ic_download_done,
                            intent,
                            "Could not download $title — open Thirai to retry",
                        )
                        else -> null
                    } ?: return

                    ensureTerminalChannel(appContext)
                    runCatching {
                        NotificationManagerCompat.from(appContext)
                            .notify(nextTerminalNotificationId.getAndIncrement(), notification)
                    }
                }
            }
        }

        /** The helper uses the service's channel; terminal posts need it too. */
        private fun ensureTerminalChannel(context: Context) {
            if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return
            val manager = context.getSystemService(NotificationManager::class.java) ?: return
            if (manager.getNotificationChannel(CHANNEL_ID) != null) return
            manager.createNotificationChannel(
                NotificationChannel(
                    CHANNEL_ID,
                    context.getString(R.string.download_notifications),
                    NotificationManager.IMPORTANCE_LOW,
                ).apply {
                    description = context.getString(R.string.download_channel_description)
                    setShowBadge(false)
                },
            )
        }
    }
}
