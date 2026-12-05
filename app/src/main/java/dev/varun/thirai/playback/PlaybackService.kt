package dev.varun.thirai.playback

import android.app.PendingIntent
import android.content.Intent
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.util.UnstableApi
import androidx.media3.exoplayer.ExoPlayer
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory
import androidx.media3.session.MediaSession
import androidx.media3.session.MediaSessionService
import com.google.common.util.concurrent.Futures
import com.google.common.util.concurrent.ListenableFuture
import dev.varun.thirai.catalog.FilmCatalog
import dev.varun.thirai.media.MediaStore
import dev.varun.thirai.MainActivity

/**
 * Background playback.
 *
 * A MediaSessionService keeps audio (and picture-in-picture video) playing
 * when the user leaves Thirai, swipes the app away, or locks the screen, and
 * it publishes the media notification with transport controls. Because the
 * player is built with the shared cache-reading data source, playback of a
 * downloaded film works with the radio off.
 */
@UnstableApi
class PlaybackService : MediaSessionService() {

    private var session: MediaSession? = null

    override fun onCreate() {
        super.onCreate()
        MediaStore.init(this)

        val mediaSourceFactory = DefaultMediaSourceFactory(MediaStore.playbackDataSourceFactory())

        val player = ExoPlayer.Builder(this)
            .setMediaSourceFactory(mediaSourceFactory)
            .setAudioAttributes(
                AudioAttributes.Builder()
                    .setUsage(C.USAGE_MEDIA)
                    .setContentType(C.AUDIO_CONTENT_TYPE_MOVIE)
                    .build(),
                /* handleAudioFocus= */ true,
            )
            .setHandleAudioBecomingNoisy(true)
            .setWakeMode(C.WAKE_MODE_NETWORK)
            .setSeekBackIncrementMs(10_000)
            .setSeekForwardIncrementMs(10_000)
            .build()

        session = MediaSession.Builder(this, player)
            .setCallback(PlaybackCallback())
            .setSessionActivity(singleTopIntent())
            .build()
    }

    override fun onGetSession(controllerInfo: MediaSession.ControllerInfo): MediaSession? = session

    override fun onTaskRemoved(rootIntent: Intent?) {
        // If playback is ongoing, MediaSessionService already keeps the
        // foreground service alive; otherwise letting the default behaviour
        // stop the service avoids a ghost notification.
        super.onTaskRemoved(rootIntent)
    }

    override fun onDestroy() {
        session?.run {
            player.release()
            release()
        }
        session = null
        super.onDestroy()
    }

    private inner class PlaybackCallback : MediaSession.Callback {
        /**
         * Accepts any MediaItem the UI hands over (stream or download URL) —
         * except pages that are not in the allow-list. This keeps the media
         * session from being used to play arbitrary URLs through intents.
         */
        override fun onAddMediaItems(
            mediaSession: MediaSession,
            controller: MediaSession.ControllerInfo,
            mediaItems: List<MediaItem>,
        ): ListenableFuture<List<MediaItem>> {
            val allowed = mediaItems.filter { item ->
                item.mediaId.startsWith(FILM_ID_PREFIX) &&
                    item.localConfiguration?.uri?.host?.endsWith("archive.org") == true
            }
            return Futures.immediateFuture(allowed)
        }
    }

    private fun singleTopIntent(): PendingIntent {
        // Tapping the media notification returns to the film grid with the
        // current film resumed; MainActivity reattaches to this session.
        val intent = Intent(this, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
        return PendingIntent.getActivity(
            this,
            0,
            intent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE,
        )
    }

    companion object {
        const val FILM_ID_PREFIX = "film:"

        /**
         * Builds the MediaItem for a film that the session and UI both use.
         *
         * When the user saved a specific quality offline (say 480p to save
         * space) the player streams from that file's cache key, so playback is
         * the copy they chose. Media3 serves byte ranges straight out of the
         * cache when the download is complete, without touching the network.
         */
        fun mediaItemFor(
            film: dev.varun.thirai.model.Film,
            offlineRendition: dev.varun.thirai.model.Rendition? = null,
        ): MediaItem {
            val metadata = androidx.media3.common.MediaMetadata.Builder()
                .setTitle(film.title)
                .setArtist("${film.director} · ${film.year}")
                .setArtworkUri(android.net.Uri.parse(FilmCatalog.posterUrl(film)))
                .setIsBrowsable(false)
                .setIsPlayable(true)
                .build()
            val rendition = offlineRendition ?: film.best
            return MediaItem.Builder()
                .setMediaId(FILM_ID_PREFIX + film.id)
                .setUri(FilmCatalog.streamUrl(film, rendition))
                .setMediaMetadata(metadata)
                .build()
        }
    }
}
