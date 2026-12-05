# Testing

## What CI proves (every push)

`.github/workflows/build-apk.yml` runs on a GitHub-hosted Ubuntu runner:

1. **Compile** — `:app:assembleDebug` with JDK 17, Android SDK 35 and
   build-tools 35.0.0. A compile error fails the build and is annotated on the
   pull request/commit.
2. **Package check** — the APK exists, is non-empty, and contains
   `classes.dex`, resources and the manifest; the SHA-256 goes to the summary.
3. **Unit tests** — `:app:testDebugUnitTest` runs the JVM suite:
   - `FilmCatalogTest` — every film has a licence, verifiable source, real file
     name and plausible size; public-domain entries are old enough for India;
     CC entries name their deed; `pendingVerification` items are not playable;
     URLs are HTTPS, correctly percent-encoded and built from the archive id;
     search and genre filters behave.
4. **Publish** — the APK is uploaded to the rolling `apk-latest` release.

The pipeline itself was the only way this project was compiled: the author uses
a phone, not a computer.

## What CI cannot prove

Anything that needs a real Android runtime:

- Actual playback (codecs, seek, track switching) — Media3 APIs were matched
  against the Media3 1.4.1 sources, but "it compiles" is not "it plays".
- Download resume across a network drop.
- Background playback surviving task swipe, and PiP behaviour.
- Performance on low-end phones.

These are listed honestly rather than claimed.

## How to verify on your phone

1. Install the APK from the rolling release.
2. **Stream**: open *Thiruvilayadal* → Play. You should get picture and sound
   within a few seconds; try the quality/subtitle dialog from the tools row.
3. **Background**: press Home during playback. Audio should continue and the
   notification should offer play/pause/seek. Then open PiP from the tools row.
4. **Download**: open a film → Download. Watch the Downloads tab: progress,
   parallel jobs. Kill the app; the download continues (foreground service).
5. **Offline**: when the download says *Saved*, turn on aeroplane mode and press
   *Play offline*.
6. **Storage**: Settings → storage limit; Downloads → used vs limit; Clear
   cache.

## Adding tests

- Pure logic (URL building, search, licence rules) belongs in
  `app/src/test/...` — fast, no device.
- Anything touching `MediaStore`, services or notifications needs Robolectric or
  an instrumented test, which would need an emulator runner; that is the next
  step when this grows.
