# Thirai — Tamil cinema, kept free

**Thirai** (திரை, "screen") is a native Android app for watching and keeping
Tamil films: HD streaming, offline downloads, background playback and
picture-in-picture — with **no ads, no trackers and no sign-in**.

It is built to be **legal by construction**: only public-domain and openly
licensed Tamil films are listed, and every film shows its licence and a source
link you can verify.

| | |
|---|---|
| Package | `dev.varun.thirai` |
| Min Android | 8.0 (API 26) |
| Engine | Media3 / ExoPlayer 1.4.1 |
| Language | Kotlin (code-built UI, no Compose) |

---

## Get the APK

Every push to this repository is compiled on GitHub Actions, unit-tested, and
published to a single rolling release:

**➜ https://github.com/mohanwalaja/Varun/releases/tag/apk-latest**

On your phone: open that link, download the `.apk`, allow "install unknown
apps" for the browser once, then install and open **Thirai**.

## What it does

- **Stream** with ExoPlayer over HTTPS (progressive MP4 today, HLS/DASH wired).
- **Download for offline viewing** — 4 parallel jobs, byte-range resume, retries,
  and a foreground service so downloads finish with the app closed.
- **Background playback** — MediaSessionService keeps the film playing in the
  notification, on the lock screen and in PiP.
- **Offline storage management** — pick a storage ceiling, oldest data is
  evicted first, clear cache, per-film sizes and progress.
- **Ad-free** — no ad SDK, no analytics, no login.
- **A player built for phones** — ±10 s buttons, quality/subtitle picker,
  rotation, immersive mode, friendly error messages.

Detailed implementation notes: [`docs/FEATURES.md`](docs/FEATURES.md).

## What it deliberately does not do

It does **not** scrape `moviesda`, `tamilrockers`, `1tamilmv` or any other
piracy site. Those sites distribute films without a licence; using them is
copyright infringement, and an app built around them would be illegal to
distribute and dangerous to install. Thirai's catalogue is a reviewed list of
public-domain (published before 1966 — India's 60-year term) and Creative
Commons Tamil films. Read the full reasoning and the add-a-film checklist in
[`docs/CONTENT_POLICY.md`](docs/CONTENT_POLICY.md).

## Build it yourself

You do not need a computer: fork, push, and let Actions build.

```bash
./gradlew :app:assembleDebug     # needs JDK 17 + Android SDK 35
./gradlew :app:testDebugUnitTest # catalogue + URL invariants
```

The workflow is [`.github/workflows/build-apk.yml`](.github/workflows/build-apk.yml).
See [`docs/TESTING.md`](docs/TESTING.md) for what CI proves and what has not
been verified on a physical phone.

## Project layout

```
app/src/main/java/dev/varun/thirai/
├── MainActivity.kt          # Library / Search / Downloads / Settings shell
├── player/PlayerActivity.kt # full-screen player, PiP, tracks, errors
├── playback/PlaybackService.kt  # MediaSessionService = background playback
├── download/
│   ├── ThiraiDownloadService.kt # foreground download service
│   └── DownloadRepository.kt    # enqueue/remove/progress, all UI↔Media3 glue
├── media/MediaStore.kt      # OkHttp, SimpleCache + adjustable LRU, DownloadManager
├── catalog/FilmCatalog.kt   # the curated, licence-verified allow-list
├── ui/                      # poster cards + tiny view toolkit
└── model/Film.kt
```

## Licensing of the code

The source is provided for personal use and study. Films carry their own
licences, shown in-app (public domain, or CC BY-NC-SA / CC BY-NC-ND as recorded
by their uploaders). Thirai is not affiliated with the Internet Archive or any
studio.
