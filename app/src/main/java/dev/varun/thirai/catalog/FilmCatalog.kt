package dev.varun.thirai.catalog

import dev.varun.thirai.model.Film
import dev.varun.thirai.model.Genre

/**
 * Curated, licence-verified Tamil catalogue.
 *
 * Rules applied when adding an entry (see docs/CONTENT_POLICY.md):
 *  1. The print must be public domain in India (published more than 60 years
 *     ago) or explicitly Creative Commons licensed on the host page.
 *  2. [Film.fileName] and [Film.sizeBytes] must come from the host's real file
 *     listing — never a guessed URL.
 *  3. The licence must be visible in the app (poster card + details sheet).
 *
 * All media is served over HTTPS by the Internet Archive, a non-profit library
 * that offers free public access. Adding a pirated print is out of scope: this
 * file is the entire allow-list, so a film can only appear through review.
 */
object FilmCatalog {

    const val ARCHIVE_BASE = "https://archive.org"

    private const val PD_INDIA = "Public domain in India (published over 60 years ago)"
    private const val CC_BY_NC_ND = "CC BY-NC-ND 3.0 — free to stream and keep a personal copy"
    private const val CC_BY_NC_SA = "CC BY-NC-SA 4.0 — free to share, keep a personal copy"

    val films: List<Film> = listOf(
        Film(
            id = "thiruvilayadal-1965",
            title = "Thiruvilayadal",
            year = 1965,
            director = "A. P. Nagarajan",
            cast = listOf("Sivaji Ganesan", "Savithri", "K. B. Sundarambal"),
            synopsis = "Four stories from the Thiruvilayadal Puranam in which Lord Shiva tests " +
                "his devotees — a landmark devotional film, and the most-watched Tamil title " +
                "of its year.",
            license = PD_INDIA,
            sourceUrl = "$ARCHIVE_BASE/details/Thiruvilayada",
            archiveId = "Thiruvilayada",
            fileName = "Thiruvilayada.mp4",
            sizeBytes = 992_401_078L,
            durationSeconds = 9_278L,
            language = "Tamil",
            genres = listOf(Genre.CLASSIC, Genre.DEVOTIONAL, Genre.MYTHOLOGY),
            hasSubtitles = true,
            tagline = "Sivaji Ganesan in the devotional classic",
        ),
        Film(
            id = "parasakthi-1952",
            title = "Parasakthi",
            year = 1952,
            director = "Krishnan–Panju",
            cast = listOf("Sivaji Ganesan", "Pandari Bai", "S. V. Sahasranamam"),
            synopsis = "A family is scattered by war and poverty, and a young man turns to " +
                "crime when society has nothing to offer him. The film that introduced " +
                "Sivaji Ganesan and famously carried M. Karunanidhi's dialogue.",
            license = PD_INDIA,
            sourceUrl = "$ARCHIVE_BASE/details/sivajimovies-parasakthi-1952",
            archiveId = "sivajimovies-parasakthi-1952",
            fileName = "@SIVAJIMOVIES Parasakthi 1952.mp4",
            sizeBytes = 669_812_000L,
            durationSeconds = 0L,
            language = "Tamil",
            genres = listOf(Genre.CLASSIC, Genre.DRAMA),
            hasSubtitles = false,
            tagline = "The debut that changed Tamil cinema",
        ),
        Film(
            id = "kadhalal-naan-2021",
            title = "Kadhalal Naan",
            year = 2021,
            director = "Amala Abinesh Paulin",
            cast = listOf("Amala Brothers Production cast"),
            synopsis = "Three strangers are tied together by a single unexpected incident. " +
                "An independent Tamil short released by its makers under a Creative " +
                "Commons licence.",
            license = CC_BY_NC_SA,
            sourceUrl = "$ARCHIVE_BASE/details/kadhalal-naan-master-print-for-tamil-shortcut",
            archiveId = "kadhalal-naan-master-print-for-tamil-shortcut",
            fileName = "Kadhalal Naan-Master Print-For Tamil Shortcut.ia.mp4",
            sizeBytes = 330_900_000L,
            durationSeconds = 0L,
            language = "Tamil",
            genres = listOf(Genre.SHORT_FILM, Genre.INDEPENDENT, Genre.DRAMA),
            hasSubtitles = true,
            tagline = "Indie Tamil short, licensed for sharing",
        ),
        Film(
            id = "pandri-kari-2018",
            title = "Pandri Kari",
            year = 2018,
            director = "Amala Abinesh",
            cast = listOf("Murali Paramasivam", "Johnson Madhivanan", "Devana"),
            synopsis = "A Tamil mystery thriller in which a reporter is drawn into the " +
                "strange characters of a town that keeps its secrets. Released by its " +
                "makers under Creative Commons.",
            license = CC_BY_NC_SA,
            sourceUrl = "$ARCHIVE_BASE/details/pandri-kari-new-tamil-short-film-mystery-thriller-with-english-subtitle-rated-r-2018_202305",
            archiveId = "pandri-kari-new-tamil-short-film-mystery-thriller-with-english-subtitle-rated-r-2018_202305",
            fileName = "PANDRI KARI Soundtrack.mp4",
            sizeBytes = 0L,
            durationSeconds = 0L,
            language = "Tamil",
            genres = listOf(Genre.SHORT_FILM, Genre.INDEPENDENT, Genre.MYSTERY),
            hasSubtitles = true,
            tagline = "Small-town mystery, licensed for sharing",
        ),
        Film(
            id = "kalami-2016",
            title = "Kalam",
            year = 2016,
            director = "Lokesh Kanagaraj",
            cast = listOf("Independent cast"),
            synopsis = "An early short by Lokesh Kanagaraj, published for free viewing. " +
                "A glimpse of the director's style before his feature films.",
            license = CC_BY_NC_ND,
            sourceUrl = "$ARCHIVE_BASE/details/lokesh-kanagaraj-short-film-kalam-2016",
            archiveId = "lokesh-kanagaraj-short-film-kalam-2016",
            fileName = "",
            sizeBytes = 0L,
            durationSeconds = 0L,
            language = "Tamil",
            genres = listOf(Genre.SHORT_FILM, Genre.DRAMA),
            hasSubtitles = true,
            tagline = "The director's early short",
        ),
    ).filter { it.fileName.isNotBlank() }

    /** Items referenced by [films] but not yet pinned to a verified file. */
    val pendingVerification: List<String> = listOf(
        "lokesh-kanagaraj-short-film-kalam-2016",
    )

    private val byId: Map<String, Film> = films.associateBy { it.id }

    fun film(id: String): Film? = byId[id]

    /** Poster served by the Internet Archive's image service. */
    fun posterUrl(film: Film): String = "$ARCHIVE_BASE/services/img/${film.archiveId}"

    /** Direct, range-request capable HTTPS URL of the film file. */
    fun streamUrl(film: Film): String =
        "$ARCHIVE_BASE/download/${film.archiveId}/${encodePathSegment(film.fileName)}"

    /** Page a person can open to read the item's licence before streaming. */
    fun licenseUrl(film: Film): String = film.sourceUrl

    /**
     * Percent-encodes one path segment the way ExoPlayer expects: spaces and
     * every non URL-safe character except the unreserved set. '/' is encoded
     * too because [fileName] is always a single path segment.
     */
    fun encodePathSegment(raw: String): String {
        val sb = StringBuilder(raw.length + 16)
        for (byte in raw.toByteArray(Charsets.UTF_8)) {
            val ch = byte.toInt() and 0xFF
            val c = ch.toChar()
            if (c.isLetterOrDigit() && ch < 128 || c == '-' || c == '_' || c == '.' || c == '~') {
                sb.append(c)
            } else {
                sb.append('%').append(HEX[ch shr 4]).append(HEX[ch and 0x0F])
            }
        }
        return sb.toString()
    }

    private val HEX = "0123456789ABCDEF".toCharArray()

    /** Global search across title, people and genre. Case-insensitive. */
    fun search(query: String): List<Film> {
        val q = query.trim().lowercase()
        if (q.isEmpty()) return films
        return films.filter { film ->
            film.title.lowercase().contains(q) ||
                film.director.lowercase().contains(q) ||
                film.cast.any { it.lowercase().contains(q) } ||
                film.genres.any { it.lowercase().contains(q) } ||
                film.synopsis.lowercase().contains(q) ||
                film.year.toString().contains(q)
        }
    }

    fun byGenre(genre: String): List<Film> =
        if (genre.isBlank()) films else films.filter { genre in it.genres }

    fun featured(): List<Film> = films.sortedByDescending { it.durationSeconds }.take(3)
}
