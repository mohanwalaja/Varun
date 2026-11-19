import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const ROOT = path.resolve(__dirname, '..');
export const DATA_DIR = path.join(ROOT, 'data');
export const PUBLIC_DIR = path.join(ROOT, 'public');
export const UPLOAD_DIR = path.join(PUBLIC_DIR, 'uploads');
export const BRAND_DIR = path.join(PUBLIC_DIR, 'brand');
export const WEB_DIST = path.join(ROOT, 'dist');

for (const dir of [DATA_DIR, UPLOAD_DIR, BRAND_DIR]) {
  fs.mkdirSync(dir, { recursive: true });
}

/** Minimal .env loader so the app has zero config dependencies. */
function loadEnvFile(file) {
  if (!fs.existsSync(file)) return;
  for (const raw of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith('#')) continue;
    const eq = line.indexOf('=');
    if (eq < 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if (
      (val.startsWith('"') && val.endsWith('"')) ||
      (val.startsWith("'") && val.endsWith("'"))
    ) {
      val = val.slice(1, -1);
    }
    if (!(key in process.env)) process.env[key] = val;
  }
}
loadEnvFile(path.join(ROOT, '.env'));
loadEnvFile(path.join(ROOT, '.env.local'));

/**
 * A persisted master key is generated on first boot when APP_SECRET is absent.
 * In production you SHOULD set APP_SECRET (32+ random chars) so encrypted
 * credentials survive redeploys and key rotation.
 */
function masterKey() {
  if (process.env.APP_SECRET) {
    return crypto.createHash('sha256').update(process.env.APP_SECRET).digest();
  }
  const keyFile = path.join(DATA_DIR, '.app-secret');
  if (!fs.existsSync(keyFile)) {
    fs.writeFileSync(keyFile, crypto.randomBytes(48).toString('hex'), { mode: 0o600 });
  }
  const raw = fs.readFileSync(keyFile, 'utf8').trim();
  return crypto.createHash('sha256').update(raw).digest();
}

export const config = {
  env: process.env.NODE_ENV || 'development',
  isProd: process.env.NODE_ENV === 'production',
  port: Number(process.env.PORT || 3000),
  host: process.env.HOST || '0.0.0.0',
  appSecret: masterKey(),
  sessionCookie: 'asms_session',
  sessionTtlHours: Number(process.env.SESSION_TTL_HOURS || 24 * 30),
  database: {
    client: (process.env.DB_CLIENT || (process.env.DB_HOST ? 'mysql' : 'sqlite')).toLowerCase(),
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'astro_sivam_studio',
    sqliteFile: process.env.SQLITE_FILE || path.join(DATA_DIR, 'studio.sqlite'),
    connectionLimit: Number(process.env.DB_POOL || 10),
  },
  site: {
    baseUrl: process.env.SITE_BASE_URL || 'https://astrosivam.com',
    facebook: 'https://www.facebook.com/Astrosivamofficial',
    instagram: 'https://www.instagram.com/astrosivamofficial',
  },
  meta: {
    appId: process.env.META_APP_ID || '',
    appSecret: process.env.META_APP_SECRET || '',
    graphVersion: process.env.META_GRAPH_VERSION || 'v21.0',
    redirectUri:
      process.env.META_REDIRECT_URI ||
      `${process.env.PUBLIC_BASE_URL || 'http://localhost:3000'}/api/meta/callback`,
    scopes: (
      process.env.META_SCOPES ||
      'pages_show_list,pages_read_engagement,pages_manage_posts,instagram_basic,instagram_content_publish,business_management'
    ).split(','),
  },
  ai: {
    imageProvider: process.env.AI_IMAGE_PROVIDER || 'openai',
    textProvider: process.env.AI_TEXT_PROVIDER || 'openai',
  },
  rateLimit: {
    globalPerMin: Number(process.env.RATE_LIMIT_PER_MIN || 240),
    authPerMin: Number(process.env.RATE_LIMIT_AUTH_PER_MIN || 12),
    generatePerMin: Number(process.env.RATE_LIMIT_GENERATE_PER_MIN || 30),
    publishPerMin: Number(process.env.RATE_LIMIT_PUBLISH_PER_MIN || 12),
  },
};
