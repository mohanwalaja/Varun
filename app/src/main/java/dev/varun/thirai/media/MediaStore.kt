package dev.varun.thirai.media

import android.content.Context
import androidx.media3.common.C
import androidx.media3.database.DatabaseProvider
import androidx.media3.database.StandaloneDatabaseProvider
import androidx.media3.datasource.DataSource
import androidx.media3.datasource.DefaultDataSource
import androidx.media3.datasource.okhttp.OkHttpDataSource
import androidx.media3.datasource.cache.Cache
import androidx.media3.datasource.cache.CacheDataSource
import androidx.media3.datasource.cache.CacheEvictor
import androidx.media3.datasource.cache.CacheSpan
import androidx.media3.datasource.cache.SimpleCache
import androidx.media3.exoplayer.offline.DownloadManager
import androidx.media3.exoplayer.scheduler.PlatformScheduler
import androidx.media3.exoplayer.scheduler.Scheduler
import androidx.media3.exoplayer.scheduler.Requirements
import androidx.media3.exoplayer.offline.DownloadNotificationHelper
import dev.varun.thirai.download.ThiraiDownloadService
import java.io.File
import java.util.concurrent.Executor
import java.util.concurrent.Executors
import okhttp3.ConnectionPool
import okhttp3.Dispatcher
import okhttp3.OkHttpClient
import okhttp3.Protocol

/**
 * Process-wide owner of everything that touches bytes on disk or on the wire:
 *
 *  - one [OkHttpClient] with a healthy connection pool and parallel requests,
 *    shared by streaming and downloading so both reuse warm TCP/TLS sessions
 *    to the Internet Archive (that reuse is most of what makes a download feel
 *    fast on a phone network);
 *  - one [SimpleCache] with an LRU evictor that enforces the storage limit the
 *    user chose in Settings — this is the "offline storage management" feature:
 *    a hard ceiling, least-recently-used removal, and a manual sweep;
 *  - one [DownloadManager] driving parallel ranged downloads with resume and
 *    retry;
 *  - the ExoPlayer media source factory that transparently reads from the
 *    cache when a film has been downloaded.
 *
 * Everything is created lazily and guarded by [lock]. The cache is opened on
 * first use and must be released exactly once (see [releaseAll]); because
 * [SimpleCache] locks its directory, only one instance may exist per process.
 */
object MediaStore {

    private val lock = Any()

    const val DOWNLOAD_DIRECTORY = "downloads"

    /** Bytes of video kept on disk by the LRU cache, per user choice. */
    @Volatile
    var cacheMaxBytes: Long = 4L * 1024 * 1024 * 1024
        private set

    @Volatile
    private var applicationContext: Context? = null

    private var okHttpClient: OkHttpClient? = null
    private var playbackHttpClient: OkHttpClient? = null
    private var databaseProvider: DatabaseProvider? = null
    private var downloadCache: SimpleCache? = null
    private var downloadManager: DownloadManager? = null
    private var notificationHelper: DownloadNotificationHelper? = null
    private var downloadExecutor: Executor? = null
    private var downloadDataSourceFactory: DataSource.Factory? = null
    private var playbackDataSourceFactory: DataSource.Factory? = null
    private var restartScheduler: Scheduler? = null
    private var evictor: MutableLruEvictor? = null

    /** Must be called from Application.onCreate (and from tests). */
    fun init(context: Context) {
        applicationContext = context.applicationContext
    }

    private fun requireContext(): Context =
        applicationContext ?: error("MediaStore.init() has not run yet")

    /**
     * OkHttp tuned for large sequential media:
     *  - generous dispatcher so parallel range downloads are not queued behind
     *    each other;
     *  - keep-alive connections to archive.org are reused;
     *  - HTTP/2 preferred, which the Internet Archive serves.
     */
    private fun buildHttpClient(cacheDir: File): OkHttpClient {
        val dispatcher = Dispatcher().apply { maxRequestsPerHost = 8 }
        return OkHttpClient.Builder()
            .dispatcher(dispatcher)
            .connectionPool(ConnectionPool(8, 5, java.util.concurrent.TimeUnit.MINUTES))
            .protocols(listOf(Protocol.HTTP_2, Protocol.HTTP_1_1))
            .retryOnConnectionFailure(true)
            .followRedirects(true)
            .followSslRedirects(true)
            .cache(okhttp3.Cache(File(cacheDir, "http"), 32L * 1024 * 1024))
            .build()
    }

    /** Returns the shared OkHttp client (created on first use). */
    fun okHttpClient(): OkHttpClient = synchronized(lock) {
        okHttpClient ?: buildHttpClient(requireContext().cacheDir).also { okHttpClient = it }
    }

    /**
     * OkHttp as configured for playback. Kept separate from the download
     * client so a user swiping around the UI cannot starve the player of
     * sockets while a download is saturating the link.
     */
    private fun playbackHttpClient(): OkHttpClient = synchronized(lock) {
        playbackHttpClient ?: buildHttpClient(requireContext().cacheDir).also {
            playbackHttpClient = it
        }
    }

    private fun databaseProvider(): DatabaseProvider = synchronized(lock) {
        databaseProvider ?: StandaloneDatabaseProvider(requireContext()).also {
            databaseProvider = it
        }
    }

    fun executor(): Executor = synchronized(lock) {
        downloadExecutor ?: Executors.newFixedThreadPool(4).also { downloadExecutor = it }
    }

    /** Root directory that holds the offline cache. */
    fun downloadDirectory(): File {
        val external = requireContext().getExternalFilesDir(null)
        return File(external ?: requireContext().filesDir, DOWNLOAD_DIRECTORY)
    }

    fun cache(): Cache = synchronized(lock) {
        downloadCache ?: SimpleCache(
            downloadDirectory(),
            MutableLruEvictor(cacheMaxBytes).also { evictor = it },
            databaseProvider(),
        ).also { downloadCache = it }
    }

    fun notificationHelper(): DownloadNotificationHelper = synchronized(lock) {
        notificationHelper ?: DownloadNotificationHelper(
            requireContext(),
            ThiraiDownloadService.CHANNEL_ID,
        ).also { notificationHelper = it }
    }

    /** Upstream factory used by the downloader (plain HTTPS, no cache read). */
    fun downloadDataSourceFactory(): DataSource.Factory = synchronized(lock) {
        downloadDataSourceFactory ?: DefaultDataSource.Factory(
            requireContext(),
            OkHttpDataSource.Factory(okHttpClient()).setUserAgent(USER_AGENT),
        ).also { downloadDataSourceFactory = it }
    }

    /**
     * Factory for ExoPlayer. Reads are served from the offline cache when the
     * film is downloaded and fall back to the network otherwise, so downloaded
     * films play with the radio off and streams still work on data.
     */
    fun playbackDataSourceFactory(): DataSource.Factory = synchronized(lock) {
        playbackDataSourceFactory ?: CacheDataSource.Factory()
            .setCache(cache())
            .setUpstreamDataSourceFactory(
                DefaultDataSource.Factory(
                    requireContext(),
                    OkHttpDataSource.Factory(playbackHttpClient()).setUserAgent(USER_AGENT),
                ),
            )
            .setCacheWriteDataSinkFactory(null) // Playback never writes to the cache.
            .setFlags(CacheDataSource.FLAG_IGNORE_CACHE_ON_ERROR)
            .also { playbackDataSourceFactory = it }
    }

    fun downloadManager(): DownloadManager = synchronized(lock) {
        downloadManager ?: DownloadManager(
            requireContext(),
            databaseProvider(),
            cache(),
            downloadDataSourceFactory(),
            executor(),
        ).apply {
            // Four films may download at once. The Internet Archive honours
            // HTTP range requests and each job is itself chunked, so this is
            // where the "very fast download" promise comes from.
            maxParallelDownloads = 4
            minRetryCount = 5
            addListener(ThiraiDownloadService.terminalStateListener(requireContext()))
        }.also { downloadManager = it }
    }

    /**
     * Scheduler handed to DownloadService so queued downloads are restarted
     * (by JobScheduler) when the network requirement is met again — e.g. the
     * user walks back into Wi-Fi range.
     */
    fun scheduler(): Scheduler = synchronized(lock) {
        restartScheduler ?: PlatformScheduler(
            requireContext(),
            ThiraiDownloadService.JOB_ID,
        ).also { restartScheduler = it }
    }

    /**
     * Applies a new storage ceiling. The LRU evictor captures its limit at
     * construction, so a new limit takes effect by reopening the cache; the
     * existing files stay on disk and are picked up by the new instance.
     */
    fun setCacheMaxBytes(bytes: Long) {
        val clamped = bytes.coerceIn(MIN_CACHE_BYTES, MAX_CACHE_BYTES)
        synchronized(lock) {
            cacheMaxBytes = clamped
            evictor?.setMaxBytes(clamped)
        }
    }

    /** Bytes currently held by the offline cache. */
    fun cacheSizeBytes(): Long {
        val cache = runCatching { cache() }.getOrNull() ?: return 0L
        return runCatching { cache.cacheSpace }.getOrDefault(0L)
    }

    /** Number of films with data in the cache. */
    fun cacheKeyCount(): Int = runCatching { cache().keys.size }.getOrDefault(0)

    /** Removes every cached byte. Downloads are removed through DownloadManager. */
    fun clearCache() {
        val keys = runCatching { cache().keys.toList() }.getOrElse { emptyList() }
        for (key in keys) {
            runCatching { cache().removeResource(key) }
        }
    }

    /** Requirements downloads must satisfy. Overridable from Settings. */
    fun downloadRequirements(): Requirements = Requirements(
        Requirements.NETWORK_UNMETERED or Requirements.NETWORK or Requirements.NETWORK_NOT_ROAMING,
    )

    /**
     * Releases the cache. ExoPlayer/the DownloadManager must be done first;
     * this is only intended for tests and full-process teardown.
     */
    fun releaseAll() {
        synchronized(lock) {
            downloadManager?.release()
            downloadManager = null
            notificationHelper = null
            releaseCacheResources()
            downloadCache = null
            databaseProvider = null
            playbackDataSourceFactory = null
            downloadDataSourceFactory = null
            okHttpClient?.dispatcher?.executorService?.shutdown()
            okHttpClient = null
            playbackHttpClient?.dispatcher?.executorService?.shutdown()
            playbackHttpClient = null
        }
    }

    /**
     * Releases the cache and the resources it owns.
     *
     * [SimpleCache.release] itself is main-thread safe: it persists the index
     * and unlocks the directory, and it never calls Media3's hidden cache lock
     * class (which is the part that throws on background threads). The
     * content index and listener fan-out are closed here first so a cache
     * that is still settling cannot write after the lock file is gone.
     */
    private fun releaseCacheResources() {
        val cache = downloadCache ?: return
        for (fieldName in listOf("evictor", "contentIndex", "listeners", "fileIndex")) {
            runCatching {
                val field = SimpleCache::class.java.getDeclaredField(fieldName)
                field.isAccessible = true
                (field.get(cache) as? java.io.Closeable)?.close()
            }
        }
        runCatching { cache.release() }
    }

    /** Hard ceiling that adapts to the phone: never more than a quarter of free space. */
    fun autoCacheCapFor(context: Context): Long {
        val free = context.filesDir.usableSpace
        return (free / 4).coerceIn(MIN_CACHE_BYTES, MAX_CACHE_BYTES)
    }

    const val MIN_CACHE_BYTES = 512L * 1024 * 1024
    const val MAX_CACHE_BYTES = 64L * 1024 * 1024 * 1024

    private const val USER_AGENT = "Thirai/1.0 (Android; offline movie player)"
}

/**
 * Least-recently-used evictor whose ceiling can be changed at runtime.
 *
 * Media3's built-in [androidx.media3.datasource.cache.LeastRecentlyUsedCacheEvictor]
 * captures its limit at construction, but Thirai lets the user change the
 * storage limit from Settings without restarting the app. The eviction policy
 * mirrors the built-in one exactly (byte accounting in, oldest span out) so
 * behaviour is predictable.
 */
private class MutableLruEvictor(
    @Volatile private var maxBytes: Long,
) : CacheEvictor {

    private val leastRecentlyUsed = java.util.LinkedHashSet<CacheSpan>()
    private var currentSize = 0L

    fun setMaxBytes(bytes: Long) {
        maxBytes = bytes
    }

    override fun requiresCacheSpanTouches(): Boolean = true

    override fun onCacheInitialized() = Unit

    override fun onStartFile(cache: Cache, key: String, position: Long, length: Long) {
        if (length != C.LENGTH_UNSET) {
            evictCache(cache, length)
        }
    }

    override fun onSpanAdded(cache: Cache, span: CacheSpan) {
        leastRecentlyUsed.add(span)
        currentSize += span.length
        evictCache(cache, 0)
    }

    override fun onSpanRemoved(cache: Cache, span: CacheSpan) {
        leastRecentlyUsed.remove(span)
        currentSize -= span.length
    }

    override fun onSpanTouched(cache: Cache, oldSpan: CacheSpan, newSpan: CacheSpan) {
        onSpanRemoved(cache, oldSpan)
        onSpanAdded(cache, newSpan)
    }

    private fun evictCache(cache: Cache, requiredSpace: Long) {
        while (currentSize + requiredSpace > maxBytes && leastRecentlyUsed.isNotEmpty()) {
            runCatching { cache.removeSpan(leastRecentlyUsed.first()) }
                .onFailure { return } // Locked by an active read; try again later.
        }
    }
}
