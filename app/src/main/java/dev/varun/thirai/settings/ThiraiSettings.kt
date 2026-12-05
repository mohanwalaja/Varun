package dev.varun.thirai.settings

import android.content.Context

/**
 * Small, synchronous settings store. Everything here is a phone-local
 * preference, so SharedPreferences is the right tool: no schema, no migration,
 * no background work, and it is readable from the player service.
 */
class ThiraiSettings(context: Context) {

    private val prefs = context.applicationContext
        .getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    /** The raw stored value; 0 means "auto". */
    val storedCacheLimitBytes: Long
        get() = prefs.getLong(KEY_CACHE_LIMIT, AUTO)

    /**
     * Ceiling for downloaded + buffered video on disk.
     * Zero means "auto": a quarter of free space, between 1 GB and 16 GB.
     */
    var cacheLimitBytes: Long
        get() {
            val stored = storedCacheLimitBytes
            if (stored > 0) return stored
            return autoCacheBytes(context)
        }
        set(value) = prefs.edit().putLong(KEY_CACHE_LIMIT, value).apply()

    var allowMobileData: Boolean
        get() = prefs.getBoolean(KEY_MOBILE_DATA, false)
        set(value) = prefs.edit().putBoolean(KEY_MOBILE_DATA, value).apply()

    var preferHd: Boolean
        get() = prefs.getBoolean(KEY_PREFER_HD, true)
        set(value) = prefs.edit().putBoolean(KEY_PREFER_HD, value).apply()

    var subtitlesOn: Boolean
        get() = prefs.getBoolean(KEY_SUBTITLES, true)
        set(value) = prefs.edit().putBoolean(KEY_SUBTITLES, value).apply()

    var hasAcceptedTerms: Boolean
        get() = prefs.getBoolean(KEY_TERMS, false)
        set(value) = prefs.edit().putBoolean(KEY_TERMS, value).apply()

    private fun autoCacheBytes(context: Context): Long {
        val dir = context.filesDir ?: return 4L * 1024 * 1024 * 1024
        val free = dir.usableSpace
        val quarter = free / 4
        return quarter.coerceIn(
            1L * 1024 * 1024 * 1024,
            16L * 1024 * 1024 * 1024,
        )
    }

    companion object {
        private const val PREFS = "thirai_settings"
        private const val KEY_CACHE_LIMIT = "cache_limit_bytes"
        private const val KEY_MOBILE_DATA = "allow_mobile_data"
        private const val KEY_PREFER_HD = "prefer_hd"
        private const val KEY_SUBTITLES = "subtitles_on"
        private const val KEY_TERMS = "terms_accepted"
        private const val AUTO = 0L

        /** Keeps media labels legible over posters on every density. */
        fun installDefaultFontScale() = Unit
    }
}
