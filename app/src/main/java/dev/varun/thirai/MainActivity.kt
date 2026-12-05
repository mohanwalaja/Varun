package dev.varun.thirai

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.WindowInsets
import android.widget.FrameLayout
import android.widget.HorizontalScrollView
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.media3.common.util.UnstableApi
import dev.varun.thirai.catalog.FilmCatalog
import dev.varun.thirai.download.DownloadRepository
import dev.varun.thirai.media.MediaStore
import dev.varun.thirai.player.PlayerActivity
import dev.varun.thirai.settings.ThiraiSettings
import dev.varun.thirai.ui.PosterCard
import dev.varun.thirai.ui.Ui
import dev.varun.thirai.model.Film
import dev.varun.thirai.model.Genre
import dev.varun.thirai.model.Rendition

/**
 * The whole app shell: a Library tab with the film grid, a Search tab, a
 * Downloads tab with storage management, and Settings.
 *
 * Chosen as one activity with swap-out content because launching playback is
 * the only navigation that matters; PlayerActivity is separate so video can
 * rotate and enter picture-in-picture cleanly.
 */
@UnstableApi
class MainActivity : ComponentActivity() {

    private lateinit var body: FrameLayout
    private lateinit var nav: LinearLayout
    private lateinit var settings: ThiraiSettings
    private lateinit var downloads: DownloadRepository
    private var tab = TAB_LIBRARY
    private var searchQuery = ""
    private var genre: String = ""
    private var downloadListener: androidx.media3.exoplayer.offline.DownloadManager.Listener? = null
    private var pendingWelcome = false

    private val notificationPermission =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        MediaStore.init(this)
        settings = ThiraiSettings(this)
        downloads = DownloadRepository(this)
        buildShell()
        askForNotifications()
        pendingWelcome = savedInstanceState == null &&
            intent.action != ACTION_OPEN_DOWNLOADS &&
            !settings.hasAcceptedTerms
        if (intent.action == ACTION_OPEN_DOWNLOADS) {
            selectTab(TAB_DOWNLOADS)
        } else {
            selectTab(TAB_LIBRARY)
        }
        startWatchingDownloads()
    }

    override fun onResume() {
        super.onResume()
        startWatchingDownloads()
        if (::downloads.isInitialized) refreshCurrentTab()
    }

    override fun onStart() {
        super.onStart()
        // Showing the sheet here (not in onCreate) guarantees the activity is
        // visible, which a Dialog window needs.
        if (pendingWelcome) {
            pendingWelcome = false
            showWelcome()
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        if (intent.action == ACTION_OPEN_DOWNLOADS) selectTab(TAB_DOWNLOADS)
    }

    // ---------------------------------------------------------------------
    // Shell
    // ---------------------------------------------------------------------

    private fun buildShell() {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Ui.BG)
            fitsSystemWindows = true
        }

        body = FrameLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                0,
                1f,
            )
        }
        root.addView(body)

        nav = Ui.row(this).apply {
            setBackgroundColor(Ui.SURFACE)
            setPadding(Ui.dp(this@MainActivity, 6), Ui.dp(this@MainActivity, 6),
                Ui.dp(this@MainActivity, 6), Ui.dp(this@MainActivity, 6))
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                Ui.dp(this@MainActivity, 64),
            )
        }
        root.addView(nav)

        setContentView(root)
        buildNav()
    }

    private fun buildNav() {
        nav.removeAllViews()
        val items = listOf(
            TAB_LIBRARY to "Library",
            TAB_SEARCH to "Search",
            TAB_DOWNLOADS to "Downloads",
            TAB_SETTINGS to "Settings",
        )
        for ((id, label) in items) {
            val item = Ui.column(this).apply {
                gravity = Gravity.CENTER
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.MATCH_PARENT, 1f)
                isClickable = true
                setOnClickListener { selectTab(id) }
            }
            val iconView = TextView(this).apply {
                text = when (label) {
                    "Library" -> "▶"
                    "Search" -> "⌕"
                    "Downloads" -> "⤓"
                    else -> "⚙"
                }
                textSize = 19f
                gravity = Gravity.CENTER
                setTextColor(if (tab == id) Ui.ACCENT else Ui.ON_BG_MUTED)
            }
            val labelView = Ui.text(
                this,
                label,
                11f,
                if (tab == id) Ui.ACCENT else Ui.ON_BG_MUTED,
                bold = tab == id,
            )
            item.addView(iconView)
            item.addView(labelView)
            nav.addView(item)
        }
    }

    private fun selectTab(id: Int) {
        tab = id
        buildNav()
        when (id) {
            TAB_LIBRARY -> showLibrary()
            TAB_SEARCH -> showSearch()
            TAB_DOWNLOADS -> showDownloads()
            TAB_SETTINGS -> showSettings()
        }
    }

    private fun setBody(content: View) {
        body.removeAllViews()
        body.addView(content)
        content.alpha = 0f
        content.animate().alpha(1f).setDuration(160).start()
    }

    private fun scrollColumn(): Pair<ScrollView, LinearLayout> {
        val column = Ui.column(this).apply {
            setPadding(Ui.dp(this@MainActivity, 16), Ui.dp(this@MainActivity, 16),
                Ui.dp(this@MainActivity, 16), Ui.dp(this@MainActivity, 24))
        }
        val scroll = ScrollView(this).apply {
            isFillViewport = true
            addView(column)
        }
        return scroll to column
    }

    // ---------------------------------------------------------------------
    // Library
    // ---------------------------------------------------------------------

    private fun showLibrary() {
        val (scroll, column) = scrollColumn()

        column.addView(Ui.tinyLabel(this, "THIRAI · TAMIL CINEMA, KEPT FREE"))
        column.addView(Ui.text(this, "Watch freely.\nKeep it offline.", 30f, Ui.ON_BG, bold = true)
            .apply { setPadding(0, Ui.dp(this@MainActivity, 6), 0, Ui.dp(this@MainActivity, 8)) })
        column.addView(Ui.text(
            this,
            "Public-domain and openly licensed Tamil films. Stream in HD, download for offline viewing, no ads.",
            13f,
            Ui.ON_BG_MUTED,
        ))
        column.addView(Ui.spacer(this, 16))

        column.addView(heroCard())

        column.addView(Ui.spacer(this, 18))
        column.addView(Ui.tinyLabel(this, "BROWSE"))
        val chips = HorizontalScrollView(this).apply { isHorizontalScrollBarEnabled = false }
        val chipRow = Ui.row(this).apply {
            setPadding(0, Ui.dp(this@MainActivity, 8), Ui.dp(this@MainActivity, 16), Ui.dp(this@MainActivity, 8))
        }
        chipRow.addView(Ui.chip(this, "All", genre.isEmpty()) { genre = ""; showLibrary() })
        for (g in FilmCatalog.films.flatMap { it.genres }.distinct().sorted()) {
            if (g == Genre.SHORT_FILM) continue
            chipRow.addView(Ui.chip(this, g, genre == g) { genre = g; showLibrary() })
        }
        chips.addView(chipRow)
        column.addView(chips)

        val films = FilmCatalog.byGenre(genre)
        val rows = films.chunked(2)
        column.addView(Ui.tinyLabel(this, "${films.size} FILMS · ALL FREE TO STREAM"))
        column.addView(Ui.spacer(this, 8))
        for (chunk in rows) {
            val row = Ui.row(this).apply {
                setPadding(0, Ui.dp(this@MainActivity, 6), 0, Ui.dp(this@MainActivity, 6))
            }
            for (film in chunk) {
                row.addView(PosterCard(this).also { card ->
                    card.bind(film, downloads.downloadOf(film)) { openDetails(film) }
                })
            }
            column.addView(row)
        }

        column.addView(Ui.spacer(this, 16))
        column.addView(licenceFooter())
        setBody(scroll)
    }

    private fun heroCard(): View {
        val featured = FilmCatalog.featured().firstOrNull() ?: return View(this)
        val hero = FrameLayout(this).apply {
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT,
                Ui.dp(this@MainActivity, 188),
            )
            background = Ui.rounded(Ui.ACCENT_DEEP, 22, this@MainActivity)
        }
        val content = Ui.column(this).apply {
            setPadding(Ui.dp(this@MainActivity, 18), Ui.dp(this@MainActivity, 18),
                Ui.dp(this@MainActivity, 18), Ui.dp(this@MainActivity, 16))
            gravity = Gravity.BOTTOM
        }
        content.addView(Ui.tinyLabel(this, "FEATURED · ${featured.year}", Ui.ACCENT))
        content.addView(Ui.text(this, featured.title, 26f, Ui.ON_BG, bold = true))
        content.addView(Ui.text(
            this,
            "${DownloadRepository.durationText(featured.durationSeconds)} · ${featured.director}",
            12f,
            Ui.ON_BG_MUTED,
        ))
        content.addView(Ui.spacer(this, 10))
        val actions = Ui.row(this)
        actions.addView(Ui.button(this, "▶  Play") { play(featured) })
        actions.addView(View(this).also {
            it.layoutParams = LinearLayout.LayoutParams(Ui.dp(this@MainActivity, 8), 0)
        })
        val download = downloads.downloadOf(featured)
        actions.addView(
            Ui.button(
                this,
                if (download?.state == androidx.media3.exoplayer.offline.Download.STATE_COMPLETED) "✓ Offline"
                else "⤓ Download",
                filled = false,
            ) {
                if (download?.state != androidx.media3.exoplayer.offline.Download.STATE_COMPLETED) {
                    downloads.enqueue(featured, settings.allowMobileData)
                    refreshCurrentTab()
                }
            },
        )
        content.addView(actions)
        hero.addView(content)
        return hero
    }

    private fun licenceFooter(): View = Ui.text(
        this,
        "Every title here is public domain in India (published over 60 years ago) or " +
            "published under a Creative Commons licence. Rights holders are credited on each " +
            "film's page; open it to verify before you download.",
        11f,
        Ui.ON_BG_MUTED,
    )

    // ---------------------------------------------------------------------
    // Search
    // ---------------------------------------------------------------------

    private fun showSearch() {
        val (scroll, column) = scrollColumn()
        resultsHostColumn = column
        column.addView(Ui.text(this, "Find a film", 26f, Ui.ON_BG, bold = true)
            .apply { setPadding(0, 0, 0, Ui.dp(this@MainActivity, 10)) })

        val input = android.widget.EditText(this).apply {
            hint = "Title, actor, director, year…"
            setHintTextColor(Ui.ON_BG_MUTED)
            setTextColor(Ui.ON_BG)
            textSize = 15f
            setSingleLine()
            setText(searchQuery)
            background = Ui.rounded(Ui.SURFACE, 24, this@MainActivity, strokeColor = Ui.SURFACE_HIGH)
            setPadding(Ui.dp(this@MainActivity, 18), Ui.dp(this@MainActivity, 12),
                Ui.dp(this@MainActivity, 18), Ui.dp(this@MainActivity, 12))
            addTextChangedListener(object : android.text.TextWatcher {
                override fun afterTextChanged(s: android.text.Editable?) = Unit
                override fun beforeTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) = Unit
                override fun onTextChanged(s: CharSequence?, a: Int, b: Int, c: Int) {
                    searchQuery = s?.toString() ?: ""
                    renderSearchResults(column)
                }
            })
        }
        column.addView(input)
        column.addView(Ui.spacer(this, 14))
        renderSearchResults(column)
        setBody(scroll)
    }

    private var resultsHostColumn: LinearLayout? = null

    private fun renderSearchResults(column: LinearLayout) {
        if (column !== resultsHostColumn) return
        var resultsHost = column.findViewWithTag<LinearLayout>("results")
        if (resultsHost == null) {
            resultsHost = Ui.column(this).apply { tag = "results" }
            column.addView(resultsHost)
        }
        resultsHost.removeAllViews()
        val results = FilmCatalog.search(searchQuery)
        resultsHost.addView(Ui.tinyLabel(this, "${results.size} RESULT${if (results.size == 1) "" else "S"}"))
        resultsHost.addView(Ui.spacer(this, 8))
        if (results.isEmpty()) {
            resultsHost.addView(Ui.text(
                this,
                "No film in the free catalogue matches “$searchQuery”.\n\n" +
                    "Thirai cannot search the wider internet for titles it has no licence to " +
                    "play — that would make it a piracy tool, not a cinema app.",
                13f,
                Ui.ON_BG_MUTED,
            ))
            return
        }
        for (film in results) {
            val row = Ui.row(this).apply {
                setPadding(0, Ui.dp(this@MainActivity, 8), 0, Ui.dp(this@MainActivity, 8))
                isClickable = true
                setOnClickListener { openDetails(film) }
            }
            val poster = PosterCard(this).apply {
                bind(film, downloads.downloadOf(film)) { openDetails(film) }
            }
            poster.layoutParams = LinearLayout.LayoutParams(
                Ui.dp(this@MainActivity, 96),
                Ui.dp(this@MainActivity, 144),
            )
            row.addView(poster)
            val info = Ui.column(this).apply {
                setPadding(Ui.dp(this@MainActivity, 14), 0, 0, 0)
                layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
            }
            info.addView(Ui.text(this, film.title, 17f, Ui.ON_BG, bold = true))
            info.addView(Ui.text(this, "${film.year} · ${film.director}", 12f, Ui.ON_BG_MUTED))
            info.addView(Ui.spacer(this, 6))
            info.addView(Ui.text(this, film.synopsis, 12f, Ui.ON_BG_MUTED).apply { maxLines = 3 })
            info.addView(Ui.spacer(this, 6))
            info.addView(Ui.tinyLabel(this, film.license.split("—").first().trim(), Ui.ACCENT))
            row.addView(info)
            resultsHost.addView(row)
            resultsHost.addView(View(this).apply {
                setBackgroundColor(0x22FFFFFF)
                layoutParams = LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, 1)
            })
        }
    }

    // ---------------------------------------------------------------------
    // Downloads
    // ---------------------------------------------------------------------

    private fun showDownloads() {
        val (scroll, column) = scrollColumn()
        column.addView(Ui.text(this, "Downloads", 26f, Ui.ON_BG, bold = true))
        column.addView(Ui.tinyLabel(
            this,
            "${downloads.entries().count { it.download.state == androidx.media3.exoplayer.offline.Download.STATE_COMPLETED }} SAVED · " +
                "${DownloadRepository.bytesToText(MediaStore.cacheSizeBytes())} ON DISK",
        ))
        column.addView(Ui.spacer(this, 14))
        column.addView(storageCard())
        column.addView(Ui.spacer(this, 14))

        val entries = downloads.entries()
        if (entries.isEmpty()) {
            column.addView(Ui.text(
                this,
                "Nothing saved yet.\n\nOpen any film and tap Download — it keeps going in the " +
                    "background, survives a restart, and plays without a connection.",
                13f,
                Ui.ON_BG_MUTED,
            ))
        }
        for (entry in entries) {
            column.addView(downloadRow(entry))
        }
        column.addView(Ui.spacer(this, 18))
        column.addView(Ui.button(this, "Manage storage", filled = false) { showSettings() })
        setBody(scroll)
    }

    private fun downloadRow(entry: DownloadRepository.Entry): View {
        val download = entry.download
        val completed = download.state == androidx.media3.exoplayer.offline.Download.STATE_COMPLETED
        val box = Ui.column(this).apply {
            setPadding(Ui.dp(this@MainActivity, 14), Ui.dp(this@MainActivity, 12),
                Ui.dp(this@MainActivity, 14), Ui.dp(this@MainActivity, 10))
            background = Ui.rounded(Ui.SURFACE, 16, this@MainActivity)
            layoutParams = Ui.matchWidth(this@MainActivity)
        }
        val top = Ui.row(this)
        top.addView(Ui.text(this, entry.film.title, 16f, Ui.ON_BG, bold = true)
            .apply { layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f) })
        top.addView(Ui.tinyLabel(
            this,
            DownloadRepository.progressText(download),
            if (completed) Ui.OK else Ui.ACCENT,
        ))
        box.addView(top)
        box.addView(Ui.text(
            this,
            "${entry.film.year} · ${entry.rendition.label} · " +
                "${DownloadRepository.bytesToText(download.bytesDownloaded)} of " +
                "${DownloadRepository.bytesToText(download.contentLength)}",
            11f,
            Ui.ON_BG_MUTED,
        ))
        val progress = android.widget.ProgressBar(
            this, null, android.R.attr.progressBarStyleHorizontal,
        ).apply {
            max = 100
            progress = if (completed) 100 else download.percentDownloaded.toInt().coerceAtLeast(0)
            progressTintList = ContextCompat.getColorStateList(this@MainActivity, R.color.accent)
            layoutParams = LinearLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, Ui.dp(this@MainActivity, 4),
            ).also { it.topMargin = Ui.dp(this@MainActivity, 8) }
        }
        box.addView(progress)
        val actions = Ui.row(this).apply { setPadding(0, Ui.dp(this@MainActivity, 8), 0, 0) }
        if (completed) {
            actions.addView(Ui.button(this, "▶  Play offline") {
                startActivity(PlayerActivity.intentFor(this@MainActivity, entry.film, fromDownload = true))
            })
        } else {
            actions.addView(Ui.button(this, "Resume") { downloads.resumeAll(); refreshCurrentTab() })
        }
        actions.addView(View(this).also {
            it.layoutParams = LinearLayout.LayoutParams(Ui.dp(this@MainActivity, 10), 0)
        })
        actions.addView(Ui.button(this, "Remove", filled = false, color = Ui.DANGER) {
            downloads.remove(entry.film, entry.rendition)
            refreshCurrentTab()
        })
        box.addView(actions)
        return box
    }

    private fun storageCard(): View {
        val used = MediaStore.cacheSizeBytes()
        val limit = settings.cacheLimitBytes
        val fraction = if (limit > 0) (used.toFloat() / limit).coerceIn(0f, 1f) else 0f
        val box = Ui.column(this).apply {
            setPadding(Ui.dp(this@MainActivity, 16), Ui.dp(this@MainActivity, 14),
                Ui.dp(this@MainActivity, 16), Ui.dp(this@MainActivity, 14))
            background = Ui.rounded(Ui.SURFACE, 18, this@MainActivity)
        }
        box.addView(Ui.text(this, "Offline storage", 15f, Ui.ON_BG, bold = true))
        box.addView(Ui.spacer(this, 6))
        box.addView(Ui.text(
            this,
            "${DownloadRepository.bytesToText(used)} of ${DownloadRepository.bytesToText(limit)} used",
            12f,
            Ui.ON_BG_MUTED,
        ))
        box.addView(Ui.spacer(this, 8))
        box.addView(android.widget.ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal)
            .apply {
                max = 1000
                progress = (fraction * 1000).toInt()
                progressTintList = ContextCompat.getColorStateList(this@MainActivity, R.color.accent)
                progressBackgroundTintList =
                    ContextCompat.getColorStateList(this@MainActivity, R.color.surface_high)
                layoutParams = LinearLayout.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT, Ui.dp(this@MainActivity, 6),
                )
            })
        box.addView(Ui.spacer(this, 10))
        val actions = Ui.row(this)
        actions.addView(Ui.button(this, "Storage limit", filled = false) { cycleCacheLimit() })
        actions.addView(View(this).also {
            it.layoutParams = LinearLayout.LayoutParams(Ui.dp(this@MainActivity, 10), 0)
        })
        actions.addView(Ui.button(this, "Clear cache", filled = false, color = Ui.DANGER) {
            MediaStore.clearCache()
            refreshCurrentTab()
        })
        box.addView(actions)
        return box
    }

    private fun cycleCacheLimit() {
        val options = longArrayOf(
            2L * 1024 * 1024 * 1024,
            4L * 1024 * 1024 * 1024,
            8L * 1024 * 1024 * 1024,
            16L * 1024 * 1024 * 1024,
        )
        val current = settings.cacheLimitBytes
        val next = options.firstOrNull { it > current } ?: options.first()
        settings.cacheLimitBytes = next
        MediaStore.setCacheMaxBytes(next)
        refreshCurrentTab()
    }

    // ---------------------------------------------------------------------
    // Settings
    // ---------------------------------------------------------------------

    private fun showSettings() {
        val (scroll, column) = scrollColumn()
        column.addView(Ui.text(this, "Settings", 26f, Ui.ON_BG, bold = true))
        column.addView(Ui.spacer(this, 16))

        column.addView(sectionTitle("Downloads"))
        column.addView(toggleRow(
            "Use mobile data",
            "Allow downloads when Wi-Fi is off. Off by default — a classic can be a gigabyte.",
            settings.allowMobileData,
        ) { checked ->
            settings.allowMobileData = checked
        })
        column.addView(infoRow(
            "Storage limit",
            DownloadRepository.bytesToText(settings.cacheLimitBytes) +
                " — oldest films are removed first when the limit is reached.",
        ) { cycleCacheLimit() })
        column.addView(Ui.spacer(this, 8))
        column.addView(sectionTitle("Playback"))
        column.addView(toggleRow(
            "Prefer high quality",
            "Start at the highest resolution the connection sustains; adapt down if it stutters.",
            settings.preferHd,
        ) { settings.preferHd = it })
        column.addView(toggleRow(
            "Show subtitles when available",
            "English subtitles are available on the public-domain classics.",
            settings.subtitlesOn,
        ) { settings.subtitlesOn = it })

        column.addView(Ui.spacer(this, 8))
        column.addView(sectionTitle("About Thirai"))
        column.addView(infoRow("No ads, no tracking", "There is no ad SDK, no analytics and no login in this app."))
        column.addView(infoRow("Content policy", "Only public-domain and Creative Commons films are listed. Read the policy") { openPolicy() })
        column.addView(infoRow("Version", BuildConfig.VERSION_NAME))
        setBody(scroll)
    }

    private fun sectionTitle(label: String): View =
        Ui.tinyLabel(this, label.uppercase()).apply {
            setPadding(0, Ui.dp(this@MainActivity, 10), 0, Ui.dp(this@MainActivity, 8))
        }

    private fun toggleRow(
        title: String,
        subtitle: String,
        checked: Boolean,
        onChange: (Boolean) -> Unit,
    ): View {
        val row = Ui.row(this).apply {
            setPadding(0, Ui.dp(this@MainActivity, 10), 0, Ui.dp(this@MainActivity, 10))
            isClickable = true
        }
        val copy = Ui.column(this).apply {
            layoutParams = LinearLayout.LayoutParams(0, ViewGroup.LayoutParams.WRAP_CONTENT, 1f)
        }
        copy.addView(Ui.text(this, title, 15f, Ui.ON_BG, bold = true))
        copy.addView(Ui.text(this, subtitle, 11f, Ui.ON_BG_MUTED))
        row.addView(copy)
        val toggle = android.widget.Switch(this).apply {
            isChecked = checked
            thumbTintList = ContextCompat.getColorStateList(this@MainActivity, R.color.accent)
            setOnCheckedChangeListener { _, value -> onChange(value) }
        }
        row.addView(toggle)
        row.setOnClickListener { toggle.toggle() }
        return row
    }

    private fun infoRow(title: String, subtitle: String, onTap: (() -> Unit)? = null): View {
        val row = Ui.column(this).apply {
            setPadding(0, Ui.dp(this@MainActivity, 10), 0, Ui.dp(this@MainActivity, 10))
            if (onTap != null) {
                isClickable = true
                setOnClickListener { onTap() }
            }
        }
        row.addView(Ui.text(this, title, 15f, Ui.ON_BG, bold = true))
        row.addView(Ui.text(this, subtitle, 11f, Ui.ON_BG_MUTED))
        return row
    }

    // ---------------------------------------------------------------------
    // Details / welcome / policy dialogs
    // ---------------------------------------------------------------------

    private fun openDetails(film: Film) {
        val sheet = Ui.column(this).apply {
            setPadding(Ui.dp(this@MainActivity, 22), Ui.dp(this@MainActivity, 20),
                Ui.dp(this@MainActivity, 22), Ui.dp(this@MainActivity, 18))
            setBackgroundColor(Ui.SURFACE)
        }
        sheet.addView(Ui.tinyLabel(this, "${film.year} · ${DownloadRepository.durationText(film.durationSeconds)} · ${film.language}", Ui.ACCENT))
        sheet.addView(Ui.text(this, film.title, 24f, Ui.ON_BG, bold = true))
        sheet.addView(Ui.text(this, "Directed by ${film.director}", 12f, Ui.ON_BG_MUTED))
        sheet.addView(Ui.spacer(this, 10))
        sheet.addView(Ui.text(this, film.synopsis, 13f, Ui.ON_BG))
        sheet.addView(Ui.spacer(this, 10))
        sheet.addView(Ui.text(this, "Cast · ${film.cast.joinToString()}", 12f, Ui.ON_BG_MUTED))
        sheet.addView(Ui.spacer(this, 12))
        sheet.addView(Ui.text(this, film.license, 11f, Ui.ACCENT))
        sheet.addView(Ui.spacer(this, 4))
        sheet.addView(Ui.text(this, film.sourceUrl, 10f, Ui.ON_BG_MUTED))
        sheet.addView(Ui.spacer(this, 16))

        // Quality picker. Only files the host actually publishes are listed,
        // with their real byte sizes, so "480p" is never a guess.
        val stored = downloads.completedRendition(film)
        var selected = stored ?: film.best
        sheet.addView(Ui.tinyLabel(this, "QUALITY", Ui.ON_BG_MUTED))
        sheet.addView(Ui.spacer(this, 6))
        val qualityRow = Ui.row(this)
        sheet.addView(qualityRow)

        sheet.addView(Ui.spacer(this, 16))
        val actions = Ui.row(this)
        actions.addView(Ui.button(this, "▶  Play") { play(film) })
        actions.addView(View(this).also {
            it.layoutParams = LinearLayout.LayoutParams(Ui.dp(this@MainActivity, 10), 0)
        })
        val downloadButton = Ui.button(
            this,
            downloadLabel(film, selected),
            filled = false,
        ) { queueDownload(film, selected) }
        actions.addView(downloadButton)
        sheet.addView(actions)

        val chips = mutableListOf<Pair<Rendition, TextView>>()
        for (rendition in film.allRenditions) {
            val hasIt = downloads.downloadOf(film, rendition)?.state ==
                androidx.media3.exoplayer.offline.Download.STATE_COMPLETED
            val chip = Ui.chip(
                this,
                "${rendition.label} · ${DownloadRepository.bytesToText(rendition.sizeBytes)}" +
                    if (hasIt) " ✓" else "",
                selected = rendition == selected,
            ) {}
            chip.setOnClickListener {
                selected = rendition
                for ((r, view) in chips) Ui.setChipSelected(view, r == selected)
                downloadButton.text = downloadLabel(film, selected)
            }
            chips += rendition to chip
            qualityRow.addView(chip)
            qualityRow.addView(View(this).also {
                it.layoutParams = LinearLayout.LayoutParams(Ui.dp(this@MainActivity, 8), 0)
            })
        }

        val progress = downloads.downloadOf(film)
        if (progress != null && progress.state != androidx.media3.exoplayer.offline.Download.STATE_COMPLETED) {
            sheet.addView(Ui.spacer(this, 10))
            sheet.addView(Ui.text(this, DownloadRepository.progressText(progress), 11f, Ui.ON_BG_MUTED))
        }

        val dialog = android.app.Dialog(this).apply {
            requestWindowFeature(android.view.Window.FEATURE_NO_TITLE)
        }
        dialog.setContentView(ScrollView(this).apply { addView(sheet) })
        dialog.window?.apply {
            setBackgroundDrawable(android.graphics.drawable.ColorDrawable(0x00000000))
            setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            setGravity(Gravity.BOTTOM)
        }
        dialog.show()
    }

    private fun downloadLabel(film: Film, rendition: Rendition): String {
        val state = downloads.downloadOf(film, rendition)?.state
        return when (state) {
            androidx.media3.exoplayer.offline.Download.STATE_COMPLETED -> "✓ Saved offline"
            androidx.media3.exoplayer.offline.Download.STATE_DOWNLOADING,
            androidx.media3.exoplayer.offline.Download.STATE_QUEUED,
            androidx.media3.exoplayer.offline.Download.STATE_STOPPED,
            -> "Downloading · ${rendition.label}"
            else -> "⤓ Save ${rendition.label} (${DownloadRepository.bytesToText(rendition.sizeBytes)})"
        }
    }

    private fun queueDownload(film: Film, rendition: Rendition) {
        val state = downloads.downloadOf(film, rendition)?.state
        if (state == androidx.media3.exoplayer.offline.Download.STATE_COMPLETED) {
            toast("Already saved offline at ${rendition.label}")
            return
        }
        downloads.enqueue(film, rendition, settings.allowMobileData)
        toast("Saving ${film.title} · ${rendition.label}")
        refreshCurrentTab()
    }

    private fun toast(message: String) {
        android.widget.Toast.makeText(this, message, android.widget.Toast.LENGTH_SHORT).show()
    }

    private fun showWelcome() {
        val sheet = Ui.column(this).apply {
            setPadding(Ui.dp(this@MainActivity, 24), Ui.dp(this@MainActivity, 26),
                Ui.dp(this@MainActivity, 24), Ui.dp(this@MainActivity, 24))
            setBackgroundColor(Ui.SURFACE)
        }
        sheet.addView(Ui.tinyLabel(this, "WELCOME TO THIRAI", Ui.ACCENT))
        sheet.addView(Ui.text(this, "Tamil cinema, free and offline", 26f, Ui.ON_BG, bold = true))
        sheet.addView(Ui.spacer(this, 10))
        sheet.addView(Ui.text(this, getString(R.string.legal_body), 13f, Ui.ON_BG))
        sheet.addView(Ui.spacer(this, 20))
        sheet.addView(Ui.button(this, "I understand") {
            settings.hasAcceptedTerms = true
            dialogHolder?.dismiss()
            dialogHolder = null
            selectTab(TAB_LIBRARY)
        })
        val dialog = android.app.Dialog(this).apply {
            setCancelable(false)
            requestWindowFeature(android.view.Window.FEATURE_NO_TITLE)
        }
        dialog.setContentView(ScrollView(this).apply { addView(sheet) })
        dialog.window?.apply {
            setBackgroundDrawable(android.graphics.drawable.ColorDrawable(0x00000000))
            setLayout(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.WRAP_CONTENT)
            setGravity(Gravity.BOTTOM)
        }
        dialogHolder = dialog
        dialog.show()
    }

    private var dialogHolder: android.app.Dialog? = null

    private fun openPolicy() {
        val dialog = android.app.AlertDialog.Builder(this)
            .setTitle("Content policy")
            .setMessage(getString(R.string.legal_body))
            .setPositiveButton("Close", null)
            .create()
        dialog.show()
    }

    // ---------------------------------------------------------------------
    // Actions / lifecycle
    // ---------------------------------------------------------------------

    private fun play(film: Film) {
        startActivity(PlayerActivity.intentFor(this, film))
    }

    private fun refreshCurrentTab() {
        when (tab) {
            TAB_DOWNLOADS -> showDownloads()
            TAB_LIBRARY -> showLibrary()
            else -> Unit
        }
    }

    private fun startWatchingDownloads() {
        val listener = object : androidx.media3.exoplayer.offline.DownloadManager.Listener {
            override fun onDownloadChanged(
                downloadManager: androidx.media3.exoplayer.offline.DownloadManager,
                download: androidx.media3.exoplayer.offline.Download,
                finalException: Exception?,
            ) {
                runOnUiThread { refreshCurrentTab() }
            }

            override fun onDownloadRemoved(
                downloadManager: androidx.media3.exoplayer.offline.DownloadManager,
                download: androidx.media3.exoplayer.offline.Download,
            ) {
                runOnUiThread { refreshCurrentTab() }
            }
        }
        downloadListener = listener
        runCatching { downloads.addListener(downloadListener!!) }
    }

    private fun askForNotifications() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) !=
            PackageManager.PERMISSION_GRANTED
        ) {
            notificationPermission.launch(Manifest.permission.POST_NOTIFICATIONS)
        }
    }

    override fun onDestroy() {
        downloadListener?.let { runCatching { downloads.removeListener(it) } }
        super.onDestroy()
    }

    companion object {
        const val ACTION_OPEN_DOWNLOADS = "dev.varun.thirai.action.OPEN_DOWNLOADS"
        private const val TAB_LIBRARY = 0
        private const val TAB_SEARCH = 1
        private const val TAB_DOWNLOADS = 2
        private const val TAB_SETTINGS = 3
    }
}
