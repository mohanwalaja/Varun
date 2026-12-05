package dev.varun.thirai.download

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.offline.DownloadService

/**
 * Nudges queued downloads when the network comes back. Media3's own
 * PlatformScheduler handles requirement changes, but this receiver covers the
 * case where the user switched Wi-Fi off and on while downloads were paused by
 * the system: it is cheap insurance, and it never starts a download on a
 * metered connection the user has not allowed.
 */
@UnstableApi
class DownloadRestartReceiver : BroadcastReceiver() {

    override fun onReceive(context: Context, intent: Intent) {
        if (intent.action != ConnectivityManager.CONNECTIVITY_ACTION) return
        val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager
            ?: return
        val network = cm.activeNetwork ?: return
        val caps = cm.getNetworkCapabilities(network) ?: return
        val hasWifi = caps.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) ||
            caps.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET)
        if (!hasWifi) return
        // Only resume jobs that were explicitly queued or stopped for network.
        runCatching {
            DownloadService.sendResumeDownloads(
                context,
                ThiraiDownloadService::class.java,
                /* foreground= */ false,
            )
        }
    }
}
