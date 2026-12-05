package dev.varun.thirai.model

/**
 * A film that Thirai is allowed to stream and download.
 *
 * Every entry in the bundled catalogue is either
 *  - public domain in India (works published more than 60 years ago — the term
 *    in the Indian Copyright Act 1957 as amended in 2012), or
 *  - explicitly published under a Creative Commons licence that permits
 *    redistribution, as recorded in the Internet Archive item's metadata.
 *
 * Ownership of a legitimate copy is the ground rule for "download for offline
 * viewing", which is why every entry carries a resolvable [sourceUrl] and a
 * [license] label shown in the UI.
 */
data class Film(
    /** Stable id used for download requests, history rows and favourites. */
    val id: String,
    val title: String,
    val year: Int,
    val director: String,
    val cast: List<String>,
    val synopsis: String,
    /** Human readable licence, e.g. "Public domain (India)". */
    val license: String,
    /** Where the film and its licence can be verified. */
    val sourceUrl: String,
    /** Internet Archive item identifier (used to derive poster + stream URLs). */
    val archiveId: String,
    /**
     * File name inside the archive item. Percent-encoded segments are joined
     * when building the download URL, so keep the raw name here.
     */
    val fileName: String,
    /** Size of [fileName] in bytes, as listed by the Internet Archive. */
    val sizeBytes: Long,
    /** Runtime in seconds (0 when unknown). */
    val durationSeconds: Long,
    /** Spoken language of the print. */
    val language: String,
    val genres: List<String>,
    /** True when the archive item also publishes an English subtitle track. */
    val hasSubtitles: Boolean,
    /** Short editorial line shown on the poster card. */
    val tagline: String,
) {
    val isSampler: Boolean get() = genres.contains(Genre.SHORT_FILM)
}

/** Genre labels. Kept as constants so filtering and chips share one vocabulary. */
object Genre {
    const val CLASSIC = "Classic"
    const val DRAMA = "Drama"
    const val DEVOTIONAL = "Devotional"
    const val COMEDY = "Comedy"
    const val ACTION = "Action"
    const val MYTHOLOGY = "Mythology"
    const val MYSTERY = "Mystery"
    const val SHORT_FILM = "Short film"
    const val INDEPENDENT = "Independent"
    const val DOCUMENTARY = "Documentary"

    val all: List<String> = listOf(
        CLASSIC, DRAMA, DEVOTIONAL, COMEDY, ACTION, MYTHOLOGY, MYSTERY, SHORT_FILM,
        INDEPENDENT, DOCUMENTARY,
    )
}
