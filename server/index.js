import express from 'express';
import cookieParser from 'cookie-parser';
import fs from 'node:fs';
import path from 'node:path';
import { config, PUBLIC_DIR, WEB_DIST } from './config.js';
import { initDb, all, get } from './db/index.js';
import { migrate, ensureAdminBootstrap, ensureMysqlDatabase } from './db/migrate.js';
import { seedDatabase } from './db/seed.js';
import { resolvePublic, sendFile, HttpError } from './lib/http.js';
import { rateLimit, startRateLimitJanitor } from './lib/rateLimit.js';
import { pruneSessions, attachUser } from './lib/auth.js';
import { startScheduler } from './services/publisher.js';
import { loadRuntimeOverrides } from './routes/settings.js';
import { buildFonts } from './scripts/build-assets.mjs';
import authRoutes from './routes/auth.js';
import catalogRoutes from './routes/catalog.js';
import studioRoutes from './routes/studio.js';
import campaignRoutes from './routes/campaigns.js';
import metaRoutes from './routes/meta.js';
import publishingRoutes from './routes/publishing.js';
import settingsRoutes from './routes/settings.js';

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', 1);

// ── Security headers ────────────────────────────────────────────────────────
app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
  res.setHeader(
    'Content-Security-Policy',
    [
      "default-src 'self'",
      // Vite injects inline styles for the dev client; fonts and images stay same-origin.
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      "connect-src 'self' https://graph.facebook.com https://www.facebook.com",
      "frame-ancestors 'self' https://*.e2b.app https://*.arena.ai",
      "base-uri 'self'",
      "form-action 'self' https://www.facebook.com",
    ].join('; '),
  );
  next();
});

app.use(express.json({ limit: '32mb' }));
app.use(express.urlencoded({ extended: false, limit: '2mb' }));
app.use(cookieParser());

// ── Rate limiting (global) ──────────────────────────────────────────────────
app.use('/api', rateLimit({ limit: config.rateLimit.globalPerMin, windowMs: 60_000 }));

// ── Static assets ───────────────────────────────────────────────────────────
// `redirect: false` keeps a bare /brand or /uploads request falling through to
// the SPA (the studio has a /brand page) instead of a 301 to the folder index.
app.use('/uploads', express.static(path.join(PUBLIC_DIR, 'uploads'), { maxAge: '7d', index: false, redirect: false }));
app.use('/brand', express.static(path.join(PUBLIC_DIR, 'brand'), { maxAge: '1h', index: false, redirect: false }));
if (!fs.existsSync(path.join(PUBLIC_DIR, 'fonts', 'fonts.css'))) {
  try {
    buildFonts({ quiet: true });
  } catch (err) {
    console.warn('[fonts] could not build font assets:', err.message);
  }
}
app.use('/fonts', express.static(path.join(PUBLIC_DIR, 'fonts'), { maxAge: '30d', index: false, redirect: false }));

// ── API ─────────────────────────────────────────────────────────────────────
app.get('/api/health', async (_req, res) => {
  const db = await get('SELECT 1 AS ok').catch(() => null);
  res.json({
    ok: Boolean(db),
    dialect: config.database.client,
    env: config.env,
    time: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/catalog', attachUser, catalogRoutes);
app.use('/api/studio', attachUser, studioRoutes);
app.use('/api/campaigns', attachUser, campaignRoutes);
app.use('/api/meta', attachUser, metaRoutes);
app.use('/api', attachUser, publishingRoutes);
app.use('/api/settings', attachUser, settingsRoutes);

app.get('/api/branding', async (_req, res) => {
  const brand = await get('SELECT brand_name, tagline, website, logo_path, primary_color, secondary_color, accent_color, ink_color, paper_color, heading_font, body_font FROM brand_profile ORDER BY id LIMIT 1');
  res.json({ brand });
});

// ── Frontend ────────────────────────────────────────────────────────────────
if (config.isProd && fs.existsSync(WEB_DIST)) {
  // redirect:false so /brand and /uploads (folders copied from public/) fall
  // through to the SPA routes instead of answering with a directory redirect.
  app.use(express.static(WEB_DIST, { maxAge: '1y', index: false, immutable: true, redirect: false }));
  // Only *nested* asset paths are excluded, so the /brand page itself still
  // resolves to the SPA while /brand/favicon.svg is served as a file.
  app.get(/^\/(?!api(\/|$)|uploads\/|brand\/|fonts\/).*/, (req, res, next) => {
    const indexFile = path.join(WEB_DIST, 'index.html');
    if (!fs.existsSync(indexFile)) return next();
    res.setHeader('Cache-Control', 'no-cache');
    sendFile(res, indexFile);
  });
} else {
  // Dev: proxy to the Vite dev server so /api and the SPA share an origin.
  app.get(/^\/(?!api(\/|$)|uploads\/|brand\/|fonts\/).*/, async (req, res) => {
    if (!process.env.VITE_DEV_ORIGIN) {
      if (req.path.startsWith('/api')) return res.status(404).json({ error: 'Not found' });
      return res.status(200).type('html').send(devLanding());
    }
    try {
      const r = await fetch(`${process.env.VITE_DEV_ORIGIN}${req.originalUrl}`, {
        headers: { accept: req.headers.accept || 'text/html' },
      });
      const body = Buffer.from(await r.arrayBuffer());
      res.status(r.status);
      const ct = r.headers.get('content-type');
      if (ct) res.setHeader('content-type', ct);
      res.end(body);
    } catch (err) {
      res.status(502).send(devLanding(err.message));
    }
  });
}

function devLanding(error) {
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
  <title>ASTRO SIVAM Marketing Studio</title>
  <style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:#0d0a14;color:#f7f2e8;font-family:system-ui,sans-serif;padding:24px}
  .c{max-width:460px}h1{font-size:22px;margin:0 0 8px}p{color:#cbbfdd;line-height:1.6}code{background:#241d33;padding:2px 6px;border-radius:6px;font-size:13px}</style></head>
  <body><div class="c"><h1>ASTRO SIVAM Marketing Studio</h1>
  <p>The API is running.${error ? ` The Vite dev server could not be reached (${error}).` : ' The frontend dev server is not attached.'}</p>
  <p>Start the UI with <code>npm run web</code>, or build for production with <code>npm run build</code> and run <code>npm start</code>.</p>
  <p>API health: <a style="color:#e8c170" href="/api/health">/api/health</a></p></div></body></html>`;
}

// ── Errors ──────────────────────────────────────────────────────────────────
app.use((req, res) => {
  if (req.path.startsWith('/api')) return res.status(404).json({ error: 'Not found' });
  res.status(404).type('html').send('<h1>Not found</h1>');
});

app.use((err, req, res, _next) => {
  const status = err.status || (err instanceof HttpError ? err.status : 500);
  if (status >= 500) {
    console.error(`[error] ${req.method} ${req.originalUrl}:`, err.message);
    if (!config.isProd) console.error(err.stack);
  }
  if (res.headersSent) return;
  if (req.path.startsWith('/api')) {
    return res.status(status).json({
      error: err.message || 'Something went wrong',
      code: err.code || null,
      details: err.details || null,
    });
  }
  res.status(status).type('html').send(`<h1>${status}</h1><p>${err.message || ''}</p>`);
});

// ── Boot ────────────────────────────────────────────────────────────────────
export async function start() {
  await ensureMysqlDatabase();
  await initDb();
  await migrate();
  await seedDatabase({ quiet: true });
  await ensureAdminBootstrap();
  await loadRuntimeOverrides();
  startRateLimitJanitor();
  const stopScheduler = startScheduler(60_000);
  const prune = setInterval(() => pruneSessions().catch(() => {}), 6 * 3600 * 1000);
  prune.unref?.();

  const server = app.listen(config.port, config.host, () => {
    const admin = process.env.ADMIN_EMAIL || 'admin@astrosivam.com';
    console.log(`\n  ASTRO SIVAM Marketing Studio`);
    console.log(`  ─────────────────────────────────────────`);
    console.log(`  http://0.0.0.0:${config.port}  (${config.env}, ${config.database.client})`);
    console.log(`  sign in as ${admin}`);
    console.log(`  Meta: ${config.meta.appId ? 'configured' : 'not configured (connect flow disabled until META_APP_ID/SECRET are set)'}`);
    console.log(`  ─────────────────────────────────────────\n`);
  });

  const shutdown = async () => {
    stopScheduler();
    clearInterval(prune);
    server.close();
    const { closeDb } = await import('./db/index.js');
    await closeDb().catch(() => {});
    process.exit(0);
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
  return server;
}

if (process.argv[1] && (process.argv[1].endsWith('index.js') || process.argv[1].endsWith('server'))) {
  start().catch((err) => {
    console.error('[boot] failed:', err);
    process.exit(1);
  });
}

export { app };
