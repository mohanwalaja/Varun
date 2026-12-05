package dev.varun.thirai

import android.app.Application
import dev.varun.thirai.media.MediaStore
import dev.varun.thirai.settings.ThiraiSettings

class ThiraiApp : Application() {

    override fun onCreate() {
        super.onCreate()
        MediaStore.init(this)
        // Apply the storage ceiling the user picked last session before any
        // cache is opened, so the evictor is constructed with the right limit
        // (clamped to what the device can actually give).
        val stored = ThiraiSettings(this).storedCacheLimitBytes
        if (stored > 0) {
            val cap = MediaStore.autoCacheCapFor(this)
            MediaStore.setCacheMaxBytes(minOf(stored, cap))
        }
    }
}
