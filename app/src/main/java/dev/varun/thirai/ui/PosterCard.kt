package dev.varun.thirai.ui

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.Shader
import android.view.Gravity
import android.view.View
import android.widget.FrameLayout
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.TextView
import androidx.media3.exoplayer.offline.Download
import dev.varun.thirai.R
import dev.varun.thirai.catalog.FilmCatalog
import dev.varun.thirai.download.DownloadRepository
import dev.varun.thirai.model.Film
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import kotlin.math.min

/**
 * A poster tile for the film grid.
 *
 * Posters are fetched from the Internet Archive's image service with a shared,
 * memory-capped loader. Until (or instead of) a bitmap, the tile shows a
 * generated title card, so the grid never looks broken offline.
 */
class PosterCard(context: Context) : FrameLayout(context) {

    private val posterView = ImageView(context)
    private val scrimView = View(context)
    private val badges = LinearLayout(context)
    private val titleView: TextView
    private val metaView: TextView
    private val licenseView: TextView

    init {
        clipToOutline = true
        outlineProvider = object : android.view.ViewOutlineProvider() {
            override fun getOutline(view: View, outline: android.graphics.Outline) {
                outline.setRoundRect(0, 0, view.width, view.height, Ui.radius(context, 16))
            }
        }
        background = Ui.rounded(Ui.SURFACE, 16, context)

        posterView.layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT)
        posterView.scaleType = ImageView.ScaleType.CENTER_CROP
        addView(posterView)

        scrimView.layoutParams = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.MATCH_PARENT)
        scrimView.background = GradientDrawableVertical(
            intArrayOf(Color.TRANSPARENT, 0x66000000, 0xF0120F1A.toInt()),
            floatArrayOf(0.35f, 0.62f, 1f),
        )
        addView(scrimView)

        badges.orientation = LinearLayout.HORIZONTAL
        badges.gravity = Gravity.TOP or Gravity.START
        val badgeParams = LayoutParams(LayoutParams.WRAP_CONTENT, LayoutParams.WRAP_CONTENT)
        badgeParams.setMargins(Ui.dp(context, 8), Ui.dp(context, 8), 0, 0)
        badges.layoutParams = badgeParams
        addView(badges)

        val info = Ui.column(context).apply {
            gravity = Gravity.BOTTOM
            setPadding(Ui.dp(context, 12), 0, Ui.dp(context, 12), Ui.dp(context, 12))
        }
        titleView = Ui.text(context, "", 15f, Ui.ON_BG, bold = true).apply {
            maxLines = 2
            ellipsize = android.text.TextUtils.TruncateAt.END
        }
        metaView = Ui.text(context, "", 11f, Ui.ON_BG_MUTED)
        licenseView = Ui.tinyLabel(context, "", Ui.ACCENT).apply {
            maxLines = 1
            ellipsize = android.text.TextUtils.TruncateAt.END
        }
        info.addView(titleView)
        info.addView(metaView)
        info.addView(licenseView)
        val infoParams = LayoutParams(LayoutParams.MATCH_PARENT, LayoutParams.WRAP_CONTENT)
        infoParams.gravity = Gravity.BOTTOM
        info.layoutParams = infoParams
        addView(info)

        // Ask for a translucent tile with a fixed aspect ratio (2:3 poster).
        layoutParams = LinearLayout.LayoutParams(
            Ui.dp(context, 148),
            Ui.dp(context, 222),
        ).also {
            it.marginEnd = Ui.dp(context, 10)
            it.bottomMargin = Ui.dp(context, 4)
        }
    }

    fun bind(film: Film, download: Download?, onClick: () -> Unit) {
        titleView.text = film.title
        metaView.text = "${film.year} · ${film.language}"
        licenseView.text = shortLicense(film)
        setOnClickListener { onClick() }

        badges.removeAllViews()
        if (film.durationSeconds > 30 * 60) {
            badges.addView(badge(DownloadRepository.durationText(film.durationSeconds), Ui.SURFACE_HIGH))
        }
        when (download?.state) {
            Download.STATE_COMPLETED -> badges.addView(badge("Saved", Ui.OK))
            Download.STATE_DOWNLOADING ->
                badges.addView(badge(DownloadRepository.progressText(download), Ui.ACCENT_DEEP))
            Download.STATE_QUEUED, Download.STATE_STOPPED ->
                badges.addView(badge("Queued", Ui.ACCENT_DEEP))
            Download.STATE_FAILED -> badges.addView(badge("Failed", Ui.DANGER))
            else -> Unit
        }
        if (film.hasSubtitles) {
            badges.addView(badge("CC", Ui.SURFACE_HIGH))
        }

        val tag = FilmCatalog.posterUrl(film)
        posterView.tag = tag
        posterView.setImageBitmap(
            PosterLoader.load(context, tag, film) { bitmap ->
                if (posterView.tag == tag) posterView.setImageBitmap(bitmap)
            },
        )
    }

    private fun shortLicense(film: Film): String =
        when {
            film.license.startsWith("Public domain") -> "Public domain · free to keep"
            film.license.startsWith("CC BY-NC-SA") -> "CC BY-NC-SA · free to keep"
            film.license.startsWith("CC BY-NC-ND") -> "CC BY-NC-ND · free to stream"
            else -> film.license
        }

    private fun badge(label: String, color: Int): TextView =
        TextView(context).apply {
            text = label
            textSize = 10f
            setTextColor(if (color == Ui.ACCENT_DEEP || color == Ui.OK) Ui.ON_BG else Ui.ON_BG)
            setPadding(Ui.dp(context, 7), Ui.dp(context, 3), Ui.dp(context, 7), Ui.dp(context, 3))
            background = Ui.rounded(0xE6000000.toInt(), 20, context, strokeColor = color)
            layoutParams = LinearLayout.LayoutParams(
                LinearLayout.LayoutParams.WRAP_CONTENT,
                LinearLayout.LayoutParams.WRAP_CONTENT,
            ).also { it.marginEnd = Ui.dp(context, 4) }
        }

    private class GradientDrawableVertical(
        colors: IntArray,
        positions: FloatArray,
    ) : android.graphics.drawable.Drawable() {
        private val paint = Paint().apply {
            shader = LinearGradient(
                0f, 0f, 0f, 1f,
                colors, positions, Shader.TileMode.CLAMP,
            )
        }

        override fun draw(canvas: Canvas) {
            paint.shader = LinearGradient(
                0f, 0f, 0f, bounds.height().toFloat(),
                colors, positions, Shader.TileMode.CLAMP,
            )
            canvas.drawRect(bounds, paint)
        }

        private val colors = colors
        private val positions = positions
        override fun setAlpha(alpha: Int) {}
        override fun setColorFilter(colorFilter: android.graphics.ColorFilter?) {}
        @Deprecated("Deprecated in Java")
        override fun getOpacity(): Int = android.graphics.PixelFormat.TRANSLUCENT
    }
}

/**
 * Minimal poster cache: an in-memory LRU keyed by URL plus a generated title
 * card fallback. Deliberately does not use a network image library so the APK
 * stays small and there is no third-party image fetcher in the ad-free claim.
 */
object PosterLoader {

    private val executor = Executors.newFixedThreadPool(3)
    private val cache = object : LinkedHashMap<String, Bitmap>(48, 0.75f, true) {
        override fun removeEldestEntry(eldest: MutableMap.MutableEntry<String, Bitmap>): Boolean =
            size > 40
    }

    /**
     * Returns the poster for [film]: a cached bitmap when available, otherwise
     * a generated title card immediately plus a background fetch that calls
     * [onLoaded] on the main thread once the real poster arrives.
     */
    fun load(context: Context, url: String, film: Film, onLoaded: (Bitmap) -> Unit): Bitmap {
        synchronized(cache) { cache[url]?.let { return it } }
        val placeholder = titleCard(film)
        executor.execute {
            val bitmap = runCatching { fetch(url) }.getOrNull() ?: return@execute
            synchronized(cache) { cache[url] = bitmap }
            android.os.Handler(android.os.Looper.getMainLooper()).post { onLoaded(bitmap) }
        }
        return placeholder
    }

    private fun fetch(url: String): Bitmap? {
        val connection = (URL(url).openConnection() as HttpURLConnection).apply {
            connectTimeout = 8_000
            readTimeout = 10_000
            instanceFollowRedirects = true
        }
        return connection.inputStream.use { stream ->
            val options = BitmapFactory.Options().apply { inSampleSize = 2 }
            BitmapFactory.decodeStream(stream, null, options)
        }
    }

    /**
     * Renders a deterministic title card: the film's initial on a maroon/gold
     * panel. Used offline and while the poster downloads.
     */
    fun titleCard(film: Film): Bitmap {
        val width = 480
        val height = 720
        val bitmap = Bitmap.createBitmap(width, height, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)
        val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Ui.ACCENT_DEEP }
        canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), bgPaint)
        val glow = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = android.graphics.RadialGradient(
                width / 2f, height * 0.38f, width * 0.75f,
                intArrayOf(0x33F2B632, 0x007A1F2B), null, Shader.TileMode.CLAMP,
            )
        }
        canvas.drawRect(0f, 0f, width.toFloat(), height.toFloat(), glow)
        val initial = film.title.trim().firstOrNull()?.uppercaseChar()?.toString() ?: "T"
        val letterPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = 0xFFF2B632.toInt()
            textSize = 300f
            textAlign = Paint.Align.CENTER
            typeface = android.graphics.Typeface.create("serif", android.graphics.Typeface.BOLD)
        }
        val letterY = height * 0.44f - (letterPaint.descent() + letterPaint.ascent()) / 2
        canvas.drawText(initial, width / 2f, letterY, letterPaint)

        val titlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = 0xFFF6EFE3.toInt()
            textSize = 40f
            textAlign = Paint.Align.CENTER
            typeface = android.graphics.Typeface.create("sans-serif", android.graphics.Typeface.BOLD)
        }
        val title = if (film.title.length > 18) film.title.take(17) + "…" else film.title
        canvas.drawText(title, width / 2f, height * 0.72f, titlePaint)

        val yearPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = 0xFFA79FB8.toInt()
            textSize = 30f
            textAlign = Paint.Align.CENTER
        }
        canvas.drawText("${film.year} · Tamil", width / 2f, height * 0.78f, yearPaint)
        val frame = Paint(Paint.STROKE).apply {
            color = 0x55F2B632
            strokeWidth = 4f
        }
        canvas.drawRoundRect(
            RectF(16f, 16f, width - 16f, height - 16f), 18f, 18f, frame,
        )
        return bitmap
    }
}
