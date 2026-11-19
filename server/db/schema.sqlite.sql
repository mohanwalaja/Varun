-- ASTRO SIVAM Marketing Studio — SQLite schema (mirrors schema.mysql.sql)
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS schema_migrations (
  id TEXT PRIMARY KEY,
  applied_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  email TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'editor',
  is_active INTEGER NOT NULL DEFAULT 1,
  must_change_password INTEGER NOT NULL DEFAULT 0,
  last_login_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS sessions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token_hash TEXT NOT NULL UNIQUE,
  user_agent TEXT,
  ip TEXT,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT,
  is_secret INTEGER NOT NULL DEFAULT 0,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS brand_profile (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  brand_name TEXT NOT NULL,
  tagline TEXT,
  website TEXT NOT NULL,
  logo_path TEXT,
  logo_alt_path TEXT,
  logo_source_url TEXT,
  logo_sha256 TEXT,
  primary_color TEXT,
  secondary_color TEXT,
  accent_color TEXT,
  ink_color TEXT,
  paper_color TEXT,
  heading_font TEXT,
  body_font TEXT,
  email TEXT,
  phone TEXT,
  address TEXT,
  facebook_url TEXT,
  instagram_url TEXT,
  registration_info TEXT,
  source_of_truth TEXT,
  updated_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS services (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  short_name TEXT,
  category TEXT NOT NULL DEFAULT 'report',
  eyebrow TEXT,
  summary TEXT,
  description TEXT,
  features TEXT,
  benefits TEXT,
  price_label TEXT,
  price_usd REAL,
  price_inr REAL,
  plans TEXT,
  service_url TEXT NOT NULL,
  cta TEXT,
  promo TEXT,
  keywords TEXT,
  hashtags TEXT,
  marketing_angles TEXT,
  image_url TEXT,
  source_url TEXT,
  source_hash TEXT,
  sort_order INTEGER NOT NULL DEFAULT 0,
  is_active INTEGER NOT NULL DEFAULT 1,
  is_free INTEGER NOT NULL DEFAULT 0,
  imported_at TEXT,
  updated_at TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS festivals (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  local_name TEXT,
  kind TEXT NOT NULL DEFAULT 'indian',
  region TEXT,
  month INTEGER NOT NULL,
  day INTEGER,
  calendar_date TEXT,
  date_rule TEXT,
  is_lunar INTEGER NOT NULL DEFAULT 0,
  is_floating INTEGER NOT NULL DEFAULT 0,
  description TEXT,
  greetings TEXT,
  themes TEXT,
  hashtags TEXT,
  palette TEXT,
  is_verified INTEGER NOT NULL DEFAULT 0,
  verified_by TEXT,
  verified_at TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS festival_dates (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  festival_id INTEGER NOT NULL REFERENCES festivals(id) ON DELETE CASCADE,
  year INTEGER NOT NULL,
  calendar_date TEXT NOT NULL,
  region TEXT,
  note TEXT,
  source TEXT,
  is_verified INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS design_styles (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  slug TEXT NOT NULL UNIQUE,
  family TEXT NOT NULL,
  family_order INTEGER NOT NULL DEFAULT 0,
  concept_no INTEGER NOT NULL,
  name TEXT NOT NULL,
  description TEXT,
  spec TEXT,
  is_active INTEGER NOT NULL DEFAULT 1,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS media (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  kind TEXT NOT NULL DEFAULT 'image',
  filename TEXT NOT NULL,
  path TEXT NOT NULL,
  mime TEXT,
  bytes INTEGER NOT NULL DEFAULT 0,
  width INTEGER,
  height INTEGER,
  sha256 TEXT,
  prompt TEXT,
  provider TEXT,
  occasion_type TEXT,
  occasion_id INTEGER,
  created_by INTEGER,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS poster_assets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  occasion_type TEXT NOT NULL,
  occasion_id INTEGER,
  occasion_name TEXT,
  style_slug TEXT NOT NULL,
  style_name TEXT,
  format TEXT NOT NULL DEFAULT 'ig_portrait',
  width INTEGER NOT NULL,
  height INTEGER NOT NULL,
  scene TEXT NOT NULL,
  preview_path TEXT,
  background_path TEXT,
  export_path TEXT,
  campaign_id INTEGER,
  created_by INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS campaigns (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  objective TEXT,
  service_ids TEXT,
  festival_ids TEXT,
  special_ids TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  start_date TEXT,
  end_date TEXT,
  notes TEXT,
  created_by INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS campaign_items (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  campaign_id INTEGER NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
  poster_id INTEGER,
  occasion_type TEXT,
  occasion_id INTEGER,
  occasion_name TEXT,
  caption TEXT,
  hashtags TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  created_at TEXT NOT NULL,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS captions (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  occasion_type TEXT NOT NULL,
  occasion_id INTEGER,
  occasion_name TEXT,
  style_slug TEXT,
  language TEXT NOT NULL DEFAULT 'en',
  facebook TEXT,
  instagram TEXT,
  short_form TEXT,
  long_form TEXT,
  headline TEXT,
  hashtags TEXT,
  link TEXT,
  provider TEXT,
  created_by INTEGER,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS social_accounts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  platform TEXT NOT NULL,
  platform_account_id TEXT NOT NULL,
  name TEXT NOT NULL,
  username TEXT,
  page_id TEXT,
  ig_user_id TEXT,
  account_type TEXT,
  avatar_url TEXT,
  access_token_encrypted TEXT,
  token_expires_at TEXT,
  scopes TEXT,
  is_connected INTEGER NOT NULL DEFAULT 1,
  last_checked_at TEXT,
  last_error TEXT,
  connected_by INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT,
  UNIQUE (platform, platform_account_id)
);

CREATE TABLE IF NOT EXISTS social_posts (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  poster_id INTEGER,
  campaign_id INTEGER,
  caption_id INTEGER,
  title TEXT,
  caption_facebook TEXT,
  caption_instagram TEXT,
  hashtags TEXT,
  link TEXT,
  platforms TEXT NOT NULL,
  posting_mode TEXT NOT NULL DEFAULT 'publish',
  scheduled_at TEXT,
  status TEXT NOT NULL DEFAULT 'draft',
  dedupe_key TEXT UNIQUE,
  attempts INTEGER NOT NULL DEFAULT 0,
  last_error TEXT,
  published_at TEXT,
  created_by INTEGER,
  created_at TEXT NOT NULL,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS post_targets (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_id INTEGER NOT NULL REFERENCES social_posts(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  social_account_id INTEGER,
  remote_id TEXT,
  remote_url TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  error_code TEXT,
  error_message TEXT,
  published_at TEXT,
  created_at TEXT NOT NULL,
  updated_at TEXT
);

CREATE TABLE IF NOT EXISTS post_analytics (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  post_target_id INTEGER NOT NULL REFERENCES post_targets(id) ON DELETE CASCADE,
  platform TEXT NOT NULL,
  metric TEXT NOT NULL,
  value INTEGER NOT NULL DEFAULT 0,
  captured_at TEXT NOT NULL,
  available INTEGER NOT NULL DEFAULT 1
);

CREATE TABLE IF NOT EXISTS activity_log (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  level TEXT NOT NULL DEFAULT 'info',
  actor_id INTEGER,
  action TEXT NOT NULL,
  detail TEXT,
  ip TEXT,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS import_runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  source TEXT NOT NULL,
  status TEXT NOT NULL,
  mode TEXT NOT NULL DEFAULT 'auto',
  services_found INTEGER NOT NULL DEFAULT 0,
  services_updated INTEGER NOT NULL DEFAULT 0,
  logo_status TEXT,
  report TEXT,
  started_at TEXT NOT NULL,
  finished_at TEXT,
  created_by INTEGER
);
