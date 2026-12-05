package dev.varun.thirai.player

import android.app.PictureInPictureParams
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.ActivityInfo
import android.content.res.Configuration
import android.os.Build
import android.os.Bundle
import android.util.Rational
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.widget.FrameLayout
import android.widget.ImageButton
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.core.content.ContextCompat
import androidx.media3.common.C
import androidx.media3.common.PlaybackException
import androidx.media3.common.Player
import androidx.media3.common.Tracks
import androidx.media3.common.util.UnstableApi
import androidx.media3.session.MediaController
import androidx.media3.session.SessionToken
import androidx.media3.ui.PlayerView
import androidx.media3.ui.TrackSelectionDialogBuilder
import com.google.common.util.concurrent.ListenableFuture
import dev.varun.thirai.R
import dev.varun.thirai.catalog.FilmCatalog
import dev.varun.thirai.media.MediaStore
import dev.varun.thirai.model.Film
import dev.varun.thirai.playback.PlaybackService

/**
 * Full-screen, gesture-driven player.
 *
 * Design notes
 *  - Playback itself lives in [PlaybackService]; this activity holds a
 *    MediaController. That is what makes audio continue in the background, in
 *    picture-in-picture and on the lock screen, and it means rotating the phone
 *    never interrupts the film.
 *  - Streams use adaptive HLS/DASH when the host offers it and fall back to
 *    progressive MP4 otherwise; Media3 picks the source from the URL + MIME.
 *  - A downloaded film is read from the local cache automatically because the
 *    controller's player was built with the cache-reading data source.
 */
@UnstableApi
class PlayerActivity : androidx.activity.ComponentActivity() {

    private lateinit var playerView: PlayerView
    private lateinit var root: FrameLayout
    private lateinit var buffering: ProgressBar
    private lateinit var titleOverlay: TextView
    private lateinit var errorPanel: LinearLayout
    private lateinit var errorText: TextView
    private var controllerFuture: ListenableFuture<MediaController>? = null
    private var controller: MediaController? = null
    private var filmId: String? = null
    private var isInPip = false

    private val film: Film?
        get() = filmId?.let(FilmCatalog::film)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        MediaStore.init(this)
        window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        filmId = savedInstanceState?.getString(STATE_FILM_ID)
            ?: intent.getStringExtra(EXTRA_FILM_ID)
        buildUi(savedInstanceState)
        connect()
        if (savedInstanceState != null) {
            playerView.player?.let { player ->
                player.seekTo(savedInstanceState.getLong(STATE_POSITION, 0L))
            }
        }
    }

    // ---------------------------------------------------------------------
    // UI
    // ---------------------------------------------------------------------

    private fun buildUi(savedInstanceState: Bundle?) {
        root = FrameLayout(this).apply { setBackgroundColor(0xFF000000.toInt()) }
        playerView = PlayerView(this).apply {
            layoutParams = FrameLayout.LayoutParams(MATCH, MATCH)
            useController = true
            controllerAutoShow = true
            controllerShowTimeoutMs = 3500
            setShowBuffering(PlayerView.SHOW_BUFFERING_NEVER)
            setShowNextButton(false)
            setShowPreviousButton(false)
            setKeepContentOnPlayerReset(true)
            setShowSubtitleButton(true)
            setShowVrButton(false)
            // Media3's own subtitle/position API is driven by the controller.
        }
        root.addView(playerView)

        buffering = ProgressBar(this, null, android.R.attr.progressBarStyleLarge).apply {
            layoutParams = FrameLayout.LayoutParams(dp(48), dp(48), Gravity.CENTER)
            indeterminateTintList = ContextCompat.getColorStateList(this@PlayerActivity, R.color.accent)
        }
        root.addView(buffering)

        titleOverlay = TextView(this).apply {
            layoutParams = FrameLayout.LayoutParams(MATCH, WRAP).apply {
                gravity = Gravity.TOP or Gravity.START
                setMargins(dp(20), dp(20), dp(20), 0)
            }
            setTextColor(0xFFF6EFE3.toInt())
            textSize = 17f
            text = film?.title ?: "Now playing"
            setShadowLayer(8f, 0f, 2f, 0xAA000000.toInt())
        }
        root.addView(titleOverlay)

        errorPanel = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            gravity = Gravity.CENTER
            visibility = View.GONE
            layoutParams = FrameLayout.LayoutParams(dp(300), WRAP, Gravity.CENTER)
        }
        errorText = TextView(this).apply {
            setTextColor(0xFFF6EFE3.toInt())
            textSize = 15f
            gravity = Gravity.CENTER
        }
        errorPanel.addView(errorText)
        root.addView(errorPanel)

        setContentView(root)
        addToolsRow()
        enterImmersive()
    }

    /**
     * A small floating column of tools that never covers the transport
     * controls: subtitles/quality, cast, and PiP.
     */
    private fun addToolsRow() {
        val column = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            layoutParams = FrameLayout.LayoutParams(WRAP, WRAP).apply {
                gravity = Gravity.TOP or Gravity.END
                setMargins(dp(16), dp(16), dp(24), 0)
            }
        }
        column.addView(toolButton(android.R.drawable.ic_menu_sort_by_size, "Tracks") { showTrackDialog() })
        column.addView(toolButton(android.R.drawable.ic_menu_camera, "Picture-in-picture") { enterPip() })
        column.addView(toolButton(android.R.drawable.ic_menu_rotate, "Rotate") { toggleOrientation() })
        column.addView(toolButton(android.R.drawable.ic_menu_close_clear_cancel, "Close") { finish() })
        root.addView(column)
    }

    private fun toolButton(iconRes: Int, description: String, onClick: () -> Unit): ImageButton =
        ImageButton(this).apply {
            setImageResource(iconRes)
            contentDescription = description
            background = null
            setColorFilter(0xFFF2B632.toInt())
            val size = dp(44)
            layoutParams = LinearLayout.LayoutParams(size, size)
            setOnClickListener { onClick() }
        }

    // ---------------------------------------------------------------------
    // Wiring to the background playback service
    // ---------------------------------------------------------------------

    private fun connect() {
        val film = film ?: run {
            toast("This film is not in the catalogue")
            finish()
            return
        }
        val token = SessionToken(
            this,
            ComponentName(this, PlaybackService::class.java),
        )
        val future = MediaController.Builder(this, token).buildAsync()
        controllerFuture = future
        future.addListener({
            val mediaController = runCatching { future.get() }.getOrNull()
            if (mediaController == null) {
                showError("Could not start playback")
                return@addListener
            }
            controller = mediaController
            playerView.player = mediaController
            observe(mediaController)
            startPlayback(mediaController, film)
        }, ContextCompat.getMainExecutor(this))
    }

    private fun startPlayback(player: MediaController, film: Film) {
        val savedRendition = runCatching {
            dev.varun.thirai.download.DownloadRepository(this).completedRendition(film)
        }.getOrNull()
        val item = PlaybackService.mediaItemFor(film, savedRendition)
        val current = player.currentMediaItem
        if (current == null || current.mediaId != item.mediaId) {
            player.setMediaItem(item)
            player.prepare()
        }
        player.playWhenReady = true
    }

    private fun observe(player: Player) {
        player.addListener(object : Player.Listener {
            override fun onPlaybackStateChanged(playbackState: Int) {
                buffering.visibility =
                    if (playbackState == Player.STATE_BUFFERING) View.VISIBLE else View.GONE
                if (playbackState == Player.STATE_READY) hideError()
            }

            override fun onPlayerError(error: PlaybackException) {
                buffering.visibility = View.GONE
                showError(friendly(error))
            }

            override fun onIsPlayingChanged(isPlaying: Boolean) {
                if (isPlaying) hideError()
            }

            override fun onTracksChanged(tracks: Tracks) = Unit
        })
    }

    /**
     * Translates a PlaybackException into advice a person can act on. The
     * common cases on a phone are: no network, the host blocking the request,
     * and a codec the device does not support.
     */
    private fun friendly(error: PlaybackException): String = when (error.errorCode) {
        PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_FAILED,
        PlaybackException.ERROR_CODE_IO_NETWORK_CONNECTION_TIMEOUT ->
            "No connection to the archive. Check your internet and try again.\n\nIf you downloaded this film, turn off mobile data and it will play from storage."
        PlaybackException.ERROR_CODE_IO_BAD_HTTP_STATUS,
        PlaybackException.ERROR_CODE_IO_INVALID_HTTP_CONTENT_TYPE ->
            "The host refused this stream. Open the film's licence page to check it is still available."
        PlaybackException.ERROR_CODE_DECODING_FORMAT_UNSUPPORTED,
        PlaybackException.ERROR_CODE_DECODER_INIT_FAILED ->
            "This phone's video decoder cannot play this print. Try another film or a different quality."
        else -> "Playback stopped: ${error.errorCodeName}"
    }

    private fun showError(message: String) {
        errorText.text = message
        errorPanel.visibility = View.VISIBLE
    }

    private fun hideError() {
        errorPanel.visibility = View.GONE
    }

    // ---------------------------------------------------------------------
    // Tracks (quality + subtitles)
    // ---------------------------------------------------------------------

    private fun showTrackDialog() {
        val player = controller ?: return
        if (!player.isCommandAvailable(Player.COMMAND_GET_TRACKS)) return
        TrackSelectionDialogBuilder(this, "Quality & subtitles", player, C.TRACK_TYPE_VIDEO)
            .setAllowAdaptiveSelections(true)
            .build()
            .show()

        TrackSelectionDialogBuilder(this, "Subtitles", player, C.TRACK_TYPE_TEXT)
            .setShowDisableOption(true)
            .setAllowAdaptiveSelections(false)
            .build()
            .show()
    }

    // ---------------------------------------------------------------------
    // Picture-in-picture, orientation, immersive
    // ---------------------------------------------------------------------

    private fun enterPip() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            toast("Picture-in-picture needs Android 8 or newer")
            return
        }
        val player = controller ?: return
        val paramsBuilder = PictureInPictureParams.Builder()
            .setAspectRatio(Rational(16, 9))
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            paramsBuilder.setSeamlessResizeEnabled(true)
        }
        val params: PictureInPictureParams = paramsBuilder.build()
        val entered = runCatching { enterPictureInPictureMode(params) }.getOrDefault(false)
        if (!entered) {
            toast("This device does not support picture-in-picture")
        }
    }

    private fun toggleOrientation() {
        requestedOrientation =
            if (resources.configuration.orientation == Configuration.ORIENTATION_LANDSCAPE) {
                ActivityInfo.SCREEN_ORIENTATION_PORTRAIT
            } else {
                ActivityInfo.SCREEN_ORIENTATION_SENSOR_LANDSCAPE
            }
    }

    private fun enterImmersive() {
        window.decorView.systemUiVisibility =
            View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY or
                View.SYSTEM_UI_FLAG_FULLSCREEN or
                View.SYSTEM_UI_FLAG_HIDE_NAVIGATION or
                View.SYSTEM_UI_FLAG_LAYOUT_STABLE or
                View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN or
                View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION
    }

    override fun onUserLeaveHint() {
        super.onUserLeaveHint()
        // Home button during playback -> continue in a floating window.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && !isInPip) {
            enterPip()
        }
    }

    override fun onPictureInPictureModeChanged(
        isInPictureInPictureMode: Boolean,
        newConfig: Configuration,
    ) {
        super.onPictureInPictureModeChanged(isInPictureInPictureMode, newConfig)
        isInPip = isInPictureInPictureMode
        if (isInPictureInPictureMode) {
            playerView.useController = false
            titleOverlay.visibility = View.GONE
        } else {
            playerView.useController = true
            titleOverlay.visibility = View.VISIBLE
        }
    }

    override fun onConfigurationChanged(newConfig: Configuration) {
        super.onConfigurationChanged(newConfig)
        enterImmersive()
    }

    // ---------------------------------------------------------------------
    // Lifecycle
    // ---------------------------------------------------------------------

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putString(STATE_FILM_ID, filmId)
        outState.putLong(STATE_POSITION, controller?.currentPosition ?: 0L)
    }

    // onPause/onStop intentionally do nothing to the player: the playback
    // service owns it, which is what keeps audio running when the user leaves
    // this screen, locks the phone or enters picture-in-picture.

    override fun onDestroy() {
        playerView.player = null
        controllerFuture?.let { MediaController.releaseFuture(it) }
        controllerFuture = null
        controller = null
        super.onDestroy()
    }

    private fun toast(text: String) = Toast.makeText(this, text, Toast.LENGTH_SHORT).show()

    private fun dp(value: Int): Int =
        (value * resources.displayMetrics.density).toInt()

    companion object {
        const val EXTRA_FILM_ID = "dev.varun.thirai.extra.FILM_ID"
        const val EXTRA_PIP_HINT = "dev.varun.thirai.extra.PIP_HINT"
        private const val STATE_FILM_ID = "state.film_id"
        private const val STATE_POSITION = "state.position"
        private const val MATCH = ViewGroup.LayoutParams.MATCH_PARENT
        private const val WRAP = ViewGroup.LayoutParams.WRAP_CONTENT

        fun intentFor(context: Context, film: Film, fromDownload: Boolean = false): Intent =
            Intent(context, PlayerActivity::class.java)
                .putExtra(EXTRA_FILM_ID, film.id)
                .putExtra(EXTRA_PIP_HINT, fromDownload)
    }
}
