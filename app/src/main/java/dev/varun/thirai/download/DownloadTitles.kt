package dev.varun.thirai.download

import android.content.Context

/**
 * Remembers the film title for each download id so notifications can say
 * "Ready for offline viewing: Thiruvilayadal" instead of an opaque hash.
 *
 * A tiny SharedPreferences map is enough: the data is per-install, tiny, and
 * read only when a notification is posted.
 */
object DownloadTitles {

    private const val PREFS = "download_titles"

    fun put(context: Context, downloadId: String, title: String) {
        context.applicationContext
            .getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .putString(downloadId, title)
            .apply()
    }

    fun get(context: Context, downloadId: String): String? =
        context.applicationContext
            .getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .getString(downloadId, null)

    fun remove(context: Context, downloadId: String) {
        context.applicationContext
            .getSharedPreferences(PREFS, Context.MODE_PRIVATE)
            .edit()
            .remove(downloadId)
            .apply()
    }
}
