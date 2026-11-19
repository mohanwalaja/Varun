# ASTRO SIVAM Marketing Studio

A mobile-first marketing studio for **[astrosivam.com](https://astrosivam.com)** — Vedic astrology
reports prepared in Chennai. It imports the real brand facts from the live site, art-directs
fifty posters per occasion, writes English captions, and publishes to Facebook Pages and
Instagram Professional accounts through the official Meta Graph API.

Nothing here is a mock-up: poster rendering, captions, storage, publishing and analytics all run
against real data. Where a capability needs a credential (Meta, an AI provider) the studio says
so plainly instead of simulating a result.

---

## Quick start

```bash
npm install            # also builds the self-hosted font set from @fontsource
npm run migrate        # create/upgrade the database
npm run seed           # import services, festivals, 50 design concepts
npm run dev:all        # API on :3000, Vite dev server on :5173
```

Then open <http://localhost:5173>. Production:

```bash
npm run build          # bundles the SPA into dist/
npm start              # Express serves the API *and* the built SPA on :3000
```

The bootstrap administrator is printed at first boot and written to
`data/studio-admin-credentials.txt` (mode 0600). Sign in with that password and change it
immediately — the studio forces the change when the password was generated.

### Environment

Copy `.env.example` to `.env` (or set these in the host panel). Every value is optional except
`APP_SECRET` in production.

| Variable | Purpose |
| --- | --- |
| `APP_SECRET` | 32+ random chars. Master key for AES-256-GCM encryption of provider tokens. **Set this in production**, otherwise encrypted credentials are lost on redeploy. |
| `PORT` / `HOST` | Listen address (default `3000`, `0.0.0.0`). |
| `PUBLIC_BASE_URL` | Public https origin. Meta fetches the poster from this URL when publishing; without it image publishing is refused with `meta_public_url_missing`. |
| `DB_CLIENT` | `sqlite` (default) or `mysql`. `DB_HOST`/`DB_PORT`/`DB_USER`/`DB_PASSWORD`/`DB_NAME` configure MySQL. |
| `SQLITE_FILE` | Path to the SQLite file (default `data/studio.sqlite`). |
| `META_APP_ID` / `META_APP_SECRET` / `META_REDIRECT_URI` | Meta app credentials. Also settable in Admin Settings → Meta (stored encrypted). |
| `AI_TEXT_PROVIDER` / `AI_IMAGE_PROVIDER` | Defaults for the AI settings; keys are entered in Admin Settings and encrypted. |

---

## What is in the box

### 1. Website import (source of truth)

`npm run import:site` (or **Admin Settings → Refresh website**) fetches astrosivam.com and
updates the catalogue in place: service name, summary, description, features, published price
labels and currency, official service URL, promo lines, contact block, social links, brand
colours and typography. The importer only ever writes values it actually found; a field it
cannot read is left untouched and the run is recorded in `import_runs` with a report.

* It never writes to astrosivam.com — all requests are GETs.
* The sandbox this was built in cannot complete a TLS handshake with
  astrosivam.com, so the extraction is verified end to end against a local
  fixture shaped like the live pages (`server/tests/importer.test.js`). That run
  drove four real fixes: service cards titled with `<h2>` were ignored, a card
  could inherit the whole grid's copy and price, the price column took a
  paragraph instead of the price phrase, and the postal address absorbed the
  e-mail address that followed it. On a host with normal network access,
  **Admin Settings → Refresh website** performs the real import.
* A failed fetch leaves the existing catalogue byte-identical (covered by a test).
* A logo is only stored when the site serves one. Until the original file is available the
  posters use a small typeset wordmark, and the dashboard says so — no logo is fabricated.
  Upload the official file under **Brand Settings**; it is stored unchanged, with its SHA-256,
  and drawn at its true aspect ratio in every poster.

### 2. Fifty poster designs per occasion

Ten art-directed families × five concepts each: luxury editorial, premium corporate,
minimalist, modern geometric, traditional Indian, South Indian artistic, cinematic, premium
typography, 3D graphic, abstract artistic. Each concept has its own layout recipe, type pairing,
palette, background construction, procedural illustration and decoration set — 12 layouts,
49 backgrounds, 27 illustrations and ~40 decorations, all vector, all resolution independent.

The renderer lives in `web/src/lib/render/` and is shared by the gallery, the editor and the
export pipeline, so what you see is what gets published. Measurements are computed on a ghost
context first, which means artwork and frames can never land on top of the type.

Formats: 1080×1350 (IG portrait), 1080×1080 (square), 1200×630 (Facebook), 1080×1920 (story).
Exports are rendered at 1× for quick checks and 2× (2160 px wide) for publishing.

### 3. Captions and hashtags

English only, grounded in the imported facts: the caption quotes the real feature list, the
published price label and the official URL. Short and long variants for Facebook and Instagram,
hashtags drawn from the occasion, editable before publishing, and never repeated verbatim
between generations. The built-in writer works with no API key; an OpenAI / Anthropic / Gemini
key can be added in Admin Settings for a different voice. Every caption carries
`astrosivam.com`, and the writer is blocked from inventing guarantees.

### 4. Publishing

Official Graph API only:

1. Connect in **Meta accounts** → Facebook Login for Business consent screen.
2. The server exchanges the code, lists the Pages (and their linked Instagram Professional
   accounts), encrypts the Page token with AES-256-GCM and stores it. Tokens never reach the
   browser.
3. Publish from the poster editor, the scheduled queue or a whole campaign.

Safety rails that are enforced server-side, not just in the UI:

* `POST /api/posts/:id/publish` returns **428 `publish_not_confirmed`** unless the body contains
  exactly `confirm: true`.
* A post is only marked `published` after the platform returns an id; otherwise every target
  records the platform's own error message.
* Duplicate publishing is blocked by a per-post key and by the `published` status.
* Publishing an image requires a public https `PUBLIC_BASE_URL`; the studio refuses rather than
  guessing.
* The scheduler picks up due posts every minute and records the same results as a manual run.

### 5. Analytics

Only numbers the platforms returned. `GET /api/analytics` sums stored insights per metric and
reports `null` — not `0` — for anything never returned, with a sentence explaining why. A metric
that appears as a zero on that screen is a real zero from Meta.

### 6. Admin, security and roles

* scrypt password hashes, httpOnly `sameSite=lax` session cookies, 30-day sessions, forced
  change for generated passwords.
* RBAC: `admin` (everything), `editor` (create, edit, publish), `viewer` (read-only). Reads that
  power the public catalogue are open; every write and every private warehouse endpoint requires
  a session.
* Rate limits on login, uploads, AI calls, publishing and the API as a whole.
* CSP, `nosniff`, frame ancestors limited to the studio, upload MIME sniffing (a file whose
  bytes are not an image is rejected), path-traversal-safe static serving, audit log of every
  mutating action in `activity_log`.
* Secrets are masked in every API response; saving a masked value back never overwrites the
  stored secret.

---

## Project layout

```
server/
  index.js            Express app; API + SPA + static assets
  config.js           env loading, paths, master key
  db/                 dual-driver facade (SQLite for dev, MySQL for production)
    schema.sqlite.sql  schema.mysql.sql  migrate.js  seed.js
  routes/             auth catalog studio campaigns meta publishing settings
  services/           siteImport posters ai meta publisher analytics
  lib/                crypto passwords http auth rateLimit imageProbe
  scripts/            import-site.js  build-assets.mjs  dev.js  proof-sheet.mjs  check-layout.mjs
  tests/              node --test suites (API, renderer) + UI checks
web/
  index.html  vite.config.ts
  src/main.tsx  App.tsx  styles.css
  src/components/     shell, Toast, Icons, PosterCanvas, PosterGallery, Modal
  src/lib/            api, designs, render/* (the poster engine)
  src/pages/          20 pages (dashboard, create, gallery, editor, calendar, …)
shared/fonts.js       font registry used by the renderer and the asset build
public/fonts          self-hosted woff2 (built from @fontsource, OFL)
data/                 SQLite database (git-ignored) + bootstrap credentials
```

## Commands

| Command | What it does |
| --- | --- |
| `npm run dev:all` | API + Vite together, with prefixed logs. |
| `npm run dev` / `npm run web` | Just the API / just the Vite server. |
| `npm run build` + `npm start` | Production build, then serve API and SPA from one origin. |
| `npm run import:site` | Refresh the catalogue from astrosivam.com. |
| `npm test` | 40 tests: API, renderer, auth/crypto and website-importer suites, against a throw-away database. |
| `npm run proofs` | Render all 50 concepts to `artifacts/proofs/` for visual review. |
| `npm run check:posters` | Report text collisions and off-canvas text across all concepts. |
| `node server/tests/ui/routes.mjs` | Render every page in a DOM emulator against a running server. |
| `node server/tests/ui/flow.mjs` | Drive gallery → poster → editor and assert persistence. |

## Notes and limits

* **MySQL** is the production target (`DB_CLIENT=mysql`); SQLite is used for development and
  tests because it needs no server. Both share one schema definition and one query facade.
* **Meta app review** is required before non-test users can publish: `pages_manage_posts` and
  `instagram_content_publish` must be approved, and the Instagram account must be Professional
  and linked to the Page. The studio surfaces these requirements in the UI.
* **AI providers are optional.** Without a key the built-in copywriter and the vector artwork
  are used. AI backgrounds are only offered when an image provider is configured.
* **Backups**: back up `data/studio.sqlite` (or the MySQL database), `public/uploads/` and
  `public/brand/`, plus `APP_SECRET` — without the secret, stored tokens cannot be decrypted.
