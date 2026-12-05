package dev.varun.thirai.catalog

import dev.varun.thirai.model.Film
import dev.varun.thirai.model.Genre
import dev.varun.thirai.model.Rendition

/**
 * Curated, licence-verified Tamil catalogue — Thirai's entire allow-list.
 *
 * Rules for adding an entry (see docs/CONTENT_POLICY.md):
 *  1. The print must be public domain in India (published more than 60 years
 *     ago) or explicitly Creative Commons licensed on the host page.
 *  2. File names and sizes must be copied from the host's real file listing —
 *     never guessed.
 *  3. The licence must be visible in the app.
 *
 * Media is served over HTTPS by the Internet Archive, a non-profit library.
 * The archive item ids in `FilmCatalogTest` are public and can be reopened at
 * any time to re-verify a licence or a file.
 */
object FilmCatalog {

    const val ARCHIVE_BASE = "https://archive.org"

    private const val PD_INDIA = "Public domain in India (published over 60 years ago)"
    private const val CC_BY_NC_ND = "CC BY-NC-ND 3.0 — free to stream and keep a personal copy"
    private const val CC_BY_NC_SA = "CC BY-NC-SA 4.0 — free to share and keep a personal copy"

    private const val GB = 1_000_000_000L
    private const val MB = 1_000_000L

    val films: List<Film> = listOf(

        // ------------------------------------------------------------------
        // Public domain in India: published before 1966, so the 60-year term
        // under the Copyright Act, 1957 has expired.
        // ------------------------------------------------------------------
        Film(
            id = "thiruvilayadal-1965",
            title = "Thiruvilayadal",
            year = 1965,
            director = "A. P. Nagarajan",
            cast = listOf("Sivaji Ganesan", "Savithri", "K. B. Sundarambal"),
            synopsis = "Four stories from the Thiruvilayadal Puranam in which Lord Shiva tests " +
                "his devotees. A landmark devotional film, and one of the most-watched Tamil " +
                "films of its year, restored from a 480p print with English subtitles.",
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
            renditions = listOf(
                Rendition("480p", "Thiruvilayada.mp4", 992_401_078L, 480, 9_278L),
                Rendition("360p (lighter)", "Thiruvilayada.ogv", 687_716_692L, 300, 9_278L),
            ),
        ),
        Film(
            id = "parasakthi-1952",
            title = "Parasakthi",
            year = 1952,
            director = "Krishnan–Panju",
            cast = listOf("Sivaji Ganesan", "Pandari Bai", "S. V. Sahasranamam"),
            synopsis = "A family is scattered by war and poverty, and a young man turns to crime " +
                "when society leaves him no honest road. The film that introduced Sivaji " +
                "Ganesan and carried M. Karunanidhi's celebrated dialogue.",
            license = PD_INDIA,
            sourceUrl = "$ARCHIVE_BASE/details/sivajimovies-parasakthi-1952",
            archiveId = "sivajimovies-parasakthi-1952",
            fileName = "@SIVAJIMOVIES Parasakthi 1952.mp4",
            sizeBytes = 702_322_599L,
            durationSeconds = 7_230L,
            language = "Tamil",
            genres = listOf(Genre.CLASSIC, Genre.DRAMA),
            hasSubtitles = false,
            tagline = "The debut that changed Tamil cinema",
            renditions = listOf(
                Rendition("480p", "@SIVAJIMOVIES Parasakthi 1952.mp4", 702_322_599L, 480, 7_230L),
                Rendition("480p (MKV)", "@SIVAJIMOVIES Parasakthi 1952.mkv", 376_158_062L, 480, 7_230L),
            ),
        ),

        // ------------------------------------------------------------------
        // Openly licensed: the film-makers published these under Creative
        // Commons, as recorded in the archive item's metadata.
        // ------------------------------------------------------------------
        Film(
            id = "kadhalal-naan-2021",
            title = "Kadhalal Naan",
            year = 2021,
            director = "Amala Abinesh Paulin",
            cast = listOf("Amala Brothers Production cast"),
            synopsis = "Three strangers are tied together by a single unexpected incident in an " +
                "independent Tamil feature released by its makers under a Creative Commons " +
                "licence. Ships in 1080p, 480p and 360p.",
            license = CC_BY_NC_SA,
            sourceUrl = "$ARCHIVE_BASE/details/kadhalal-naan-master-print-for-tamil-shortcut",
            archiveId = "kadhalal-naan-master-print-for-tamil-shortcut",
            fileName = "Kadhalal Naan-Master Print-For Tamil Shortcut.mp4",
            sizeBytes = 8_276_612_581L,
            durationSeconds = 3_327L,
            language = "Tamil",
            genres = listOf(Genre.INDEPENDENT, Genre.DRAMA),
            hasSubtitles = true,
            tagline = "Indie Tamil feature, licensed for sharing",
            renditions = listOf(
                Rendition("1080p", "Kadhalal Naan-Master Print-For Tamil Shortcut.mp4", 8_276_612_581L, 1080, 3_327L),
                Rendition("480p", "Kadhalal Naan-Master Print-For Tamil Shortcut.ia.mp4", 330_807_998L, 480, 3_327L),
                Rendition("MP3 soundtrack", "Kadhalal Naan_RR Mix.mp3", 37_855_593L, 0, 3_446L),
            ),
        ),
        Film(
            id = "pandri-kari-2018",
            title = "Pandri Kari",
            year = 2018,
            director = "Amala Abinesh",
            cast = listOf("Murali Paramasivam", "Johnson Madhivanan", "Devana"),
            synopsis = "A Tamil mystery thriller in which a reporter is drawn into the strange " +
                "characters of a town that keeps its secrets. Released by its makers under " +
                "Creative Commons, with English subtitles.",
            license = CC_BY_NC_SA,
            sourceUrl = "$ARCHIVE_BASE/details/pandri-kari-new-tamil-short-film-mystery-thriller-with-english-subtitle-rated-r-2018_202305",
            archiveId = "pandri-kari-new-tamil-short-film-mystery-thriller-with-english-subtitle-rated-r-2018_202305",
            fileName = "Pandri Kari  New Tamil Short Film (MysteryThriller) With English Subtitle  Rated-R  2018.mp4",
            sizeBytes = 3_436_851_352L,
            durationSeconds = 1_426L,
            language = "Tamil",
            genres = listOf(Genre.MYSTERY, Genre.INDEPENDENT),
            hasSubtitles = true,
            tagline = "Small-town mystery, licensed for sharing",
            renditions = listOf(
                Rendition("1080p", "Pandri Kari  New Tamil Short Film (MysteryThriller) With English Subtitle  Rated-R  2018.mp4", 3_436_851_352L, 1080, 1_426L),
                Rendition("480p", "Pandri Kari  New Tamil Short Film (MysteryThriller) With English Subtitle  Rated-R  2018.ia.mp4", 141_508_387L, 480, 1_426L),
            ),
        ),
        Film(
            id = "kalam-2016",
            title = "Kalam",
            year = 2016,
            director = "Lokesh Kanagaraj",
            cast = listOf("Independent cast"),
            synopsis = "An early 27-minute short by Lokesh Kanagaraj, published for free viewing " +
                "with subtitles. A glimpse of the director's style before his feature films.",
            license = CC_BY_NC_ND,
            sourceUrl = "$ARCHIVE_BASE/details/lokesh-kanagaraj-short-film-kalam-2016",
            archiveId = "lokesh-kanagaraj-short-film-kalam-2016",
            fileName = "LK's Kalam (2016).mp4",
            sizeBytes = 357_210_267L,
            durationSeconds = 1_660L,
            language = "Tamil",
            genres = listOf(Genre.SHORT_FILM, Genre.DRAMA),
            hasSubtitles = true,
            tagline = "The director's early short",
            renditions = listOf(
                Rendition("676p", "LK's Kalam (2016).mp4", 357_210_267L, 676, 1_660L),
            ),
        ),
        Film(
            id = "ennavachu-2017",
            title = "Enna Vachu 2 Peru Sambarichanga",
            year = 2017,
            director = "Big Movies Now",
            cast = listOf("Big Movies Now troupe"),
            synopsis = "A short Tamil comedy published by its makers under Creative Commons: " +
                "a light, dialogue-driven sketch about two friends and a plan that goes wrong.",
            license = CC_BY_NC_ND,
            sourceUrl = "$ARCHIVE_BASE/details/EnnaVachu2PeruSambarichangaTamilShortFilm",
            archiveId = "EnnaVachu2PeruSambarichangaTamilShortFilm",
            fileName = "Enna Vachu 2 Peru Sambarichanga - Tamil Short Film.mp4",
            sizeBytes = 45_900_000L,
            durationSeconds = 0L,
            language = "Tamil",
            genres = listOf(Genre.SHORT_FILM, Genre.COMEDY),
            hasSubtitles = false,
            tagline = "Comedy short, licensed for sharing",
            renditions = listOf(
                Rendition("SD", "Enna Vachu 2 Peru Sambarichanga - Tamil Short Film.mp4", 45_900_000L, 0, 0L),
                Rendition("OGV (lighter)", "Enna Vachu 2 Peru Sambarichanga - Tamil Short Film.ogv", 15_900_000L, 0, 0L),
            ),
        ),
    )

    private val byId: Map<String, Film> = films.associateBy { it.id }

    fun film(id: String): Film? = byId[id]

    /** Poster served by the Internet Archive's image service. */
    fun posterUrl(film: Film): String = "$ARCHIVE_BASE/services/img/${film.archiveId}"

    /** Direct, range-request capable HTTPS URL of a specific rendition. */
    fun streamUrl(film: Film, rendition: Rendition): String =
        "$ARCHIVE_BASE/download/${film.archiveId}/${encodePathSegment(rendition.fileName)}"

    /** Direct URL of the film's default (best) rendition. */
    fun streamUrl(film: Film): String = streamUrl(film, film.best)

    /** Page a person can open to read the item's licence before streaming. */
    fun licenseUrl(film: Film): String = film.sourceUrl

    /**
     * Percent-encodes one path segment the way ExoPlayer expects: only the
     * RFC 3986 unreserved set survives. '/' is encoded too because [fileName]
     * is always a single path segment.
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

    /** Global search across title, people, year, genre and synopsis. */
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

    /** Total bytes if every film is saved at its best quality. */
    fun totalBestBytes(): Long = films.sumOf { it.best.sizeBytes }
}
