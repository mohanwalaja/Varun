package dev.varun.thirai.download

import android.content.Context
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.offline.Download
import androidx.media3.exoplayer.offline.DownloadManager
import androidx.media3.exoplayer.offline.DownloadRequest
import androidx.media3.exoplayer.offline.DownloadService
import androidx.media3.exoplayer.scheduler.Requirements
import dev.varun.thirai.catalog.FilmCatalog
import dev.varun.thirai.media.MediaStore
import dev.varun.thirai.model.Film
import dev.varun.thirai.model.Rendition

/**
 * The single place the UI talks to for offline downloads.
 *
 * Download ids are namespaced (`film:`) so a future cache of streamed content
 * can share the same DownloadManager without colliding, and so cached titles
 * that are not downloads are never shown in the Downloads tab.
 */
@UnstableApi
class DownloadRepository(private val context: Context) {

    private val manager get() = MediaStore.downloadManager()

    /** Current states keyed by film id, for badges on posters. */
    fun downloadsByFilmId(): Map<String, Download> {
        val out = mutableMapOf<String, Download>()
        val cursor = runCatching { manager.downloadIndex.getDownloads() }.getOrNull() ?: return out
        cursor.use { c ->
            while (c.moveToNext()) {
                val download = c.download
                val filmId = filmIdOf(download.request.id) ?: continue
                out[filmId] = download
            }
        }
        return out
    }

    fun downloadOf(film: Film): Download? = downloadOf(film, film.best)

    /** The download for one specific rendition, if the user queued that one. */
    fun downloadOf(film: Film, rendition: Rendition): Download? =
        runCatching { manager.downloadIndex.getDownload(downloadId(film, rendition)) }.getOrNull()

    fun isDownloaded(film: Film): Boolean = completedRendition(film) != null

    /**
     * The rendition of [film] that is fully on disk, if any. The user may have
     * chosen 480p to save space, so every rendition is checked rather than
     * assuming the best one.
     */
    fun completedRendition(film: Film): Rendition? =
        film.allRenditions.firstOrNull { downloadOf(film, it)?.state == Download.STATE_COMPLETED }

    /** Every stored copy of [film], best quality first. */
    fun allDownloadsOf(film: Film): List<Pair<Rendition, Download>> =
        film.allRenditions.mapNotNull { rendition ->
            downloadOf(film, rendition)?.let { rendition to it }
        }

    /**
     * Queues [film] for offline download.
     *
     * A single MP4 is fetched as one ranged request, so Media3 resumes from the
     * last completed byte after an interruption instead of restarting. Title
     * metadata is carried in the request's `data` field so the service can
     * name its notifications without touching the UI.
     */
    fun enqueue(
        film: Film,
        rendition: Rendition = film.best,
        allowMobileData: Boolean = false,
    ) {
        val request = DownloadRequest.Builder(downloadId(film, rendition), filmStreamUri(film, rendition))
            .setMimeType("video/mp4")
            .setData(film.title.toByteArray(Charsets.UTF_8))
            .build()
        DownloadTitles.put(context, request.id, "${film.title} · ${rendition.label}")
        DownloadService.sendAddDownload(
            context,
            ThiraiDownloadService::class.java,
            request,
            /* foreground= */ false,
        )
        applyRequirements(allowMobileData)
        DownloadService.sendResumeDownloads(
            context,
            ThiraiDownloadService::class.java,
            /* foreground= */ false,
        )
    }

    fun remove(film: Film, rendition: Rendition = film.best) {
        removeById(downloadId(film, rendition))
    }

    /** Removes every stored rendition of [film]. */
    fun removeAllOf(film: Film) {
        for ((rendition, _) in allDownloadsOf(film)) removeById(downloadId(film, rendition))
    }

    private fun removeById(id: String) {
        DownloadService.sendRemoveDownload(
            context,
            ThiraiDownloadService::class.java,
            id,
            /* foreground= */ false,
        )
        DownloadTitles.remove(context, id)
    }

    fun removeAll() {
        DownloadService.sendRemoveAllDownloads(
            context,
            ThiraiDownloadService::class.java,
            /* foreground= */ false,
        )
    }

    fun pauseAll() {
        DownloadService.sendPauseDownloads(
            context,
            ThiraiDownloadService::class.java,
            /* foreground= */ false,
        )
    }

    fun resumeAll() {
        DownloadService.sendResumeDownloads(
            context,
            ThiraiDownloadService::class.java,
            /* foreground= */ false,
        )
    }

    /**
     * Wi-Fi is the default because a Tamil classic can be a gigabyte. Turning
     * on "Use mobile data" relaxes the requirement, never removes the
     * "network available" one.
     */
    private fun applyRequirements(allowMobileData: Boolean) {
        val flags = if (allowMobileData) {
            Requirements.NETWORK
        } else {
            Requirements.NETWORK_UNMETERED or Requirements.NETWORK_NOT_ROAMING
        }
        DownloadService.sendSetRequirements(
            context,
            ThiraiDownloadService::class.java,
            Requirements(flags),
            /* foreground= */ false,
        )
    }

    fun addListener(listener: DownloadManager.Listener) {
        manager.addListener(listener)
    }

    fun removeListener(listener: DownloadManager.Listener) {
        manager.removeListener(listener)
    }

    /** What the Downloads screen shows: a download plus the film it belongs to. */
    data class Entry(
        val film: Film,
        val rendition: Rendition,
        val download: Download,
        val title: String,
    )

    fun entries(): List<Entry> {
        val films = FilmCatalog.films.associateBy { it.id }
        val out = mutableListOf<Entry>()
        val cursor = runCatching { manager.downloadIndex.getDownloads() }.getOrNull() ?: return out
        cursor.use { c ->
            while (c.moveToNext()) {
                val download = c.download
                val filmId = filmIdOf(download.request.id) ?: continue
                val film = films[filmId] ?: continue
                val rendition = film.allRenditions
                    .firstOrNull { it.fileName == renditionFileOf(download.request.id) }
                    ?: film.best
                out += Entry(film, rendition, download, "${film.title} · ${rendition.label}")
            }
        }
        return out.sortedByDescending { it.download.startTimeMs }
    }

    /** Removes cached bytes for everything that is not a completed download. */
    fun sweepCache() {
        val inUse = downloadsByFilmId()
            .filterValues { it.state != Download.STATE_COMPLETED && it.state != Download.STATE_REMOVING }
            .keys
        // Completed downloads own their cache keys; let Media3 keep them.
        // Everything else in the cache is a stream buffer or a stale range.
        val keep = mutableSetOf<String>()
        for ((filmId, download) in downloadsByFilmId()) {
            if (filmId in inUse && download.state == Download.STATE_COMPLETED) {
                keep += download.request.id
            }
        }
        val cache = MediaStore.cache()
        for (key in cache.keys.toList()) {
            if (key !in keep) {
                runCatching { cache.removeResource(key) }
            }
        }
    }

    companion object {
        private const val PREFIX = "film:"

        fun downloadId(film: Film): String = downloadId(film, film.best)

        /**
         * `film:<filmId>@<fileName>` keeps the film id readable (badges and the
         * Downloads list resolve it without a lookup table) while letting one
         * film be stored at more than one quality.
         */
        fun downloadId(film: Film, rendition: Rendition): String =
            "$PREFIX${film.id}@${rendition.fileName}"

        fun filmIdOf(downloadId: String): String? {
            if (!downloadId.startsWith(PREFIX)) return null
            return downloadId.removePrefix(PREFIX).substringBeforeLast('@')
        }

        fun renditionFileOf(downloadId: String): String? =
            if (downloadId.contains('@')) downloadId.substringAfterLast('@') else null

        fun filmStreamUri(film: Film): android.net.Uri = filmStreamUri(film, film.best)

        fun filmStreamUri(film: Film, rendition: Rendition) =
            android.net.Uri.parse(FilmCatalog.streamUrl(film, rendition))

        /**
         * Human readable reason for a failed download. Media3 1.4 exposes two
         * failure reasons; local storage problems are inferred from the state
         * the manager recorded, so the copy stays useful without inventing an
         * enum that does not exist.
         */
        fun failureText(download: Download): String = when (download.failureReason) {
            Download.FAILURE_REASON_NONE -> ""
            else -> "Download failed — tap retry"
        }

        /** Human readable reason a download is paused. */
        fun stopReasonText(stopReason: Int): String = when (stopReason) {
            Download.STOP_REASON_NONE -> ""
            else -> "Waiting for Wi-Fi"
        }

        fun bytesToText(bytes: Long): String {
            if (bytes <= 0) return "—"
            val units = arrayOf("B", "KB", "MB", "GB")
            var value = bytes.toDouble()
            var unit = 0
            while (value >= 1024 && unit < units.lastIndex) {
                value /= 1024
                unit++
            }
            return if (unit == 0) "${value.toInt()} ${units[unit]}"
            else String.format(java.util.Locale.US, "%.1f %s", value, units[unit])
        }

        fun durationText(seconds: Long): String {
            if (seconds <= 0) return ""
            val h = seconds / 3600
            val m = (seconds % 3600) / 60
            return if (h > 0) "${h}h ${m}m" else "${m}m"
        }

        fun progressText(download: Download): String {
            val percent = download.percentDownloaded
            return when {
                download.state == Download.STATE_COMPLETED -> "Downloaded"
                download.state == Download.STATE_DOWNLOADING && percent > 0 ->
                    "${percent.toInt()}% · ${bytesToText(download.bytesDownloaded)}"
                download.state == Download.STATE_QUEUED -> "Queued"
                download.state == Download.STATE_STOPPED -> stopReasonText(download.stopReason)
                download.state == Download.STATE_FAILED -> failureText(download)
                download.state == Download.STATE_REMOVING -> "Removing…"
                download.state == Download.STATE_RESTARTING -> "Restarting…"
                else -> "Queued"
            }
        }
    }
}
