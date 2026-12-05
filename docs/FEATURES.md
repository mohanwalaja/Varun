# Thirai features, and how each one works

Everything below is implemented in this repository. Nothing is a mockup.

## 1. Streaming in high quality

- **ExoPlayer (Media3 1.4.1)** plays progressive MP4 today and is wired for
  **HLS and DASH** (`media3-exoplayer-hls`, `media3-exoplayer-dash` are on the
  classpath, and `DefaultMediaSourceFactory` picks the source from the MIME
  type/extension), so the same screen plays adaptive streams the moment a
  catalogue entry uses one.
- **OkHttp data source** (`media3-datasource-okhttp`) with a dedicated
  connection pool, HTTP/2 and 32 MB of HTTP caching. Range requests mean a
  9280-second film starts playing after a few hundred kilobytes.
- **Track selection** – the tools row opens Media3's quality and subtitle
  dialogs, so the viewer can pin a rendition on mobile data or Wi-Fi.
- **Every quality the host publishes is selectable before you download.** The
  details sheet's picker lists real files with real sizes (`1080p · 7.9 GB`,
  `480p · 316 MB`); picking one saves exactly that copy instead of a
  multi-gigabyte master.
- Downloads are stored in the same cache the player reads, so a downloaded film
  streams from disk instantly with no network.

## 2. Offline viewing

- `DownloadService` (`download/ThiraiDownloadService.kt`) runs as a **foreground
  `dataSync` service**, so downloads continue when the app is backgrounded or
  swiped away.
- `DownloadManager` with **4 parallel downloads**, **5 retries**, and ranged
  resume — an interrupted gigabyte download restarts from the last complete
  chunk, not from zero.
- **Media3 `PlatformScheduler`** re-arms a paused queue (e.g. "Wi-Fi only")
  when the requirement is met and after a reboot (`RECEIVE_BOOT_COMPLETED`).
- A downloaded film is playable with the radio off: the player's data source is
  a `CacheDataSource` over the same cache the downloads land in.
- Completed and failed downloads post one-shot notifications that open the
  Downloads tab.
- **Per-quality storage**: downloads are keyed `film:<id>@<file>`, so a phone
  with 8 GB free can keep the 480p copy of a film whose 1080p master is 8.3 GB.
  The Downloads list shows which quality is on disk and removes that copy
  without touching another.
- **Playback prefers the saved copy** — watching offline never silently
  re-downloads the larger rendition.

## 3. Ad-free

- No ad SDK, no analytics, no crash reporter, no login, no third-party network
  calls except the film host (archive.org) and its image service for posters.
- The only dependencies are AndroidX, Media3, OkHttp and org.json.

## 4. Background playback

- `PlaybackService` is a **MediaSessionService**; audio (and PiP video) keeps
  playing on the lock screen, in the notification shade, and when the app is
  closed. Media3 builds the media notification with transport controls.
- `PlayerActivity` holds a `MediaController`, not the player, so rotation never
  interrupts playback.
- **Picture-in-picture**: the PiP button, or leaving with Home, floats the
  film; the activity restores its controls when PiP ends.
- `setHandleAudioBecomingNoisy(true)` pauses on headphone unplug;
  `WAKE_MODE_NETWORK` keeps streaming alive with the screen off.

## 5. Offline storage management

- A **storage ceiling** you choose (2/4/8/16 GB; the default is a quarter of
  free space). `MutableLruEvictor` enforces it at runtime, evicting the
  least-recently-touched chunk first — change the limit in Settings and it
  applies immediately, no restart.
- The Downloads tab shows **bytes used vs limit**, the size of every download,
  and its progress.
- **Clear cache** removes buffered-but-not-downloaded data; **Remove** deletes a
  film's download; `DownloadRepository.sweepCache()` prunes stale ranges.

## 6. Fast downloads

- 4 parallel jobs; each job resumes by byte range.
- Shared warm connection pool (HTTP/2 multiplexing) between player and
  downloader, so a running download does not restart TLS for every chunk.
- 32 MB OkHttp response cache for image/metadata requests.
- `DownloadManager` runs on a 4-thread executor and writes straight into the
  file-backed cache (no copy step).

## 7. User-friendly player

- Media3 `PlayerView` controls (play/pause, ±10 s, scrubber, time, fullscreen),
  plus Thirai's tools: quality/subtitles, PiP, rotate, close.
- Immersive full screen with cutout support; buffering spinner; screen kept on.
- **Friendly errors**: network, host refusal and unsupported-codec failures are
  translated into advice (including "turn off mobile data and it will play from
  storage" if the film was downloaded).
- Auto-hiding controls, portrait↔landscape without dropping frames.

## 8. Library and discovery

- Poster grid with generated title-card fallbacks (works offline), year,
  language, CC/PD licence line, runtime, "Saved"/progress badges.
- Genre chips, search by title/actor/director/year/genre, featured hero card.
- Details sheet with synopsis, cast, licence and the verifiable source URL
  before you download.

## What is not implemented

- **Downloading arbitrary sites / piracy catalogues** — excluded on purpose, see
  `CONTENT_POLICY.md`.
- **Personal media import** (playing files you already own from device storage)
  — the next natural feature; the player/cache layers are ready for it.
- **Cast (Chromecast)** — needs the Cast SDK and a registered app id.
- **Torrent/peer-assisted downloads** — not included; it is a malware and
  legality minefield.
