# Thirai content policy

Thirai exists to make **legal** Tamil cinema pleasant to watch and easy to keep
offline. This page explains exactly what that means, because the request that
started this project ("download all Tamil movies from a piracy site") is
something the app deliberately does **not** do.

## Why there is no piracy-site support

Sites such as `moviesda.*`, `tamilrockers.*`, `1tamilmv.*`, `isaimini.*` and
their many mirrors host Tamil films **without a licence** from the rights
holders. In India they are criminal copyright infringement under sections 63
and 63A of the Copyright Act, 1957, and the sites are blocked by court order.
An app that scraped those links would:

- make its users infringers (and expose them to notices from ISPs and studios);
- be illegal to distribute on Play or anywhere else;
- carry malware risk — pirated APKs and "downloader" sites are a common vector;
- be shut down as soon as it gained attention.

No amount of "the app is just a browser" changes that. So Thirai ships with a
**closed, reviewed catalogue** and no mechanism to add arbitrary URLs.

## What is in the catalogue

Every film must satisfy **one** of these and be listed in
`app/src/main/java/dev/varun/thirai/catalog/FilmCatalog.kt`:

1. **Public domain in India.** The Indian Copyright Act gives protection for the
   life of the author plus 60 years; for cinematograph films the term runs from
   publication. Anything published **before 1966** is therefore public domain in
   India today. (It may still be protected in other countries — the app says so
   when the work's status differs.)
2. **Openly licensed.** The uploader published the work under a Creative
   Commons licence that permits redistribution, and the licence is recorded in
   the Internet Archive item's metadata. NC/ND terms are respected: NC titles
   are only streamed/personal copies are kept, never resold or bundled.

Every entry records:

| Field | Purpose |
|---|---|
| `license` | Shown verbatim in the app; the tests check it is coherent with the year |
| `sourceUrl` | The Internet Archive item page where the licence can be verified |
| `archiveId` + `fileName` + `sizeBytes` | The real file, never a guessed URL |
| `renditions` | Every quality the host publishes (`1080p`, `480p`, …) with its **real** byte size, so the picker cannot invent one |
| `durationSeconds` | Runtime from the host's metadata |

## How entries are added (the review gate)

1. Confirm the film is public domain in India (publication year before 1966) or
   that the host page carries a CC licence.
2. Read the host item's real file listing
   (`https://archive.org/metadata/<id>/files`) and copy the **exact** file name,
   byte size and video height. A title with no verified video file is simply not
   added — there is no "pending" state in the shipped catalogue, because a film
   without a real file cannot be played.
3. Add the entry, run `./gradlew :app:testDebugUnitTest` — `FilmCatalogTest`
   enforces licence coherence, HTTPS, URL encoding, rendition sizes and that a
   quality cap never returns a file larger than requested.
4. Note the source and licence in the pull request.

### Current catalogue (all files re-verified 2026-12-05)

| Title | Year | Licence | Qualities |
|---|---|---|---|
| Thiruvilayadal | 1965 | Public domain in India | 480p, 360p |
| Parasakthi | 1952 | Public domain in India | 480p (MP4), 480p (MKV) |
| Kadhalal Naan | 2021 | CC BY-NC-SA 4.0 | 1080p, 480p, MP3 |
| Pandri Kari | 2018 | CC BY-NC-SA 4.0 | 1080p, 480p |
| Kalam | 2016 | CC BY-NC-ND 3.0 | 676p |
| Enna Vachu 2 Peru Sambarichanga | 2017 | CC BY-NC-ND 3.0 | SD, OGV |

## What the user sees

- A licence line on every poster and details sheet.
- The item page URL, so anyone can re-verify a title before downloading.
- A first-run disclosure (the welcome sheet) explaining the same.

## Removing content

A rights holder who believes a listed title is still protected should open an
issue with the item URL; the entry is removed on request while the claim is
checked. Because the catalogue is a plain Kotlin list, removal is a one-line
change plus a test run.

## What the app can do for other films

Thirai is designed to be **extended**, not scraped:

- Add verified public-domain titles to the catalogue (there are thousands of
  pre-1966 Indian films, and Indian and US archives are digitising them).
- A future "personal library" feature can play files the user already owns,
  imported from the device — that is legal because the user owns the copy.
- The same download/player/storage stack works for any legal source, e.g. a
  studio's own free-release catalogue or an OTT service you subscribe to via its
  API.
