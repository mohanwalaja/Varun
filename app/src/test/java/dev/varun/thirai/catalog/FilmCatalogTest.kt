package dev.varun.thirai.catalog

import dev.varun.thirai.catalog.FilmCatalog.encodePathSegment
import dev.varun.thirai.model.Genre
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

/**
 * The catalogue is the app's allow-list, so these tests guard the properties
 * that make it legitimate and playable: every entry is pinned to a real file,
 * carries a licence and a verifiable source, and its URL is built from those.
 */
class FilmCatalogTest {

    @Test
    fun everyFilmHasALicenceAndSource() {
        for (film in FilmCatalog.films) {
            assertTrue("${film.title} needs a licence", film.license.isNotBlank())
            assertTrue("${film.title} needs a source", film.sourceUrl.startsWith("https://archive.org/details/"))
            assertTrue("${film.title} needs a file name", film.fileName.isNotBlank())
            assertTrue("${film.title} needs a poster id", film.archiveId.isNotBlank())
            assertTrue("${film.title} needs a synopsis", film.synopsis.length > 40)
        }
    }

    @Test
    fun publicDomainEntriesAreOldEnoughForIndia() {
        // The Indian Copyright Act gives 60 years of protection after
        // publication, so anything published before 1966 is public domain in
        // India as of 2026. Entries claiming public domain must satisfy it.
        val cutoff = 2026 - 60
        for (film in FilmCatalog.films) {
            if (film.license.startsWith("Public domain")) {
                assertTrue("${film.title} (${film.year}) is not old enough", film.year < cutoff)
            }
        }
    }

    @Test
    fun creativeCommonsEntriesCarryALicenceName() {
        for (film in FilmCatalog.films) {
            if (film.license.startsWith("CC ")) {
                assertTrue(
                    "${film.title} licence must name the deed",
                    film.license.contains("BY-NC"),
                )
            }
        }
    }

    @Test
    fun posterUrlsUseTheArchiveImageService() {
        val film = FilmCatalog.films.first()
        assertEquals(
            "https://archive.org/services/img/${film.archiveId}",
            FilmCatalog.posterUrl(film),
        )
    }

    @Test
    fun streamUrlsAreHttpsAndEncodeTheFileName() {
        val film = FilmCatalog.films.first { it.fileName.contains(' ') }
        val url = FilmCatalog.streamUrl(film)
        assertTrue(url.startsWith("https://archive.org/download/"))
        assertFalse("spaces must be encoded", url.contains(' '))
        assertTrue("file name must be encoded", url.contains("%20"))
        // The archive id itself is a path segment; it must survive unchanged.
        assertTrue(url.contains(film.archiveId))
    }

    @Test
    fun encodePathSegmentKeepsUnreservedCharacters() {
        assertEquals("Kadhalal-Naan_Master.Print~1.mp4", encodePathSegment("Kadhalal-Naan_Master.Print~1.mp4"))
        assertEquals("%40SIVAJIMOVIES%20Parasakthi%201952.mp4", encodePathSegment("@SIVAJIMOVIES Parasakthi 1952.mp4"))
        assertEquals("%2F", encodePathSegment("/"))
        assertEquals("%E0%AE%A4%E0%AE%AE%E0%AE%BF%E0%AE%B4", encodePathSegment("தமிழ"))
    }

    @Test
    fun idsAreUniqueAndResolvable() {
        val ids = FilmCatalog.films.map { it.id }
        assertEquals(ids.size, ids.distinct().size)
        for (id in ids) assertNotNull(FilmCatalog.film(id))
        assertNull(FilmCatalog.film("not-a-film"))
    }

    @Test
    fun searchMatchesTitlePersonYearAndGenre() {
        assertEquals(listOf("Thiruvilayadal"), FilmCatalog.search("thiruvilayadal").map { it.title })
        assertTrue(FilmCatalog.search("sivaji").isNotEmpty())
        assertTrue(FilmCatalog.search("1965").any { it.year == 1965 })
        assertTrue(FilmCatalog.search("devotional").isNotEmpty())
        assertTrue(FilmCatalog.search("").isNotEmpty())
        assertTrue(FilmCatalog.search("zzzz-no-such-film").isEmpty())
    }

    @Test
    fun genreFilterIsAPureSubset() {
        val shorts = FilmCatalog.byGenre(Genre.SHORT_FILM)
        assertTrue(shorts.isNotEmpty())
        assertTrue(shorts.all { Genre.SHORT_FILM in it.genres })
        assertEquals(FilmCatalog.films.size, FilmCatalog.byGenre("").size)
    }

    @Test
    fun everyRenditionIsAPlayableFileThatFitsOnAPhone() {
        // Video files come from the host's real listing; the two largest
        // (an 8.3 GB 1080p master and a 3.4 GB 1080p short) are deliberately
        // the top option, so cap at 16 GB rather than 4 GB.
        val cap = 16L * 1024 * 1024 * 1024
        for (film in FilmCatalog.films) {
            assertTrue("${film.title} has no renditions", film.allRenditions.isNotEmpty())
            for (rendition in film.allRenditions) {
                assertTrue("${film.title} rendition name", rendition.fileName.isNotBlank())
                assertTrue("${film.title} ${rendition.label} size", rendition.sizeBytes in 1..cap)
                assertTrue("${film.title} ${rendition.label} label", rendition.label.isNotBlank())
            }
            assertEquals(
                "the primary file must be the best rendition",
                film.best.fileName,
                film.allRenditions.first().fileName,
            )
        }
    }

    @Test
    fun qualityPickerNeverExceedsTheRequestedHeight() {
        // "Data saver" asks for 480p; a 1080p-only film must still return its
        // file (it cannot invent a smaller one) rather than nothing.
        for (film in FilmCatalog.films) {
            val chosen = film.renditionFor(480)
            assertTrue("${film.title} picked a file above 480p", chosen.height <= 480 || chosen.height == 0)
            assertEquals("a cap above every rendition must pick the best", film.best, film.renditionFor(4320))
            assertEquals("no cap must pick the best", film.best, film.renditionFor(Int.MAX_VALUE))
        }
        // Multi-quality films must actually offer a cheaper option.
        val kadhalal = FilmCatalog.film("kadhalal-naan-2021")!!
        assertTrue("480p must be lighter than 1080p", kadhalal.renditionFor(480).sizeBytes < kadhalal.best.sizeBytes)
    }

    @Test
    fun everyFilmFitsInOnePlayableUrl() {
        for (film in FilmCatalog.films) {
            for (rendition in film.allRenditions) {
                val url = FilmCatalog.streamUrl(film, rendition)
                assertTrue("$url must be https", url.startsWith("https://archive.org/download/"))
                assertFalse("$url must not contain a raw space", url.contains(' '))
                assertTrue("${film.title} url must name the file", url.endsWith(".mp4") || url.endsWith(".ogv") || url.endsWith(".mkv") || url.endsWith(".mp3"))
            }
        }
    }
}
